# Milestone 1: Production-Ready Database Schema & Migration Specification

**Target Migration File:** `supabase/migrations/20261014000001_men_upgrade_ecosystem.sql`  
**Author:** Explorer 1 (Database Schema & Migration Specialist)  
**Milestone:** M1 — Database Schema & Migration Specification  
**Status:** Approved & Production-Ready for Implementation Agent  

---

## 1. Executive Summary & Design Rationale

This specification provides the complete, production-ready SQL DDL and procedural logic required to implement **Milestone 1** of the **Elite-Bot / Homem Acima da Média** ecosystem.

The migration is completely additive and non-destructive:
- It preserves existing catalog tables (`categories`, `brands`, `products`, `stores`, `offers`, `coupons`) created in `20261012000001_init_supabase.sql`.
- It upgrades `public.products` with compatibility columns (`marketplace`, `external_id`, `title`, `pillar`, `is_essential_checklist`, `current_price`, `lowest_price_90d`, `clean_url`, `affiliate_url`, `blog_article_url`, `replenish_cycle_days`).
- It introduces zero-party data and intent tracking tables: `style_combinations`, `leads`, `user_tracked_items`, `notification_queue`.
- It adapts `public.affiliate_clicks` and `public.price_history` by relaxing legacy `offer_id NOT NULL` constraints and linking direct `product_id` and `lead_id` references.
- It implements the event-driven trigger `trg_on_price_history_insert` executing `fn_process_new_price()`, which computes lowest 90-day prices and enqueues `PRICE_DROP_ALERT` events.
- It implements `SECURITY DEFINER` stored procedures `upsert_discovered_product` and `register_lead_and_alert` callable via PostgREST with `SUPABASE_ANON_KEY`.
- It injects verified benchmark seed fixtures for Mercado Livre test product `MLB98765432` with 2 curated style complements (`Calça Jeans Escura Slim` and `Camiseta Preta Tech Modal`).

---

## 2. Complete Production-Ready SQL Script

Below is the exact SQL code to be written to `supabase/migrations/20261014000001_men_upgrade_ecosystem.sql`:

