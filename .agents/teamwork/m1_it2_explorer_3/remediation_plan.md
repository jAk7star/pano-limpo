# Remediation Plan: RPC Concurrency & Brazilian Phone Normalization

**Author**: Explorer 3 (RPC Concurrency & Phone Normalization Specialist)  
**Target Milestone**: Milestone 1 Iteration 2 (Supabase Local & PostgREST RPC Layer)  
**Target Migration**: `supabase/migrations/20261014000001_men_upgrade_ecosystem.sql`  
**Test Harness**: `tests/e2e_harness.ts` & `tests/tier2_boundary_corner.test.ts`  
**Status**: PROPOSED (Ready for Implementer)

---

## 1. Problem Statement & Root Cause Analysis

### 1.1 Unhandled Concurrency & Race Condition in `upsert_discovered_product` (Challenger 1 — C3)
- **Root Cause**:
  In `supabase/migrations/20261014000001_men_upgrade_ecosystem.sql` (lines 424–455), the product creation step executes an unconditional `INSERT INTO public.products (...) VALUES (...) RETURNING * INTO v_prod;` without an `ON CONFLICT` clause and without a PL/pgSQL `EXCEPTION` block.
- **Race Condition Mechanism**:
  A partial unique index exists on `public.products`:
  ```sql
  CREATE UNIQUE INDEX IF NOT EXISTS uq_products_marketplace_external_id 
      ON public.products(marketplace, external_id) 
      WHERE marketplace IS NOT NULL AND external_id IS NOT NULL;
  ```
  When two users open a newly launched product page concurrently (e.g. extension fires `CHECK_PRODUCT` for both simultaneously):
  1. Transaction A checks `SELECT * ... WHERE marketplace = 'mercadolivre' AND external_id = 'MLB98765432'` -> not found.
  2. Transaction B checks `SELECT * ... WHERE marketplace = 'mercadolivre' AND external_id = 'MLB98765432'` -> not found.
  3. Transaction A executes `INSERT INTO public.products ...` -> succeeds.
  4. Transaction B executes `INSERT INTO public.products ...` -> crashes with PostgreSQL error:
     `23505 (unique_violation): duplicate key value violates unique constraint "uq_products_marketplace_external_id"`.
  5. PostgREST returns HTTP 500 / 409 to Client B, causing the Chrome Extension widget injection to fail silently or crash.

### 1.2 Inconsistent Country Code (`+55`) Normalization in `register_lead_and_alert` (Challenger 1 — C4)
- **Root Cause**:
  In `register_lead_and_alert` (line 578), phone sanitization only executes:
  ```sql
  v_clean_phone := REGEXP_REPLACE(COALESCE(p_whatsapp, ''), '[^0-9]', '', 'g');
  ```
  This strips punctuation but retains Brazilian international prefix `55`.
- **Data Fragmentation Mechanism**:
  - User tracks Product A entering `+55 (11) 98765-4321` -> stored as `'5511987654321'` (13 digits).
  - Later, user tracks Product B entering `(11) 98765-4321` -> stored as `'11987654321'` (11 digits).
  - Two separate lead rows are created in `public.leads` for the same physical person. User tracking intent, stylist conversation history, and alert notifications are fragmented across distinct lead IDs.

### 1.3 Trigger Inconsistency & Raw Phone Desynchronization (Challenger 1 — C5)
- **Root Cause**:
  In `fn_leads_normalize_whatsapp()` (lines 103–109):
  ```sql
  IF NEW.whatsapp IS NOT NULL THEN
      NEW.whatsapp_normalized := REGEXP_REPLACE(NEW.whatsapp, '[^0-9]', '', 'g');
  ELSIF NEW.whatsapp_normalized IS NOT NULL THEN
      NEW.whatsapp := NEW.whatsapp_normalized;
  END IF;
  ```
  `NEW.whatsapp` is NOT sanitized when `NEW.whatsapp` is provided with formatting (e.g., `(96) 99999-9999`).
  Consequently:
  - If a direct SQL insert or external integration inserts `'(96) 99999-9999'`, `NEW.whatsapp` remains formatted while `NEW.whatsapp_normalized` becomes `'96999999999'`.
  - When `register_lead_and_alert` attempts `INSERT INTO public.leads (whatsapp, ...) VALUES ('96999999999', ...) ON CONFLICT (whatsapp) DO UPDATE`, the conflict target `(whatsapp)` does not match `'(96) 99999-9999'`.
  - The INSERT attempts to write `'96999999999'` to `whatsapp_normalized`, which collides with `uq_leads_whatsapp_normalized`, crashing with `23505 (unique_violation)`.

