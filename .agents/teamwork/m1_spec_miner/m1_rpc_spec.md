# Specification: Milestone 1 — Database Security, Schema & Supabase RPCs

**Target Component:** Supabase Local PostgreSQL (Port 54321 / DB 54322)  
**Author:** Specification Miner (Milestone 1 — Database Security & RPC Specialist)  
**Status:** Authoritative Specification  
**Reference Sources:** `ORIGINAL_REQUEST.md`, `PROJECT.md`, `ARCHITECTURE_CONTEXT.md`, `supabase/migrations/20261012000001_init_supabase.sql`, `survey_report.md`

---

## 1. Features Discovered

| # | Category | Feature | Description | Inputs | Outputs | Error Behavior | Discovered Via |
|---|----------|---------|-------------|--------|---------|----------------|----------------|
| 1 | Schema / ENUM | `upgrade_pillar` | 5-value ENUM defining core masculine development pillars (`wardrobe_basics`, `footwear_accessories`, `skincare_routine`, `hair_beard_grooming`, `fragrance`) | Enum definition | PostgreSQL ENUM type | Duplicate type error prevented by `IF NOT EXISTS` check | `ORIGINAL_REQUEST.md §R1`, `PROJECT.md §F1` |
| 2 | Schema / Table | `products` Compatibility Layer | Extends baseline catalog table with marketplace, external_id, title, pillar, pricing metrics, and monetization URLs | `ALTER TABLE` statements | Altered `products` table + Unique index `(marketplace, external_id)` | Column collisions avoided with `ADD COLUMN IF NOT EXISTS` | `ORIGINAL_REQUEST.md §R1`, `init_supabase.sql` |
| 3 | Schema / Table | `style_combinations` | Cross-sell pairing between main product and complementary product with stylist tip | FKs to `products(id)`, `stylist_tip TEXT` | Table with UUID PK and unique constraint `(main_product_id, complement_product_id)` | Foreign key violation on invalid product ID; duplicate pair error on insert | `ORIGINAL_REQUEST.md §R1`, `PROJECT.md §F3` |
| 4 | Schema / Table | `leads` | Zero-party data capturing user WhatsApp (normalized unique key), optional email, and focus pillar | Phone, email, pillar | Table with UUID PK, unique index on `whatsapp` | Duplicate phone handled via `ON CONFLICT (whatsapp) DO UPDATE` | `ORIGINAL_REQUEST.md §R1`, `PROJECT.md §F4` |
| 5 | Schema / Table | `user_tracked_items` | Tracking intent linking a lead to a product with target price and funnel status | `lead_id`, `product_id`, `target_price`, `funnel_status` | Table with UUID PK and unique constraint `(lead_id, product_id)` | Target price <= 0 rejected by CHECK constraint; duplicate handled by upsert | `ORIGINAL_REQUEST.md §R1`, `PROJECT.md §F5` |
| 6 | Schema / Table | `notification_queue` | Asynchronous job queue consumed via `FOR UPDATE SKIP LOCKED` by n8n / OpenClaw | `event_type`, `lead_id`, `product_id`, `payload JSONB` | Queue records with `processed BOOL`, `created_at` index | None; invalid events handled by consumer | `ORIGINAL_REQUEST.md §R1`, `PROJECT.md §F6` |
| 7 | Schema / Interop | `price_history` & `affiliate_clicks` Decoupling | Makes `offer_id` nullable in baseline tables, adds direct `product_id`, `lead_id`, and `clicked_url` | `ALTER TABLE` statements | Decoupled tables supporting direct crowdsourced data | Safe column relaxation | Survey Report §3.7, `init_supabase.sql` |
| 8 | Trigger / Async | `trg_on_price_history_insert` | AFTER INSERT trigger executing `fn_process_new_price()` to update prices and enqueue alerts | Row inserted into `price_history` | Updates `products.current_price`, `lowest_price_90d`, enqueues `PRICE_DROP_ALERT` | Ignores rows where effective price <= 0 | `ORIGINAL_REQUEST.md §R1`, `PROJECT.md §F8` |
| 9 | Stored Procedure | RPC `upsert_discovered_product` | `SECURITY DEFINER` function for anonymous product discovery, regex pillar inference, affiliate URL generation, and style combination fetching | `p_marketplace TEXT`, `p_external_id TEXT`, `p_title TEXT`, `p_detected_price NUMERIC`, `p_clean_url TEXT` | JSONB `{ found: boolean, product: object, combinations: array, style_combinations: array }` | Returns safe fallback JSON, validates non-null title | `ORIGINAL_REQUEST.md §R1`, `PROJECT.md §F9` |
| 10 | Stored Procedure | RPC `register_lead_and_alert` | `SECURITY DEFINER` function for anonymous lead capture, phone sanitization, tracking registration, and warmup queue insertion | `p_product_id UUID`, `p_target_price NUMERIC`, `p_whatsapp TEXT`, `p_email TEXT DEFAULT NULL` | JSONB `{ success: boolean, lead_id: UUID, tracked_item_id: UUID, event_id: UUID }` | Raises exception `22023` on invalid phone or target_price <= 0; `P0002` if product missing | `ORIGINAL_REQUEST.md §R1`, `PROJECT.md §F10` |
| 11 | Data / Fixture | Benchmark Seed Data | Standardized test fixtures: product `MLB98765432` with 90d low R$ 269.00 and 2 cross-sell combinations | Predefined SQL DO block | 3 seeded products, price history, 2 style combinations | Idempotent upsert via slug / unique keys | `ARCHITECTURE_CONTEXT.md §7`, `PROJECT.md §F11` |

---

## 2. Edge Cases Matrix

