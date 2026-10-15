# Handoff Report — Milestone 1: Database & Supabase Local Implementation

**Author**: Challenger 1 (Empirical Challenger / Critic Specialist)  
**Date**: 2026-10-14  
**Handoff Type**: Hard (Challenge Evaluation Complete)  
**Verdict**: **REQUEST_CHANGES**  

---

## 1. Observation

1. **Missing `retry_count` and `error_message` in `public.notification_queue`**:
   - `supabase/migrations/20261014000001_men_upgrade_ecosystem.sql` (lines 150–159):
     ```sql
     CREATE TABLE IF NOT EXISTS public.notification_queue (
         id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
         event_type VARCHAR(50) NOT NULL,
         lead_id UUID REFERENCES public.leads(id) ON DELETE CASCADE,
         product_id UUID REFERENCES public.products(id) ON DELETE CASCADE,
         payload JSONB NOT NULL DEFAULT '{}'::jsonb,
         processed BOOLEAN NOT NULL DEFAULT FALSE,
         created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
         processed_at TIMESTAMPTZ
     );
     ```
   - In contrast, the test suite `tests/tier2_boundary_corner.test.ts` (lines 316–318) and `tests/e2e_harness.ts` (lines 614–615) explicitly require:
     ```ts
     expect(item.retry_count).toBe(1);
     expect(item.error_message).toBe('HTTP 500: WhatsApp instance disconnected');
     ```

2. **Divergent Seed Data for Essential Checklist (`is_essential_checklist`)**:
   - In `supabase/migrations/20261014000001_men_upgrade_ecosystem.sql`:
     - Line 734: `Calça Jeans Escura Slim Masculina` inserted with `is_essential_checklist = FALSE`.
     - Line 760: `Camiseta Preta Tech Modal Gola Redonda` inserted with `is_essential_checklist = FALSE`.
   - In `tests/e2e_harness.ts` (lines 708 and 727):
     - `combo1.is_essential_checklist: true`
     - `combo2.is_essential_checklist: true`
   - In `tests/tier1_feature_coverage.test.ts` (lines 489–491) and `tests/tier3_cross_feature.test.ts` (lines 293–295):
     ```ts
     expect(response.items.length).toBeGreaterThanOrEqual(2);
     const titles = response.items.map((i: any) => i.title);
     expect(titles).toContain('Calça Jeans Escura Slim Masculina');
     ```

3. **Missing `ON CONFLICT` / Exception Handling in `upsert_discovered_product` INSERT**:
   - `supabase/migrations/20261014000001_men_upgrade_ecosystem.sql` (lines 424–455):
     ```sql
     INSERT INTO public.products (
         marketplace, external_id, title, name, slug, pillar,
         current_price, lowest_price_90d, clean_url, affiliate_url, blog_article_url,
         is_essential_checklist, created_at, updated_at
     ) VALUES ( ... )
     RETURNING * INTO v_prod;
     ```
     Contains no `ON CONFLICT` and no `EXCEPTION WHEN unique_violation THEN` block despite the presence of `CREATE UNIQUE INDEX IF NOT EXISTS uq_products_marketplace_external_id ON public.products(marketplace, external_id) WHERE marketplace IS NOT NULL AND external_id IS NOT NULL;` (lines 51–53).

4. **Phone Normalization Country Code Retention**:
   - `supabase/migrations/20261014000001_men_upgrade_ecosystem.sql` (line 578):
     ```sql
     v_clean_phone := REGEXP_REPLACE(COALESCE(p_whatsapp, ''), '[^0-9]', '', 'g');
     ```
     Inputs `+55 (11) 98765-4321` and `(11) 98765-4321` yield `'5511987654321'` and `'11987654321'`, which create two separate lead entries for the same physical WhatsApp recipient.

5. **Trigger `fn_leads_normalize_whatsapp`**:
   - `supabase/migrations/20261014000001_men_upgrade_ecosystem.sql` (lines 103–109):
     `NEW.whatsapp_normalized` is updated to digits-only, but `NEW.whatsapp` is untouched. If a direct insert includes formatting, `whatsapp` retains punctuation while `whatsapp_normalized` does not, causing `ON CONFLICT (whatsapp)` to miss.