---

## 2. Proposed Architecture & Solution Design

### 2.1 Reusable Phone Normalization Function: `fn_normalize_brazil_phone`
Create a centralized, immutable PL/pgSQL function `public.fn_normalize_brazil_phone(p_phone TEXT)`:
1. Strips all non-digit characters (`REGEXP_REPLACE(..., '[^0-9]', '', 'g')`).
2. Strips leading international zeros (`^00`).
3. Strips Brazilian country code `55` **only if** the total length is 12 or 13 digits:
   - 13 digits = `55` + 2-digit DDD + 9-digit mobile -> becomes 11 digits (`DD9XXXXXXXX`).
   - 12 digits = `55` + 2-digit DDD + 8-digit landline -> becomes 10 digits (`DDXXXXXXXX`).
   - **Crucial Edge Case Preserved**: Brazilian Area Code 55 (Santa Maria / Rio Grande do Sul). An 11-digit number like `55999887766` has length 11, so it is NOT stripped, preserving DDD 55. If provided with country code (`5555999887766`, 13 digits), the leading `55` is stripped, leaving `55999887766` (11 digits).
4. Strips leading trunk zero (`0`) if total length is 11 or 12 digits (e.g., `011999998888` -> `11999998888`).

### 2.2 Synchronized Leads Trigger: `fn_leads_normalize_whatsapp`
Update the trigger to:
1. Normalize both `NEW.whatsapp` and `NEW.whatsapp_normalized` to the canonical format via `fn_normalize_brazil_phone`.
2. Guarantee that `NEW.whatsapp` and `NEW.whatsapp_normalized` are ALWAYS identical and contain only canonical digits.
3. Eliminate any possibility of desynchronization between raw and normalized phone numbers.

### 2.3 Resilient Concurrency in `upsert_discovered_product`
1. Use PostgreSQL native speculative insertion:
   ```sql
   INSERT INTO public.products (...)
   VALUES (...)
   ON CONFLICT (marketplace, external_id) WHERE marketplace IS NOT NULL AND external_id IS NOT NULL
   DO UPDATE SET
       clean_url = COALESCE(products.clean_url, EXCLUDED.clean_url),
       current_price = COALESCE(EXCLUDED.current_price, products.current_price),
       title = COALESCE(products.title, EXCLUDED.title),
       updated_at = NOW()
   RETURNING * INTO v_prod;
   ```
2. Wrap the INSERT in a `BEGIN ... EXCEPTION WHEN unique_violation THEN ... END` block as defense-in-depth against rare collisions on `slug` or title fallback.
3. Guard price history recording to avoid duplicate price snapshots when concurrent discoveries hit the same product within the same millisecond.

### 2.4 Idempotent Lead Lookup in `register_lead_and_alert`
1. Apply `fn_normalize_brazil_phone(p_whatsapp)` upfront.
2. Query existing lead by either `whatsapp_normalized = v_clean_phone` OR `whatsapp = v_clean_phone`.
3. If found, update existing lead in place.
4. If not found, insert with `ON CONFLICT (whatsapp) DO UPDATE ...` wrapped in an `EXCEPTION WHEN unique_violation` handler for concurrent first-time lead captures.

---

## 3. Exact PL/pgSQL Replacement Patches

### Patch 1: Helper Function & Leads Trigger
Location: `supabase/migrations/20261014000001_men_upgrade_ecosystem.sql` (Lines 98–118)

