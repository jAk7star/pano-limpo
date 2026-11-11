# Handoff Report — Explorer M4.2 (Generation 3)

**Author**: `explorer_m4_2_gen3`  
**Mission**: Technical exploration of URL parsing heuristics, slug/ID generation, consultative `gatilho_pre_compra` generators, and JSONB `especificacoes` structure for `scripts/ingest-curated-product.ts`.  
**Target Milestone**: Milestone 4 — PO Ingestion CLI & Test Suite Validation  
**Date**: 2026-11-10T21:02:00Z  

---

## 1. Observation

### 1.1 Existing URL Normalization & ID Extraction (`extension/src/services/productUrl.ts`)
1. **Sanitization Logic (`normalizeUrl`, lines 65–89)**:
   - Removes common tracking query parameters: `utm_source`, `utm_medium`, `utm_campaign`, `utm_term`, `utm_content`, `gclid`, `fbclid`, `ref`, `affiliate_id`, `tag`, `matt_tool`, `matt_word`, `matt_campaign`.
   - Rebuilds clean URL as `${parsed.origin}${parsed.pathname}${cleanSearch ? '?' + cleanSearch : ''}`.
2. **Marketplace & Identifier Extraction (`extractMarketplaceAndExternalId`, lines 135–213)**:
   - **Mercado Livre**:
     - Query parameters evaluated: `mock_id`, `wid`, `item_id`, and `pdp_filters` containing `item_id[=:]\s*(MLBU?-?\d+)`.
     - URL pathname patterns:
       - Match `item_id(?:%3A|:|=)(MLBU?-?\d+)`
       - Match `/(MLBU?-?\d+)/i` (e.g. `/MLB-3418529011-camisa-linho-...` or `/p/MLB3418529011` or `/up/MLBU3748533135`)
     - Identifier sanitization: removes hyphens (`-`), converts to uppercase: e.g. `MLB-3418529011` → `MLB3418529011`.
   - **Amazon Brasil**:
     - Evaluates hostname for `amazon.com.br` or `amazon.com`.
     - URL patterns: `/\/dp\/([A-Z0-9]{10})/i` or `/\/gp\/product\/([A-Z0-9]{10})/i`.
     - Extracts 10-character alphanumeric ASIN (e.g. `B0CX23XYZ1`).
3. **Tab Context Title Inference (`extractProductFromTabUrl`, lines 412–473)**:
   - Path segment slug extraction:
     - Catalog match: `path.match(/\/([a-z0-9-]+)\/(?:p|up)(?:\/|$)/i)`
     - Item slug match: `path.match(/\/MLBU?-?\d+-([a-z0-9-]+?)(?:-?_JM)?(?:\/|$)/i)`
   - Converts slug tokens into capitalized title (e.g. `camisa-linho-puro-manga-longa-slim` → `"Camisa Linho Puro Manga Longa Slim"`).