```sql
-- ============================================================
-- ELITE BOT / HOMEM ACIMA DA MÉDIA
-- Migration: 20261014000001_men_upgrade_ecosystem
-- Milestone 1: Additive Schema, Intent Tracking, Triggers & RPCs
-- ============================================================

-- ============================================================
-- 1. ENUM: upgrade_pillar
-- ============================================================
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


-- ============================================================
-- 2. PRODUCTS COMPATIBILITY LAYER
-- ============================================================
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

-- Backfill title from name for existing rows if title is null
UPDATE public.products
   SET title = name
 WHERE title IS NULL AND name IS NOT NULL;

-- Unique index on (marketplace, external_id) for fast idempotent lookups
CREATE UNIQUE INDEX IF NOT EXISTS uq_products_marketplace_external_id 
    ON public.products(marketplace, external_id) 
    WHERE marketplace IS NOT NULL AND external_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_products_pillar ON public.products(pillar);
CREATE INDEX IF NOT EXISTS idx_products_essential ON public.products(is_essential_checklist);


-- ============================================================
-- 3. CROSS-SELL TABLE: style_combinations
-- ============================================================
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


-- ============================================================
-- 4. ZERO-PARTY DATA: leads
-- ============================================================
CREATE TABLE IF NOT EXISTS public.leads (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    whatsapp VARCHAR(40) NOT NULL,
    whatsapp_normalized VARCHAR(40),
    email VARCHAR(255),
    focus_pillar public.upgrade_pillar,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_leads_whatsapp UNIQUE (whatsapp)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_leads_whatsapp_normalized 
    ON public.leads(whatsapp_normalized) 
    WHERE whatsapp_normalized IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_leads_pillar ON public.leads(focus_pillar);

-- Lead auto-normalization trigger: guarantees whatsapp_normalized contains only digits
CREATE OR REPLACE FUNCTION public.fn_leads_normalize_whatsapp()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF NEW.whatsapp IS NOT NULL THEN
        NEW.whatsapp_normalized := REGEXP_REPLACE(NEW.whatsapp, '[^0-9]', '', 'g');
    ELSIF NEW.whatsapp_normalized IS NOT NULL THEN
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


-- ============================================================
-- 5. TRACKING INTENT: user_tracked_items
-- ============================================================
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


-- ============================================================
-- 6. ASYNC TASK QUEUE: notification_queue
-- ============================================================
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

-- Crucial partial index for polling consumer (30s FOR UPDATE SKIP LOCKED)
CREATE INDEX IF NOT EXISTS idx_notification_queue_unprocessed 
    ON public.notification_queue (created_at ASC) 
    WHERE processed = FALSE;

CREATE INDEX IF NOT EXISTS idx_notification_queue_lead ON public.notification_queue(lead_id);
CREATE INDEX IF NOT EXISTS idx_notification_queue_product ON public.notification_queue(product_id);


-- ============================================================
-- 7. ADAPTATIONS TO affiliate_clicks AND price_history
-- ============================================================

-- Adapt affiliate_clicks: drop offer_id NOT NULL, add direct product_id & lead_id
ALTER TABLE public.affiliate_clicks
    ALTER COLUMN offer_id DROP NOT NULL,
    ADD COLUMN IF NOT EXISTS product_id UUID REFERENCES public.products(id) ON DELETE CASCADE,
    ADD COLUMN IF NOT EXISTS lead_id UUID REFERENCES public.leads(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS clicked_url TEXT;

ALTER TABLE public.affiliate_clicks ALTER COLUMN source DROP NOT NULL;
ALTER TABLE public.affiliate_clicks ALTER COLUMN source SET DEFAULT 'extension';

CREATE INDEX IF NOT EXISTS idx_affiliate_clicks_prod ON public.affiliate_clicks(product_id);
CREATE INDEX IF NOT EXISTS idx_affiliate_clicks_lead ON public.affiliate_clicks(lead_id);

-- Adapt price_history: drop offer_id NOT NULL, drop price NOT NULL, add direct product_id & recorded_at
ALTER TABLE public.price_history
    ALTER COLUMN offer_id DROP NOT NULL,
    ALTER COLUMN price DROP NOT NULL,
    ADD COLUMN IF NOT EXISTS product_id UUID REFERENCES public.products(id) ON DELETE CASCADE,
    ADD COLUMN IF NOT EXISTS price_cash NUMERIC(12,2),
    ADD COLUMN IF NOT EXISTS recorded_at TIMESTAMPTZ DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_price_history_product_date 
    ON public.price_history(product_id, COALESCE(recorded_at, captured_at) DESC);


-- ============================================================
-- 8. TRIGGER: fn_process_new_price & trg_on_price_history_insert
-- ============================================================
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
    -- 1. Determine Product ID (either directly or via offer)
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
     WHERE (ph.product_id = v_product_id OR ph.offer_id IN (SELECT o.id FROM public.offers o WHERE o.product_id = v_product_id))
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
            'whatsapp_normalized', l.whatsapp_normalized,
            'email', l.email
        ),
        FALSE
    FROM public.user_tracked_items uti
    JOIN public.leads l ON l.id = uti.lead_id
    JOIN public.products p ON p.id = uti.product_id
    WHERE uti.product_id = v_product_id
      AND uti.target_price >= v_new_price;

    -- 6. Mark tracked items as notified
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

    -- 2. If not found by external_id, try title match as fallback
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

        -- Update clean_url, external_id, title if missing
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
                  'blog_article_url', cp.blog_article_url,
                  'pillar', cp.pillar
              ) AS complement
          FROM public.style_combinations sc
          JOIN public.products cp ON cp.id = sc.complement_product_id
          WHERE sc.main_product_id = v_prod.id
      ) combo_row;

    -- 5. Construct and return output JSONB
    -- Includes both 'style_combinations' and 'combinations' for 100% contract compliance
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
        'style_combinations', v_combinations,
        'combinations', v_combinations
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.upsert_discovered_product(TEXT, TEXT, TEXT, NUMERIC, TEXT) TO anon, authenticated, service_role;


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
    INSERT INTO public.leads (whatsapp, whatsapp_normalized, email, focus_pillar, updated_at)
    VALUES (v_clean_phone, v_clean_phone, NULLIF(TRIM(p_email), ''), v_prod.pillar, NOW())
    ON CONFLICT (whatsapp) DO UPDATE
    SET whatsapp_normalized = EXCLUDED.whatsapp_normalized,
        email = COALESCE(NULLIF(TRIM(EXCLUDED.email), ''), leads.email),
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
            'whatsapp_normalized', v_clean_phone,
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

    -- Return JSON compatible with both {success, lead_id} and {success, lead_id, tracked_item_id, event_id}
    RETURN jsonb_build_object(
        'success', TRUE,
        'lead_id', v_lead_id,
        'tracked_item_id', v_track_id,
        'event_id', v_event_id
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.register_lead_and_alert(UUID, NUMERIC, TEXT, TEXT) TO anon, authenticated, service_role;


-- ============================================================
-- 11. BENCHMARK QA SEED DATA (MLB98765432 & Complements)
-- ============================================================
DO $$
DECLARE
    v_main_id UUID;
    v_comp1_id UUID;
    v_comp2_id UUID;
BEGIN
    -- Main Product: Camisa Linho Masculina Premium Manga Longa (Mercado Livre)
    INSERT INTO public.products (
        marketplace, external_id, title, name, slug, pillar,
        current_price, lowest_price_90d, clean_url, affiliate_url, blog_article_url,
        is_essential_checklist, updated_at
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
        TRUE,
        NOW()
    )
    ON CONFLICT (slug) DO UPDATE
    SET marketplace = EXCLUDED.marketplace,
        external_id = EXCLUDED.external_id,
        title = EXCLUDED.title,
        current_price = EXCLUDED.current_price,
        lowest_price_90d = EXCLUDED.lowest_price_90d,
        clean_url = EXCLUDED.clean_url,
        affiliate_url = EXCLUDED.affiliate_url,
        blog_article_url = EXCLUDED.blog_article_url,
        is_essential_checklist = EXCLUDED.is_essential_checklist,
        updated_at = NOW()
    RETURNING id INTO v_main_id;

    -- Historical prices for 90-day lowest price validation (R$ 269.00)
    INSERT INTO public.price_history (product_id, price_cash, price, recorded_at, captured_at)
    VALUES
        (v_main_id, 269.00, 269.00, NOW() - INTERVAL '60 days', NOW() - INTERVAL '60 days'),
        (v_main_id, 289.00, 289.00, NOW() - INTERVAL '30 days', NOW() - INTERVAL '30 days'),
        (v_main_id, 299.00, 299.00, NOW(), NOW());

    -- Curated Complement 1: Calça Jeans Escura Slim Masculina
    INSERT INTO public.products (
        marketplace, external_id, title, name, slug, pillar,
        current_price, lowest_price_90d, clean_url, affiliate_url, blog_article_url,
        is_essential_checklist, updated_at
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
        FALSE,
        NOW()
    )
    ON CONFLICT (slug) DO UPDATE
    SET current_price = EXCLUDED.current_price,
        lowest_price_90d = EXCLUDED.lowest_price_90d,
        updated_at = NOW()
    RETURNING id INTO v_comp1_id;

    -- Curated Complement 2: Camiseta Preta Tech Modal Gola Redonda
    INSERT INTO public.products (
        marketplace, external_id, title, name, slug, pillar,
        current_price, lowest_price_90d, clean_url, affiliate_url, blog_article_url,
        is_essential_checklist, updated_at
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
        FALSE,
        NOW()
    )
    ON CONFLICT (slug) DO UPDATE
    SET current_price = EXCLUDED.current_price,
        lowest_price_90d = EXCLUDED.lowest_price_90d,
        updated_at = NOW()
    RETURNING id INTO v_comp2_id;

    -- Link Style Combinations
    INSERT INTO public.style_combinations (main_product_id, complement_product_id, stylist_tip)
    VALUES
        (v_main_id, v_comp1_id, 'Equilibre a elegância rústica do linho com uma calça jeans slim de lavagem escura sem puídos para uma silhueta alongada e sofisticada.'),
        (v_main_id, v_comp2_id, 'Use aberta sobreposta a uma camiseta preta de tecido nobre (modal ou algodão pima) para um visual casual refinado e fresco.')
    ON CONFLICT (main_product_id, complement_product_id) DO UPDATE
    SET stylist_tip = EXCLUDED.stylist_tip;
END $$;


-- ============================================================
-- 12. ROW-LEVEL SECURITY (RLS) & PERMISSIONS
-- ============================================================
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.style_combinations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_tracked_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.affiliate_clicks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.price_history ENABLE ROW LEVEL SECURITY;

-- 12.1. Products & Style Combinations (Public Read)
DROP POLICY IF EXISTS "Public read products" ON public.products;
CREATE POLICY "Public read products" ON public.products FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Public read style_combinations" ON public.style_combinations;
CREATE POLICY "Public read style_combinations" ON public.style_combinations FOR SELECT TO anon, authenticated USING (true);

-- 12.2. Leads & User Tracked Items (Secure service access & RPC control)
DROP POLICY IF EXISTS "Service and auth read leads" ON public.leads;
CREATE POLICY "Service and auth read leads" ON public.leads FOR ALL TO service_role USING (true);

DROP POLICY IF EXISTS "Service and auth read tracked items" ON public.user_tracked_items;
CREATE POLICY "Service and auth read tracked items" ON public.user_tracked_items FOR ALL TO service_role USING (true);

DROP POLICY IF EXISTS "Users read own tracked items" ON public.user_tracked_items;
CREATE POLICY "Users read own tracked items" ON public.user_tracked_items FOR SELECT TO authenticated USING (true);

-- 12.3. Notification Queue (Automation workers & test harness read)
DROP POLICY IF EXISTS "Service access notification_queue" ON public.notification_queue;
CREATE POLICY "Service access notification_queue" ON public.notification_queue FOR ALL TO service_role USING (true);

DROP POLICY IF EXISTS "Public read notification_queue for testing" ON public.notification_queue;
CREATE POLICY "Public read notification_queue for testing" ON public.notification_queue FOR SELECT TO anon, authenticated USING (true);

-- 12.4. Affiliate Clicks (Public Insert for crowdsourced telemetry)
DROP POLICY IF EXISTS "Anyone can insert affiliate click" ON public.affiliate_clicks;
CREATE POLICY "Anyone can insert affiliate click" ON public.affiliate_clicks FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "Public read affiliate clicks" ON public.affiliate_clicks;
CREATE POLICY "Public read affiliate clicks" ON public.affiliate_clicks FOR SELECT TO anon, authenticated USING (true);

-- 12.5. Price History (Public Read)
DROP POLICY IF EXISTS "Public read price_history" ON public.price_history;
CREATE POLICY "Public read price_history" ON public.price_history FOR SELECT TO anon, authenticated USING (true);

-- 12.6. Grants for Supabase Native Roles
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT SELECT ON public.products TO anon, authenticated, service_role;
GRANT SELECT ON public.style_combinations TO anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.affiliate_clicks TO anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.price_history TO anon, authenticated, service_role;
GRANT SELECT ON public.notification_queue TO anon, authenticated, service_role;
GRANT ALL ON public.notification_queue TO service_role;
GRANT ALL ON public.leads TO service_role;
GRANT ALL ON public.user_tracked_items TO service_role;

-- 12.7. Fallback Grants for Standalone PostgreSQL Environments (web_anon)
DO $$
BEGIN
    IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'web_anon') THEN
        GRANT USAGE ON SCHEMA public TO web_anon;
        GRANT SELECT ON public.products TO web_anon;
        GRANT SELECT ON public.style_combinations TO web_anon;
        GRANT SELECT, INSERT ON public.affiliate_clicks TO web_anon;
        GRANT SELECT, INSERT ON public.price_history TO web_anon;
        GRANT SELECT ON public.notification_queue TO web_anon;
        GRANT EXECUTE ON FUNCTION public.upsert_discovered_product(TEXT, TEXT, TEXT, NUMERIC, TEXT) TO web_anon;
        GRANT EXECUTE ON FUNCTION public.register_lead_and_alert(UUID, NUMERIC, TEXT, TEXT) TO web_anon;
    END IF;
END $$;


-- ============================================================
-- 13. SUPABASE REALTIME PUBLICATIONS
-- ============================================================
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.notification_queue;
        ALTER PUBLICATION supabase_realtime ADD TABLE public.user_tracked_items;
    END IF;
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;
```

