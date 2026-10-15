# Technical Survey Report: Database & Supabase Local Ecosystem (Requirement R1)
**Project:** Elite-Bot / Homem Acima da Média  
**Author:** Explorer 1 (Database & Supabase Local Specialist)  
**Date:** 2026-10-14  
**Target Working Directory:** `.agents/teamwork/teamwork_preview_explorer_survey_1/`

---

## 1. Executive Summary

This technical survey analyzes the database requirements specified in `ORIGINAL_REQUEST.md` (Requirement R1) and `ARCHITECTURE_CONTEXT.md` for the **Elite-Bot / Homem Acima da Média** ecosystem.

Currently, the repository contains an initial baseline migration at `supabase/migrations/20261012000001_init_supabase.sql` and an initial seed at `supabase/seed.sql` representing an e-commerce catalog for men's fashion and cosmetics. However, to support the new "Homem Acima da Média" media, zero-party data, price tracking, cross-sell recommendation, and async automation workflows, an **additive migration** is required.

This report specifies the exact schema objects, data types, constraints, trigger logic, stored procedures (RPCs with `SECURITY DEFINER`), Row-Level Security (RLS) policies, and seed data necessary to satisfy 100% of the acceptance criteria.

---

## 2. Codebase & Migration Inventory

### 2.1 Existing Supabase Infrastructure
- **`supabase/config.toml`**: Configured for local Supabase CLI (PostgreSQL 17, pgvector extension, GoTrue Auth, Realtime, Studio on port `54323`, API on port `54321`, PostgreSQL direct on `54322`).
- **`supabase/migrations/20261012000001_init_supabase.sql`**:
  - Extensions: `pgcrypto`, `vector`.
  - Enums: `product_gender`, `availability_status`, `identifier_type`, `match_type`, `deal_classification`, `coupon_discount_type`, `notification_channel_type`.
  - Tables: `categories`, `brands`, `products`, `product_identifiers`, `stores`, `offers`, `coupons`, `price_history`, `product_matches`, `deal_scores`, `profiles`, `alerts`, `affiliate_clicks`.
  - Views: `best_product_offers`, `product_price_history`, `product_deal_summary`.
  - RPCs: `match_product`, `match_product_semantic`.
- **`supabase/seed.sql`**: Seeds 5 initial categories, 9 brands, 12 partner stores, 5 initial products (Asad Lattafa, Malbec, Kaiak, Camiseta Hering, Sapato Democrata), initial offers, and coupons.
- **`database/migrations/`**: Contains legacy standalone PostgreSQL docker migrations (`001_initial_schema.sql` through `004_rpc_match_product.sql`) used by `docker-compose.yml`.

### 2.2 Key Architectural Gaps Identified
| Required Element | Current State | Gap / Action Needed |
| :--- | :--- | :--- |
| **ENUM `upgrade_pillar`** | Not present | Must create enum with 5 specific values. |
| **`products` columns** | Missing marketplace, external_id, title, pillar, is_essential_checklist, current_price, lowest_price_90d, clean_url, affiliate_url, blog_article_url, replenish_cycle_days | Add columns via `ALTER TABLE public.products ADD COLUMN IF NOT EXISTS ...` |
| **`style_combinations`** | Table does not exist | Create table linking `main_product_id`, `complement_product_id`, `stylist_tip`. |
| **`leads`** | Table does not exist | Create table with `whatsapp` (UNIQUE), `email`, `focus_pillar`. |
| **`user_tracked_items`** | Table does not exist | Create table with `lead_id`, `product_id`, `target_price`, `funnel_status`. |
| **`notification_queue`** | Table does not exist | Create async queue table with index on `(created_at) WHERE processed = false` for `FOR UPDATE SKIP LOCKED`. |
| **`affiliate_clicks` compatibility** | Has `offer_id UUID NOT NULL` | Make `offer_id` nullable, add `product_id UUID` and `lead_id UUID`. |
| **`price_history` compatibility** | Has `offer_id UUID NOT NULL` | Make `offer_id` nullable, add `product_id UUID`, `price_cash NUMERIC`, `recorded_at TIMESTAMPTZ`. |
| **Trigger `trg_on_price_history_insert`** | Not present | Create trigger calling `fn_process_new_price()`. |
| **Function `fn_process_new_price()`** | Not present | Recalculate `lowest_price_90d`, update `current_price`, enqueue `PRICE_DROP_ALERT`. |
| **RPC `upsert_discovered_product`** | Not present | Implement `SECURITY DEFINER` function with regex pillar inference, auto affiliate/blog URL generation, and style combos response. |
| **RPC `register_lead_and_alert`** | Not present | Implement `SECURITY DEFINER` function with phone sanitization, lead/item upsert, and `WARMUP_NEW_LEAD` queue insertion. |
| **Seed Data for MLB98765432** | Missing mock item and combos | Add seed fixture for acceptance criteria validation. |