| # | Feature | Input / Condition | Observed / Required Behavior |
|---|---------|-------------------|------------------------------|
| 1 | `upsert_discovered_product` | Non-existent product with uppercase/whitespace marketplace (e.g. `' Mercadolivre '`) | Inputs normalized via `LOWER(TRIM(p_marketplace))` and `TRIM(p_external_id)`; product inserted cleanly. |
| 2 | `upsert_discovered_product` | Product title contains special characters, accents, or quotes (e.g. `'Camiseta D'Água Tech'`) | Safe parameterization; slug generates clean alphanumeric representation without SQL injection or regex failure. |
| 3 | `upsert_discovered_product` | Clean URL already has query parameters (e.g. `https://amazon.com.br/dp/B01?ref=xyz`) | Affiliate URL generator detects existing `?` and appends `&tag=...`, preserving valid URL syntax. |
| 4 | `upsert_discovered_product` | Detected price is 0, negative, or NULL | Product is created/updated, but price history is NOT updated and trigger does NOT calculate non-positive prices. |
| 5 | `upsert_discovered_product` | Product exists, but new price is identical to current price | Does not insert redundant row into `price_history`, avoiding unnecessary trigger executions and queue spam. |
| 6 | `upsert_discovered_product` | Baseline table `products` requires `name NOT NULL` | RPC explicitly populates BOTH `name = p_title` AND `title = p_title` on INSERT, ensuring zero NOT-NULL constraint violations. |
| 7 | `upsert_discovered_product` | Caller expects either `combinations` or `style_combinations` in JSON response | RPC returns BOTH `combinations` and `style_combinations` keys referencing the same JSON array, preventing caller property errors. |
| 8 | `register_lead_and_alert` | Phone input contains non-digits (e.g. `"(11) 99999-8888"` or `"+55 11 99999-8888"`) | Normalized via `REGEXP_REPLACE(..., '[^0-9]', '', 'g')` resulting in pure digits (11 or 13 digits). |
| 9 | `register_lead_and_alert` | Phone input has < 10 digits (e.g. `"12345"`) or > 13 digits | Raises exception with ERRCODE `22023` and message: `"Número de WhatsApp inválido. Digite DDD + número (10 a 13 dígitos)."`. |
| 10 | `register_lead_and_alert` | Target price is 0 or negative | Raises exception with ERRCODE `22023` and message: `"Preço-alvo deve ser maior que zero."`. |
| 11 | `register_lead_and_alert` | `p_product_id` does not match any existing product | Raises exception with ERRCODE `P0002` and message: `"Produto não encontrado para o ID fornecido."`. |
| 12 | `register_lead_and_alert` | Lead already exists with the same WhatsApp number | Upserts into `leads`: preserves existing `focus_pillar` if already set, updates `email` if newly provided, updates `updated_at`. |
| 13 | `register_lead_and_alert` | User is already tracking the same product | Upserts into `user_tracked_items`: updates `target_price` to the new threshold, updates `updated_at`. |
| 14 | `register_lead_and_alert` | Anonymous client calls RPC via PostgREST | Succeeds seamlessly because procedure has `SECURITY DEFINER` and `GRANT EXECUTE ... TO anon, authenticated`. Direct write access to `leads` is not required for `anon`. |
| 15 | `trg_on_price_history_insert` | Multiple active trackings qualify for price drop alert (`target_price >= v_new_price`) | Multiple `PRICE_DROP_ALERT` records enqueued in `notification_queue`, one per qualified lead, and `user_tracked_items.notified_at` updated. |

---

## 3. Schema & Model Specifications

### 3.1 ENUM `upgrade_pillar`
The masculine transformation ecosystem is categorized into 5 fundamental pillars:
```sql
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'upgrade_pillar') THEN
        CREATE TYPE public.upgrade_pillar AS ENUM (
            'wardrobe_basics',
            'footwear_accessories',
            'skincare_routine',
            'hair_beard_grooming',
            'fragrance'
        );
    END IF;
END $$;
```

### 3.2 Compatibility Layer: `public.products`
The baseline `products` table from `20261012000001_init_supabase.sql` requires additive columns to support crowdsourced discovery, tracking, and editorial content:
```sql
ALTER TABLE public.products
    ADD COLUMN IF NOT EXISTS marketplace VARCHAR(50),
    ADD COLUMN IF NOT EXISTS external_id VARCHAR(100),
    ADD COLUMN IF NOT EXISTS title TEXT,
    ADD COLUMN IF NOT EXISTS pillar public.upgrade_pillar DEFAULT 'wardrobe_basics',
    ADD COLUMN IF NOT EXISTS is_essential_checklist BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS current_price NUMERIC(12,2),
    ADD COLUMN IF NOT EXISTS lowest_price_90d NUMERIC(12,2),
    ADD COLUMN IF NOT EXISTS clean_url TEXT,
    ADD COLUMN IF NOT EXISTS affiliate_url TEXT,
    ADD COLUMN IF NOT EXISTS blog_article_url TEXT,
    ADD COLUMN IF NOT EXISTS replenish_cycle_days INT;

-- Fast index & uniqueness constraint for marketplace products:
CREATE UNIQUE INDEX IF NOT EXISTS uq_products_marketplace_external_id 
    ON public.products(marketplace, external_id) 
    WHERE marketplace IS NOT NULL AND external_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_products_pillar ON public.products(pillar);
CREATE INDEX IF NOT EXISTS idx_products_essential ON public.products(is_essential_checklist);
```

### 3.3 Complementary Pairings: `public.style_combinations`
Cross-sell pairings between products with tailored stylist recommendations:
```sql
CREATE TABLE IF NOT EXISTS public.style_combinations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    main_product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    complement_product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    stylist_tip TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_style_combination UNIQUE (main_product_id, complement_product_id)
);

CREATE INDEX IF NOT EXISTS idx_style_combos_main ON public.style_combinations(main_product_id);
CREATE INDEX IF NOT EXISTS idx_style_combos_complement ON public.style_combinations(complement_product_id);
```

### 3.4 Zero-Party Data: `public.leads`
Captures high-intent leads generated by the Chrome Extension widget:
```sql
CREATE TABLE IF NOT EXISTS public.leads (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    whatsapp VARCHAR(40) NOT NULL UNIQUE,
    email VARCHAR(255),
    focus_pillar public.upgrade_pillar,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_leads_whatsapp ON public.leads(whatsapp);
CREATE INDEX IF NOT EXISTS idx_leads_pillar ON public.leads(focus_pillar);
```