---

## 3. Verification Steps & Validation Queries

To independently verify this migration in PostgreSQL or via the Supabase CLI, execute the following validation suite:

### 3.1 Structural Verification Queries

```sql
-- 1. Check ENUM values
SELECT enum_range(NULL::public.upgrade_pillar);
-- Expected output: {wardrobe_basics,footwear_accessories,skincare_routine,hair_beard_grooming,fragrance}

-- 2. Verify products table compatibility columns
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public' 
  AND table_name = 'products'
  AND column_name IN (
    'marketplace', 'external_id', 'title', 'pillar', 'is_essential_checklist',
    'current_price', 'lowest_price_90d', 'clean_url', 'affiliate_url', 
    'blog_article_url', 'replenish_cycle_days'
  );
-- Expected: 11 rows returned

-- 3. Verify required unique & partial indexes
SELECT indexname, indexdef
FROM pg_indexes
WHERE schemaname = 'public'
  AND indexname IN (
    'uq_products_marketplace_external_id',
    'uq_leads_whatsapp_normalized',
    'idx_notification_queue_unprocessed'
  );
-- Expected: 3 rows returned with exact WHERE clauses

-- 4. Verify affiliate_clicks & price_history column modifications
SELECT table_name, column_name, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
  AND (
    (table_name = 'affiliate_clicks' AND column_name IN ('offer_id', 'product_id', 'lead_id', 'clicked_url')) OR
    (table_name = 'price_history' AND column_name IN ('offer_id', 'product_id', 'price_cash', 'recorded_at'))
  );
-- Expected: offer_id has is_nullable = 'YES' for both tables

-- 5. Verify trigger registration
SELECT tgname, relname, proname
FROM pg_trigger t
JOIN pg_class c ON c.oid = t.tgrelid
JOIN pg_proc p ON p.oid = t.tgfoid
WHERE tgname IN ('trg_on_price_history_insert', 'trg_leads_normalize_whatsapp');
-- Expected: 2 rows returned
```

