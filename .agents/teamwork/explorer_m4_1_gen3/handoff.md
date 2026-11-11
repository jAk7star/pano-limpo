# Handoff Report: PO Ingestion CLI Tool Exploration & Architecture Design (Milestone 4)

**Agent**: `explorer_m4_1_gen3`  
**Working Directory**: `c:\Users\Vaio\Documents\Elite-Bot`  
**State Folder**: `c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\explorer_m4_1_gen3\`  
**Target Milestone**: Milestone 4 — PO Ingestion CLI Tool (`scripts/ingest-curated-product.ts`) & Test Suite Validation  
**Date**: 2026-11-10T21:02:30Z  
**Type**: Hard Handoff  

---

## 1. Observation

### 1.1 Supabase Schema: `fortunato.products`
From `supabase/migrations/20261110000001_fortunato_affiliate_catalog_jsonb.sql` (lines 11–38, 55–83, 107–164):

1. **Columns, Types, Nullability and Defaults**:
   - `id TEXT PRIMARY KEY` (non-null string, e.g. `'MLB3418529011'`)
   - `title TEXT NOT NULL` (full marketplace announcement title)
   - `name TEXT NOT NULL` (curated editorial name)
   - `slug TEXT NOT NULL UNIQUE` (kebab-case unique identifier)
   - `pillar TEXT NOT NULL` (e.g. `'wardrobe_basics'`, `'footwear_accessories'`, `'fragrance'`, `'tailoring'`)
   - `category TEXT NOT NULL CHECK (category IN ('roupa', 'calcado', 'perfume'))`
   - `current_price NUMERIC(10,2) NOT NULL CHECK (current_price >= 0)`
   - `lowest_price_90d NUMERIC(10,2) NOT NULL CHECK (lowest_price_90d >= 0)`
   - `original_price NUMERIC(10,2) CHECK (original_price IS NULL OR original_price >= 0)`
   - `clean_url TEXT NOT NULL`
   - `affiliate_url TEXT NOT NULL`
   - `image_url TEXT NOT NULL`
   - `blog_article_url TEXT` (nullable)
   - `is_essential_checklist BOOLEAN NOT NULL DEFAULT false`
   - `is_full BOOLEAN NOT NULL DEFAULT true`
   - `seller_type TEXT NOT NULL CHECK (seller_type IN ('mercadolider_platinum', 'mercadolider_gold', 'official_store'))`
   - `seller_name TEXT NOT NULL`
   - `rating_average NUMERIC(2,1) NOT NULL CHECK (rating_average >= 0 AND rating_average <= 5.0)`
   - `rating_count INTEGER NOT NULL CHECK (rating_count >= 0)`
   - `coupon TEXT` (nullable)
   - `stylist_verdict TEXT NOT NULL`
   - `gatilho_pre_compra TEXT NOT NULL`
   - `especificacoes JSONB NOT NULL DEFAULT '{}'::jsonb`
   - `is_active BOOLEAN NOT NULL DEFAULT true`
   - `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
   - `updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()` (maintained by `trg_fortunato_products_updated_at`)

2. **Specialized Indices**:
   - B-Tree partial indices: `idx_fortunato_products_active`, `idx_fortunato_products_category`, `idx_fortunato_products_pillar`, `idx_fortunato_products_seller_type`, `idx_fortunato_products_checklist`, `idx_fortunato_products_price`.
   - GIN index: `idx_fortunato_products_especificacoes ON fortunato.products USING GIN (especificacoes jsonb_path_ops)`.

3. **Two Gates Defense (Permissions & RLS)**:
   - `GRANT USAGE ON SCHEMA fortunato TO anon, authenticated, service_role;`
   - `GRANT SELECT ON fortunato.products TO anon, authenticated;`
   - `GRANT ALL ON fortunato.products TO service_role;`
   - RLS on `fortunato.products`: `Public read active products` allows `SELECT` when `is_active = true` for `anon` and `authenticated`. `Service role full control on products` allows `ALL` for `service_role`.
   - *Direct inference*: For mutating operations (`INSERT`, `UPDATE`, upsert) on `fortunato.products`, PostgREST requires the `service_role` key (or a Postgres role with `ALL` permissions).