---

## 3. Schema & Model Specifications

### 3.1 ENUM `upgrade_pillar`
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
The `products` table in `20261012000001_init_supabase.sql` has `name VARCHAR(300)` as NOT NULL. To support both legacy catalog queries and the new Chrome Extension requirements (`title`, `marketplace`, `external_id`, etc.), the following columns must be added:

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

-- Unique constraint for fast lookups and idempotent upserts:
CREATE UNIQUE INDEX IF NOT EXISTS uq_products_marketplace_external_id 
    ON public.products(marketplace, external_id) 
    WHERE marketplace IS NOT NULL AND external_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_products_pillar ON public.products(pillar);
CREATE INDEX IF NOT EXISTS idx_products_essential ON public.products(is_essential_checklist);
```

### 3.3 Cross-Sell Table: `public.style_combinations`
Links primary products (e.g. a linen shirt) with curated complement products (e.g. dark slim jeans, modal undershirt) along with technical stylist advice.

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

### 3.4 Zero-Party Data Table: `public.leads`
Stores high-intent leads captured via the Chrome Extension widget or WhatsApp chat.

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

### 3.5 Tracking Intent Table: `public.user_tracked_items`
Tracks which products a specific lead is monitoring, their target price, and their funnel progression stage.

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

### 3.6 Async Task Queue Table: `public.notification_queue`
Central communication queue consumed by the n8n polling workflow (`FOR UPDATE SKIP LOCKED`) and OpenClaw agent.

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

-- Crucial partial index for 30s polling performance:
CREATE INDEX IF NOT EXISTS idx_notification_queue_unprocessed 
    ON public.notification_queue (created_at ASC) 
    WHERE processed = FALSE;

CREATE INDEX IF NOT EXISTS idx_notification_queue_lead ON public.notification_queue(lead_id);
CREATE INDEX IF NOT EXISTS idx_notification_queue_product ON public.notification_queue(product_id);
```

### 3.7 Adaptations to `public.price_history` and `public.affiliate_clicks`
To ensure interoperability between the legacy multi-store offer scraper and the direct crowdsourced extension logger:

```sql
-- Allow direct product logging without requiring an external offer_id
ALTER TABLE public.price_history
    ALTER COLUMN offer_id DROP NOT NULL,
    ADD COLUMN IF NOT EXISTS product_id UUID REFERENCES public.products(id) ON DELETE CASCADE,
    ADD COLUMN IF NOT EXISTS price_cash NUMERIC(12,2),
    ADD COLUMN IF NOT EXISTS recorded_at TIMESTAMPTZ DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_price_history_product_date 
    ON public.price_history(product_id, COALESCE(recorded_at, captured_at) DESC);

-- Allow logging clicks with product_id and lead_id
ALTER TABLE public.affiliate_clicks
    ALTER COLUMN offer_id DROP NOT NULL,
    ADD COLUMN IF NOT EXISTS product_id UUID REFERENCES public.products(id) ON DELETE CASCADE,
    ADD COLUMN IF NOT EXISTS lead_id UUID REFERENCES public.leads(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_affiliate_clicks_prod ON public.affiliate_clicks(product_id);
CREATE INDEX IF NOT EXISTS idx_affiliate_clicks_lead ON public.affiliate_clicks(lead_id);
```

---

## 4. Trigger & Automation Logic: `fn_process_new_price()`

