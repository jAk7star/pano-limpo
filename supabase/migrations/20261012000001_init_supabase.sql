-- ============================================================
-- ELITE BOT — Guia do Homem Barato
-- Migration: 20261012000001_init_supabase
-- Architecture: Supabase Native (PostgreSQL 17 + pgvector + GoTrue Auth + RLS + Realtime)
-- ============================================================

-- 1. EXTENSIONS
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA extensions;

-- Garante que o tipo vector seja acessível no search_path padrão
SET search_path TO public, extensions;

-- ============================================================
-- 2. ENUMS
-- ============================================================

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'product_gender') THEN
        CREATE TYPE product_gender AS ENUM ('male', 'female', 'unisex');
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'availability_status') THEN
        CREATE TYPE availability_status AS ENUM ('in_stock', 'out_of_stock', 'pre_order', 'unknown');
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'identifier_type') THEN
        CREATE TYPE identifier_type AS ENUM ('ean', 'gtin', 'sku', 'mpn', 'brand_sku');
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'match_type') THEN
        CREATE TYPE match_type AS ENUM ('ean', 'gtin', 'sku', 'exact', 'semantic', 'manual');
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'deal_classification') THEN
        CREATE TYPE deal_classification AS ENUM ('excellent', 'good', 'normal', 'expensive');
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'coupon_discount_type') THEN
        CREATE TYPE coupon_discount_type AS ENUM ('percentage', 'fixed', 'free_shipping');
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'notification_channel_type') THEN
        CREATE TYPE notification_channel_type AS ENUM ('whatsapp', 'email', 'push');
    END IF;
END $$;


-- ============================================================
-- 3. CORE CATALOG TABLES (Categories, Brands, Products, Identifiers)
-- ============================================================

CREATE TABLE IF NOT EXISTS public.categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    parent_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
    name VARCHAR(120) NOT NULL,
    slug VARCHAR(140) NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.brands (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(160) NOT NULL,
    slug VARCHAR(180) NOT NULL UNIQUE,
    logo_url TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
    brand_id UUID REFERENCES public.brands(id) ON DELETE SET NULL,
    name VARCHAR(300) NOT NULL,
    slug VARCHAR(340) NOT NULL UNIQUE,
    description TEXT,
    product_type VARCHAR(100),
    gender product_gender NOT NULL DEFAULT 'male',
    size_value NUMERIC(12,3),
    size_unit VARCHAR(30),
    image_url TEXT,
    -- Vetor para Semantic Matching (Gemini text-embedding-004: 768 dimensões)
    embedding extensions.vector(768),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.product_identifiers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    identifier_type identifier_type NOT NULL,
    identifier_value VARCHAR(255) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_product_identifier UNIQUE (identifier_type, identifier_value)
);


-- ============================================================
-- 4. E-COMMERCE & MONITORING TABLES (Stores, Offers, Coupons, History)
-- ============================================================

CREATE TABLE IF NOT EXISTS public.stores (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(160) NOT NULL,
    slug VARCHAR(180) NOT NULL UNIQUE,
    domain VARCHAR(255) NOT NULL UNIQUE,
    logo_url TEXT,
    affiliate_network VARCHAR(100),
    affiliate_base_url TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.offers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    external_product_id VARCHAR(255),
    product_url TEXT NOT NULL,
    affiliate_url TEXT,
    title VARCHAR(500),
    price NUMERIC(12,2) NOT NULL,
    original_price NUMERIC(12,2),
    currency CHAR(3) NOT NULL DEFAULT 'BRL',
    availability availability_status NOT NULL DEFAULT 'unknown',
    seller_name VARCHAR(255),
    shipping_price NUMERIC(12,2) NOT NULL DEFAULT 0,
    last_checked_at TIMESTAMPTZ DEFAULT NOW(),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_offer_price CHECK (price >= 0),
    CONSTRAINT chk_offer_original_price CHECK (original_price IS NULL OR original_price >= 0),
    CONSTRAINT chk_offer_shipping CHECK (shipping_price >= 0)
);

CREATE TABLE IF NOT EXISTS public.coupons (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    code VARCHAR(80) NOT NULL,
    description VARCHAR(300),
    discount_type coupon_discount_type NOT NULL DEFAULT 'percentage',
    discount_value NUMERIC(12,2) NOT NULL DEFAULT 0,
    min_spend NUMERIC(12,2) DEFAULT 0,
    affiliate_url TEXT,
    is_verified BOOLEAN NOT NULL DEFAULT TRUE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_store_coupon_code UNIQUE (store_id, code),
    CONSTRAINT chk_coupon_discount CHECK (discount_value >= 0)
);