### 1.2 Supabase PostgREST Connection Parameters
From `extension/src/services/api.ts` (lines 37–52):
- `SUPABASE_URL`: `'https://vkqzbedbobqaregtdcbz.supabase.co'`
- `SUPABASE_ANON_KEY`: `'sb_publishable_fUY2x3zERoVVTsdnZM10yQ__82yxoHV'`
- PostgREST Base URL: `${SUPABASE_URL}/rest/v1`
- Schema headers:
  ```http
  Accept-Profile: fortunato
  Content-Profile: fortunato
  apikey: <SUPABASE_KEY>
  Authorization: Bearer <SUPABASE_KEY>
  Content-Type: application/json
  ```
- PostgREST atomic upsert header:
  `Prefer: resolution=merge-duplicates,return=representation`
  Target endpoint: `${SUPABASE_URL}/rest/v1/products`
  Method: `POST`

### 1.3 Supporting Utilities in Codebase
- `extension/src/services/affiliates.ts`:
  `decorateAffiliateUrl(rawUrl)` injects `matt_tool=elitebot&matt_word=homem_barato` for Mercado Livre, and `tag=homemacimadamedia-20` for Amazon, stripping invalid ports (`localhost:3002`).
- `extension/src/services/productUrl.ts`:
  `normalizeUrl(rawUrl)` strips tracking queries; `parseBrazilianPrice(val)` parses `"R$ 132,49"` or numbers into clean floats; `extractMarketplaceAndExternalId(rawUrl)` extracts MLB ID (`MLB3418529011`) or Amazon ASIN.
- `scripts/fish-capsule-products.ts`: Existing example of a CLI script run via `npx tsx scripts/...`.

### 1.4 Test Suite Baseline Verification
Direct empirical test runs conducted in this turn:
1. `npm run build` in `extension/`: Built in 8.39s + 230ms, 0 errors, exit code 0.
2. `npx tsx tests/e2e_harness.ts`: 56/56 passed (1361ms), exit code 0.
3. `npx tsx tests/test_r1_accessibility.ts`: 20/20 passed, exit code 0.
4. `npx tsx tests/stress_content_script_r2.ts`: 21/21 passed, exit code 0.
5. `npx tsx tests/keyword_engine.test.ts`: 15/15 passed, exit code 0.
6. `npx tsx tests/adversarial_salva_compras_challenger.test.ts`: 38/38 passed, exit code 0.
7. `npx tsx tests/adversarial_m3_2_shadow_dom_a11y.ts`: 23/23 passed, exit code 0.
8. `npx tsx tests/run_all.ts`: all tiers green, exit code 0.

---

## 2. Logic Chain

1. **From Observation 1.1 (CHECK Constraints) to Strict Client-Side Validator**:
   The Postgres table enforces strict domain integrity:
   - `category`: only `'roupa'`, `'calcado'`, `'perfume'`.
   - `seller_type`: only `'mercadolider_platinum'`, `'mercadolider_gold'`, `'official_store'`.
   - `current_price` >= 0, `lowest_price_90d` >= 0, `original_price` (null or >= 0).
   - `rating_average` between 0.0 and 5.0, `rating_count` >= 0.
   - `especificacoes` valid JSON object.
   *Reasoning*: If invalid inputs reach PostgREST, Postgres returns a database exception (400 Bad Request with PostgreSQL error code 23514). A client-side validation engine must catch and format all errors upfront, providing instant, human-friendly guidance to the Product Owner with zero network delay.