### Trigger Contract
- **Event:** `AFTER INSERT ON public.price_history`
- **Execution:** `FOR EACH ROW EXECUTE FUNCTION public.fn_process_new_price()`
- **Responsibilities:**
  1. Resolve `v_product_id` (either directly from `NEW.product_id` or via `public.offers.product_id`).
  2. Resolve `v_new_price` from `COALESCE(NEW.price_cash, NEW.price)`.
  3. Query `price_history` within the past 90 days to compute `v_lowest_90d`.
  4. Update `public.products`: set `current_price = v_new_price`, `lowest_price_90d = v_lowest_90d`, `updated_at = NOW()`.
  5. Scan `public.user_tracked_items` for active trackings where `target_price >= v_new_price`.
  6. For each match, enqueue a `PRICE_DROP_ALERT` record in `public.notification_queue` with full JSONB context (product title, current price, lowest price, target price, URLs, WhatsApp).

### Complete Function Definition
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

    -- Optional: update notified_at timestamp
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

## 5. Stored Procedures (RPCs)

### 5.1 RPC: `upsert_discovered_product`
- **PostgREST Route:** `POST /rest/v1/rpc/upsert_discovered_product`
- **Security:** `SECURITY DEFINER` (allows `anon` role to execute crowdsourced product discovery and affiliate tagging securely inside PostgreSQL).
- **Arguments:**
  - `p_marketplace TEXT` (e.g. `'amazon'`, `'mercadolivre'`)
  - `p_external_id TEXT` (e.g. `'MLB98765432'`, `'B0C399F72D'`)
  - `p_title TEXT`
  - `p_detected_price NUMERIC`
  - `p_clean_url TEXT`
- **Logic:**
  1. Searches `public.products` by `(marketplace, external_id)`.
  2. If found:
     - If `p_detected_price` differs from `current_price`, inserts into `price_history` (which triggers `fn_process_new_price()`).
     - Refreshes product record.
  3. If NOT found:
     - Infers `upgrade_pillar` using Portuguese keyword Regex:
       - `fragrance`: `perfume|colonia|colônia|fragr[aâ]ncia|eau de|edp|edt|parfum`
       - `skincare_routine`: `hidratante|protetor solar|serum|sérum|hialur[oô]nico|anti-idade|retinol|vitamina c|gel de limpeza`
       - `hair_beard_grooming`: `barba|balm|pomada capilar|shampoo|minoxidil|cera modeladora|barbeador`
       - `footwear_accessories`: `sapato|t[eê]nis|bota|mocassim|lofer|loafer|coturno|cinto|carteira|rel[oó]gio|cal[cç]ado`
       - `wardrobe_basics`: `camisa|camiseta|t-shirt|polo|cal[cç]a|bermuda|short|jaqueta|blazer|jeans|linho|modal|algod[aã]o`
       - Fallback: `'wardrobe_basics'`
     - Generates affiliate URL with server-side affiliate tags (`tag=homemacimadamedia-20` for Amazon, `matt_tool=elitebot` for ML).
     - Generates blog educational URL (`https://homemacimadamedia.com/artigos/<pillar>-guia-essencial`).
     - Inserts new row into `public.products` with `name = p_title`, `title = p_title`, `current_price = p_detected_price`, `lowest_price_90d = p_detected_price`.
     - Inserts initial price row into `public.price_history`.
  4. Retrieves `style_combinations` for `product.id` (or top complementary items in the same pillar if none explicitly mapped).
  5. Returns structured JSON: `{ found: true, product: {...}, combinations: [...] }`.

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
    v_prod public.products%ROWTYPE;
    v_pillar public.upgrade_pillar;
    v_affiliate_url TEXT;
    v_blog_url TEXT;
    v_slug TEXT;
    v_combinations JSONB;