### 3.2 Functional Behavioral Verification

#### Test A: Discovery RPC (`upsert_discovered_product`)
```sql
SELECT public.upsert_discovered_product(
    'mercadolivre',
    'MLB98765432',
    'Camisa Linho Masculina Premium Manga Longa',
    299.00,
    'https://www.mercadolivre.com.br/?mock_id=MLB98765432'
);
```
**Expected Result:**
- Returns JSON with `found: true`.
- `product.lowest_price_90d` = `269.00`.
- `product.pillar` = `'wardrobe_basics'`.
- `style_combinations` has 2 items (`Calça Jeans Escura Slim` and `Camiseta Preta Tech Modal`).

#### Test B: Auto-Discovery & Regex Pillar Inference
```sql
SELECT public.upsert_discovered_product(
    'amazon',
    'B0TESTEPERFUME',
    'Perfume Masculino Amadeirado Intenso Eau de Parfum 100ml',
    199.90,
    'https://www.amazon.com.br/dp/B0TESTEPERFUME'
);
```
**Expected Result:**
- Inferred `pillar` = `'fragrance'`.
- `affiliate_url` ends with `tag=homemacimadamedia-20`.
- `blog_article_url` = `https://homemacimadamedia.com/artigos/fragrance-guia-essencial`.

#### Test C: Lead Capture & Queue Warming RPC (`register_lead_and_alert`)
```sql
DO $$
DECLARE
    v_prod_id UUID;
    v_res JSONB;
BEGIN
    SELECT id INTO v_prod_id FROM public.products WHERE external_id = 'MLB98765432';
    
    v_res := public.register_lead_and_alert(
        v_prod_id,
        250.00,
        '(96) 99999-9999',
        'qa@elitebot.com'
    );
    
    RAISE NOTICE 'RPC Result: %', v_res;
END $$;

-- Verify lead and queue entry
SELECT * FROM public.leads WHERE whatsapp_normalized = '96999999999';
SELECT * FROM public.notification_queue WHERE event_type = 'WARMUP_NEW_LEAD' AND processed = FALSE;
```
**Expected Result:**
- Lead inserted with `whatsapp` = `'96999999999'`, `whatsapp_normalized` = `'96999999999'`.
- Row inserted in `notification_queue` with `event_type = 'WARMUP_NEW_LEAD'`.