### 1.2 Database Schema & Constraints (`supabase/migrations/20261110000001_fortunato_affiliate_catalog_jsonb.sql`)
1. **Target Table**: `fortunato.products` (lines 11–38)
   - `id TEXT PRIMARY KEY` (e.g. `MLB3418529011` or Amazon ASIN `B0MODALPRETO`)
   - `title TEXT NOT NULL`
   - `name TEXT NOT NULL`
   - `slug TEXT NOT NULL UNIQUE`
   - `pillar TEXT NOT NULL` (`wardrobe_basics`, `footwear_accessories`, `fragrance`)
   - `category TEXT NOT NULL CHECK (category IN ('roupa', 'calcado', 'perfume'))`
   - `current_price NUMERIC(10,2) NOT NULL CHECK (current_price >= 0)`
   - `lowest_price_90d NUMERIC(10,2) NOT NULL CHECK (lowest_price_90d >= 0)`
   - `original_price NUMERIC(10,2) CHECK (original_price IS NULL OR original_price >= 0)`
   - `clean_url TEXT NOT NULL` (Zero tracking params)
   - `affiliate_url TEXT NOT NULL` (Decorated with affiliate tracking parameters)
   - `image_url TEXT NOT NULL`
   - `blog_article_url TEXT` (Nullable)
   - `is_essential_checklist BOOLEAN NOT NULL DEFAULT false`
   - `is_full BOOLEAN NOT NULL DEFAULT true`
   - `seller_type TEXT NOT NULL CHECK (seller_type IN ('mercadolider_platinum', 'mercadolider_gold', 'official_store'))`
   - `seller_name TEXT NOT NULL`
   - `rating_average NUMERIC(2,1) NOT NULL CHECK (rating_average >= 0 AND rating_average <= 5.0)`
   - `rating_count INTEGER NOT NULL CHECK (rating_count >= 0)`
   - `coupon TEXT` (Nullable)
   - `stylist_verdict TEXT NOT NULL`
   - `gatilho_pre_compra TEXT NOT NULL`
   - `especificacoes JSONB NOT NULL DEFAULT '{}'::jsonb`
   - `is_active BOOLEAN NOT NULL DEFAULT true`
2. **Specialized GIN Index (line 81)**:
   ```sql
   CREATE INDEX IF NOT EXISTS idx_fortunato_products_especificacoes 
       ON fortunato.products USING GIN (especificacoes jsonb_path_ops);
   ```
3. **Security & Two Gates Authorization (lines 109–164)**:
   - `anon` and `authenticated`: `GRANT SELECT ON fortunato.products` with RLS `USING (is_active = true)`.
   - `service_role`: `GRANT ALL ON fortunato.products` with full control.
   - **Crucial Security Consequence**: PostgREST HTTP `POST /products` with `resolution=merge-duplicates` **requires** the `service_role` key. The `anon` role is read-only on `fortunato.products`.

### 1.3 Affiliate Decoration (`extension/src/services/affiliates.ts`)
- Mercado Livre rule: `matt_tool=elitebot`, `matt_word=homem_barato`.
- Amazon rule: `tag=homemacimadamedia-20`.
- Guards against inactive ports (`localhost:3002`).

### 1.4 Content Script DOM & Specifications Matcher (`extension/src/content-script/index.ts`)
- Extractor `extractSpecificationsFromDOM` (lines 378–491) normalizes DOM keys into snake_case:
  - `cleanKey.includes('composicao')` → `specs.composicao`
  - `cleanKey.includes('material_principal') || cleanKey.includes('materia_prima')` → `specs.materialPrincipal`
  - `cleanKey.includes('tecido')` → `specs.tecido`
  - `cleanKey.includes('materia_externa') || cleanKey.includes('material_do_calcado')` → `specs.materiaExterna`
- `analyzeSalvaCompras` (lines 682–800) checks:
  - Synthetic fabrics in shirts/summer garments (100% poliéster, sintético, microfibra).
  - Synthetic fabrics in tailoring pants (100% poliéster sem elastano).
  - Synthetic PU in footwear.
  - Seller reputation (<4.5★ or unranked/no medal).

---

## 2. Logic Chain

### 2.1 URL Parsing & Clean Canonical URL Derivation
1. **Observation**: Raw announcement URLs provided by the PO may include campaign parameters, UTMs, referral IDs, search filters (`pdp_filters=item_id:...`), and `#hash` anchors.
2. **Deduction**: A clean product URL must represent the canonical permalink without query strings:
   - For Mercado Livre:
     - Pattern `/MLB-?(\d+)-([a-z0-9-]+?)(?:-?_JM)?$/i` → `https://produto.mercadolivre.com.br/MLB-$1-$2`
     - Pattern `/p/(MLB\d+)` → `https://www.mercadolivre.com.br/p/$1`
     - Pattern `/up/(MLBU\d+)` with `pdp_filters=item_id:(MLB\d+)` → `https://produto.mercadolivre.com.br/$1`
     - Fallback: `parsed.origin + parsed.pathname` stripped of all query parameters and hash anchors.
   - For Amazon Brasil:
     - ASIN match: `https://www.amazon.com.br/dp/${asin}`