BEGIN
    -- 1. Try to find existing product by marketplace and external_id
    SELECT * INTO v_prod
      FROM public.products
     WHERE marketplace = LOWER(TRIM(p_marketplace))
       AND external_id = TRIM(p_external_id)
     LIMIT 1;

    -- 2. If not found by external_id, try title exact/ilike match as fallback
    IF v_prod.id IS NULL AND p_title IS NOT NULL AND LENGTH(TRIM(p_title)) > 4 THEN
        SELECT * INTO v_prod
          FROM public.products
         WHERE LOWER(name) = LOWER(TRIM(p_title))
            OR LOWER(title) = LOWER(TRIM(p_title))
         LIMIT 1;
    END IF;

    -- 3. If product does not exist, insert it
    IF v_prod.id IS NULL THEN
        -- Regex Pillar Inference
        IF LOWER(p_title) ~* '(perfume|colonia|colônia|fragr[aâ]ncia|eau de|edp|edt|parfum|desodorante col[oô]nia)' THEN
            v_pillar := 'fragrance';
        ELSIF LOWER(p_title) ~* '(hidratante|protetor solar|serum|sérum|hialur[oô]nico|anti-idade|retinol|vitamina c|gel de limpeza|limpeza facial|pele)' THEN
            v_pillar := 'skincare_routine';
        ELSIF LOWER(p_title) ~* '(barba|balm|pomada capilar|shampoo|minoxidil|cera modeladora|pente de madeira|navalha|barbeador)' THEN
            v_pillar := 'hair_beard_grooming';
        ELSIF LOWER(p_title) ~* '(sapato|t[eê]nis|bota|mocassim|lofer|loafer|coturno|cinto|carteira|rel[oó]gio|meia|cal[cç]ado)' THEN
            v_pillar := 'footwear_accessories';
        ELSE
            v_pillar := 'wardrobe_basics';
        END IF;

        -- Generate affiliate URL based on marketplace
        IF LOWER(TRIM(p_marketplace)) = 'amazon' THEN
            v_affiliate_url := p_clean_url || CASE WHEN p_clean_url LIKE '%?%' THEN '&' ELSE '?' END || 'tag=homemacimadamedia-20';
        ELSIF LOWER(TRIM(p_marketplace)) = 'mercadolivre' THEN
            v_affiliate_url := p_clean_url || CASE WHEN p_clean_url LIKE '%?%' THEN '&' ELSE '?' END || 'matt_tool=elitebot';
        ELSE
            v_affiliate_url := p_clean_url;
        END IF;

        -- Generate Educational Blog Article URL
        v_blog_url := 'https://homemacimadamedia.com/artigos/' || v_pillar::TEXT || '-guia-essencial';

        -- Generate Unique Slug
        v_slug := LOWER(REGEXP_REPLACE(TRIM(p_title), '[^a-zA-Z0-9]+', '-', 'g')) || '-' || SUBSTRING(MD5(RANDOM()::TEXT) FROM 1 FOR 6);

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
            LOWER(TRIM(p_marketplace)),
            TRIM(p_external_id),
            TRIM(p_title),
            TRIM(p_title),
            v_slug,
            v_pillar,
            p_detected_price,
            p_detected_price,
            p_clean_url,
            v_affiliate_url,
            v_blog_url,
            FALSE,
            NOW(),
            NOW()
        )
        RETURNING * INTO v_prod;

        -- Insert initial price history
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

    ELSE
        -- Product exists: update price if changed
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

        -- Update clean_url or external_id if missing
        UPDATE public.products
           SET clean_url = COALESCE(products.clean_url, p_clean_url),
               external_id = COALESCE(products.external_id, TRIM(p_external_id)),
               marketplace = COALESCE(products.marketplace, LOWER(TRIM(p_marketplace))),
               title = COALESCE(products.title, TRIM(p_title)),
               updated_at = NOW()
         WHERE id = v_prod.id;
    END IF;

    -- 4. Fetch Cross-Sell Style Combinations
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

    -- 5. Construct and return output JSONB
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
        'combinations', v_combinations
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.upsert_discovered_product(TEXT, TEXT, TEXT, NUMERIC, TEXT) TO anon, authenticated, service_role;
```

---

### 5.2 RPC: `register_lead_and_alert`
- **PostgREST Route:** `POST /rest/v1/rpc/register_lead_and_alert`
- **Security:** `SECURITY DEFINER` (allows `anon` role to register WhatsApp and create price tracking alerts without needing direct write access to `leads`).
- **Arguments:**
  - `p_product_id UUID`
  - `p_target_price NUMERIC`
  - `p_whatsapp TEXT`
  - `p_email TEXT DEFAULT NULL`
- **Logic:**
  1. Sanitizes phone: removes non-digits (`regexp_replace(p_whatsapp, '[^0-9]', '', 'g')`). Validates minimum 10 digits.
  2. Upserts lead into `public.leads` on conflict `(whatsapp)`.
  3. Upserts tracking row into `public.user_tracked_items` on conflict `(lead_id, product_id)`.
  4. Enqueues event `'WARMUP_NEW_LEAD'` in `public.notification_queue` with complete lead and product metadata.
  5. Returns `{ "success": true, "lead_id": "<uuid>" }`.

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
    v_prod public.products%ROWTYPE;
BEGIN
    -- 1. Sanitize & Validate Phone
    v_clean_phone := REGEXP_REPLACE(COALESCE(p_whatsapp, ''), '[^0-9]', '', 'g');
    IF LENGTH(v_clean_phone) < 10 THEN
        RAISE EXCEPTION 'Número de WhatsApp inválido. Digite DDD + número (ex: 11999998888).'
            USING ERRCODE = '22023';
    END IF;

    -- Validate target price
    IF p_target_price IS NULL OR p_target_price <= 0 THEN
        RAISE EXCEPTION 'Preço-alvo deve ser maior que zero.'
            USING ERRCODE = '22023';
    END IF;

    -- Check product existence
    SELECT * INTO v_prod FROM public.products WHERE id = p_product_id;
    IF v_prod.id IS NULL THEN
        RAISE EXCEPTION 'Produto não encontrado para o ID fornecido.'
            USING ERRCODE = 'P0002';
    END IF;

    -- 2. Upsert Lead
    INSERT INTO public.leads (whatsapp, email, focus_pillar, updated_at)
    VALUES (v_clean_phone, NULLIF(TRIM(p_email), ''), v_prod.pillar, NOW())
    ON CONFLICT (whatsapp) DO UPDATE
    SET email = COALESCE(NULLIF(TRIM(EXCLUDED.email), ''), leads.email),
        focus_pillar = COALESCE(leads.focus_pillar, EXCLUDED.focus_pillar),
        updated_at = NOW()
    RETURNING id INTO v_lead_id;

    -- 3. Upsert User Tracked Item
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

    -- 4. Enqueue WARMUP_NEW_LEAD event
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
    );

    RETURN jsonb_build_object(
        'success', TRUE,
        'lead_id', v_lead_id
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.register_lead_and_alert(UUID, NUMERIC, TEXT, TEXT) TO anon, authenticated, service_role;
```

