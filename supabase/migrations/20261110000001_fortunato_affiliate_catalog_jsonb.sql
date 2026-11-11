-- ============================================================
-- ELITE BOT / FORTUNATO
-- Migration: 20261110000001_fortunato_affiliate_catalog_jsonb.sql
-- Architecture: Fortunato Affiliate Catalog & Telemetry (Two Gates Defense)
-- ============================================================

-- 1. SCHEMA
CREATE SCHEMA IF NOT EXISTS fortunato;

-- 2. TABLE: fortunato.products
CREATE TABLE IF NOT EXISTS fortunato.products (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    pillar TEXT NOT NULL,
    category TEXT NOT NULL CHECK (category IN ('roupa', 'calcado', 'perfume')),
    current_price NUMERIC(10,2) NOT NULL CHECK (current_price >= 0),
    lowest_price_90d NUMERIC(10,2) NOT NULL CHECK (lowest_price_90d >= 0),
    original_price NUMERIC(10,2) CHECK (original_price IS NULL OR original_price >= 0),
    clean_url TEXT NOT NULL,
    affiliate_url TEXT NOT NULL,
    image_url TEXT NOT NULL,
    blog_article_url TEXT,
    is_essential_checklist BOOLEAN NOT NULL DEFAULT false,
    is_full BOOLEAN NOT NULL DEFAULT true,
    seller_type TEXT NOT NULL CHECK (seller_type IN ('mercadolider_platinum', 'mercadolider_gold', 'official_store')),
    seller_name TEXT NOT NULL,
    rating_average NUMERIC(2,1) NOT NULL CHECK (rating_average >= 0 AND rating_average <= 5.0),
    rating_count INTEGER NOT NULL CHECK (rating_count >= 0),
    coupon TEXT,
    stylist_verdict TEXT NOT NULL,
    gatilho_pre_compra TEXT NOT NULL,
    especificacoes JSONB NOT NULL DEFAULT '{}'::jsonb,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Trigger Helper for updated_at in fortunato schema
CREATE OR REPLACE FUNCTION fortunato.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_fortunato_products_updated_at ON fortunato.products;
CREATE TRIGGER trg_fortunato_products_updated_at
    BEFORE UPDATE ON fortunato.products
    FOR EACH ROW
    EXECUTE FUNCTION fortunato.set_updated_at();

-- 3. SPECIALIZED INDICES ON fortunato.products
CREATE INDEX IF NOT EXISTS idx_fortunato_products_active 
    ON fortunato.products (is_active) 
    WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_fortunato_products_category 
    ON fortunato.products (category) 
    WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_fortunato_products_pillar 
    ON fortunato.products (pillar) 
    WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_fortunato_products_seller_type 
    ON fortunato.products (seller_type) 
    WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_fortunato_products_checklist 
    ON fortunato.products (is_essential_checklist) 
    WHERE is_essential_checklist = true AND is_active = true;

CREATE INDEX IF NOT EXISTS idx_fortunato_products_price 
    ON fortunato.products (current_price) 
    WHERE is_active = true;

-- GIN index on especificacoes using jsonb_path_ops
CREATE INDEX IF NOT EXISTS idx_fortunato_products_especificacoes 
    ON fortunato.products USING GIN (especificacoes jsonb_path_ops);

-- 4. TABLE: fortunato.affiliate_clicks (Telemetry)
CREATE TABLE IF NOT EXISTS fortunato.affiliate_clicks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id TEXT NOT NULL REFERENCES fortunato.products(id) ON DELETE CASCADE,
    source TEXT NOT NULL,
    reason TEXT,
    clicked_url TEXT,
    lead_id UUID,
    offer_id UUID,
    clicked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    metadata JSONB DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_fortunato_clicks_product 
    ON fortunato.affiliate_clicks (product_id);

CREATE INDEX IF NOT EXISTS idx_fortunato_clicks_clicked_at 
    ON fortunato.affiliate_clicks (clicked_at DESC);

CREATE INDEX IF NOT EXISTS idx_fortunato_clicks_source 
    ON fortunato.affiliate_clicks (source);

-- 5. TWO GATES DEFENSE (GRANTs + RLS)

-- Gate 1: Schema & Object Permissions
GRANT USAGE ON SCHEMA fortunato TO anon, authenticated, service_role;

GRANT SELECT ON fortunato.products TO anon, authenticated;
GRANT ALL ON fortunato.products TO service_role;

REVOKE ALL ON fortunato.affiliate_clicks FROM anon, authenticated;
GRANT INSERT ON fortunato.affiliate_clicks TO anon, authenticated;
GRANT ALL ON fortunato.affiliate_clicks TO service_role;

-- Standalone postgres fallback (web_anon)
DO $$
BEGIN
    IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'web_anon') THEN
        GRANT USAGE ON SCHEMA fortunato TO web_anon;
        GRANT SELECT ON fortunato.products TO web_anon;
        REVOKE ALL ON fortunato.affiliate_clicks FROM web_anon;
        GRANT INSERT ON fortunato.affiliate_clicks TO web_anon;
    END IF;