3. **Product ID Extraction**:
   - For Mercado Livre: Extracts the canonical ID without hyphens (`MLB` + digits), e.g. `MLB3418529011`.
   - For Amazon: Extracts 10-char ASIN (e.g. `B0MODALPRETO` or `B0CX23XYZ1`). Can be prefixed as `AMZ_${asin}` or direct ASIN.

### 2.2 Slug Generation Heuristics
1. **Observation**: In `fortunato.products`, `slug` is `TEXT NOT NULL UNIQUE`. Existing seeds use 4 to 6 descriptive kebab-case tokens (e.g. `camisa-linho-puro-manga-longa-slim`, `calca-sarja-masculina-slim-chino`, `tenis-couro-legitimo-branco-casual`).
2. **Deduction**: The slug generation algorithm must:
   - Normalize Unicode accents: `str.normalize('NFD').replace(/[\u0300-\u036f]/g, '')`
   - Lowercase and trim: `str.toLowerCase().trim()`
   - Remove stopwords or noise words if present (e.g., `de`, `da`, `do`, `com`, `para`, `em`, `e`, `masculina`, `masculino` if desired, or retain essential context).
   - Replace any non-alphanumeric character with hyphen: `replace(/[^a-z0-9]+/g, '-')`
   - Collapse repetitive hyphens: `replace(/-+/g, '-').replace(/^-+|-+$/g, '')`
   - Truncate to maximum 60 characters at word boundary.
   - Fallback: If title is empty, generate from `externalId` (e.g. `produto-${externalId.toLowerCase()}`).

### 2.3 Consultative `gatilho_pre_compra` Heuristics
1. **Observation**: In all 12 canonical seeds, the `gatilho_pre_compra` is an educational, anti-trap warning crafted from the perspective of an elite stylist (*Homem Acima da Média*).
2. **Formula Decomposition**:
   $$\text{Gatilho} = \text{Verbo de Alerta} + \text{Cilada de Mercado} + \text{Motivo Físico/Estético} + \text{Apresentação da Peça Curada} + \text{Benefício Superior}$$