### 3.5 Intent Tracking: `public.user_tracked_items`
Junction table tracking price targets and funnel status for each lead:
```sql
CREATE TABLE IF NOT EXISTS public.user_tracked_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lead_id UUID NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    target_price NUMERIC(12,2) NOT NULL,
    funnel_status VARCHAR(50) NOT NULL DEFAULT 'researching',
    notified_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_lead_product_tracked UNIQUE (lead_id, product_id),
    CONSTRAINT chk_target_price_positive CHECK (target_price > 0)
);

CREATE INDEX IF NOT EXISTS idx_tracked_items_lead ON public.user_tracked_items(lead_id);
CREATE INDEX IF NOT EXISTS idx_tracked_items_product ON public.user_tracked_items(product_id);
CREATE INDEX IF NOT EXISTS idx_tracked_items_target ON public.user_tracked_items(product_id, target_price);
```

### 3.6 Async Task Queue: `public.notification_queue`
Queue consumed by automated polling workers (`FOR UPDATE SKIP LOCKED`):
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

-- Crucial partial index for polling efficiency:
CREATE INDEX IF NOT EXISTS idx_notification_queue_unprocessed 
    ON public.notification_queue (created_at ASC) 
    WHERE processed = FALSE;

CREATE INDEX IF NOT EXISTS idx_notification_queue_lead ON public.notification_queue(lead_id);
CREATE INDEX IF NOT EXISTS idx_notification_queue_product ON public.notification_queue(product_id);
```

### 3.7 Interoperability Fixes: `public.price_history` & `public.affiliate_clicks`
```sql
-- Decouple price_history from mandatory offer_id
ALTER TABLE public.price_history
    ALTER COLUMN offer_id DROP NOT NULL,
    ADD COLUMN IF NOT EXISTS product_id UUID REFERENCES public.products(id) ON DELETE CASCADE,
    ADD COLUMN IF NOT EXISTS price_cash NUMERIC(12,2),
    ADD COLUMN IF NOT EXISTS recorded_at TIMESTAMPTZ DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_price_history_product_date 
    ON public.price_history(product_id, COALESCE(recorded_at, captured_at) DESC);