```sql
-- ============================================================
-- 4.1 HELPER: fn_normalize_brazil_phone
-- Normalizes Brazilian phone numbers into canonical digits:
-- - Strips non-digits
-- - Strips international prefix 00
-- - Strips +55 country code for 12/13 digit numbers (retaining DDD 55 for 11 digits)
-- - Strips single leading 0 trunk prefix
-- ============================================================
CREATE OR REPLACE FUNCTION public.fn_normalize_brazil_phone(p_phone TEXT)
RETURNS VARCHAR(40)
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
    v_digits VARCHAR(40);
BEGIN
    -- 1. Extract only digits
    v_digits := REGEXP_REPLACE(COALESCE(p_phone, ''), '[^0-9]', '', 'g');

    -- 2. Strip leading international prefix '00'
    v_digits := REGEXP_REPLACE(v_digits, '^00', '');

    -- 3. Strip Brazilian country code '55' if length is 12 or 13 digits
    -- (13 = 55 + 2 DDD + 9 mobile; 12 = 55 + 2 DDD + 8 landline)
    -- Preserves DDD 55 numbers (11 digits: 559xxxxxxxx)
    IF LENGTH(v_digits) IN (12, 13) AND v_digits LIKE '55%' THEN
        v_digits := SUBSTRING(v_digits FROM 3);
    END IF;

    -- 4. Strip single leading zero trunk prefix (e.g. 011999998888 -> 11999998888)
    IF LENGTH(v_digits) IN (11, 12) AND v_digits LIKE '0%' THEN
        v_digits := SUBSTRING(v_digits FROM 2);
    END IF;

    RETURN v_digits;
END;
$$;

-- Lead auto-normalization trigger: guarantees both whatsapp and whatsapp_normalized are canonical digits
CREATE OR REPLACE FUNCTION public.fn_leads_normalize_whatsapp()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF NEW.whatsapp IS NOT NULL THEN
        NEW.whatsapp_normalized := public.fn_normalize_brazil_phone(NEW.whatsapp);
        NEW.whatsapp := NEW.whatsapp_normalized;
    ELSIF NEW.whatsapp_normalized IS NOT NULL THEN
        NEW.whatsapp_normalized := public.fn_normalize_brazil_phone(NEW.whatsapp_normalized);
        NEW.whatsapp := NEW.whatsapp_normalized;
    END IF;
    NEW.updated_at := NOW();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_leads_normalize_whatsapp ON public.leads;
CREATE TRIGGER trg_leads_normalize_whatsapp
    BEFORE INSERT OR UPDATE ON public.leads
    FOR EACH ROW
    EXECUTE FUNCTION public.fn_leads_normalize_whatsapp();

-- Backfill existing leads table data to canonical normalized phone
UPDATE public.leads
   SET whatsapp_normalized = public.fn_normalize_brazil_phone(COALESCE(whatsapp_normalized, whatsapp)),
       whatsapp = public.fn_normalize_brazil_phone(COALESCE(whatsapp, whatsapp_normalized))
 WHERE (whatsapp ~ '[^0-9]' OR whatsapp LIKE '55%' OR whatsapp_normalized LIKE '55%');
```

---

### Patch 2: RPC `upsert_discovered_product` (Concurrency Hardened)
Location: `supabase/migrations/20261014000001_men_upgrade_ecosystem.sql` (Lines 343–553)