CREATE TABLE IF NOT EXISTS public.price_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    offer_id UUID NOT NULL REFERENCES public.offers(id) ON DELETE CASCADE,
    price NUMERIC(12,2) NOT NULL,
    original_price NUMERIC(12,2),
    shipping_price NUMERIC(12,2) NOT NULL DEFAULT 0,
    captured_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_history_price CHECK (price >= 0),
    CONSTRAINT chk_history_shipping CHECK (shipping_price >= 0)
);


-- ============================================================
-- 5. INTELLIGENCE & SCORING TABLES (Matches, Deal Scores)
-- ============================================================

CREATE TABLE IF NOT EXISTS public.product_matches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    offer_id UUID NOT NULL REFERENCES public.offers(id) ON DELETE CASCADE,
    match_type match_type NOT NULL,
    confidence NUMERIC(5,4) NOT NULL DEFAULT 0,
    verified BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_match_confidence CHECK (confidence >= 0 AND confidence <= 1),
    CONSTRAINT uq_product_offer_match UNIQUE (product_id, offer_id)
);

CREATE TABLE IF NOT EXISTS public.deal_scores (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    offer_id UUID NOT NULL REFERENCES public.offers(id) ON DELETE CASCADE,
    score NUMERIC(5,2) NOT NULL,
    classification deal_classification NOT NULL,
    current_price NUMERIC(12,2) NOT NULL,
    average_price NUMERIC(12,2),
    lowest_price NUMERIC(12,2),
    discount_percentage NUMERIC(7,2),
    calculated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_deal_score CHECK (score >= 0 AND score <= 100)
);


-- ============================================================
-- 6. USERS / PROFILES, ALERTS & MONETIZATION (Supabase Auth Linked)
-- ============================================================

CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    display_name VARCHAR(160),
    email VARCHAR(255),
    whatsapp_phone VARCHAR(40),
    notification_channel notification_channel_type NOT NULL DEFAULT 'email',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- View de compatibilidade para códigos legados que consultam public.users
CREATE OR REPLACE VIEW public.users AS
SELECT id, display_name, email, whatsapp_phone, notification_channel, created_at, updated_at
FROM public.profiles;

-- Trigger automática: Cria perfil em public.profiles assim que um usuário se registra no Supabase Auth
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
    INSERT INTO public.profiles (id, display_name, email)
    VALUES (
        NEW.id,
        COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1)),
        NEW.email
    )
    ON CONFLICT (id) DO NOTHING;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE TABLE IF NOT EXISTS public.alerts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE DEFAULT auth.uid(),
    product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    target_price NUMERIC(12,2) NOT NULL,
    currency CHAR(3) NOT NULL DEFAULT 'BRL',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    last_triggered_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_alert_target_price CHECK (target_price >= 0)
);

CREATE TABLE IF NOT EXISTS public.affiliate_clicks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL DEFAULT auth.uid(),
    offer_id UUID NOT NULL REFERENCES public.offers(id) ON DELETE CASCADE,
    source VARCHAR(50) NOT NULL,
    campaign VARCHAR(150),
    clicked_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- ============================================================
-- 7. INDEXES (B-Tree & HNSW Vector Index)
-- ============================================================

CREATE INDEX IF NOT EXISTS idx_categories_parent ON public.categories(parent_id);
CREATE INDEX IF NOT EXISTS idx_products_category ON public.products(category_id);
CREATE INDEX IF NOT EXISTS idx_products_brand ON public.products(brand_id);
CREATE INDEX IF NOT EXISTS idx_products_type ON public.products(product_type);
CREATE INDEX IF NOT EXISTS idx_products_gender ON public.products(gender);

-- Índice Vetorial HNSW para busca de similaridade de cosseno em milissegundos
CREATE INDEX IF NOT EXISTS idx_products_embedding_hnsw
    ON public.products USING hnsw (embedding extensions.vector_cosine_ops)
    WITH (m = 16, ef_construction = 64);

CREATE INDEX IF NOT EXISTS idx_identifiers_product ON public.product_identifiers(product_id);
CREATE INDEX IF NOT EXISTS idx_identifiers_value ON public.product_identifiers(identifier_value);

CREATE INDEX IF NOT EXISTS idx_offers_product ON public.offers(product_id);
CREATE INDEX IF NOT EXISTS idx_offers_store ON public.offers(store_id);
CREATE INDEX IF NOT EXISTS idx_offers_price ON public.offers(price);
CREATE INDEX IF NOT EXISTS idx_offers_active ON public.offers(is_active);
CREATE INDEX IF NOT EXISTS idx_offers_product_active_price ON public.offers(product_id, is_active, price);