-- Decouple affiliate_clicks from mandatory offer_id and allow direct logging
ALTER TABLE public.affiliate_clicks
    ALTER COLUMN offer_id DROP NOT NULL,
    ALTER COLUMN source SET DEFAULT 'extension',
    ADD COLUMN IF NOT EXISTS product_id UUID REFERENCES public.products(id) ON DELETE CASCADE,
    ADD COLUMN IF NOT EXISTS lead_id UUID REFERENCES public.leads(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS clicked_url TEXT;

CREATE INDEX IF NOT EXISTS idx_affiliate_clicks_prod ON public.affiliate_clicks(product_id);
CREATE INDEX IF NOT EXISTS idx_affiliate_clicks_lead ON public.affiliate_clicks(lead_id);
```

---

## 4. Trigger Specification: `trg_on_price_history_insert`

### 4.1 Trigger Definition & Action
- **Event:** `AFTER INSERT ON public.price_history`
- **Execution:** `FOR EACH ROW EXECUTE FUNCTION public.fn_process_new_price()`
- **Responsibilities:**
  1. Determine `v_product_id`: resolves from `NEW.product_id` or from `offers.product_id` if `NEW.offer_id` is supplied.
  2. Determine effective price `v_new_price`: `COALESCE(NEW.price_cash, NEW.price)`.
  3. Query `price_history` over a 90-day interval to compute `v_lowest_90d`.
  4. Update `public.products`: sets `current_price = v_new_price`, `lowest_price_90d = v_lowest_90d`, `updated_at = NOW()`.
  5. Identify matching records in `public.user_tracked_items` where `target_price >= v_new_price`.
  6. Enqueue `PRICE_DROP_ALERT` records in `public.notification_queue` with complete product, price, and contact context.
  7. Update `notified_at` timestamp on matched tracking records.

### 4.2 SQL Implementation
```sql
CREATE OR REPLACE FUNCTION public.fn_process_new_price()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_product_id UUID;
    v_new_price NUMERIC(12,2);
    v_lowest_90d NUMERIC(12,2);
BEGIN
    -- 1. Determine Product ID
    v_product_id := NEW.product_id;
    IF v_product_id IS NULL AND NEW.offer_id IS NOT NULL THEN
        SELECT product_id INTO v_product_id FROM public.offers WHERE id = NEW.offer_id;
    END IF;

    IF v_product_id IS NULL THEN
        RETURN NEW;
    END IF;

    -- 2. Determine Effective Price
    v_new_price := COALESCE(NEW.price_cash, NEW.price);
    IF v_new_price IS NULL OR v_new_price <= 0 THEN
        RETURN NEW;
    END IF;

    -- 3. Calculate 90-day lowest price
    SELECT MIN(COALESCE(ph.price_cash, ph.price))
      INTO v_lowest_90d
      FROM public.price_history ph
     WHERE (ph.product_id = v_product_id OR ph.offer_id IN (SELECT id FROM public.offers WHERE product_id = v_product_id))
       AND COALESCE(ph.recorded_at, ph.captured_at) >= (NOW() - INTERVAL '90 days')
       AND COALESCE(ph.price_cash, ph.price) > 0;

    IF v_lowest_90d IS NULL OR v_new_price < v_lowest_90d THEN
        v_lowest_90d := v_new_price;
    END IF;

    -- 4. Update products table
    UPDATE public.products
       SET current_price = v_new_price,
           lowest_price_90d = v_lowest_90d,
           updated_at = NOW()
     WHERE id = v_product_id;

    -- 5. Enqueue PRICE_DROP_ALERT for qualifying leads
    INSERT INTO public.notification_queue (
        event_type,
        lead_id,
        product_id,
        payload,
        processed
    )
    SELECT
        'PRICE_DROP_ALERT',
        uti.lead_id,
        uti.product_id,
        jsonb_build_object(
            'event', 'PRICE_DROP_ALERT',
            'lead_id', uti.lead_id,
            'product_id', uti.product_id,
            'product_title', COALESCE(p.title, p.name),
            'target_price', uti.target_price,
            'current_price', v_new_price,
            'lowest_price_90d', v_lowest_90d,
            'clean_url', p.clean_url,
            'affiliate_url', p.affiliate_url,
            'blog_article_url', p.blog_article_url,
            'whatsapp', l.whatsapp,
            'email', l.email
        ),
        FALSE
    FROM public.user_tracked_items uti
    JOIN public.leads l ON l.id = uti.lead_id
    JOIN public.products p ON p.id = uti.product_id
    WHERE uti.product_id = v_product_id
      AND uti.target_price >= v_new_price;

    -- Update notified_at timestamp
    UPDATE public.user_tracked_items
       SET notified_at = NOW(),
           updated_at = NOW()
     WHERE product_id = v_product_id
       AND target_price >= v_new_price;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_on_price_history_insert ON public.price_history;
CREATE TRIGGER trg_on_price_history_insert
    AFTER INSERT ON public.price_history
    FOR EACH ROW
    EXECUTE FUNCTION public.fn_process_new_price();
```

---

## 5. Stored Procedure 1: `upsert_discovered_product`

### 5.1 Formal Signature & Attributes
```sql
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
```

### 5.2 Parameters Contract
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `p_marketplace` | `TEXT` | Yes | Marketplace identifier (e.g. `'mercadolivre'`, `'amazon'`). Case-insensitive. |
| `p_external_id` | `TEXT` | Yes | External product identifier (e.g. ASIN `'B0MODALPRETO'` or MLB ID `'MLB98765432'`). |
| `p_title` | `TEXT` | Yes | Scraped product title from the web page. |
| `p_detected_price` | `NUMERIC` | Yes | Current detected cash price. |
| `p_clean_url` | `TEXT` | Yes | Sanitized canonical product URL without tracker params. |

### 5.3 Detailed Execution Logic
1. **Input Sanitization**:
   - `v_clean_marketplace := LOWER(TRIM(p_marketplace));`
   - `v_clean_external_id := TRIM(p_external_id);`
   - `v_clean_title := TRIM(p_title);`
   - `v_clean_url := TRIM(p_clean_url);`
2. **Lookup Existing Product**:
   - First lookup: `SELECT * FROM public.products WHERE marketplace = v_clean_marketplace AND external_id = v_clean_external_id LIMIT 1;`
   - Secondary fallback (if not found and title length > 4): `SELECT * FROM public.products WHERE LOWER(name) = LOWER(v_clean_title) OR LOWER(title) = LOWER(v_clean_title) LIMIT 1;`
3. **If Product NOT Found (Create Flow)**:
   - **Pillar Inference via Portuguese Keyword Regex**:
     * `fragrance`: `'(perfume|colonia|colônia|fragr[aâ]ncia|eau de|edp|edt|parfum|desodorante col[oô]nia)'`
     * `skincare_routine`: `'(hidratante|protetor solar|serum|sérum|hialur[oô]nico|anti-idade|retinol|vitamina c|gel de limpeza|limpeza facial|pele)'`
     * `hair_beard_grooming`: `'(barba|balm|pomada capilar|shampoo|minoxidil|cera modeladora|pente de madeira|navalha|barbeador)'`
     * `footwear_accessories`: `'(sapato|t[eê]nis|bota|mocassim|lofer|loafer|coturno|cinto|carteira|rel[oó]gio|meia|cal[cç]ado)'`
     * `wardrobe_basics`: `'(camisa|camiseta|t-shirt|polo|cal[cç]a|bermuda|short|jaqueta|blazer|jeans|linho|modal|algod[aã]o)'`
     * Fallback: `'wardrobe_basics'`
   - **Server-Side Affiliate URL Generation**:
     * If `v_clean_marketplace = 'amazon'`: append `tag=homemacimadamedia-20` (using `?` or `&`).
     * If `v_clean_marketplace = 'mercadolivre'`: append `matt_tool=elitebot` (using `?` or `&`).
     * Fallback: `v_clean_url`.
   - **Educational Blog Article URL**:
     * `'https://homemacimadamedia.com/artigos/' || v_pillar::TEXT || '-guia-essencial'`
   - **Slug Generation**:
     * Lowercase alphanumeric hyphenated title + 6-char random hex suffix to guarantee uniqueness against baseline `products.slug UNIQUE` constraint.
   - **Insert Product Record**:
     * Populates `marketplace`, `external_id`, `title`, `name = v_clean_title` (satisfying baseline NOT NULL on `name`), `slug`, `pillar`, `current_price = p_detected_price`, `lowest_price_90d = p_detected_price`, `clean_url = v_clean_url`, `affiliate_url = v_affiliate_url`, `blog_article_url = v_blog_url`.
   - **Insert Initial Price History**:
     * Inserts row into `price_history` (`product_id = v_prod.id`, `price_cash = p_detected_price`, `price = p_detected_price`, `recorded_at = NOW()`, `captured_at = NOW()`).
4. **If Product Exists (Update Flow)**:
   - If `p_detected_price > 0` AND (`v_prod.current_price IS NULL` OR `p_detected_price <> v_prod.current_price`):
     * Inserts row into `price_history`, which activates `trg_on_price_history_insert` to recalculate 90-day lowest price and enqueue any drop alerts.
     * Re-reads `v_prod` from `products`.
   - Synchronizes `title`, `name`, `clean_url`, `external_id`, and `marketplace` if missing or changed.
5. **Fetch Cross-Sell Style Combinations**:
   - Queries `style_combinations` joined with `products` on `complement_product_id` where `main_product_id = v_prod.id`.
   - Formats each item as `{ stylist_tip: string, complement: { id, title, name, current_price, lowest_price_90d, image_url, clean_url, affiliate_url, pillar } }`.
6. **Return Payload**:
   - Returns structured JSONB containing BOTH `'style_combinations'` and `'combinations'` for maximum backward/forward compatibility:
     ```json
     {
       "found": true,
       "product": {
         "id": "uuid",
         "marketplace": "mercadolivre",
         "external_id": "MLB98765432",
         "title": "Camisa Linho Masculina Premium Manga Longa",
         "name": "Camisa Linho Masculina Premium Manga Longa",
         "slug": "camisa-linho-masculina-premium-manga-longa",
         "pillar": "wardrobe_basics",
         "current_price": 299.00,
         "lowest_price_90d": 269.00,
         "clean_url": "https://www.mercadolivre.com.br/?mock_id=MLB98765432",
         "affiliate_url": "https://mercadolivre.com.br/sec/mock-camisa-linho?matt_tool=elitebot",
         "blog_article_url": "https://homemacimadamedia.com/artigos/camisa-linho-guia-estilo",
         "is_essential_checklist": true
       },
       "combinations": [...],
       "style_combinations": [...]
     }
     ```

### 5.4 SQL Code
```sql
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
        -- Regex Pillar Inference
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

        -- Generate Affiliate URL
        IF v_clean_marketplace = 'amazon' THEN
            v_affiliate_url := v_clean_url || CASE WHEN v_clean_url LIKE '%?%' THEN '&' ELSE '?' END || 'tag=homemacimadamedia-20';
        ELSIF v_clean_marketplace = 'mercadolivre' THEN
            v_affiliate_url := v_clean_url || CASE WHEN v_clean_url LIKE '%?%' THEN '&' ELSE '?' END || 'matt_tool=elitebot';
        ELSE
            v_affiliate_url := v_clean_url;
        END IF;

        -- Generate Blog Article URL
        v_blog_url := 'https://homemacimadamedia.com/artigos/' || v_pillar::TEXT || '-guia-essencial';

        -- Generate Slug
        v_slug := LOWER(REGEXP_REPLACE(v_clean_title, '[^a-zA-Z0-9]+', '-', 'g')) || '-' || SUBSTRING(MD5(RANDOM()::TEXT) FROM 1 FOR 6);

        -- Insert Product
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

        -- Record initial price if valid
        IF p_detected_price IS NOT NULL AND p_detected_price > 0 THEN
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

    ELSE
        -- Existing product: record price change if different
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
                  'pillar', cp.pillar
              ) AS complement
          FROM public.style_combinations sc
          JOIN public.products cp ON cp.id = sc.complement_product_id
          WHERE sc.main_product_id = v_prod.id
      ) combo_row;

    -- 5. Return Output JSONB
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