```sql
-- ============================================================
-- 9. RPC: upsert_discovered_product
-- ============================================================
CREATE OR REPLACE FUNCTION public.upsert_discovered_product(
    p_marketplace TEXT,
    p_external_id TEXT,
    p_title TEXT,
    p_detected_price NUMERIC,
    p_clean_url TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_clean_marketplace VARCHAR(50);
    v_clean_external_id VARCHAR(100);
    v_clean_title TEXT;
    v_clean_url TEXT;
    v_prod public.products%ROWTYPE;
    v_pillar public.upgrade_pillar;
    v_affiliate_url TEXT;
    v_blog_url TEXT;
    v_slug TEXT;
    v_combinations JSONB;
BEGIN
    -- 1. Sanitize Inputs
    v_clean_marketplace := LOWER(TRIM(COALESCE(p_marketplace, '')));
    v_clean_external_id := TRIM(COALESCE(p_external_id, ''));
    v_clean_title := TRIM(COALESCE(p_title, ''));
    v_clean_url := TRIM(COALESCE(p_clean_url, ''));

    -- 2. Lookup existing product by marketplace + external_id
    IF v_clean_marketplace <> '' AND v_clean_external_id <> '' THEN
        SELECT * INTO v_prod
          FROM public.products
         WHERE marketplace = v_clean_marketplace
           AND external_id = v_clean_external_id
         LIMIT 1;
    END IF;

    -- Fallback lookup by title if not found by external ID
    IF v_prod.id IS NULL AND LENGTH(v_clean_title) > 4 THEN
        SELECT * INTO v_prod
          FROM public.products
         WHERE LOWER(name) = LOWER(v_clean_title)
            OR LOWER(title) = LOWER(v_clean_title)
         LIMIT 1;
    END IF;

    -- 3. Create product if not found
    IF v_prod.id IS NULL THEN
        -- Regex Pillar Inference (Portuguese keywords across 5 pillars)
        IF LOWER(v_clean_title) ~* '(perfume|colonia|colônia|fragr[aâ]ncia|eau de|edp|edt|parfum|desodorante col[oô]nia)' THEN
            v_pillar := 'fragrance';
        ELSIF LOWER(v_clean_title) ~* '(hidratante|protetor solar|serum|sérum|hialur[oô]nico|anti-idade|retinol|vitamina c|gel de limpeza|limpeza facial|pele)' THEN
            v_pillar := 'skincare_routine';
        ELSIF LOWER(v_clean_title) ~* '(barba|balm|pomada capilar|shampoo|minoxidil|cera modeladora|pente de madeira|navalha|barbeador)' THEN
            v_pillar := 'hair_beard_grooming';
        ELSIF LOWER(v_clean_title) ~* '(sapato|t[eê]nis|bota|mocassim|lofer|loafer|coturno|cinto|carteira|rel[oó]gio|meia|cal[cç]ado)' THEN
            v_pillar := 'footwear_accessories';
        ELSE
            v_pillar := 'wardrobe_basics';
        END IF;

        -- Generate Affiliate URL with network parameters
        IF v_clean_marketplace = 'amazon' THEN
            v_affiliate_url := v_clean_url || CASE WHEN v_clean_url LIKE '%?%' THEN '&' ELSE '?' END || 'tag=homemacimadamedia-20';
        ELSIF v_clean_marketplace = 'mercadolivre' THEN
            v_affiliate_url := v_clean_url || CASE WHEN v_clean_url LIKE '%?%' THEN '&' ELSE '?' END || 'matt_tool=elitebot';
        ELSE
            v_affiliate_url := v_clean_url;
        END IF;

        -- Generate Educational Blog Article URL
        v_blog_url := 'https://homemacimadamedia.com/artigos/' || v_pillar::TEXT || '-guia-essencial';

        -- Generate Safe Unique Slug
        v_slug := LOWER(REGEXP_REPLACE(v_clean_title, '[^a-zA-Z0-9]+', '-', 'g')) || '-' || SUBSTRING(MD5(RANDOM()::TEXT) FROM 1 FOR 6);

        -- Insert Product with ON CONFLICT & EXCEPTION block for concurrency race condition resilience
        BEGIN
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
            ON CONFLICT (marketplace, external_id) WHERE marketplace IS NOT NULL AND external_id IS NOT NULL
            DO UPDATE SET
                clean_url = COALESCE(products.clean_url, EXCLUDED.clean_url),
                current_price = COALESCE(EXCLUDED.current_price, products.current_price),
                title = COALESCE(products.title, EXCLUDED.title),
                updated_at = NOW()
            RETURNING * INTO v_prod;
        EXCEPTION WHEN unique_violation THEN
            SELECT * INTO v_prod
              FROM public.products
             WHERE (marketplace = v_clean_marketplace AND external_id = v_clean_external_id)
                OR (LOWER(title) = LOWER(v_clean_title) OR LOWER(name) = LOWER(v_clean_title))
             ORDER BY created_at DESC
             LIMIT 1;
        END;

        -- Record initial price history if detected price is valid and not already logged
        IF p_detected_price IS NOT NULL AND p_detected_price > 0 THEN
            IF NOT EXISTS (
                SELECT 1 FROM public.price_history
                 WHERE product_id = v_prod.id
            ) OR (v_prod.current_price IS NULL OR p_detected_price <> v_prod.current_price) THEN
                INSERT INTO public.price_history (
                    product_id,
                    price_cash,
                    price,
                    recorded_at,
                    captured_at
                ) VALUES (
                    v_prod.id,
                    p_detected_price,
                    p_detected_price,
                    NOW(),
                    NOW()
                );
            END IF;
        END IF;

    ELSE
        -- Existing product: record price change if different and valid
        IF p_detected_price IS NOT NULL AND p_detected_price > 0 AND (v_prod.current_price IS NULL OR p_detected_price <> v_prod.current_price) THEN
            INSERT INTO public.price_history (
                product_id,
                price_cash,
                price,
                recorded_at,
                captured_at
            ) VALUES (
                v_prod.id,
                p_detected_price,
                p_detected_price,
                NOW(),
                NOW()
            );

            -- Reload product after trigger updates it
            SELECT * INTO v_prod FROM public.products WHERE id = v_prod.id;
        END IF;

        -- Synchronize missing metadata
        UPDATE public.products
           SET clean_url = COALESCE(products.clean_url, NULLIF(v_clean_url, '')),
               external_id = COALESCE(products.external_id, NULLIF(v_clean_external_id, '')),
               marketplace = COALESCE(products.marketplace, NULLIF(v_clean_marketplace, '')),
               title = COALESCE(products.title, NULLIF(v_clean_title, '')),
               name = COALESCE(products.name, NULLIF(v_clean_title, '')),
               updated_at = NOW()
         WHERE id = v_prod.id;
    END IF;

    -- 4. Aggregate Style Combinations
    SELECT COALESCE(jsonb_agg(combo_row), '[]'::jsonb)
      INTO v_combinations
      FROM (
          SELECT
              sc.stylist_tip,
              jsonb_build_object(
                  'id', cp.id,
                  'title', COALESCE(cp.title, cp.name),
                  'name', cp.name,
                  'current_price', cp.current_price,
                  'lowest_price_90d', cp.lowest_price_90d,
                  'image_url', cp.image_url,
                  'clean_url', cp.clean_url,
                  'affiliate_url', cp.affiliate_url,
                  'blog_article_url', cp.blog_article_url,
                  'pillar', cp.pillar
              ) AS complement
          FROM public.style_combinations sc
          JOIN public.products cp ON cp.id = sc.complement_product_id
          WHERE sc.main_product_id = v_prod.id
      ) combo_row;

    -- 5. Return Output JSONB (providing both 'combinations' and 'style_combinations' for compatibility)
    RETURN jsonb_build_object(
        'found', TRUE,
        'product', jsonb_build_object(
            'id', v_prod.id,
            'marketplace', v_prod.marketplace,
            'external_id', v_prod.external_id,
            'title', COALESCE(v_prod.title, v_prod.name),
            'name', v_prod.name,
            'slug', v_prod.slug,
            'pillar', v_prod.pillar,
            'current_price', v_prod.current_price,
            'lowest_price_90d', v_prod.lowest_price_90d,
            'clean_url', v_prod.clean_url,
            'affiliate_url', v_prod.affiliate_url,
            'blog_article_url', v_prod.blog_article_url,
            'is_essential_checklist', v_prod.is_essential_checklist
        ),
        'combinations', v_combinations,
        'style_combinations', v_combinations
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.upsert_discovered_product(TEXT, TEXT, TEXT, NUMERIC, TEXT) TO anon, authenticated, service_role;
```