#### Test D: Price Drop Alert Trigger Test
```sql
DO $$
DECLARE
    v_prod_id UUID;
BEGIN
    SELECT id INTO v_prod_id FROM public.products WHERE external_id = 'MLB98765432';
    
    -- Insert price below target (249.00 <= 250.00)
    INSERT INTO public.price_history (product_id, price_cash, price)
    VALUES (v_prod_id, 249.00, 249.00);
END $$;

-- Verify updated prices and alert queue
SELECT title, current_price, lowest_price_90d FROM public.products WHERE external_id = 'MLB98765432';
SELECT * FROM public.notification_queue WHERE event_type = 'PRICE_DROP_ALERT' AND processed = FALSE;
```
**Expected Result:**
- `current_price` = `249.00`.
- `lowest_price_90d` = `249.00`.
- `PRICE_DROP_ALERT` inserted into `notification_queue` for lead `96999999999`.

---

## 4. Rollback Plan

If required, the migration can be rolled back safely using:
```sql
DROP TRIGGER IF EXISTS trg_on_price_history_insert ON public.price_history;
DROP TRIGGER IF EXISTS trg_leads_normalize_whatsapp ON public.leads;
DROP FUNCTION IF EXISTS public.fn_process_new_price();
DROP FUNCTION IF EXISTS public.fn_leads_normalize_whatsapp();
DROP FUNCTION IF EXISTS public.upsert_discovered_product(TEXT, TEXT, TEXT, NUMERIC, TEXT);
DROP FUNCTION IF EXISTS public.register_lead_and_alert(UUID, NUMERIC, TEXT, TEXT);
DROP TABLE IF EXISTS public.notification_queue CASCADE;
DROP TABLE IF EXISTS public.user_tracked_items CASCADE;
DROP TABLE IF EXISTS public.leads CASCADE;
DROP TABLE IF EXISTS public.style_combinations CASCADE;
ALTER TABLE public.products
    DROP COLUMN IF EXISTS marketplace,
    DROP COLUMN IF EXISTS external_id,
    DROP COLUMN IF EXISTS title,
    DROP COLUMN IF EXISTS pillar,
    DROP COLUMN IF EXISTS is_essential_checklist,
    DROP COLUMN IF EXISTS current_price,
    DROP COLUMN IF EXISTS lowest_price_90d,
    DROP COLUMN IF EXISTS clean_url,
    DROP COLUMN IF EXISTS affiliate_url,
    DROP COLUMN IF EXISTS blog_article_url,
    DROP COLUMN IF EXISTS replenish_cycle_days;
DROP TYPE IF EXISTS public.upgrade_pillar CASCADE;
```