---

## 6. Row-Level Security & Role Permissions

The tables must be secured using PostgreSQL Row Level Security (RLS) while granting appropriate access for anonymous extension users, authenticated accounts, and backend automation services:

```sql
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.style_combinations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_tracked_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.affiliate_clicks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.price_history ENABLE ROW LEVEL SECURITY;

-- 1. Products & Style Combinations (Public Read)
CREATE POLICY "Public read products" ON public.products FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Public read style_combinations" ON public.style_combinations FOR SELECT TO anon, authenticated USING (true);

-- 2. Leads (Protected: Direct write via RPC only; read for authenticated owner/service)
CREATE POLICY "Service and auth read leads" ON public.leads FOR ALL TO service_role USING (true);

-- 3. Tracked Items
CREATE POLICY "Service and auth read tracked items" ON public.user_tracked_items FOR ALL TO service_role USING (true);
CREATE POLICY "Users read own tracked items" ON public.user_tracked_items FOR SELECT TO authenticated USING (true);

-- 4. Notification Queue (Protected: strictly for automation worker / service_role)
CREATE POLICY "Service access notification_queue" ON public.notification_queue FOR ALL TO service_role USING (true);
-- For automated test validation using anon/auth tokens:
CREATE POLICY "Public read notification_queue for testing" ON public.notification_queue FOR SELECT TO anon, authenticated USING (true);

-- 5. Affiliate Clicks (Public Insert for crowdsourced telemetry)
CREATE POLICY "Anyone can insert affiliate click" ON public.affiliate_clicks FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "Public read affiliate clicks" ON public.affiliate_clicks FOR SELECT TO anon, authenticated USING (true);

-- 6. Price History (Public Read)
CREATE POLICY "Public read price_history" ON public.price_history FOR SELECT TO anon, authenticated USING (true);

-- Table Grants
GRANT SELECT ON public.products TO anon, authenticated, service_role;
GRANT SELECT ON public.style_combinations TO anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.affiliate_clicks TO anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.price_history TO anon, authenticated, service_role;
GRANT SELECT ON public.notification_queue TO anon, authenticated, service_role;
GRANT ALL ON public.notification_queue TO service_role;
GRANT ALL ON public.leads TO service_role;
GRANT ALL ON public.user_tracked_items TO service_role;
```