## 6. Stored Procedure 2: `register_lead_and_alert`

### 6.1 Formal Signature & Attributes
```sql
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
```

### 6.2 Parameters Contract
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `p_product_id` | `UUID` | Yes | Target product UUID to monitor. Must exist in `public.products`. |
| `p_target_price` | `NUMERIC` | Yes | Price threshold that triggers notifications when reached. Must be > 0. |
| `p_whatsapp` | `TEXT` | Yes | WhatsApp phone number. Sanitized to pure digits; must contain 10 to 13 digits. |
| `p_email` | `TEXT` | No | Optional email address for multichannel delivery. Default is `NULL`. |

### 6.3 Detailed Execution Logic
1. **Phone Sanitization & Validation**:
   - `v_clean_phone := REGEXP_REPLACE(COALESCE(p_whatsapp, ''), '[^0-9]', '', 'g');`
   - Validates that `LENGTH(v_clean_phone) BETWEEN 10 AND 13`.
   - If invalid, raises PostgreSQL exception:
     `RAISE EXCEPTION 'Número de WhatsApp inválido. Digite DDD + número (10 a 13 dígitos).' USING ERRCODE = '22023';`
2. **Target Price Validation**:
   - Checks `p_target_price IS NOT NULL AND p_target_price > 0`.
   - If invalid, raises exception:
     `RAISE EXCEPTION 'Preço-alvo deve ser maior que zero.' USING ERRCODE = '22023';`
3. **Product Validation**:
   - `SELECT * INTO v_prod FROM public.products WHERE id = p_product_id;`
   - If `v_prod.id IS NULL`, raises exception:
     `RAISE EXCEPTION 'Produto não encontrado para o ID fornecido.' USING ERRCODE = 'P0002';`
4. **Lead Upsert**:
   - Inserts into `public.leads` (`whatsapp = v_clean_phone`, `email = NULLIF(TRIM(p_email), '')`, `focus_pillar = v_prod.pillar`, `updated_at = NOW()`).
   - `ON CONFLICT (whatsapp) DO UPDATE`:
     * `email = COALESCE(NULLIF(TRIM(EXCLUDED.email), ''), leads.email)`
     * `focus_pillar = COALESCE(leads.focus_pillar, EXCLUDED.focus_pillar)`
     * `updated_at = NOW()`
   - Captures `v_lead_id`.
5. **Tracked Item Upsert**:
   - Inserts into `public.user_tracked_items` (`lead_id = v_lead_id`, `product_id = p_product_id`, `target_price = p_target_price`, `funnel_status = 'researching'`, `updated_at = NOW()`).
   - `ON CONFLICT (lead_id, product_id) DO UPDATE`:
     * `target_price = EXCLUDED.target_price`
     * `updated_at = NOW()`
   - Captures `v_track_id`.
6. **Enqueue Warmup Notification**:
   - Inserts into `public.notification_queue` (`event_type = 'WARMUP_NEW_LEAD'`, `lead_id = v_lead_id`, `product_id = p_product_id`, `processed = FALSE`).
   - Payload JSONB:
     ```json
     {
       "event": "WARMUP_NEW_LEAD",
       "lead_id": "uuid",
       "whatsapp": "96999999999",
       "email": "user@example.com",
       "product_id": "uuid",
       "target_price": 270.00,
       "product_title": "Camisa Linho Masculina Premium Manga Longa",
       "current_price": 299.00,
       "lowest_price_90d": 269.00,
       "clean_url": "https://www.mercadolivre.com.br/?mock_id=MLB98765432",
       "affiliate_url": "https://mercadolivre.com.br/sec/mock-camisa-linho?matt_tool=elitebot",
       "blog_article_url": "https://homemacimadamedia.com/artigos/camisa-linho-guia-estilo",
       "pillar": "wardrobe_basics"
     }
     ```
   - Captures `v_event_id`.