---

### Patch 3: RPC `register_lead_and_alert` (Phone Normalized & Concurrency Safe)
Location: `supabase/migrations/20261014000001_men_upgrade_ecosystem.sql` (Lines 559–673)

```sql
-- ============================================================
-- 10. RPC: register_lead_and_alert
-- ============================================================
CREATE OR REPLACE FUNCTION public.register_lead_and_alert(
    p_product_id UUID,
    p_target_price NUMERIC,
    p_whatsapp TEXT,
    p_email TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_clean_phone VARCHAR(40);
    v_lead_id UUID;
    v_track_id UUID;
    v_event_id UUID;
    v_prod public.products%ROWTYPE;
BEGIN
    -- 1. Sanitize & Normalize Phone (Brazil +55 normalization & minimum 10 digits: DDD + number)
    v_clean_phone := public.fn_normalize_brazil_phone(p_whatsapp);
    IF LENGTH(v_clean_phone) < 10 THEN
        RAISE EXCEPTION 'Número de WhatsApp inválido. Digite DDD + número (ex: 11999998888).'
            USING ERRCODE = '22023';
    END IF;

    -- 2. Validate Target Price
    IF p_target_price IS NULL OR p_target_price <= 0 THEN
        RAISE EXCEPTION 'Preço-alvo deve ser maior que zero.'
            USING ERRCODE = '22023';
    END IF;

    -- 3. Verify Product Existence
    SELECT * INTO v_prod FROM public.products WHERE id = p_product_id;
    IF v_prod.id IS NULL THEN
        RAISE EXCEPTION 'Produto não encontrado para o ID fornecido.'
            USING ERRCODE = 'P0002';
    END IF;

    -- 4. Upsert Lead (checking both whatsapp and whatsapp_normalized for existing lead)
    SELECT id INTO v_lead_id
      FROM public.leads
     WHERE whatsapp_normalized = v_clean_phone
        OR whatsapp = v_clean_phone
     LIMIT 1;

    IF v_lead_id IS NOT NULL THEN
        UPDATE public.leads
           SET whatsapp = v_clean_phone,
               whatsapp_normalized = v_clean_phone,
               email = COALESCE(NULLIF(TRIM(p_email), ''), leads.email),
               focus_pillar = COALESCE(leads.focus_pillar, v_prod.pillar),
               updated_at = NOW()
         WHERE id = v_lead_id;
    ELSE
        BEGIN
            INSERT INTO public.leads (whatsapp, whatsapp_normalized, email, focus_pillar, updated_at)
            VALUES (v_clean_phone, v_clean_phone, NULLIF(TRIM(p_email), ''), v_prod.pillar, NOW())
            ON CONFLICT (whatsapp) DO UPDATE
            SET whatsapp_normalized = EXCLUDED.whatsapp_normalized,
                email = COALESCE(NULLIF(TRIM(EXCLUDED.email), ''), leads.email),
                focus_pillar = COALESCE(leads.focus_pillar, EXCLUDED.focus_pillar),
                updated_at = NOW()
            RETURNING id INTO v_lead_id;
        EXCEPTION WHEN unique_violation THEN
            SELECT id INTO v_lead_id
              FROM public.leads
             WHERE whatsapp_normalized = v_clean_phone
                OR whatsapp = v_clean_phone
             LIMIT 1;
        END;
    END IF;

    -- 5. Upsert User Tracked Item
    INSERT INTO public.user_tracked_items (
        lead_id,
        product_id,
        target_price,
        is_active,
        funnel_status,
        updated_at
    ) VALUES (
        v_lead_id,
        p_product_id,
        p_target_price,
        TRUE,
        'researching',
        NOW()
    )
    ON CONFLICT (lead_id, product_id) DO UPDATE
    SET target_price = EXCLUDED.target_price,
        is_active = TRUE,
        updated_at = NOW()
    RETURNING id INTO v_track_id;

    -- 6. Enqueue WARMUP_NEW_LEAD event
    INSERT INTO public.notification_queue (
        event_type,
        lead_id,
        product_id,
        payload,
        processed
    ) VALUES (
        'WARMUP_NEW_LEAD',
        v_lead_id,
        p_product_id,
        jsonb_build_object(
            'event', 'WARMUP_NEW_LEAD',
            'event_type', 'WARMUP_NEW_LEAD',
            'lead_id', v_lead_id,
            'phone', v_clean_phone,
            'whatsapp', v_clean_phone,
            'whatsapp_normalized', v_clean_phone,
            'email', NULLIF(TRIM(p_email), ''),
            'product_id', p_product_id,
            'target_price', p_target_price,
            'product_title', COALESCE(v_prod.title, v_prod.name),
            'title', COALESCE(v_prod.title, v_prod.name),
            'current_price', v_prod.current_price,
            'lowest_price_90d', v_prod.lowest_price_90d,
            'clean_url', v_prod.clean_url,
            'affiliate_url', v_prod.affiliate_url,
            'blog_article_url', v_prod.blog_article_url,
            'pillar', v_prod.pillar
        ),
        FALSE
    )
    RETURNING id INTO v_event_id;

    RETURN jsonb_build_object(
        'success', TRUE,
        'lead_id', v_lead_id,
        'tracked_item_id', v_track_id,
        'event_id', v_event_id
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.register_lead_and_alert(UUID, NUMERIC, TEXT, TEXT) TO anon, authenticated, service_role;
```