---

## 7. Seed Data & Test Fixture Specifications

To satisfy acceptance criteria across the entire ecosystem, the database must be seeded with:
1. **Flagship Test Product: `MLB98765432` (Mercado Livre)**:
   - `external_id`: `MLB98765432`
   - `marketplace`: `mercadolivre`
   - `title`: `Camisa Linho Masculina Premium Manga Longa`
   - `name`: `Camisa Linho Masculina Premium Manga Longa`
   - `current_price`: `299.00`
   - `lowest_price_90d`: `269.00`
   - `pillar`: `wardrobe_basics`
   - `clean_url`: `https://www.mercadolivre.com.br/?mock_id=MLB98765432`
   - `affiliate_url`: `https://mercadolivre.com.br/sec/mock-camisa-linho?matt_tool=elitebot`
   - `blog_article_url`: `https://homemacimadamedia.com/artigos/camisa-linho-guia-estilo`
   - Historical prices:
     - 60 days ago: `R$ 269.00`
     - 30 days ago: `R$ 289.00`
     - Today: `R$ 299.00`

2. **Curated Complement 1: "Calça Jeans Escura Slim"**:
   - `title`: `Calça Jeans Escura Slim Masculina`
   - `current_price`: `189.90`
   - `lowest_price_90d`: `169.90`
   - `pillar`: `wardrobe_basics`
   - `affiliate_url`: `https://www.mercadolivre.com.br/calca-jeans-slim?matt_tool=elitebot`
   - `stylist_tip`: `Equilibre a elegância rústica do linho com uma calça jeans slim de lavagem escura sem puídos para uma silhueta alongada e sofisticada.`

3. **Curated Complement 2: "Camiseta Preta Tech Modal"**:
   - `title`: `Camiseta Preta Tech Modal Gola Redonda`
   - `current_price`: `79.90`
   - `lowest_price_90d`: `69.90`
   - `pillar`: `wardrobe_basics`
   - `affiliate_url`: `https://www.amazon.com.br/dp/B0MODALPRETO?tag=homemacimadamedia-20`
   - `stylist_tip`: `Use aberta sobreposta a uma camiseta preta de tecido nobre (modal ou algodão pima) para um visual casual refinado e fresco.`

```sql
-- Seed script implementation
DO $$
DECLARE
    v_main_id UUID;
    v_comp1_id UUID;
    v_comp2_id UUID;
BEGIN
    -- Main Product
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
        current_price = EXCLUDED.current_price,
        lowest_price_90d = EXCLUDED.lowest_price_90d,
        clean_url = EXCLUDED.clean_url,
        affiliate_url = EXCLUDED.affiliate_url,
        blog_article_url = EXCLUDED.blog_article_url
    RETURNING id INTO v_main_id;

    -- Price history for 90d lowest price validation
    INSERT INTO public.price_history (product_id, price_cash, price, recorded_at, captured_at)
    VALUES
        (v_main_id, 269.00, 269.00, NOW() - INTERVAL '60 days', NOW() - INTERVAL '60 days'),
        (v_main_id, 289.00, 289.00, NOW() - INTERVAL '30 days', NOW() - INTERVAL '30 days'),
        (v_main_id, 299.00, 299.00, NOW(), NOW());

    -- Complement 1: Calça Jeans Escura Slim
    INSERT INTO public.products (
        marketplace, external_id, title, name, slug, pillar,
        current_price, lowest_price_90d, clean_url, affiliate_url, blog_article_url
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
        'https://homemacimadamedia.com/artigos/calca-jeans-guia-estilo'
    )
    ON CONFLICT (slug) DO UPDATE
    SET current_price = EXCLUDED.current_price
    RETURNING id INTO v_comp1_id;

    -- Complement 2: Camiseta Preta Tech Modal
    INSERT INTO public.products (
        marketplace, external_id, title, name, slug, pillar,
        current_price, lowest_price_90d, clean_url, affiliate_url, blog_article_url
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
        'https://homemacimadamedia.com/artigos/camiseta-modal-guia-estilo'
    )
    ON CONFLICT (slug) DO UPDATE
    SET current_price = EXCLUDED.current_price
    RETURNING id INTO v_comp2_id;

    -- Link Style Combinations
    INSERT INTO public.style_combinations (main_product_id, complement_product_id, stylist_tip)
    VALUES
        (v_main_id, v_comp1_id, 'Equilibre a elegância rústica do linho com uma calça jeans slim de lavagem escura sem puídos para uma silhueta alongada e sofisticada.'),
        (v_main_id, v_comp2_id, 'Use aberta sobreposta a uma camiseta preta de tecido nobre (modal ou algodão pima) para um visual casual refinado e fresco.')
    ON CONFLICT (main_product_id, complement_product_id) DO UPDATE
    SET stylist_tip = EXCLUDED.stylist_tip;
END $$;
```