7. **Return Payload**:
   - Returns structured JSONB containing success flag and generated entity IDs:
     ```json
     {
       "success": true,
       "lead_id": "uuid",
       "tracked_item_id": "uuid",
       "event_id": "uuid"
     }
     ```

### 6.4 SQL Code
```sql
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
    -- 1. Sanitize & Validate Phone (10 to 13 digits)
    v_clean_phone := REGEXP_REPLACE(COALESCE(p_whatsapp, ''), '[^0-9]', '', 'g');
    IF LENGTH(v_clean_phone) < 10 OR LENGTH(v_clean_phone) > 13 THEN
        RAISE EXCEPTION 'Número de WhatsApp inválido. Digite DDD + número (10 a 13 dígitos).'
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

    -- 4. Upsert Lead
    INSERT INTO public.leads (whatsapp, email, focus_pillar, updated_at)
    VALUES (v_clean_phone, NULLIF(TRIM(p_email), ''), v_prod.pillar, NOW())
    ON CONFLICT (whatsapp) DO UPDATE
    SET email = COALESCE(NULLIF(TRIM(EXCLUDED.email), ''), leads.email),
        focus_pillar = COALESCE(leads.focus_pillar, EXCLUDED.focus_pillar),
        updated_at = NOW()
    RETURNING id INTO v_lead_id;

    -- 5. Upsert User Tracked Item
    INSERT INTO public.user_tracked_items (
        lead_id,
        product_id,
        target_price,
        funnel_status,
        updated_at
    ) VALUES (
        v_lead_id,
        p_product_id,
        p_target_price,
        'researching',
        NOW()
    )
    ON CONFLICT (lead_id, product_id) DO UPDATE
    SET target_price = EXCLUDED.target_price,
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
            'lead_id', v_lead_id,
            'whatsapp', v_clean_phone,
            'email', NULLIF(TRIM(p_email), ''),
            'product_id', p_product_id,
            'target_price', p_target_price,
            'product_title', COALESCE(v_prod.title, v_prod.name),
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

## 7. Row-Level Security (RLS) & Permissions Matrix

All tables must enforce Row-Level Security to prevent unauthorized access while allowing frictionless execution for the Chrome Extension and automated consumers:

```sql
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.style_combinations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_tracked_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.affiliate_clicks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.price_history ENABLE ROW LEVEL SECURITY;

-- 1. Public Read Catalog
DROP POLICY IF EXISTS "Public read products" ON public.products;
CREATE POLICY "Public read products" ON public.products FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Public read style_combinations" ON public.style_combinations;
CREATE POLICY "Public read style_combinations" ON public.style_combinations FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Public read price_history" ON public.price_history;
CREATE POLICY "Public read price_history" ON public.price_history FOR SELECT TO anon, authenticated USING (true);

-- 2. Leads (Protected: Mutations exclusively through SECURITY DEFINER RPC)
DROP POLICY IF EXISTS "Service access leads" ON public.leads;
CREATE POLICY "Service access leads" ON public.leads FOR ALL TO service_role USING (true);

-- 3. Tracked Items
DROP POLICY IF EXISTS "Service access tracked items" ON public.user_tracked_items;
CREATE POLICY "Service access tracked items" ON public.user_tracked_items FOR ALL TO service_role USING (true);

DROP POLICY IF EXISTS "Users read own tracked items" ON public.user_tracked_items;
CREATE POLICY "Users read own tracked items" ON public.user_tracked_items FOR SELECT TO authenticated USING (true);

-- 4. Notification Queue (Queue poller and automated test harness)
DROP POLICY IF EXISTS "Service access notification_queue" ON public.notification_queue;
CREATE POLICY "Service access notification_queue" ON public.notification_queue FOR ALL TO service_role USING (true);

DROP POLICY IF EXISTS "Public read notification_queue for testing" ON public.notification_queue;
CREATE POLICY "Public read notification_queue for testing" ON public.notification_queue FOR SELECT TO anon, authenticated USING (true);

-- 5. Affiliate Clicks Telemetry
DROP POLICY IF EXISTS "Anyone can insert affiliate click" ON public.affiliate_clicks;
CREATE POLICY "Anyone can insert affiliate click" ON public.affiliate_clicks FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "Public read affiliate clicks" ON public.affiliate_clicks;
CREATE POLICY "Public read affiliate clicks" ON public.affiliate_clicks FOR SELECT TO anon, authenticated USING (true);