3. **Category-Specific Heuristic Matrix**:
   - **Camisas de Linho / Algodão**:
     - *Trigger*: Category `roupa` + (title/specs include `linho` or `gola padre`).
     - *Text*: `"Evite camisas 100% poliéster ou microfibra sintética no calor: esquentam e retêm odor. Esta peça em ${specs.composicao || '100% Linho Puro'} garante respirabilidade térmica e caimento impecável."`
   - **Camisas Oxford**:
     - *Trigger*: Category `roupa` + title includes `oxford`.
     - *Text*: `"Evite tecidos finos sintéticos que amarrotam facilmente. O tecido Oxford 100% algodão fio nobre com colarinho estruturado transmite autoridade imediata."`
   - **Camisetas Básicas / Tech Modal**:
     - *Trigger*: Category `roupa` + title includes `modal` or `camiseta`.
     - *Text*: `"Evite camisetas de algodão comum que desbotam e perdem a forma da gola na terceira lavagem. A fibra Tech Modal mantém a cor intensa, não esquenta e tem toque sedoso."`
   - **Calças Chino / Sarja**:
     - *Trigger*: Category `roupa` + title/specs include `chino` or `sarja`.
     - *Text*: `"Evite calças de tecido sintético brilhante sem elastano. Esta Sarja Chino com elastano e bolso faca entrega o caimento da alfaiataria com conforto."`
   - **Calças Alfaiataria**:
     - *Trigger*: Category `roupa` + title/specs include `alfaiataria`.
     - *Text*: `"Substitua calças sociais largas e pesadas de poliéster puro por esta alfaiataria slim fit moderna com acabamento premium."`
   - **Blazer / Casaco**:
     - *Trigger*: Category `roupa` + title/specs include `blazer`.
     - *Text*: `"Evite paletós desestruturados ou folgados estilo anos 90. Este blazer slim fit forrado alinha a silhueta em reuniões ou eventos sociais."`
   - **Jaqueta de Couro / Suede**:
     - *Trigger*: Category `roupa` + title/specs include `jaqueta` or `suede`.
     - *Text*: `"Evite jaquetas de couro fake resinado (PU) que descascam no primeiro ano. O suede aveludado encorpado garante durabilidade, sofisticação e toque sensorial premium."`
   - **Tênis Minimalista**:
     - *Trigger*: Category `calcado` + title includes `tênis` or `tenis`.
     - *Text*: `"Evite sapatênis híbridos com amortecedores aparentes ou couro sintético PU que descasca. O couro legítimo com sola caixa reta monobloco é o maior curinga da elegância masculina."`
   - **Sapato / Loafer**:
     - *Trigger*: Category `calcado` + title includes `loafer` or `sapato` or `derby`.
     - *Text*: `"Evite sapatos de bico fino exagerado ou couro sintético colado que descola na chuva. Este Loafer em couro legítimo blaqueado costurado é sinônimo de sofisticação sem esforço."`
   - **Bota / Chelsea**:
     - *Trigger*: Category `calcado` + title includes `bota` or `chelsea`.
     - *Text*: `"Evite botas sintéticas duras com zíperes frágeis. A Chelsea em couro legítimo café com elástico reforçado entrega conforto imediato e autoridade visual."`
   - **Perfumaria Masculina**:
     - *Trigger*: Category `perfume`.
     - *Text*: `"Evite perfumes frescos ou cítricos para eventos e encontros noturnos: evaporam rápido e faltam presença. O acorde amadeirado intenso oriental projeta rastro marcante e duradouro."`

### 2.4 JSONB `especificacoes` Structure & GIN Index Optimization
1. **Observation**: PostgreSQL GIN index `idx_fortunato_products_especificacoes` is indexed with `jsonb_path_ops`.
   - `jsonb_path_ops` hashes `{path: value}` pairs. It accelerates the JSONB containment operator `@>`.
   - Query pattern: `SELECT * FROM fortunato.products WHERE especificacoes @> '{"composicao": "100% Linho"}'::jsonb`.
2. **Deduction**: The subdocument must use a **flat key-value JSON schema** with normalized, snake_case keys matching the Content Script's extractors:
   - Primary Fabric/Material: `composicao`, `materia_prima`, `tecido`, `materia_externa`.
   - Cut & Fit: `corte`, `modelagem`.
   - Garment Details: `colarinho`, `gola`, `manga`, `fechamento`, `bolso`, `forro`.
   - Footwear Details: `solado`, `construcao`, `palmilha`, `cor`, `tom`.
   - Fragrance Details: `familia_olfativa`, `concentracao`, `volume`, `fixacao`, `notas_topo`, `notas_fundo`.
   - Performance: `respirabilidade`, `tecnologia`.

### 2.5 CLI Execution Model (`scripts/ingest-curated-product.ts`)
1. **Observation**: The CLI needs to support both automated argument ingestion (`--url ...`) and interactive / preview execution (`--dry-run`).
2. **Deduction**:
   - The CLI must validate all schema constraints prior to HTTP execution:
     - `category IN ('roupa', 'calcado', 'perfume')`
     - `seller_type IN ('mercadolider_platinum', 'mercadolider_gold', 'official_store')`
     - `rating_average >= 0 AND rating_average <= 5.0`
     - `current_price >= 0` and `lowest_price_90d >= 0`
   - In `--dry-run` mode, it validates all inputs, prints the structured payload, and verifies the generated JSONB without touching the remote database.
   - For remote upsert, it issues a PostgREST `POST https://vkqzbedbobqaregtdcbz.supabase.co/rest/v1/products` with headers:
     - `apikey: SUPABASE_SERVICE_ROLE_KEY || SUPABASE_ANON_KEY`
     - `Authorization: Bearer ${key}`
     - `Accept-Profile: fortunato`
     - `Content-Profile: fortunato`
     - `Prefer: resolution=merge-duplicates,return=representation`
   - If the service role key is absent in live mode, it reports an actionable error prompting for `--service-key` or `SUPABASE_SERVICE_ROLE_KEY` in environment.