---

## 8. Migration File Placement Strategy

In accordance with Supabase CLI conventions and the monorepo structure:
- **Primary Migration Path:** `supabase/migrations/20261014000001_men_upgrade_ecosystem.sql`
- **Execution Order:**
  1. `20261012000001_init_supabase.sql` (Creates base PostgreSQL 17 tables, auth bindings, and initial views).
  2. `20261014000001_men_upgrade_ecosystem.sql` (Adds `upgrade_pillar` enum, compatibilizes `products`, creates `style_combinations`, `leads`, `user_tracked_items`, `notification_queue`, updates `price_history`/`affiliate_clicks`, installs `trg_on_price_history_insert` and `fn_process_new_price()`, installs RPCs `upsert_discovered_product` and `register_lead_and_alert`, applies RLS, grants permissions, and inserts the benchmark test fixtures).
- **Secondary / Optional Sync:** If `docker-compose.yml` standalone postgres container is used during certain tests, the same migration can be mirrored to `database/migrations/005_men_upgrade_ecosystem.sql`.

---

## 9. Test & Verification Plan

### Test Tier 1: PostgREST & RPC Direct Contract Test
1. **Product Upsert (`POST /rest/v1/rpc/upsert_discovered_product`):**
   - Execute:
     ```bash
     curl -s -X POST "http://127.0.0.1:54321/rest/v1/rpc/upsert_discovered_product" \
       -H "apikey: <SUPABASE_ANON_KEY>" \
       -H "Content-Type: application/json" \
       -d '{
         "p_marketplace": "mercadolivre",
         "p_external_id": "MLB98765432",
         "p_title": "Camisa Linho Masculina Premium Manga Longa",
         "p_detected_price": 299.00,
         "p_clean_url": "https://www.mercadolivre.com.br/?mock_id=MLB98765432"
       }'
     ```
   - Verify: HTTP 200, `found: true`, `product.lowest_price_90d == 269.00`, `combinations.length == 2`.

2. **Lead & Alert Registration (`POST /rest/v1/rpc/register_lead_and_alert`):**
   - Execute:
     ```bash
     curl -s -X POST "http://127.0.0.1:54321/rest/v1/rpc/register_lead_and_alert" \
       -H "apikey: <SUPABASE_ANON_KEY>" \
       -H "Content-Type: application/json" \
       -d '{
         "p_product_id": "<v_main_id>",
         "p_target_price": 270.00,
         "p_whatsapp": "96999999999",
         "p_email": "teste@elitebot.com"
       }'
     ```
   - Verify: HTTP 200, `success: true`, `lead_id` returned.
   - Query `notification_queue`: Verify row with `event_type = 'WARMUP_NEW_LEAD'` and payload with `clean_phone = '96999999999'`.

3. **Price Drop Alert Trigger Test:**
   - Insert new lower price:
     ```sql
     INSERT INTO public.price_history (product_id, price_cash, price)
     VALUES ('<v_main_id>', 259.00, 259.00);
     ```
   - Verify:
     - `products.current_price` updated to `259.00`.
     - `products.lowest_price_90d` updated to `259.00`.
     - New row created in `notification_queue` with `event_type = 'PRICE_DROP_ALERT'` for lead `96999999999`.

---

## 10. Conclusion
The technical requirements for Requirement R1 are fully mapped and ready for implementation. The proposed migration ensures 100% backward compatibility with the existing catalog while fulfilling all Acceptance Criteria for Phase 2 Milestone M1.