CREATE INDEX IF NOT EXISTS idx_coupons_store_active ON public.coupons(store_id, is_active);

CREATE INDEX IF NOT EXISTS idx_price_history_offer ON public.price_history(offer_id);
CREATE INDEX IF NOT EXISTS idx_price_history_captured ON public.price_history(captured_at DESC);

CREATE INDEX IF NOT EXISTS idx_matches_product ON public.product_matches(product_id);
CREATE INDEX IF NOT EXISTS idx_matches_offer ON public.product_matches(offer_id);

CREATE INDEX IF NOT EXISTS idx_deal_scores_offer ON public.deal_scores(offer_id);
CREATE INDEX IF NOT EXISTS idx_deal_scores_calculated ON public.deal_scores(calculated_at DESC);

CREATE INDEX IF NOT EXISTS idx_alerts_user ON public.alerts(user_id);
CREATE INDEX IF NOT EXISTS idx_alerts_product ON public.alerts(product_id);
CREATE INDEX IF NOT EXISTS idx_alerts_active ON public.alerts(is_active);

CREATE INDEX IF NOT EXISTS idx_affiliate_clicks_offer ON public.affiliate_clicks(offer_id);
CREATE INDEX IF NOT EXISTS idx_affiliate_clicks_user ON public.affiliate_clicks(user_id);
CREATE INDEX IF NOT EXISTS idx_affiliate_clicks_date ON public.affiliate_clicks(clicked_at DESC);


-- ============================================================
-- 8. VIEWS (Public Read Optimized for Chrome Extension)
-- ============================================================

CREATE OR REPLACE VIEW public.best_product_offers AS
SELECT
    o.product_id,
    p.name AS product_name,
    o.id AS offer_id,
    o.store_id,
    s.name AS store_name,
    s.domain AS store_domain,
    o.price,
    o.original_price,
    o.shipping_price,
    (o.price + o.shipping_price) AS total_price,
    o.currency,
    o.availability,
    o.product_url,
    o.affiliate_url,
    ds.score,
    ds.classification,
    o.last_checked_at
FROM public.offers o
JOIN public.stores s ON s.id = o.store_id
JOIN public.products p ON p.id = o.product_id
LEFT JOIN LATERAL (
    SELECT d.score, d.classification
    FROM public.deal_scores d
    WHERE d.offer_id = o.id
    ORDER BY d.calculated_at DESC
    LIMIT 1
) ds ON TRUE
WHERE o.is_active = TRUE
  AND s.is_active = TRUE;

CREATE OR REPLACE VIEW public.product_price_history AS
SELECT
    p.id AS product_id,
    p.name AS product_name,
    o.id AS offer_id,
    s.id AS store_id,
    s.name AS store_name,
    ph.price,
    ph.original_price,
    ph.shipping_price,
    (ph.price + ph.shipping_price) AS total_price,
    ph.captured_at
FROM public.price_history ph
JOIN public.offers o ON o.id = ph.offer_id
JOIN public.products p ON p.id = o.product_id
JOIN public.stores s ON s.id = o.store_id;

CREATE OR REPLACE VIEW public.product_deal_summary AS
WITH offer_stats AS (
    SELECT
        o.product_id,
        MIN(o.price + o.shipping_price) AS current_best_price,
        AVG(o.price + o.shipping_price) AS current_average_price
    FROM public.offers o
    WHERE o.is_active = TRUE
    GROUP BY o.product_id
),
history_stats AS (
    SELECT
        o.product_id,
        AVG(ph.price + ph.shipping_price) AS historical_average_price,
        MIN(ph.price + ph.shipping_price) AS historical_lowest_price
    FROM public.price_history ph
    JOIN public.offers o ON o.id = ph.offer_id
    GROUP BY o.product_id
),
best_score AS (
    SELECT DISTINCT ON (o.product_id)
        o.product_id,
        ds.score,
        ds.classification
    FROM public.offers o
    JOIN public.deal_scores ds ON ds.offer_id = o.id
    ORDER BY o.product_id, ds.score DESC, ds.calculated_at DESC
)
SELECT
    os.product_id,
    os.current_best_price,
    COALESCE(hs.historical_average_price, os.current_average_price) AS average_price,
    hs.historical_lowest_price AS lowest_price,
    bs.score,
    bs.classification
FROM offer_stats os
LEFT JOIN history_stats hs ON hs.product_id = os.product_id
LEFT JOIN best_score bs ON bs.product_id = os.product_id;