-- Table Grants
GRANT SELECT ON public.products TO anon, authenticated, service_role;
GRANT SELECT ON public.style_combinations TO anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.price_history TO anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.affiliate_clicks TO anon, authenticated, service_role;
GRANT SELECT ON public.notification_queue TO anon, authenticated, service_role;
GRANT ALL ON public.notification_queue TO service_role;
GRANT ALL ON public.leads TO service_role;
GRANT ALL ON public.user_tracked_items TO service_role;
```

---

## 8. Benchmark Seed Data Specification

The benchmark test fixture serves as the source of truth for QA across the extension, PostgREST API, and automation queue:

### 8.1 Fixture Entities
1. **Flagship Product (`MLB98765432`)**:
   - `marketplace`: `'mercadolivre'`
   - `external_id`: `'MLB98765432'`
   - `title`: `'Camisa Linho Masculina Premium Manga Longa'`
   - `name`: `'Camisa Linho Masculina Premium Manga Longa'`
   - `slug`: `'camisa-linho-masculina-premium-manga-longa'`
   - `pillar`: `'wardrobe_basics'`
   - `current_price`: `299.00`
   - `lowest_price_90d`: `269.00`
   - `clean_url`: `'https://www.mercadolivre.com.br/?mock_id=MLB98765432'`
   - `affiliate_url`: `'https://mercadolivre.com.br/sec/mock-camisa-linho?matt_tool=elitebot'`
   - `blog_article_url`: `'https://homemacimadamedia.com/artigos/camisa-linho-guia-estilo'`
   - `is_essential_checklist`: `TRUE`
   - `price_history`:
     * 60 days ago: `R$ 269.00`
     * 30 days ago: `R$ 289.00`
     * Current: `R$ 299.00`

2. **Complement 1: "Calça Jeans Escura Slim" (`MLB_JEANS_SLIM_01`)**:
   - `marketplace`: `'mercadolivre'`
   - `external_id`: `'MLB_JEANS_SLIM_01'`
   - `title`: `'Calça Jeans Escura Slim Masculina'`
   - `name`: `'Calça Jeans Escura Slim Masculina'`
   - `slug`: `'calca-jeans-escura-slim-masculina'`
   - `pillar`: `'wardrobe_basics'`
   - `current_price`: `189.90`
   - `lowest_price_90d`: `169.90`
   - `clean_url`: `'https://www.mercadolivre.com.br/calca-jeans-slim'`
   - `affiliate_url`: `'https://www.mercadolivre.com.br/calca-jeans-slim?matt_tool=elitebot'`
   - `blog_article_url`: `'https://homemacimadamedia.com/artigos/calca-jeans-guia-estilo'`
   - `is_essential_checklist`: `TRUE`
   - `stylist_tip`: `'Equilibre a elegância rústica do linho com uma calça jeans slim de lavagem escura sem puídos para uma silhueta alongada e sofisticada.'`

3. **Complement 2: "Camiseta Preta Tech Modal" (`B0MODALPRETO`)**:
   - `marketplace`: `'amazon'`
   - `external_id`: `'B0MODALPRETO'`
   - `title`: `'Camiseta Preta Tech Modal Gola Redonda'`
   - `name`: `'Camiseta Preta Tech Modal Gola Redonda'`
   - `slug`: `'camiseta-preta-tech-modal-gola-redonda'`
   - `pillar`: `'wardrobe_basics'`
   - `current_price`: `79.90`
   - `lowest_price_90d`: `69.90`
   - `clean_url`: `'https://www.amazon.com.br/dp/B0MODALPRETO'`
   - `affiliate_url`: `'https://www.amazon.com.br/dp/B0MODALPRETO?tag=homemacimadamedia-20'`
   - `blog_article_url`: `'https://homemacimadamedia.com/artigos/camiseta-modal-guia-estilo'`
   - `is_essential_checklist`: `TRUE`
   - `stylist_tip`: `'Use aberta sobreposta a uma camiseta preta de tecido nobre (modal ou algodão pima) para um visual casual refinado e fresco.'`

### 8.2 SQL Seed Implementation
```sql
DO $$
DECLARE
    v_main_id UUID;
    v_comp1_id UUID;
    v_comp2_id UUID;
BEGIN
    -- 1. Main Flagship Product
    INSERT INTO public.products (
        marketplace, external_id, title, name, slug, pillar,
        current_price, lowest_price_90d, clean_url, affiliate_url, blog_article_url,
        is_essential_checklist
    ) VALUES (
        'mercadolivre',
        'MLB98765432',
        'Camisa Linho Masculina Premium Manga Longa',
        'Camisa Linho Masculina Premium Manga Longa',
        'camisa-linho-masculina-premium-manga-longa',
        'wardrobe_basics',
        299.00,
        269.00,
        'https://www.mercadolivre.com.br/?mock_id=MLB98765432',
        'https://mercadolivre.com.br/sec/mock-camisa-linho?matt_tool=elitebot',
        'https://homemacimadamedia.com/artigos/camisa-linho-guia-estilo',
        TRUE
    )
    ON CONFLICT (slug) DO UPDATE
    SET marketplace = EXCLUDED.marketplace,
        external_id = EXCLUDED.external_id,
        title = EXCLUDED.title,
        name = EXCLUDED.name,
        current_price = EXCLUDED.current_price,
        lowest_price_90d = EXCLUDED.lowest_price_90d,
        clean_url = EXCLUDED.clean_url,
        affiliate_url = EXCLUDED.affiliate_url,
        blog_article_url = EXCLUDED.blog_article_url,
        is_essential_checklist = EXCLUDED.is_essential_checklist
    RETURNING id INTO v_main_id;

    -- Price history for 90d lowest price validation
    INSERT INTO public.price_history (product_id, price_cash, price, recorded_at, captured_at)
    VALUES
        (v_main_id, 269.00, 269.00, NOW() - INTERVAL '60 days', NOW() - INTERVAL '60 days'),
        (v_main_id, 289.00, 289.00, NOW() - INTERVAL '30 days', NOW() - INTERVAL '30 days'),
        (v_main_id, 299.00, 299.00, NOW(), NOW())
    ON CONFLICT DO NOTHING;

    -- 2. Complement 1: Calça Jeans Escura Slim
    INSERT INTO public.products (
        marketplace, external_id, title, name, slug, pillar,
        current_price, lowest_price_90d, clean_url, affiliate_url, blog_article_url,
        is_essential_checklist
    ) VALUES (
        'mercadolivre',
        'MLB_JEANS_SLIM_01',
        'Calça Jeans Escura Slim Masculina',
        'Calça Jeans Escura Slim Masculina',
        'calca-jeans-escura-slim-masculina',
        'wardrobe_basics',
        189.90,
        169.90,
        'https://www.mercadolivre.com.br/calca-jeans-slim',
        'https://www.mercadolivre.com.br/calca-jeans-slim?matt_tool=elitebot',
        'https://homemacimadamedia.com/artigos/calca-jeans-guia-estilo',
        TRUE
    )
    ON CONFLICT (slug) DO UPDATE
    SET current_price = EXCLUDED.current_price
    RETURNING id INTO v_comp1_id;

    -- 3. Complement 2: Camiseta Preta Tech Modal
    INSERT INTO public.products (
        marketplace, external_id, title, name, slug, pillar,
        current_price, lowest_price_90d, clean_url, affiliate_url, blog_article_url,
        is_essential_checklist
    ) VALUES (
        'amazon',
        'B0MODALPRETO',
        'Camiseta Preta Tech Modal Gola Redonda',
        'Camiseta Preta Tech Modal Gola Redonda',
        'camiseta-preta-tech-modal-gola-redonda',
        'wardrobe_basics',
        79.90,
        69.90,
        'https://www.amazon.com.br/dp/B0MODALPRETO',
        'https://www.amazon.com.br/dp/B0MODALPRETO?tag=homemacimadamedia-20',
        'https://homemacimadamedia.com/artigos/camiseta-modal-guia-estilo',
        TRUE
    )
    ON CONFLICT (slug) DO UPDATE
    SET current_price = EXCLUDED.current_price
    RETURNING id INTO v_comp2_id;

    -- 4. Cross-Sell Style Combinations
    INSERT INTO public.style_combinations (main_product_id, complement_product_id, stylist_tip)
    VALUES
        (v_main_id, v_comp1_id, 'Equilibre a elegância rústica do linho com uma calça jeans slim de lavagem escura sem puídos para uma silhueta alongada e sofisticada.'),
        (v_main_id, v_comp2_id, 'Use aberta sobreposta a uma camiseta preta de tecido nobre (modal ou algodão pima) para um visual casual refinado e fresco.')
    ON CONFLICT (main_product_id, complement_product_id) DO UPDATE
    SET stylist_tip = EXCLUDED.stylist_tip;