END $$;

-- Gate 2: Row Level Security (RLS)
ALTER TABLE fortunato.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE fortunato.affiliate_clicks ENABLE ROW LEVEL SECURITY;

-- fortunato.products: anon/authenticated only read active products
DROP POLICY IF EXISTS "Public read active products" ON fortunato.products;
CREATE POLICY "Public read active products" 
    ON fortunato.products 
    FOR SELECT 
    TO anon, authenticated 
    USING (is_active = true);

DROP POLICY IF EXISTS "Service role full control on products" ON fortunato.products;
CREATE POLICY "Service role full control on products" 
    ON fortunato.products 
    FOR ALL 
    TO service_role 
    USING (true) 
    WITH CHECK (true);

-- fortunato.affiliate_clicks: anon/authenticated can INSERT only; NO SELECT, UPDATE, or DELETE
DROP POLICY IF EXISTS "Anon and auth insert affiliate click" ON fortunato.affiliate_clicks;
CREATE POLICY "Anon and auth insert affiliate click" 
    ON fortunato.affiliate_clicks 
    FOR INSERT 
    TO anon, authenticated 
    WITH CHECK (true);

DROP POLICY IF EXISTS "Service role full control on affiliate clicks" ON fortunato.affiliate_clicks;
CREATE POLICY "Service role full control on affiliate clicks" 
    ON fortunato.affiliate_clicks 
    FOR ALL 
    TO service_role 
    USING (true) 
    WITH CHECK (true);