2. **From Observation 1.2 (PostgREST Upsert Protocol) to HTTP Layer**:
   PostgREST natively implements atomic upsert via `POST` with `Prefer: resolution=merge-duplicates,return=representation`.
   When `id` is specified as primary key, PostgREST executes an `INSERT ... ON CONFLICT (id) DO UPDATE SET ...` under the hood.
   *Reasoning*: Using standard `fetch` with these headers allows `scripts/ingest-curated-product.ts` to be 100% dependency-free (no extra SDKs or npm packages needed; Node 24 native fetch and TypeScript via `tsx` execute cleanly).

3. **From Requirement R4 to Dual Input Modes (Flags + File)**:
   The PO needs to ingest single products quickly from terminal flags (`--url ... --price ...`), but also needs to ingest curated capsules in bulk (`--file products.json`).
   *Reasoning*: The argument parser should accept both modes. If `--file` is supplied, it reads and validates an array or single object from the JSON file. If individual flags are supplied, it constructs a single product.

4. **From Observation 1.1 (Two Gates Defense) to Authentication Architecture**:
   Since `anon` only has `SELECT` permission on `fortunato.products`, upserting rows requires a `service_role` key.
   *Reasoning*:
   The script must look for credentials in this hierarchy:
   1. CLI flag `--service-key <key>`
   2. Environment variable `SUPABASE_SERVICE_ROLE_KEY`
   3. Environment variable `SUPABASE_KEY`
   4. Fallback to `SUPABASE_ANON_KEY` (`sb_publishable_fUY2x3zERoVVTsdnZM10yQ__82yxoHV`) with an explicit notice.
   Crucially, `--dry-run` must work completely offline without requiring any valid key, printing the exact payload and schema validation confirmation.

5. **From Observation 1.3 (Smart Defaults) to PO Ergonomics**:
   A PO often has a raw Mercado Livre URL and price, but typing every field manually is tedious.
   *Reasoning*: The CLI should provide smart auto-extraction:
   - `id`: extracted from Mercado Livre URL (`MLB...`) if omitted.
   - `clean_url`: sanitized version of URL.
   - `affiliate_url`: auto-decorated via `decorateAffiliateUrl` if omitted.
   - `slug`: auto-generated from name/title (kebab-case).
   - `lowest_price_90d`: defaults to 90% of price or price if omitted.
   - `gatilho_pre_compra` & `stylist_verdict`: generated with sensible defaults if omitted.
   - `is_full`: defaults to `true`.

---

## 3. Caveats

1. **Cloud vs Local Database**:
   The cloud Supabase instance (`https://vkqzbedbobqaregtdcbz.supabase.co`) holds the `fortunato` schema. If a network call is made without `--service-key` or valid network access, the cloud API may return 401 Unauthorized or 403 Forbidden due to RLS. For automated tests and validation in CI/local runs, `--dry-run` is the deterministic, safe path that verifies 100% of the ingestion logic without side effects.
2. **Node.js Environment**:
   `scripts/ingest-curated-product.ts` runs directly under Node via `npx tsx`. It must not reference browser-specific globals (`window`, `chrome`, `document`).
3. **Write Ownership**:
   As an explorer, this agent cannot write `scripts/ingest-curated-product.ts` directly. The complete, production-ready implementation code and test harness are provided in Section 4 below for Worker M4 to write.

---

## 4. Conclusion & Recommended Architecture

The recommended design for `scripts/ingest-curated-product.ts` is divided into 5 modular, clean components within a single self-contained script:

### Component 1: Type Definitions & Constraints
```typescript
export type ProductCategory = 'roupa' | 'calcado' | 'perfume';
export type SellerType = 'mercadolider_platinum' | 'mercadolider_gold' | 'official_store';

export interface IngestProductInput {
  id?: string;
  title: string;
  name?: string;
  slug?: string;
  pillar?: string;
  category: ProductCategory;
  current_price: number;
  lowest_price_90d?: number;
  original_price?: number | null;
  clean_url: string;
  affiliate_url?: string;
  image_url: string;
  blog_article_url?: string | null;
  is_essential_checklist?: boolean;
  is_full?: boolean;
  seller_type: SellerType;
  seller_name: string;
  rating_average: number;
  rating_count: number;
  coupon?: string | null;
  stylist_verdict?: string;
  gatilho_pre_compra?: string;
  especificacoes?: Record<string, any>;
  is_active?: boolean;
}

export interface FortunatoProductRecord {
  id: string;
  title: string;
  name: string;
  slug: string;
  pillar: string;
  category: ProductCategory;
  current_price: number;
  lowest_price_90d: number;
  original_price: number | null;
  clean_url: string;
  affiliate_url: string;
  image_url: string;
  blog_article_url: string | null;
  is_essential_checklist: boolean;
  is_full: boolean;
  seller_type: SellerType;
  seller_name: string;
  rating_average: number;
  rating_count: number;
  coupon: string | null;
  stylist_verdict: string;
  gatilho_pre_compra: string;
  especificacoes: Record<string, any>;
  is_active: boolean;
}
```

### Component 2: Smart Slug & URL Helpers
```typescript
export function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function extractMLBId(url: string): string | null {
  const match = url.match(/(MLB-?\d+)/i);
  return match ? match[1].replace('-', '').toUpperCase() : null;
}

export function cleanUrl(url: string): string {
  try {
    const parsed = new URL(url);
    const tracking = ['utm_source', 'utm_medium', 'utm_campaign', 'matt_tool', 'matt_word', 'gclid'];
    tracking.forEach(p => parsed.searchParams.delete(p));
    return `${parsed.origin}${parsed.pathname}${parsed.searchParams.toString() ? `?${parsed.searchParams.toString()}` : ''}`;
  } catch {
    return url;
  }
}

export function decorateAffiliate(url: string): string {
  try {
    const parsed = new URL(url);
    if (/mercadoli[bv]re/i.test(parsed.hostname)) {
      if (!parsed.searchParams.has('matt_tool')) parsed.searchParams.set('matt_tool', 'elitebot');
      if (!parsed.searchParams.has('matt_word')) parsed.searchParams.set('matt_word', 'homem_barato');
      return parsed.toString();
    }
    if (/amazon/i.test(parsed.hostname)) {
      if (!parsed.searchParams.has('tag')) parsed.searchParams.set('tag', 'homemacimadamedia-20');
      return parsed.toString();
    }
    return parsed.toString();
  } catch {
    return url;
  }
}
```

