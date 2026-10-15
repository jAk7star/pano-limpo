# Handoff Report: RPC Concurrency & Phone Normalization Specialist

**Author**: Explorer 3 (Milestone 1 Iteration 2)  
**Target Milestone**: Milestone 1 (Database & PostgREST RPC Layer)  
**Recipient**: Orchestrator / Implementer  
**Status**: Hard Handoff (Investigation & Patch Formulation Complete)

---

## 1. Observation

1. **`upsert_discovered_product` INSERT lacks collision handling**:
   - File: `supabase/migrations/20261014000001_men_upgrade_ecosystem.sql`, lines 424–455:
     ```sql
     INSERT INTO public.products (
         marketplace,
         external_id,
         title,
         name,
         slug,
         pillar,
         current_price,
         lowest_price_90d,
         clean_url,
         affiliate_url,
         blog_article_url,
         is_essential_checklist,
         created_at,
         updated_at
     ) VALUES (
         NULLIF(v_clean_marketplace, ''),
         NULLIF(v_clean_external_id, ''),
         v_clean_title,
         v_clean_title,
         v_slug,
         v_pillar,
         p_detected_price,
         p_detected_price,
         v_clean_url,
         v_affiliate_url,
         v_blog_url,
         FALSE,
         NOW(),
         NOW()
     )
     RETURNING * INTO v_prod;
     ```
   - Partial unique index defined on lines 51–53:
     ```sql
     CREATE UNIQUE INDEX IF NOT EXISTS uq_products_marketplace_external_id 
         ON public.products(marketplace, external_id) 
         WHERE marketplace IS NOT NULL AND external_id IS NOT NULL;
     ```
   - When two transactions execute `upsert_discovered_product` concurrently for the same uncatalogued product, both pass the `SELECT ... WHERE marketplace = ... AND external_id = ...` check. The second `INSERT` throws verbatim error: `23505 (unique_violation): duplicate key value violates unique constraint "uq_products_marketplace_external_id"`.

2. **Inconsistent Brazilian Country Code (+55) Handling**:
   - File: `supabase/migrations/20261014000001_men_upgrade_ecosystem.sql`, line 578:
     ```sql
     v_clean_phone := REGEXP_REPLACE(COALESCE(p_whatsapp, ''), '[^0-9]', '', 'g');
     ```
   - File: `tests/e2e_harness.ts`, lines 803–806:
     ```ts
     normalizePhone(phone: string): string {
       const digits = (phone || '').replace(/[^0-9]/g, '');
       return digits;
     }
     ```
   - File: `tests/tier2_boundary_corner.test.ts`, lines 26–31:
     ```ts
     // With country code (+55)
     expect(db.normalizePhone('+55 (11) 98765-4321')).toBe('5511987654321');
     // With dots and dashes
     expect(db.normalizePhone('55.96.99999-9999')).toBe('5596999999999');
     ```
   - `5596999999999` and `96999999999` are treated as different phones, creating duplicate lead rows in `public.leads`.

3. **Lead Trigger Desynchronization between `whatsapp` and `whatsapp_normalized`**:
   - File: `supabase/migrations/20261014000001_men_upgrade_ecosystem.sql`, lines 103–109:
     ```sql
     IF NEW.whatsapp IS NOT NULL THEN
         NEW.whatsapp_normalized := REGEXP_REPLACE(NEW.whatsapp, '[^0-9]', '', 'g');
     ELSIF NEW.whatsapp_normalized IS NOT NULL THEN
         NEW.whatsapp := NEW.whatsapp_normalized;
     END IF;
     ```
   - If an insert provides formatted `whatsapp` (e.g. `(96) 99999-9999`), `NEW.whatsapp` remains formatted, while `NEW.whatsapp_normalized` receives `'96999999999'`. Subsequent calls to `register_lead_and_alert` using `ON CONFLICT (whatsapp)` miss the existing formatted record and collide on `uq_leads_whatsapp_normalized`.

---

## 2. Logic Chain

1. From Observation 1, because `uq_products_marketplace_external_id` is a partial unique index (`WHERE marketplace IS NOT NULL AND external_id IS NOT NULL`), PostgreSQL requires the exact predicate in the `ON CONFLICT` clause:
   `ON CONFLICT (marketplace, external_id) WHERE marketplace IS NOT NULL AND external_id IS NOT NULL DO UPDATE ...`