-- 6. CANONICAL SEEDS (Triplo Filtro de Autoridade — 12 Produtos)
INSERT INTO fortunato.products (
    id, title, name, slug, pillar, category, current_price, lowest_price_90d, original_price,
    clean_url, affiliate_url, image_url, blog_article_url, is_essential_checklist, is_full,
    seller_type, seller_name, rating_average, rating_count, coupon, stylist_verdict,
    gatilho_pre_compra, especificacoes, is_active, updated_at
) VALUES
-- 1. Camisa Linho Manga Longa
(
    'MLB3418529011',
    'Camisa Masculina 100% Linho Puro Manga Longa Slim Tradicional',
    'Camisa 100% Linho Puro Manga Longa Slim',
    'camisa-linho-puro-manga-longa-slim',
    'wardrobe_basics',
    'roupa',
    132.49,
    119.90,
    159.90,
    'https://produto.mercadolivre.com.br/MLB-3418529011-camisa-linho-puro-manga-longa-slim',
    'https://produto.mercadolivre.com.br/MLB-3418529011-camisa-linho-puro-manga-longa-slim?matt_tool=elitebot',
    'https://http2.mlstatic.com/D_NQ_NP_672583-MLB71891283921_092023-O.webp',
    'https://homemacimadamedia.com/artigos/camisa-linho-guia-estilo',
    true,
    true,
    'mercadolider_platinum',
    'Vicenza Alfaiataria',
    4.8,
    320,
    '10% OFF no Pix',
    'Fibra pura natural com excelente caimento sem esquentar nos dias quentes.',
    'Evite camisas 100% poliéster ou microfibra sintética no calor: esquentam e retêm odor. Esta peça em 100% Linho Puro garante respirabilidade térmica e caimento impecável.',
    '{"materia_prima": "100% Linho Puro", "composicao": "100% Linho", "manga": "Longa", "modelagem": "Slim", "respirabilidade": "Alta"}'::jsonb,
    true,
    NOW()
),
-- 2. Camisa Linho c/ Algodão Gola Padre
(
    'MLB3892716492',
    'Camisa Linho com Algodão Manga Longa Masculina Gola Padre',
    'Camisa Linho c/ Algodão Gola Padre Slim',
    'camisa-linho-algodao-gola-padre',
    'wardrobe_basics',
    'roupa',
    149.90,
    134.90,
    179.90,
    'https://produto.mercadolivre.com.br/MLB-3892716492-camisa-linho-algodao-gola-padre',
    'https://produto.mercadolivre.com.br/MLB-3892716492-camisa-linho-algodao-gola-padre?matt_tool=elitebot',
    'https://http2.mlstatic.com/D_NQ_NP_891273-MLB72918273910_102023-O.webp',
    'https://homemacimadamedia.com/artigos/camisa-linho-guia-estilo',
    true,
    true,
    'official_store',
    'Loja Oficial Hering',
    4.7,
    180,
    NULL,
    'A mistura nobre de linho e algodão mantém o frescor e amassa menos.',
    'Substitua tecidos sintéticos que pinicam por este blend natural de linho e algodão com gola padre casual chic.',
    '{"materia_prima": "Linho com Algodão", "composicao": "55% Linho, 45% Algodão", "gola": "Padre", "modelagem": "Slim", "respirabilidade": "Alta"}'::jsonb,
    true,
    NOW()
),
-- 3. Calça Chino Sarja Alfaiataria Slim
(
    'MLB3219847120',
    'Calça Sarja Masculina Slim Chino Alfaiataria com Elastano Bolso Faca',
    'Calça Chino Sarja Alfaiataria Slim',
    'calca-sarja-masculina-slim-chino',
    'wardrobe_basics',
    'roupa',
    139.90,
    124.90,
    169.90,
    'https://produto.mercadolivre.com.br/MLB-3219847120-calca-sarja-masculina-slim-chino',
    'https://produto.mercadolivre.com.br/MLB-3219847120-calca-sarja-masculina-slim-chino?matt_tool=elitebot',
    'https://http2.mlstatic.com/D_NQ_NP_918273-MLB71829384710_082023-O.webp',
    'https://homemacimadamedia.com/artigos/calca-chino-guia-estilo',
    true,
    true,
    'mercadolider_platinum',
    'Bespoke Alfaiataria',
    4.7,
    450,
    '5% OFF no Carrinho',
    'Corte slim sob medida que substitui o jeans tradicional com elegância.',
    'Evite calças de tecido sintético brilhante sem elastano. Esta Sarja Chino com elastano e bolso faca entrega o caimento da alfaiataria com conforto.',
    '{"materia_prima": "Sarja com Elastano", "composicao": "98% Algodão, 2% Elastano", "corte": "Slim Fit", "bolso": "Faca"}'::jsonb,
    true,
    NOW()
),
-- 4. Calça Alfaiataria Masculina Slim Fit
(
    'MLB3654129871',
    'Calça Social Masculina Alfaiataria Slim Fit Bolso Faca Premium',
    'Calça Alfaiataria Masculina Slim Fit',
    'calca-alfaiataria-slim-fit-social',
    'wardrobe_basics',
    'roupa',
    159.00,
    142.00,
    189.00,
    'https://produto.mercadolivre.com.br/MLB-3654129871-calca-alfaiataria-slim-fit-social',
    'https://produto.mercadolivre.com.br/MLB-3654129871-calca-alfaiataria-slim-fit-social?matt_tool=elitebot',
    'https://http2.mlstatic.com/D_NQ_NP_819283-MLB70192837491_072023-O.webp',
    'https://homemacimadamedia.com/artigos/calca-alfaiataria-guia-estilo',
    true,
    true,
    'mercadolider_gold',
    'Homem Elegante Store',
    4.6,
    210,
    NULL,
    'Silhueta alinhada perfeita para usar com tênis branco ou sapato de couro.',
    'Substitua calças sociais largas e pesadas de poliéster puro por esta alfaiataria slim fit moderna com acabamento premium.',
    '{"materia_prima": "Microfibra de Alfaiataria Premium", "corte": "Slim Fit", "bolso": "Faca", "ocasiao": "Trabalho e Eventos"}'::jsonb,
    true,
    NOW()
),
-- 5. Tênis Couro Legítimo Branco Minimalista
(
    'MLB2981746201',
    'Tênis Couro Legítimo Masculino Branco Casual Sola Caixa Reta Monobloco',
    'Tênis Couro Legítimo Branco Minimalista',
    'tenis-couro-legitimo-branco-casual',
    'footwear_accessories',
    'calcado',
    229.90,
    199.90,
    289.90,
    'https://produto.mercadolivre.com.br/MLB-2981746201-tenis-couro-legitimo-branco-casual',
    'https://produto.mercadolivre.com.br/MLB-2981746201-tenis-couro-legitimo-branco-casual?matt_tool=elitebot',
    'https://http2.mlstatic.com/D_NQ_NP_728192-MLB72918274019_112023-O.webp',
    'https://homemacimadamedia.com/artigos/tenis-branco-couro-guia',
    true,
    true,
    'official_store',
    'Loja Oficial Democrata',
    4.8,
    640,
    'CUPOM 15% OFF',
    'Sola reta costurada e couro macio: o maior curinga do guarda-roupa masculino.',
    'Evite sapatênis híbridos com amortecedores aparentes ou couro sintético PU que descasca. O couro legítimo com sola caixa reta monobloco é o maior curinga da elegância masculina.',
    '{"materia_prima": "100% Couro Bovino Legítimo", "solado": "Caixa Reta Monobloco Costurado", "palmilha": "PU Conforto", "cor": "Branco Puro"}'::jsonb,
    true,
    NOW()
),
-- 6. Camisa Oxford Masculina Slim Manga Longa
(
    'MLB3129487190',
    'Camisa Oxford Masculina Slim Manga Longa Algodão Fio Nobre',
    'Camisa Oxford Masculina Slim Manga Longa',
    'camisa-oxford-masculina-slim-fio-nobre',
    'wardrobe_basics',
    'roupa',
    119.90,
    107.90,
    149.90,
    'https://produto.mercadolivre.com.br/MLB-3129487190-camisa-oxford-masculina-slim-fio-nobre',
    'https://produto.mercadolivre.com.br/MLB-3129487190-camisa-oxford-masculina-slim-fio-nobre?matt_tool=elitebot',
    'https://http2.mlstatic.com/D_NQ_NP_681920-MLB71029384710_082023-O.webp',
    'https://homemacimadamedia.com/artigos/camisa-oxford-guia-estilo',
    true,
    true,
    'mercadolider_platinum',
    'Camisaria Imperial',
    4.7,
    510,
    NULL,
    'Trama encorpada com colarinho estruturado americano que transmite autoridade.',
    'Evite tecidos finos sintéticos que amarrotam facilmente. O tecido Oxford 100% algodão fio nobre com colarinho estruturado transmite autoridade imediata.',
    '{"materia_prima": "100% Algodão Fio Nobre", "tecido": "Oxford Encorpado", "colarinho": "Americano Botonê", "modelagem": "Slim"}'::jsonb,
    true,
    NOW()
),
-- 7. Sapato Loafer Couro Legítimo Café
(
    'MLB2891472910',
    'Sapato Loafer Masculino Couro Legítimo Café Sola Blaqueada Costurada',
    'Sapato Loafer Couro Legítimo Café',
    'sapato-loafer-couro-legitimo-cafe',
    'footwear_accessories',
    'calcado',
    249.90,
    219.90,
    319.90,
    'https://produto.mercadolivre.com.br/MLB-2891472910-sapato-loafer-couro-legitimo-cafe',
    'https://produto.mercadolivre.com.br/MLB-2891472910-sapato-loafer-couro-legitimo-cafe?matt_tool=elitebot',
    'https://http2.mlstatic.com/D_NQ_NP_829102-MLB72019283749_102023-O.webp',
    'https://homemacimadamedia.com/artigos/loafer-masculino-guia-estilo',
    true,
    true,
    'official_store',
    'Loja Oficial Ferracini',
    4.8,
    490,
    '10% OFF no Pix',
    'Construção blaqueada de alta durabilidade com tom marrom café sofisticado.',
    'Evite sapatos de bico fino exagerado ou couro sintético colado que descola na chuva. Este Loafer em couro legítimo blaqueado costurado é sinônimo de sofisticação sem esforço.',
    '{"materia_prima": "100% Couro Legítimo", "construcao": "Blaqueada Costurada", "solado": "Borracha Termoplástica Antiderrapante", "tom": "Marrom Café"}'::jsonb,
    true,
    NOW()
),
-- 8. Blazer Masculino Slim Fit Estruturado
(
    'MLB3198274019',
    'Blazer Masculino Slim Fit Alfaiataria Forrado Estruturado',
    'Blazer Masculino Slim Fit Estruturado',
    'blazer-masculino-slim-fit-alfaiataria',
    'wardrobe_basics',
    'roupa',
    289.90,
    259.00,
    359.00,
    'https://produto.mercadolivre.com.br/MLB-3198274019-blazer-masculino-slim-fit-alfaiataria',
    'https://produto.mercadolivre.com.br/MLB-3198274019-blazer-masculino-slim-fit-alfaiataria?matt_tool=elitebot',
    'https://http2.mlstatic.com/D_NQ_NP_901928-MLB71928374019_092023-O.webp',
    'https://homemacimadamedia.com/artigos/blazer-masculino-guia-estilo',
    true,
    true,
    'mercadolider_platinum',
    'Alfaiataria Moderna',
    4.6,
    270,
    NULL,
    'Ombreira leve com forro acetinado, perfeito para trabalho ou jantares.',
    'Evite paletós desestruturados ou folgados estilo anos 90. Este blazer slim fit forrado alinha a silhueta em reuniões ou eventos sociais.',
    '{"materia_prima": "Sarja Poliviscose Premium", "forro": "Acetinado", "modelagem": "Slim Fit", "abotoamento": "Dois Botões"}'::jsonb,
    true,
    NOW()
),
-- 9. Camiseta Tech Modal Preta Gola Redonda
(
    'MLB3401928471',
    'Camiseta Tech Modal Masculina Preta Gola Redonda Respirável Antibacteriana',
    'Camiseta Tech Modal Preta Gola Redonda',
    'camiseta-tech-modal-masculina-preta',
    'wardrobe_basics',
    'roupa',
    79.90,
    69.90,
    99.90,
    'https://produto.mercadolivre.com.br/MLB-3401928471-camiseta-tech-modal-masculina-preta',
    'https://produto.mercadolivre.com.br/MLB-3401928471-camiseta-tech-modal-masculina-preta?matt_tool=elitebot',
    'https://http2.mlstatic.com/D_NQ_NP_710293-MLB71829301928_092023-O.webp',
    'https://homemacimadamedia.com/artigos/camiseta-modal-guia-estilo',
    true,
    true,
    'mercadolider_platinum',
    'Minimal Basics Brasil',
    4.9,
    820,
    NULL,
    'Tecido com tecnologia modal: caimento fluido, não esquenta e não amassa.',
    'Evite camisetas de algodão comum que desbotam e perdem a forma da gola na terceira lavagem. A fibra Tech Modal mantém a cor preta intensa, não esquenta e tem toque sedoso.',
    '{"materia_prima": "Micro Modal Tecnológico", "composicao": "92% Modal, 8% Elastano", "tecnologia": "Antibacteriana e Antiodor", "gola": "Redonda Reforçada"}'::jsonb,
    true,
    NOW()
),
-- 10. Bota Chelsea Couro Legítimo Café
(
    'MLB3091827419',
    'Bota Chelsea Masculina Couro Legítimo Café Solado Tratorado Conforto',
    'Bota Chelsea Couro Legítimo Café',
    'bota-chelsea-masculina-couro-cafe',
    'footwear_accessories',
    'calcado',
    279.90,
    249.90,
    349.90,
    'https://produto.mercadolivre.com.br/MLB-3091827419-bota-chelsea-masculina-couro-cafe',
    'https://produto.mercadolivre.com.br/MLB-3091827419-bota-chelsea-masculina-couro-cafe?matt_tool=elitebot',
    'https://http2.mlstatic.com/D_NQ_NP_619283-MLB70291827391_072023-O.webp',
    'https://homemacimadamedia.com/artigos/bota-chelsea-guia-estilo',
    true,
    true,
    'official_store',
    'Loja Oficial Democrata',
    4.8,
    380,
    NULL,
    'Cano médio com elástico duplo reforçado: alta imponência visual para a noite.',
    'Evite botas sintéticas duras com zíperes frágeis. A Chelsea em couro legítimo café com elástico reforçado entrega conforto imediato e autoridade visual.',
    '{"materia_prima": "100% Couro Legítimo", "fechamento": "Elástico Duplo Reforçado", "solado": "Tratorado Antiderrapante", "cor": "Café"}'::jsonb,
    true,
    NOW()
),
-- 11. Jaqueta Masculina Suede Slim Marrom Café
(
    'MLB3301928471',
    'Jaqueta Masculina Suede Slim Marrom Café Forro Especial Alta Costura',
    'Jaqueta Masculina Suede Slim Marrom Café',
    'jaqueta-masculina-suede-slim-cafe',
    'wardrobe_basics',
    'roupa',
    239.90,
    209.90,
    299.90,
    'https://produto.mercadolivre.com.br/MLB-3301928471-jaqueta-masculina-suede-slim-cafe',
    'https://produto.mercadolivre.com.br/MLB-3301928471-jaqueta-masculina-suede-slim-cafe?matt_tool=elitebot',
    'https://http2.mlstatic.com/D_NQ_NP_891029-MLB72910293847_112023-O.webp',
    'https://homemacimadamedia.com/artigos/jaqueta-suede-guia-estilo',
    true,
    true,
    'mercadolider_platinum',
    'Leather & Suede Co.',
    4.7,
    340,
    '5% OFF Especial',
    'Textura suede nobre que fixa intensamente fragrâncias e adiciona camada rica ao look.',
    'Evite jaquetas de couro fake resinado (PU) que descascam no primeiro ano. O suede aveludado encorpado garante durabilidade, sofisticação e toque sensorial premium.',
    '{"materia_prima": "Suede Encorpado Premium", "forro": "Térmico Especial", "corte": "Slim Fit", "fechamento": "Zíper Metálico YKK"}'::jsonb,
    true,
    NOW()
),
-- 12. Malbec Black Eau de Toilette 100ml
(
    'MLB2691820491',
    'Perfume Masculino Amadeirado Intenso O Boticário Malbec Black 100ml Original',
    'Malbec Black Eau de Toilette 100ml',
    'perfume-masculino-malbec-black-100ml',
    'fragrance',
    'perfume',
    199.90,
    179.90,
    229.90,
    'https://produto.mercadolivre.com.br/MLB-2691820491-perfume-masculino-malbec-black-100ml',
    'https://produto.mercadolivre.com.br/MLB-2691820491-perfume-masculino-malbec-black-100ml?matt_tool=elitebot',
    'https://http2.mlstatic.com/D_NQ_NP_612984-MLB71928301928_092023-O.webp',
    'https://homemacimadamedia.com/artigos/malbec-black-resenha-completa',
    true,
    true,
    'official_store',
    'Loja Oficial O Boticário',
    4.8,
    1420,
    '10% OFF Primeira Compra',
    'Acorde Black Code com notas amadeiradas e orientais: rastro marcante de sofisticação noturna.',
    'Evite perfumes frescos ou cítricos para eventos e encontros noturnos: evaporam rápido e faltam presença. O acorde amadeirado intenso oriental com tecnologia Black Code projeta rastro marcante e duradouro.',
    '{"familia_olfativa": "Amadeirado Oriental", "concentracao": "Desodorante Colônia", "volume": "100ml", "fixacao": "8h a 10h", "notas_topo": "Canela, Cardamomo, Gengibre", "notas_fundo": "Acorde Black Code, Âmbar, Baunilha"}'::jsonb,
    true,
    NOW()
)
ON CONFLICT (id) DO UPDATE SET
    title = EXCLUDED.title,
    name = EXCLUDED.name,
    slug = EXCLUDED.slug,
    pillar = EXCLUDED.pillar,
    category = EXCLUDED.category,
    current_price = EXCLUDED.current_price,
    lowest_price_90d = EXCLUDED.lowest_price_90d,
    original_price = EXCLUDED.original_price,
    clean_url = EXCLUDED.clean_url,
    affiliate_url = EXCLUDED.affiliate_url,
    image_url = EXCLUDED.image_url,
    blog_article_url = EXCLUDED.blog_article_url,
    is_essential_checklist = EXCLUDED.is_essential_checklist,
    is_full = EXCLUDED.is_full,
    seller_type = EXCLUDED.seller_type,
    seller_name = EXCLUDED.seller_name,
    rating_average = EXCLUDED.rating_average,
    rating_count = EXCLUDED.rating_count,
    coupon = EXCLUDED.coupon,
    stylist_verdict = EXCLUDED.stylist_verdict,
    gatilho_pre_compra = EXCLUDED.gatilho_pre_compra,
    especificacoes = EXCLUDED.especificacoes,
    is_active = EXCLUDED.is_active,
    updated_at = NOW();