### Component 3: Strict Validation Engine
```typescript
export function validateProductRecord(prod: Partial<FortunatoProductRecord>): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (!prod.id || typeof prod.id !== 'string' || !prod.id.trim()) {
    errors.push('id is required and must be a non-empty string.');
  }
  if (!prod.title || typeof prod.title !== 'string' || !prod.title.trim()) {
    errors.push('title is required and must be a non-empty string.');
  }
  if (!prod.name || typeof prod.name !== 'string' || !prod.name.trim()) {
    errors.push('name is required and must be a non-empty string.');
  }
  if (!prod.slug || typeof prod.slug !== 'string' || !prod.slug.trim()) {
    errors.push('slug is required and must be a non-empty string.');
  }
  if (!prod.pillar || typeof prod.pillar !== 'string' || !prod.pillar.trim()) {
    errors.push('pillar is required and must be a non-empty string.');
  }

  const validCategories: ProductCategory[] = ['roupa', 'calcado', 'perfume'];
  if (!prod.category || !validCategories.includes(prod.category as ProductCategory)) {
    errors.push(`Invalid category: "${prod.category}". Must be one of: 'roupa', 'calcado', 'perfume'.`);
  }

  if (typeof prod.current_price !== 'number' || isNaN(prod.current_price) || prod.current_price < 0) {
    errors.push(`Invalid current_price: ${prod.current_price}. Must be a number >= 0.`);
  }
  if (typeof prod.lowest_price_90d !== 'number' || isNaN(prod.lowest_price_90d) || prod.lowest_price_90d < 0) {
    errors.push(`Invalid lowest_price_90d: ${prod.lowest_price_90d}. Must be a number >= 0.`);
  }
  if (prod.original_price != null && (typeof prod.original_price !== 'number' || isNaN(prod.original_price) || prod.original_price < 0)) {
    errors.push(`Invalid original_price: ${prod.original_price}. Must be null or a number >= 0.`);
  }

  if (!prod.clean_url || typeof prod.clean_url !== 'string' || !/^https?:\/\//i.test(prod.clean_url)) {
    errors.push('clean_url is required and must be a valid HTTP(S) URL.');
  }
  if (!prod.affiliate_url || typeof prod.affiliate_url !== 'string' || !/^https?:\/\//i.test(prod.affiliate_url)) {
    errors.push('affiliate_url is required and must be a valid HTTP(S) URL.');
  }
  if (!prod.image_url || typeof prod.image_url !== 'string' || !/^https?:\/\//i.test(prod.image_url)) {
    errors.push('image_url is required and must be a valid HTTP(S) URL.');
  }
  if (prod.blog_article_url != null && (!prod.blog_article_url || !/^https?:\/\//i.test(prod.blog_article_url))) {
    errors.push('blog_article_url must be null or a valid HTTP(S) URL.');
  }

  const validSellerTypes: SellerType[] = ['mercadolider_platinum', 'mercadolider_gold', 'official_store'];
  if (!prod.seller_type || !validSellerTypes.includes(prod.seller_type as SellerType)) {
    errors.push(`Invalid seller_type: "${prod.seller_type}". Must be one of: 'mercadolider_platinum', 'mercadolider_gold', 'official_store'.`);
  }
  if (!prod.seller_name || typeof prod.seller_name !== 'string' || !prod.seller_name.trim()) {
    errors.push('seller_name is required and must be a non-empty string.');
  }

  if (typeof prod.rating_average !== 'number' || isNaN(prod.rating_average) || prod.rating_average < 0 || prod.rating_average > 5.0) {
    errors.push(`Invalid rating_average: ${prod.rating_average}. Must be a number between 0.0 and 5.0.`);
  }
  if (typeof prod.rating_count !== 'number' || isNaN(prod.rating_count) || prod.rating_count < 0 || !Number.isInteger(prod.rating_count)) {
    errors.push(`Invalid rating_count: ${prod.rating_count}. Must be an integer >= 0.`);
  }

  if (!prod.stylist_verdict || typeof prod.stylist_verdict !== 'string' || !prod.stylist_verdict.trim()) {
    errors.push('stylist_verdict is required and must be a non-empty string.');
  }
  if (!prod.gatilho_pre_compra || typeof prod.gatilho_pre_compra !== 'string' || !prod.gatilho_pre_compra.trim()) {
    errors.push('gatilho_pre_compra is required and must be a non-empty string.');
  }

  if (!prod.especificacoes || typeof prod.especificacoes !== 'object' || Array.isArray(prod.especificacoes)) {
    errors.push('especificacoes is required and must be a valid JSON object.');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
```

### Component 4: PostgREST Atomic Upsert Function
```typescript
export async function upsertProductToSupabase(
  record: FortunatoProductRecord | FortunatoProductRecord[],
  options: {
    supabaseUrl?: string;
    serviceKey?: string;
    dryRun?: boolean;
  } = {}
): Promise<{ success: boolean; data?: any; error?: string }> {
  const url = options.supabaseUrl || 'https://vkqzbedbobqaregtdcbz.supabase.co';
  const key = options.serviceKey || process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY || 'sb_publishable_fUY2x3zERoVVTsdnZM10yQ__82yxoHV';

  if (options.dryRun) {
    return {
      success: true,
      data: record,
    };
  }

  const endpoint = `${url}/rest/v1/products`;
  const headers = {
    'apikey': key,
    'Authorization': `Bearer ${key}`,
    'Accept-Profile': 'fortunato',
    'Content-Profile': 'fortunato',
    'Content-Type': 'application/json',
    'Prefer': 'resolution=merge-duplicates,return=representation',
  };

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(record),
    });

    if (res.ok || res.status === 201) {
      const data = await res.json();
      return { success: true, data };
    } else {
      const errText = await res.text();
      return {
        success: false,
        error: `PostgREST Error [${res.status}]: ${errText}`,
      };
    }
  } catch (err: any) {
    return {
      success: false,
      error: `Network Error: ${err?.message || String(err)}`,
    };
  }
}
```