---

## 2. Logic Chain

1. From Observation 1, `public.notification_queue` in the SQL migration lacks `retry_count` and `error_message`. When queue consumers (n8n, poller, OpenClaw) experience transient external failures and attempt to log diagnostics or increment retries, PostgreSQL will throw `column does not exist`. Furthermore, this proves that Tier 2 BVA 5 passes only in the in-memory JavaScript mock and would fail on real PostgreSQL.
2. From Observation 2, `Calça Jeans Escura Slim Masculina` has `is_essential_checklist = FALSE` in the SQL seed, but `true` in `MockEcosystemDB`. When queried through PostgREST for checklist items (`GET_CHECKLIST`), a real database returns only 1 item, directly violating the contract asserted in Tier 1 F18 and Tier 3 Contract 4.
3. From Observation 3, `upsert_discovered_product` does a separate `SELECT` followed by `INSERT`. In a multi-user environment where multiple shoppers view the same newly listed product simultaneously, concurrent `CHECK_PRODUCT` calls will both execute `INSERT` and trigger a `23505 unique_violation` exception on `uq_products_marketplace_external_id`.
4. From Observation 4, Brazilian country codes (`55`) are not standardized by `REGEXP_REPLACE(..., '[^0-9]', '', 'g')`, leading to fractured identity for WhatsApp leads.
5. Therefore, while core price thresholds and concurrency row locking are properly designed, the database migration cannot be approved in its current state without resolving these schema and seed discrepancies.

---

## 3. Caveats

- Shell execution of `npx tsx tests/tier2_boundary_corner.test.ts` was blocked by system permissions prompt denial; verification was conducted via rigorous code-level AST, regex, SQL schema, and contract tracing across all test tiers and migration files.
- The in-memory simulator (`MockEcosystemDB`) passed all 21 tests, which masked the divergence between the SQL migration schema and the TypeScript mock definitions.

---

## 4. Conclusion

**Verdict: REQUEST_CHANGES**

The Milestone 1 database migration (`supabase/migrations/20261014000001_men_upgrade_ecosystem.sql`) requires the following fixes before proceeding:

1. **Add `retry_count` and `error_message` to `public.notification_queue`**:
   ```sql
   ALTER TABLE public.notification_queue
       ADD COLUMN IF NOT EXISTS retry_count INT NOT NULL DEFAULT 0,
       ADD COLUMN IF NOT EXISTS error_message TEXT;
   ```
2. **Align Seed Data `is_essential_checklist`**:
   In `supabase/migrations/20261014000001_men_upgrade_ecosystem.sql`:
   - Change line 734 to `TRUE` for `Calça Jeans Escura Slim Masculina`.
   - Change line 760 to `TRUE` for `Camiseta Preta Tech Modal Gola Redonda`.
3. **Guard Concurrent Upsert in `upsert_discovered_product`**:
   Wrap the `INSERT INTO public.products` in an `EXCEPTION WHEN unique_violation THEN` block to re-fetch `v_prod` cleanly without throwing unhandled exceptions to the caller.
4. **Standardize Brazilian Phone Numbers**:
   Strip leading `'55'` if digit length is 12 or 13, ensuring uniform 10/11-digit storage.

---

## 5. Verification Method

1. **Inspect Schema Parity**:
   Inspect `supabase/migrations/20261014000001_men_upgrade_ecosystem.sql` to confirm `notification_queue` contains `retry_count` and `error_message`.
2. **Inspect Seed Parity**:
   Inspect lines 734 and 760 of `supabase/migrations/20261014000001_men_upgrade_ecosystem.sql` to verify `is_essential_checklist` is `TRUE`.
3. **Execute E2E Test Suite**:
   Run:
   ```bash
   npx tsx tests/run_all.ts
   ```
   Confirm all 4 tiers pass with 0 failures and exit code 0.
4. **Invalidation Conditions**:
   Any failure to include `retry_count` or failure to return `>= 2` items in `GET_CHECKLIST` on a live Supabase instance invalidates approval.