---

## 3. Caveats
1. **Network Availability**: Web fetch of live Mercado Livre / Amazon pages may fail or be rate-limited by CAPTCHA / anti-bot mechanisms. The CLI must never strictly depend on live scraping to generate records; it must allow full CLI overrides (`--title`, `--price`, `--specs`, etc.) and fall back gracefully to URL slug inference.
2. **Service Role Key Secrecy**: The `SUPABASE_SERVICE_ROLE_KEY` is not commited into `.env.example` or git. The CLI must support passing `--service-key <key>` or setting `process.env.SUPABASE_SERVICE_ROLE_KEY`. In test environments, `--dry-run` provides 100% verification of ingestion logic without needing live service credentials.
3. **Slug Collision**: In rare cases where two products share identical names, the CLI must detect existing slugs or append an identifier suffix (e.g. `-${productId.toLowerCase()}`).

---

## 4. Conclusion & Recommended Helper Functions

Worker M4 can implement `scripts/ingest-curated-product.ts` cleanly with zero new third-party dependencies, leveraging pure Node.js `fetch` and standard library modules (`node:path`, `node:fs`, `node:process`).

### Recommended Module Layout for `scripts/ingest-curated-product.ts`:

```typescript
/**
 * scripts/ingest-curated-product.ts
 *
 * PO Ingestion CLI Tool for the Fortunato Curated Affiliate Catalog
 */

import { parseBrazilianPrice } from '../extension/src/services/productUrl.ts';
import { decorateAffiliateUrl } from '../extension/src/services/affiliates.ts';

// 1. Types & Interfaces
export interface CuratedProductInput {
  url: string;
  affiliateUrl?: string;
  title?: string;
  name?: string;
  slug?: string;
  category?: 'roupa' | 'calcado' | 'perfume';
  pillar?: string;
  currentPrice?: number;
  lowestPrice90d?: number;
  originalPrice?: number;
  imageUrl?: string;
  blogArticleUrl?: string;
  isEssentialChecklist?: boolean;
  isFull?: boolean;
  sellerType?: 'mercadolider_platinum' | 'mercadolider_gold' | 'official_store';
  sellerName?: string;
  ratingAverage?: number;
  ratingCount?: number;
  coupon?: string;
  stylistVerdict?: string;
  gatilhoPreCompra?: string;
  especificacoes?: Record<string, string>;
  isActive?: boolean;
}

// 2. Helper: Clean URL & ID Extractor
export function extractUrlMetadata(rawUrl: string): {
  cleanUrl: string;
  id: string;
  marketplace: 'mercadolivre' | 'amazon' | 'unknown';
  inferredTitle?: string;
} {
  const parsed = new URL(rawUrl);
  const host = parsed.hostname.toLowerCase();
  
  if (host.includes('mercadolivre')) {
    let id = '';
    const itemMatch = rawUrl.match(/(MLBU?-?\d+)/i);
    if (itemMatch) id = itemMatch[1].replace('-', '').toUpperCase();
    
    // Clean URL
    const slugMatch = parsed.pathname.match(/\/(MLB-?\d+)-([a-z0-9-]+?)(?:-?_JM)?$/i);
    const cleanUrl = slugMatch
      ? `https://produto.mercadolivre.com.br/${slugMatch[1].toUpperCase()}-${slugMatch[2]}`
      : `${parsed.origin}${parsed.pathname}`;
      
    const inferredTitle = slugMatch
      ? slugMatch[2].split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
      : undefined;

    return { cleanUrl, id, marketplace: 'mercadolivre', inferredTitle };
  }
  
  if (host.includes('amazon')) {
    const asinMatch = rawUrl.match(/\/(?:dp|gp\/product)\/([A-Z0-9]{10})/i);
    const id = asinMatch ? asinMatch[1].toUpperCase() : '';
    const cleanUrl = id ? `https://www.amazon.com.br/dp/${id}` : `${parsed.origin}${parsed.pathname}`;
    return { cleanUrl, id, marketplace: 'amazon' };
  }
  
  return { cleanUrl: rawUrl, id: '', marketplace: 'unknown' };
}