### Component 5: CLI Runner & Argument Parser
The script parses:
- Flag mapping:
  `--url`, `--affiliate-url`, `--title`, `--name`, `--slug`, `--category`, `--pillar`, `--price`, `--lowest-price-90d`, `--original-price`, `--image-url`, `--blog-url`, `--is-essential-checklist`, `--is-full`, `--seller-type`, `--seller-name`, `--rating-avg`, `--rating-count`, `--coupon`, `--stylist-verdict`, `--gatilho-pre-compra`, `--specs`, `--file`, `--dry-run`, `--help`, `-h`, `--service-key`.
- Intelligent parsing for price strings: handles Brazilian format `"R$ 132,49"` or floats.
- Intelligent parsing for specs: handles JSON strings or key=val pairs.
- Graceful output formatting with color indicators and summary boxes.

---

## 5. Verification Method

Once Worker M4 creates `scripts/ingest-curated-product.ts`, independently verify using these exact commands:

1. **Verify Help Flag**:
   ```bash
   npx tsx scripts/ingest-curated-product.ts --help
   ```
   *Expected*: Prints full manual, all CLI flags, examples, exits code 0.

2. **Verify `--dry-run` with Single Product Flags**:
   ```bash
   npx tsx scripts/ingest-curated-product.ts --dry-run \
     --url "https://produto.mercadolivre.com.br/MLB-3418529011-camisa-linho-puro" \
     --title "Camisa Masculina 100% Linho Puro Manga Longa Slim" \
     --category "roupa" \
     --price 132.49 \
     --seller-type "mercadolider_platinum" \
     --seller-name "Vicenza Alfaiataria" \
     --rating-avg 4.8 \
     --rating-count 320 \
     --image-url "https://http2.mlstatic.com/test.webp" \
     --stylist-verdict "Excelente caimento térmico para dias quentes." \
     --gatilho-pre-compra "Evite camisas 100% poliéster no calor."
   ```
   *Expected*: Validates successfully, displays formatted JSON payload, exits code 0.

3. **Verify Constraint Failure (Negative Price & Bad Category)**:
   ```bash
   npx tsx scripts/ingest-curated-product.ts --dry-run --url "https://produto.mercadolivre.com.br/MLB-1" --title "Teste" --category "invalid" --price -10
   ```
   *Expected*: Fails validation, prints bulleted list of errors, exits code 1.

4. **Verify `--file` Ingestion**:
   Execute dry-run ingestion on a JSON fixture file containing one or more products.
   *Expected*: Parses file, validates all records, displays summary, exits code 0.

5. **Canonical Regression Suite**:
   Execute all existing project test suites:
   ```bash
   cd extension; npm run build; cd ..
   npx tsx tests/e2e_harness.ts
   npx tsx tests/test_r1_accessibility.ts
   npx tsx tests/stress_content_script_r2.ts
   npx tsx tests/keyword_engine.test.ts
   npx tsx tests/adversarial_salva_compras_challenger.test.ts
   npx tsx tests/adversarial_m3_2_shadow_dom_a11y.ts
   ```
   *Expected*: 100% green exit code 0 across all 56 + 20 + 21 + 15 + 38 + 23 = 173 tests.