---

## 4. Test Harness (`tests/e2e_harness.ts`) Alignment

To ensure cross-tier test fidelity between simulator and PostgreSQL:

```ts
  /**
   * Clean and normalize Brazilian phone number
   */
  normalizePhone(phone: string): string {
    let digits = (phone || '').replace(/[^0-9]/g, '');
    // Strip leading international prefix 00
    digits = digits.replace(/^00/, '');
    // Strip Brazil country code 55 if 12 or 13 digits
    if ((digits.length === 12 || digits.length === 13) && digits.startsWith('55')) {
      digits = digits.slice(2);
    }
    // Strip single leading zero trunk prefix if 11 or 12 digits
    if ((digits.length === 11 || digits.length === 12) && digits.startsWith('0')) {
      digits = digits.slice(1);
    }
    return digits;
  }
```

In `tests/tier2_boundary_corner.test.ts`:
Update BVA 1 expectations to reflect +55 normalization:
```ts
    // With country code (+55) -> normalizes to 11 digits
    expect(db.normalizePhone('+55 (11) 98765-4321')).toBe('11987654321');

    // With dots and dashes -> normalizes to 11 digits
    expect(db.normalizePhone('55.96.99999-9999')).toBe('96999999999');

    // Both with +55 and local representation match the same phone
    expect(db.normalizePhone('5596999999999')).toBe(db.normalizePhone('(96) 99999-9999'));
```
And add an idempotency test for repeat lead registration with `+55` vs local phone number confirming both map to the same `lead_id`.

---

## 5. Verification Matrix

| Verification Item | Expected Behavior | Verification Command / Check |
|---|---|---|
| Concurrent `upsert_discovered_product` | 0 crashes on duplicate `(marketplace, external_id)` | `npm test` + concurrent SQL stress test |
| Single-quote / mask phone input `(96) 99999-9999` | Stored as `96999999999` in both columns | `SELECT whatsapp, whatsapp_normalized FROM public.leads` |
| Country-code phone input `+55 (11) 98765-4321` | Normalized to `11987654321` | `SELECT public.fn_normalize_brazil_phone('+55 (11) 98765-4321')` -> `'11987654321'` |
| DDD 55 phone input `(55) 99988-7766` | Retained as `55999887766` (not corrupted) | `SELECT public.fn_normalize_brazil_phone('(55) 99988-7766')` -> `'55999887766'` |
| Cross-capture lead identity | Tracking item A with `+55...` and item B with local number link to same `lead_id` | `SELECT COUNT(*) FROM public.leads WHERE whatsapp = '96999999999'` = 1 |