-- ============================================================
-- 9. RPC FUNCTIONS (Cascade Matching: EAN -> Title -> Vector Semantic)
-- ============================================================

-- 9.1. Busca Semântica por Vetor (pgvector)
CREATE OR REPLACE FUNCTION public.match_product_semantic(
    query_embedding extensions.vector(768),
    similarity_threshold FLOAT DEFAULT 0.78,
    match_count INT DEFAULT 5
)
RETURNS TABLE (
    product_id UUID,
    name VARCHAR,
    slug VARCHAR,
    similarity FLOAT
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER SET search_path = public, extensions
AS $$
BEGIN
    RETURN QUERY
    SELECT
        p.id AS product_id,
        p.name,
        p.slug,
        (1 - (p.embedding <=> query_embedding))::FLOAT AS similarity
    FROM public.products p
    WHERE p.embedding IS NOT NULL
      AND (1 - (p.embedding <=> query_embedding)) >= similarity_threshold
    ORDER BY p.embedding <=> query_embedding ASC
    LIMIT match_count;
END;
$$;

-- 9.2. Match Determinístico + Validação de Variantes (EAN + Título)
CREATE OR REPLACE FUNCTION public.match_product(
    p_title TEXT,
    p_ean TEXT DEFAULT NULL,
    p_domain TEXT DEFAULT NULL
)
RETURNS TABLE (
    product_id UUID,
    name VARCHAR,
    slug VARCHAR,
    confidence NUMERIC
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
    v_prod_id UUID;
    v_prod_name VARCHAR;
    v_prod_slug VARCHAR;
BEGIN
    -- Camada 1: Match Exato por EAN / GTIN (Custo Zero, Confiança 100%)
    IF p_ean IS NOT NULL AND TRIM(p_ean) <> '' THEN
        SELECT p.id, p.name, p.slug INTO v_prod_id, v_prod_name, v_prod_slug
          FROM public.products p
          JOIN public.product_identifiers pi ON pi.product_id = p.id
         WHERE pi.identifier_value = TRIM(p_ean)
         LIMIT 1;

        IF v_prod_id IS NOT NULL THEN
            RETURN QUERY SELECT v_prod_id, v_prod_name, v_prod_slug, 100.0::NUMERIC;
            RETURN;
        END IF;
    END IF;

    -- Camada 2: Match por Título com Proteção de Flankers/Variantes
    IF p_title IS NOT NULL AND LENGTH(TRIM(p_title)) > 3 THEN
        SELECT p.id, p.name, p.slug INTO v_prod_id, v_prod_name, v_prod_slug
          FROM public.products p
         WHERE (
            LOWER(p_title) ILIKE '%' || LOWER(p.name) || '%'
            OR LOWER(p.name) ILIKE '%' || LOWER(TRIM(p_title)) || '%'
         )
         AND (
            (LOWER(p_title) NOT LIKE '%extremo%' OR LOWER(p.name) LIKE '%extremo%') AND
            (LOWER(p_title) NOT LIKE '%aventura%' OR LOWER(p.name) LIKE '%aventura%') AND
            (LOWER(p_title) NOT LIKE '%oceano%' OR LOWER(p.name) LIKE '%oceano%') AND
            (LOWER(p_title) NOT LIKE '%urbe%' OR LOWER(p.name) LIKE '%urbe%') AND
            (LOWER(p_title) NOT LIKE '%pulso%' OR LOWER(p.name) LIKE '%pulso%') AND
            (LOWER(p_title) NOT LIKE '%vital%' OR LOWER(p.name) LIKE '%vital%') AND
            (LOWER(p_title) NOT LIKE '%aero%' OR LOWER(p.name) LIKE '%aero%') AND
            (LOWER(p_title) NOT LIKE '%black%' OR LOWER(p.name) LIKE '%black%') AND
            (LOWER(p_title) NOT LIKE '%gold%' OR LOWER(p.name) LIKE '%gold%') AND
            (LOWER(p_title) NOT LIKE '%intense%' OR LOWER(p.name) LIKE '%intense%') AND
            (LOWER(p_title) NOT LIKE '%absoluto%' OR LOWER(p.name) LIKE '%absoluto%') AND
            (LOWER(p_title) NOT LIKE '%bleu%' OR LOWER(p.name) LIKE '%bleu%') AND
            (LOWER(p_title) NOT LIKE '%santal%' OR LOWER(p.name) LIKE '%santal%') AND
            (LOWER(p_title) NOT LIKE '%infinity%' OR LOWER(p.name) LIKE '%infinity%') AND
            (LOWER(p_title) NOT LIKE '%bomb%' OR LOWER(p.name) LIKE '%bomb%') AND
            (LOWER(p_title) NOT LIKE '%botanic%' OR LOWER(p.name) LIKE '%botanic%') AND
            (LOWER(p_title) NOT LIKE '%clash%' OR LOWER(p.name) LIKE '%clash%') AND
            (LOWER(p_title) NOT LIKE '%original%' OR LOWER(p.name) LIKE '%original%')
         )
         ORDER BY LENGTH(p.name) DESC
         LIMIT 1;

        IF v_prod_id IS NOT NULL THEN
            RETURN QUERY SELECT v_prod_id, v_prod_name, v_prod_slug, 95.0::NUMERIC;
            RETURN;
        END IF;
    END IF;

    RETURN;
END;
$$;


-- ============================================================
-- 10. UPDATED_AT TRIGGERS
-- ============================================================

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_categories_updated_at ON public.categories;
CREATE TRIGGER trg_categories_updated_at BEFORE UPDATE ON public.categories FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_brands_updated_at ON public.brands;
CREATE TRIGGER trg_brands_updated_at BEFORE UPDATE ON public.brands FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_products_updated_at ON public.products;
CREATE TRIGGER trg_products_updated_at BEFORE UPDATE ON public.products FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_stores_updated_at ON public.stores;
CREATE TRIGGER trg_stores_updated_at BEFORE UPDATE ON public.stores FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_offers_updated_at ON public.offers;
CREATE TRIGGER trg_offers_updated_at BEFORE UPDATE ON public.offers FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_coupons_updated_at ON public.coupons;
CREATE TRIGGER trg_coupons_updated_at BEFORE UPDATE ON public.coupons FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_alerts_updated_at ON public.alerts;
CREATE TRIGGER trg_alerts_updated_at BEFORE UPDATE ON public.alerts FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


-- ============================================================
-- 11. ROW-LEVEL SECURITY (RLS) & SUPABASE NATIVE PERMISSIONS
-- ============================================================

ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brands ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_identifiers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.price_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deal_scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.affiliate_clicks ENABLE ROW LEVEL SECURITY;

-- Políticas de Leitura Pública (Modo Híbrido: Extensão funciona sem login para consulta de preços e cupons)
CREATE POLICY "Public read categories" ON public.categories FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Public read brands" ON public.brands FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Public read products" ON public.products FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Public read product_identifiers" ON public.product_identifiers FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Public read stores" ON public.stores FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Public read offers" ON public.offers FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Public read coupons" ON public.coupons FOR SELECT TO anon, authenticated USING (is_active = true);
CREATE POLICY "Public read price_history" ON public.price_history FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Public read product_matches" ON public.product_matches FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Public read deal_scores" ON public.deal_scores FOR SELECT TO anon, authenticated USING (true);

-- Políticas de Perfil de Usuário (Isolamento estrito por auth.uid())
CREATE POLICY "Users can view own profile" ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
CREATE POLICY "Users can insert own profile" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);

-- Políticas de Alertas de Preço (Suporta criação autenticada e modo demonstração híbrido)
CREATE POLICY "Users can view own alerts" ON public.alerts FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can create alerts" ON public.alerts FOR INSERT TO anon, authenticated WITH CHECK (auth.uid() = user_id OR user_id IS NULL);
CREATE POLICY "Users can update own alerts" ON public.alerts FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can delete own alerts" ON public.alerts FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- Políticas de Cliques de Afiliados (Qualquer visitante da extensão pode registrar clique)
CREATE POLICY "Anyone can insert affiliate click" ON public.affiliate_clicks FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "Users can view own clicks" ON public.affiliate_clicks FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- Permissões de Execução de Views e Funções para roles anon e authenticated
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT SELECT ON public.best_product_offers TO anon, authenticated, service_role;
GRANT SELECT ON public.product_price_history TO anon, authenticated, service_role;
GRANT SELECT ON public.product_deal_summary TO anon, authenticated, service_role;
GRANT SELECT ON public.users TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.match_product(TEXT, TEXT, TEXT) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.match_product_semantic(extensions.vector, FLOAT, INT) TO anon, authenticated, service_role;


-- ============================================================
-- 12. SUPABASE REALTIME PUBLICATIONS
-- ============================================================

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.offers;
        ALTER PUBLICATION supabase_realtime ADD TABLE public.coupons;
        ALTER PUBLICATION supabase_realtime ADD TABLE public.alerts;
    END IF;
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;