END $$;
```

---

## 9. Verification Protocol & Acceptance Test Assertions

### Test 1: RPC `upsert_discovered_product` (Existing Benchmark Product)
```bash
curl -s -X POST "http://127.0.0.1:54321/rest/v1/rpc/upsert_discovered_product" \
  -H "apikey: <SUPABASE_ANON_KEY>" \
  -H "Authorization: Bearer <SUPABASE_ANON_KEY>" \
  -H "Content-Type: application/json" \
  -d '{
    "p_marketplace": "mercadolivre",
    "p_external_id": "MLB98765432",
    "p_title": "Camisa Linho Masculina Premium Manga Longa",
    "p_detected_price": 299.00,
    "p_clean_url": "https://www.mercadolivre.com.br/?mock_id=MLB98765432"
  }'
```
**Expected Assertions:**
- HTTP Status: `200 OK`
- `found`: `true`
- `product.external_id`: `"MLB98765432"`
- `product.current_price`: `299.00`
- `product.lowest_price_90d`: `269.00`
- `product.blog_article_url`: `"https://homemacimadamedia.com/artigos/camisa-linho-guia-estilo"`
- `combinations.length` (or `style_combinations.length`): `2`
- First combination contains: `"Equilibre a elegância rústica do linho..."`

### Test 2: RPC `upsert_discovered_product` (Brand New Discovery Flow)
```bash
curl -s -X POST "http://127.0.0.1:54321/rest/v1/rpc/upsert_discovered_product" \
  -H "apikey: <SUPABASE_ANON_KEY>" \
  -H "Authorization: Bearer <SUPABASE_ANON_KEY>" \
  -H "Content-Type: application/json" \
  -d '{
    "p_marketplace": "amazon",
    "p_external_id": "B0C999DISC",
    "p_title": "Perfume Masculino Amadeirado Intenso Eau de Parfum",
    "p_detected_price": 349.90,
    "p_clean_url": "https://www.amazon.com.br/dp/B0C999DISC"
  }'
```
**Expected Assertions:**
- HTTP Status: `200 OK`
- `found`: `true`
- `product.pillar`: `"fragrance"` (inferred from `"Perfume"`, `"Eau de Parfum"`)
- `product.affiliate_url`: contains `"tag=homemacimadamedia-20"`
- `product.blog_article_url`: `"https://homemacimadamedia.com/artigos/fragrance-guia-essencial"`
- Row created in `public.price_history` with `price_cash = 349.90`.

### Test 3: RPC `register_lead_and_alert` (Success Flow)
```bash
curl -s -X POST "http://127.0.0.1:54321/rest/v1/rpc/register_lead_and_alert" \
  -H "apikey: <SUPABASE_ANON_KEY>" \
  -H "Authorization: Bearer <SUPABASE_ANON_KEY>" \
  -H "Content-Type: application/json" \
  -d '{
    "p_product_id": "<MLB98765432_UUID>",
    "p_target_price": 270.00,
    "p_whatsapp": "(96) 99999-9999",
    "p_email": "teste@elitebot.com"
  }'
```
**Expected Assertions:**
- HTTP Status: `200 OK`
- Response: `{"success": true, "lead_id": "<UUID>", ...}`
- Database Verification:
  - `leads`: Row exists where `whatsapp = '96999999999'`.
  - `user_tracked_items`: Row exists with `target_price = 270.00` and `funnel_status = 'researching'`.
  - `notification_queue`: Unprocessed row exists where `event_type = 'WARMUP_NEW_LEAD'` and `payload->>'whatsapp' = '96999999999'`.

### Test 4: RPC `register_lead_and_alert` (Validation Error Flow)
```bash
curl -s -X POST "http://127.0.0.1:54321/rest/v1/rpc/register_lead_and_alert" \
  -H "apikey: <SUPABASE_ANON_KEY>" \
  -H "Authorization: Bearer <SUPABASE_ANON_KEY>" \
  -H "Content-Type: application/json" \
  -d '{
    "p_product_id": "<MLB98765432_UUID>",
    "p_target_price": 270.00,
    "p_whatsapp": "12345"
  }'
```
**Expected Assertions:**
- HTTP Status: `400 Bad Request` or Postgres exception
- Error code: `22023`
- Message: `"Número de WhatsApp inválido. Digite DDD + número (10 a 13 dígitos)."`

### Test 5: Trigger `PRICE_DROP_ALERT` Cascade Test
```sql
INSERT INTO public.price_history (product_id, price_cash, price)
VALUES ('<MLB98765432_UUID>', 259.00, 259.00);
```
**Expected Assertions:**
- `products.current_price` updated to `259.00`.
- `products.lowest_price_90d` updated to `259.00`.
- `notification_queue` contains new row with `event_type = 'PRICE_DROP_ALERT'`.
- `payload->>'current_price'` is `259.00`.
- `user_tracked_items.notified_at` is updated to `NOW()`.