// 3. Helper: Slug Generator
export function generateCleanSlug(titleOrName: string, id?: string): string {
  const normalized = titleOrName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-');
    
  return normalized || (id ? `produto-${id.toLowerCase()}` : 'produto-curado');
}

// 4. Helper: Auto-Taxonomy Mapper
export function inferCategoryAndPillar(title: string): {
  category: 'roupa' | 'calcado' | 'perfume';
  pillar: 'wardrobe_basics' | 'footwear_accessories' | 'fragrance';
} {
  const lower = title.toLowerCase();
  if (/(perfume|col[oô]nia|fragr[aâ]ncia|eau de|parfum)/.test(lower)) {
    return { category: 'perfume', pillar: 'fragrance' };
  }
  if (/(t[eê]nis|sapato|loafer|derby|oxford|bota|chelsea|mocassim)/.test(lower)) {
    return { category: 'calcado', pillar: 'footwear_accessories' };
  }
  return { category: 'roupa', pillar: 'wardrobe_basics' };
}

// 5. Helper: Consultative Gatilho Pre-Compra Generator
export function generateGatilhoPreCompra(
  category: 'roupa' | 'calcado' | 'perfume',
  title: string,
  specs: Record<string, string> = {}
): string {
  const t = title.toLowerCase();
  const comp = (specs.composicao || specs.materia_prima || '').toLowerCase();
  
  if (category === 'roupa') {
    if (t.includes('linho') || comp.includes('linho')) {
      return `Evite camisas 100% poliéster ou microfibra sintética no calor: esquentam e retêm odor. Esta peça em ${specs.composicao || '100% Linho Puro'} garante respirabilidade térmica e caimento impecável.`;
    }
    if (t.includes('oxford')) {
      return `Evite tecidos finos sintéticos que amarrotam facilmente. O tecido Oxford 100% algodão fio nobre com colarinho estruturado transmite autoridade imediata.`;
    }
    if (t.includes('modal') || t.includes('camiseta')) {
      return `Evite camisetas de algodão comum que desbotam e perdem a forma da gola na terceira lavagem. A fibra Tech Modal mantém a cor intensa, não esquenta e tem toque sedoso.`;
    }
    if (t.includes('chino') || t.includes('sarja')) {
      return `Evite calças de tecido sintético brilhante sem elastano. Esta Sarja Chino com elastano e bolso faca entrega o caimento da alfaiataria com conforto.`;
    }
    if (t.includes('alfaiataria') || t.includes('social')) {
      return `Substitua calças sociais largas e pesadas de poliéster puro por esta alfaiataria slim fit moderna com acabamento premium.`;
    }
    if (t.includes('blazer')) {
      return `Evite paletós desestruturados ou folgados estilo anos 90. Este blazer slim fit forrado alinha a silhueta em reuniões ou eventos sociais.`;
    }
    if (t.includes('jaqueta') || t.includes('suede')) {
      return `Evite jaquetas de couro fake resinado (PU) que descascam no primeiro ano. O suede aveludado encorpado garante durabilidade, sofisticação e toque sensorial premium.`;
    }
    return `Substitua tecidos puramente sintéticos que esquentam e retêm odor por fibras naturais respiráveis com caimento alinhado.`;
  }
  
  if (category === 'calcado') {
    if (t.includes('tênis') || t.includes('tenis')) {
      return `Evite sapatênis híbridos com amortecedores aparentes ou couro sintético PU que descasca. O couro legítimo com sola caixa reta monobloco é o maior curinga da elegância masculina.`;
    }
    if (t.includes('bota') || t.includes('chelsea')) {
      return `Evite botas sintéticas duras com zíperes frágeis. A Chelsea em couro legítimo café com elástico reforçado entrega conforto imediato e autoridade visual.`;
    }
    return `Evite sapatos de bico fino exagerado ou couro sintético colado que descola na chuva. Este calçado em couro legítimo blaqueado costurado é sinônimo de sofisticação sem esforço.`;
  }
  
  return `Evite perfumes frescos ou cítricos para eventos e encontros noturnos: evaporam rápido e faltam presença. O acorde amadeirado intenso oriental projeta rastro marcante e duradouro.`;
}