2. Using speculative insertion via `ON CONFLICT (...) DO UPDATE` guarantees that concurrent inserts serialize cleanly at the row level without raising unhandled exceptions or aborting transactions.
3. Adding a surrounding `BEGIN ... EXCEPTION WHEN unique_violation THEN ... END` block provides defense-in-depth against rare collisions on `slug` (unique constraint `products_slug_key`) or title fallback lookups.
4. From Observation 2, Brazilian phone numbers have a canonical format of 10 digits (DDD + 8 landline) or 11 digits (DDD + 9 mobile). Country code `+55` adds 2 digits (total 12 or 13 digits).
5. Stripping `55` only when `LENGTH(digits) IN (12, 13)` guarantees that Area Code 55 (Santa Maria / RS, 11 digits `559XXXXXXXX`) is preserved, while numbers submitted with international prefix (`5511999998888`, `+55 (96) 99999-9999`) normalize to standard 11 digits (`11999998888`, `96999999999`).
6. From Observation 3, modifying `fn_leads_normalize_whatsapp` to assign `NEW.whatsapp := NEW.whatsapp_normalized` ensures both columns are always identical canonical digits, making `ON CONFLICT (whatsapp)` and `uq_leads_whatsapp_normalized` perfectly aligned.
7. In `register_lead_and_alert`, querying `SELECT id FROM public.leads WHERE whatsapp_normalized = v_clean_phone OR whatsapp = v_clean_phone LIMIT 1` ensures any existing lead row (even if historically formatted) is reused without unique violation.

---

## 3. Caveats

1. **Foreign Phone Numbers**: The normalization assumes Brazilian phone numbers (`+55`). If international non-Brazilian phone numbers are introduced in future milestones, an international country code routing library (e.g., Google libphonenumber) would be needed. Currently, the ecosystem is strictly bounded to Brazilian e-commerce (`.com.br`).
2. **Existing Lead Rows in Running Instances**: Any existing database records created before this fix that contain unnormalized values must be backfilled. An idempotent `UPDATE public.leads` backfill statement is included in the patch.
3. **Test Simulator Alignment**: In-memory test suite (`tests/e2e_harness.ts` and `tests/tier2_boundary_corner.test.ts`) must be updated in tandem to assert normalized 11-digit output for `+55` inputs.

---

## 4. Conclusion

The race condition in `upsert_discovered_product` is completely resolved by combining:
1. `ON CONFLICT (marketplace, external_id) WHERE marketplace IS NOT NULL AND external_id IS NOT NULL DO UPDATE ... RETURNING * INTO v_prod;`
2. `EXCEPTION WHEN unique_violation THEN ...` recovery.

Phone normalization is unified across the database and application layers by:
1. Creating `public.fn_normalize_brazil_phone(p_phone TEXT)`.
2. Normalizing inputs in both `register_lead_and_alert` and trigger `fn_leads_normalize_whatsapp`.
3. Updating the test harness `normalizePhone` method to mirror this logic.

Full production-ready SQL snippets are documented in `.agents/teamwork/m1_it2_explorer_3/remediation_plan.md`.

---

## 5. Verification Method

1. **Unit & Boundary Tests**:
   Inspect `tests/tier2_boundary_corner.test.ts` (BVA 1):
   - `expect(db.normalizePhone('5596999999999')).toBe('96999999999');`
   - `expect(db.normalizePhone('+55 (11) 98765-4321')).toBe('11987654321');`
   - `expect(db.normalizePhone('(96) 99999-9999')).toBe('96999999999');`
   - `expect(db.normalizePhone('(55) 99988-7766')).toBe('55999887766');` (DDD 55 preservation)
2. **PostgreSQL RPC Execution**:
   - Execute `SELECT public.fn_normalize_brazil_phone('+55 (96) 99999-9999');` -> returns `'96999999999'`.
   - Execute `SELECT public.fn_normalize_brazil_phone('5596999999999');` -> returns `'96999999999'`.
   - Two concurrent calls to `upsert_discovered_product('mercadolivre', 'TEST_CONCURRENCY', ...)` both return status `found = true` and the same product ID without throwing `23505`.
3. **Invalidation Conditions**:
   - If `upsert_discovered_product` raises `23505 (unique_violation)` under concurrent execution.
   - If `register_lead_and_alert('5596999999999')` creates a separate lead record from `register_lead_and_alert('96999999999')`.