// 6. Helper: Validation Against fortunato.products Constraints
export function validateProductPayload(payload: any): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!payload.id) errors.push('Missing ID');
  if (!payload.title) errors.push('Missing title');
  if (!payload.name) errors.push('Missing name');
  if (!payload.slug) errors.push('Missing slug');
  if (!['roupa', 'calcado', 'perfume'].includes(payload.category)) {
    errors.push(`Invalid category "${payload.category}": must be roupa, calcado, or perfume`);
  }
  if (typeof payload.current_price !== 'number' || payload.current_price < 0) {
    errors.push('current_price must be a number >= 0');
  }
  if (typeof payload.lowest_price_90d !== 'number' || payload.lowest_price_90d < 0) {
    errors.push('lowest_price_90d must be a number >= 0');
  }
  if (!['mercadolider_platinum', 'mercadolider_gold', 'official_store'].includes(payload.seller_type)) {
    errors.push(`Invalid seller_type "${payload.seller_type}"`);
  }
  if (typeof payload.rating_average !== 'number' || payload.rating_average < 0 || payload.rating_average > 5.0) {
    errors.push('rating_average must be between 0.0 and 5.0');
  }
  if (!payload.clean_url) errors.push('Missing clean_url');
  if (!payload.affiliate_url) errors.push('Missing affiliate_url');
  if (!payload.stylist_verdict) errors.push('Missing stylist_verdict');
  if (!payload.gatilho_pre_compra) errors.push('Missing gatilho_pre_compra');
  
  return { valid: errors.length === 0, errors };
}
```

---

## 5. Verification Method

To verify these findings and confirm the operational integrity of the proposed algorithms:

1. **Test Suite Baseline**:
   - `npx tsx tests/e2e_harness.ts` (56/56 passing)
   - `npx tsx tests/test_migration_m1_adversarial.ts` (132/132 assertions passing)
   - `npx tsx tests/adversarial_salva_compras_challenger.test.ts` (38/38 probes passing)
   - `npx tsx tests/test_r1_accessibility.ts` (20/20 probes passing)
   - `npx tsx tests/stress_content_script_r2.ts` (21/21 probes passing)
2. **CLI Verification via Worker M4**:
   - Execute `npx tsx scripts/ingest-curated-product.ts --help` to confirm usage and flag documentation.
   - Execute dry-run ingestion:
     ```bash
     npx tsx scripts/ingest-curated-product.ts \
       --url "https://produto.mercadolivre.com.br/MLB-3418529011-camisa-linho-puro-manga-longa-slim?matt_tool=elitebot" \
       --dry-run
     ```
     Verifies clean URL output, automatic ID extraction (`MLB3418529011`), category auto-mapping (`roupa`), consultative `gatilho_pre_compra` generation, and JSONB `especificacoes` formatting.
3. **Invalidation Conditions**:
   - Any script that fails schema constraints (e.g. invalid category or negative price).
   - Any modification that breaks existing 56 E2E test assertions or alters files outside `scripts/ingest-curated-product.ts`.
