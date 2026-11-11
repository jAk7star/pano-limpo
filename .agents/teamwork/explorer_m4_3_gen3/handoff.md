# Specification Mining & Test Ecosystem Validation Report — Milestone 4

**Author**: `explorer_m4_3_gen3` (Specification Miner)  
**Date**: 2026-11-11T00:08:00Z  
**State Folder**: `c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\explorer_m4_3_gen3\`  
**Target File**: `scripts/ingest-curated-product.ts` & Acceptance Test Suites  
**Type**: Hard Handoff (Complete Specification & Verification Mapping)

---

## 1. Observation

### 1.1 Existing Test Ecosystem Verification
Direct empirical verification was conducted across all 6 test suites and the extension build command from workspace root `c:\Users\Vaio\Documents\Elite-Bot`:

| # | Test Suite File | Command Executed | Assertions / Probes | Exit Code | Duration | Status |
|---|-----------------|------------------|---------------------|-----------|----------|--------|
| 1 | `tests/e2e_harness.ts` | `npx tsx tests/e2e_harness.ts` | 56/56 passing | 0 | 2619ms | ✅ GREEN |
| 2 | `tests/test_r1_accessibility.ts` | `npx tsx tests/test_r1_accessibility.ts` | 20/20 probes | 0 | 2840ms | ✅ GREEN |
| 3 | `tests/stress_content_script_r2.ts` | `npx tsx tests/stress_content_script_r2.ts` | 21/21 probes | 0 | 2885ms | ✅ GREEN |
| 4 | `tests/keyword_engine.test.ts` | `npx tsx tests/keyword_engine.test.ts` | 15/15 assertions | 0 | 2750ms | ✅ GREEN |
| 5 | `tests/adversarial_salva_compras_challenger.test.ts` | `npx tsx tests/adversarial_salva_compras_challenger.test.ts` | 38/38 probes | 0 | 3350ms | ✅ GREEN |
| 6 | `tests/adversarial_m3_2_shadow_dom_a11y.ts` | `npx tsx tests/adversarial_m3_2_shadow_dom_a11y.ts` | 23/23 probes | 0 | 3210ms | ✅ GREEN |
| **Σ** | **Full Canonical Verification** | **6 Suites Combined** | **173 / 173 passing** | **0** | **~17.6s** | **✅ 100% GREEN** |

### 1.2 Extension Build Verification
Direct execution of the build toolchain:
- Command: `npm --prefix extension run build` (equivalent to `cd extension && npm run build`)
- Toolchain: `tsc && vite build` (Vite v5.4.21, TypeScript 5.6.3)
- Transformation metrics:
  - Popup / Background bundle: 1663 modules transformed (`dist/index.html` 1.06 kB, `dist/background.js` 5.94 kB, `dist/assets/api-BkkYvEA2.js` 42.83 kB, `dist/assets/popup-Kfu_m_jZ.js` 306.10 kB).
  - Content Script bundle: 8 modules transformed (`dist/content-script.js` 80.27 kB).
- Exit code: `0` (Zero compilation errors, zero warnings).

*Direct Observation Note on Build Command*: Executing `npm run build` from the repository root fails with `ENOENT: no such file or directory, open 'C:\Users\Vaio\Documents\Elite-Bot\package.json'` because `package.json` resides inside the `extension/` subfolder. Therefore, all build runs must strictly specify `--prefix extension` or run within `cd extension`.

### 1.3 Database Schema & CHECK Constraints Inspection
Direct analysis of `supabase/migrations/20261110000001_fortunato_affiliate_catalog_jsonb.sql`:
- Target Table: `fortunato.products`
- Strict Column Contracts:
  - `id`: `TEXT PRIMARY KEY` (e.g. `'MLB3418529011'`)
  - `title`: `TEXT NOT NULL`
  - `name`: `TEXT NOT NULL`
  - `slug`: `TEXT NOT NULL UNIQUE` (kebab-case, e.g. `'camisa-linho-puro-manga-longa-slim'`)
  - `pillar`: `TEXT NOT NULL` (`'wardrobe_basics'`, `'footwear_accessories'`, `'fragrance'`, etc.)
  - `category`: `TEXT NOT NULL CHECK (category IN ('roupa', 'calcado', 'perfume'))`
  - `current_price`: `NUMERIC(10,2) NOT NULL CHECK (current_price >= 0)`
  - `lowest_price_90d`: `NUMERIC(10,2) NOT NULL CHECK (lowest_price_90d >= 0)`
  - `original_price`: `NUMERIC(10,2) CHECK (original_price IS NULL OR original_price >= 0)`
  - `clean_url`: `TEXT NOT NULL`
  - `affiliate_url`: `TEXT NOT NULL`
  - `image_url`: `TEXT NOT NULL`
  - `blog_article_url`: `TEXT`
  - `is_essential_checklist`: `BOOLEAN NOT NULL DEFAULT false`
  - `is_full`: `BOOLEAN NOT NULL DEFAULT true`
  - `seller_type`: `TEXT NOT NULL CHECK (seller_type IN ('mercadolider_platinum', 'mercadolider_gold', 'official_store'))`
  - `seller_name`: `TEXT NOT NULL`
  - `rating_average`: `NUMERIC(2,1) NOT NULL CHECK (rating_average >= 0 AND rating_average <= 5.0)`
  - `rating_count`: `INTEGER NOT NULL CHECK (rating_count >= 0)`
  - `coupon`: `TEXT`
  - `stylist_verdict`: `TEXT NOT NULL`
  - `gatilho_pre_compra`: `TEXT NOT NULL`
  - `especificacoes`: `JSONB NOT NULL DEFAULT '{}'::jsonb`
  - `is_active`: `BOOLEAN NOT NULL DEFAULT true`
  - `created_at` / `updated_at`: `TIMESTAMPTZ NOT NULL DEFAULT NOW()`
- Supabase PostgREST Upsert Target:
  - URL: `https://vkqzbedbobqaregtdcbz.supabase.co/rest/v1/products`
  - Headers:
    - `'Accept-Profile': 'fortunato'`
    - `'Content-Profile': 'fortunato'`
    - `'Prefer': 'resolution=merge-duplicates,return=representation'`
    - `'apikey': <SUPABASE_SERVICE_ROLE_KEY or SUPABASE_ANON_KEY>`
    - `'Authorization': 'Bearer <KEY>'`
    - `'Content-Type': 'application/json'`

---

## 2. Features Discovered

| # | Category | Feature | Description | Inputs | Outputs | Error Behavior | Discovered Via |
|---|----------|---------|-------------|--------|---------|----------------|----------------|
| 1 | CLI Documentation | `--help` / `-h` Flag | Outputs full CLI syntax, supported flags, schema restrictions, and usage examples | `--help` or `-h` | stdout help text, exit code 0 | None (exits immediately 0) | `scripts/ingest-curated-product.ts` specification |
| 2 | Offline Verification | `--dry-run` Flag | Performs complete parsing, validation, slugification, and JSON payload building without making network calls | CLI flags or `--file` + `--dry-run` | Validated JSON payload printed to stdout, exit code 0 | Exit code 1 if any validation constraint fails | `scripts/ingest-curated-product.ts` specification |
| 3 | Input Source | `--file <path>` Flag | Reads and ingests product payload directly from an external JSON file | Path to JSON file (relative or absolute) | Parsed product data fed to validation & ingestion pipeline | Exit code 1 with "File not found" or "Invalid JSON syntax" | `scripts/ingest-curated-product.ts` specification |
| 4 | Category Enforcement | Strict Category CHECK | Enforces category must strictly be `'roupa'`, `'calcado'`, or `'perfume'` | `--category <str>` | Accepted enum value | Exit code 1 with message: `Invalid category: "<val>". Allowed values: 'roupa', 'calcado', 'perfume'` | Database schema CHECK constraint & requirement §R4 |
| 5 | Seller Tier Enforcement | Strict Seller Type CHECK | Enforces seller_type must strictly be `'mercadolider_platinum'`, `'mercadolider_gold'`, or `'official_store'` | `--seller-type <str>` | Accepted enum value | Exit code 1 with message: `Invalid seller_type: "<val>". Allowed values: 'mercadolider_platinum', 'mercadolider_gold', 'official_store'` | Database schema CHECK constraint & requirement §R4 |
| 6 | Price Non-Negativity | Current & 90d Price Validation | Validates current_price >= 0 and lowest_price_90d >= 0 | `--current-price <num>`, `--lowest-price-90d <num>` | Normalized float price | Exit code 1 with message: `Price cannot be negative` | Database schema CHECK constraint |
| 7 | Rating Boundary Enforcement | Rating Average Range `[0.0, 5.0]` | Enforces rating_average is a valid numeric float between 0.0 and 5.0 inclusive | `--rating-average <num>` | Normalized float rating | Exit code 1 with message: `Rating average must be between 0.0 and 5.0` | Database schema CHECK constraint |
| 8 | Rating Count Non-Negativity | Rating Count >= 0 | Enforces rating_count is a non-negative integer | `--rating-count <int>` | Integer count | Exit code 1 with message: `Rating count must be a non-negative integer` | Database schema CHECK constraint |
| 9 | Completeness Gate | Mandatory Field Validation | Rejects execution if any required column in `fortunato.products` is omitted or empty | Parameter set | Validated record | Exit code 1 listing all missing mandatory fields | Database NOT NULL constraints |
| 10 | Identifier Derivation | Product ID & External ID Extraction | Derives canonical `id` (e.g. `MLB3418529011` or ASIN `B0...`) from announcement URL if not passed explicitly | `--url <url>` or `--id <id>` | Clean uppercase external ID string | Exit code 1 if no valid marketplace ID can be parsed | `extension/src/services/productUrl.ts` |
| 11 | URL Sanitization | Clean URL Derivation | Strips affiliate tags, tracking parameters (`matt_tool`, `utm_*`, `ref`, etc.) to produce canonical clean PDP URL | `--url <url>` | Normalized clean URL string | Falls back to raw URL if URL parsing fails | `extension/src/services/productUrl.ts` |
| 12 | URL Normalization | Slug Generation | Converts product name or title into a URL-safe, diacritic-free kebab-case slug | `--name <str>` or `--title <str>` | Normalized kebab-case slug (`^[a-z0-9]+(-[a-z0-9]+)*$`) | Exit code 1 if resulting slug is empty | Database UNIQUE slug requirement |
| 13 | Structured Metadata | `especificacoes` JSONB Builder | Compiles technical specifications (fabric, composition, sole, notes) into structured JSONB object | `--specs <json>` or individual spec flags | JSON object `{ ... }` | Exit code 1 if invalid JSON string passed to `--specs` | Database JSONB column contract |
| 14 | Pre-Purchase Verdict | Consultative Gatilho Generation | Constructs or accepts `gatilho_pre_compra` tailored to piece category for Salva-Compras activation | `--gatilho-pre-compra <str>` | Complete consultative alert text | Auto-generates standard category-specific trigger if omitted | `curatedCapsuleProducts.ts` & §R4 |
| 15 | Database Upsert | Atomic PostgREST Upsert | Dispatches HTTP POST to Supabase PostgREST with resolution=merge-duplicates header | Complete validated product payload | HTTP 201/200/204 response representation | Exit code 1 on network or PostgREST error with error response body | Supabase PostgREST schema contract |

---

## 3. Edge Cases & Boundary Behaviors

| # | Feature | Input | Observed / Required Behavior |
|---|---------|-------|------------------------------|
| 1 | Category Validation | `--category "eletronicos"` | Exits with code 1; stderr indicates: `Invalid category: "eletronicos". Must be one of: 'roupa', 'calcado', 'perfume'`. |
| 2 | Category Validation | `--category "ROUPA"` (uppercase) | CLI should normalize case to `'roupa'` or strictly reject. Recommendation: normalize lowercase. |
| 3 | Category Validation | `--category ""` (empty string) | Exits with code 1; stderr indicates missing mandatory category. |
| 4 | Seller Type Validation | `--seller-type "vendedor_comum"` | Exits with code 1; stderr indicates invalid seller_type. Must match `'mercadolider_platinum' \| 'mercadolider_gold' \| 'official_store'`. |
| 5 | Seller Type Validation | `--seller-type "platinum"` | Exits with code 1; does not accept informal shorthand. |
| 6 | Price Validation | `--current-price -25.00` | Exits with code 1; stderr indicates price cannot be negative. |
| 7 | Price Boundary | `--current-price 0.00` | Exits with code 0 (in dry-run); valid per schema constraint `current_price >= 0`. |
| 8 | Price Formatting | `--current-price "R$ 149,90"` | Parsed via `parseBrazilianPrice` to `149.90`; accepts Brazilian comma formatting without crash. |
| 9 | 90d Price Validation | `--lowest-price-90d -1.00` | Exits with code 1; lowest_price_90d cannot be negative. |
| 10 | 90d Price Default | `--lowest-price-90d` omitted | Automatically defaults to `current_price` (or `current_price * 0.90` if discount detected). |
| 11 | Rating Range Boundary | `--rating-average 0.0` | Exits with code 0 (valid lower boundary). |
| 12 | Rating Range Boundary | `--rating-average 5.0` | Exits with code 0 (valid upper boundary). |
| 13 | Rating Range Out-of-Bounds | `--rating-average 5.1` | Exits with code 1; stderr indicates rating average must be between 0.0 and 5.0. |
| 14 | Rating Range Out-of-Bounds | `--rating-average -0.1` | Exits with code 1; stderr indicates rating average must be between 0.0 and 5.0. |
| 15 | Rating Count Validation | `--rating-count -1` | Exits with code 1; rating_count cannot be negative. |
| 16 | Rating Count Boundary | `--rating-count 0` | Exits with code 0 (valid non-negative integer). |
| 17 | Missing Mandatory Fields | Only `--url "https://..."` provided | Exits with code 1; stdout/stderr lists all missing mandatory fields (`title`, `category`, `current_price`, etc.). |
| 18 | JSON File Nonexistent | `--file "./non_existent_product.json"` | Exits with code 1; stderr indicates file not found. |
| 19 | JSON File Corrupted | `--file "./malformed.json"` (`{ invalid json ...`) | Exits with code 1; stderr indicates JSON syntax error. |
| 20 | Slug Special Characters | Title: `"Camisa 100% Linho Puro Manga Longa Slim (Vicenza)!"` | Derived slug: `"camisa-100-linho-puro-manga-longa-slim-vicenza"`. Converts `%` to words or strips, removes parentheses and exclamation marks. |
| 21 | Clean URL Parameter Stripping | URL: `https://produto.mercadolivre.com.br/MLB-3418529011-camisa?matt_tool=123&utm_source=affiliate#polycard_client` | Clean URL: `https://produto.mercadolivre.com.br/MLB-3418529011-camisa`. Preserves base product announcement URL. |
| 22 | ID Extraction from URL | URL with `MLB-3418529011` | ID extracted: `MLB3418529011`. Hyphens removed, uppercase normalized. |

---

## 4. Automated Test Suite Architecture for Milestone 4

To validate `scripts/ingest-curated-product.ts` end-to-end, a dedicated automated test suite (`tests/test_m4_ingest_curated_product.ts`) has been designed with 6 test suites and 24 granular probes.

### 4.1 Test Suite Specification (`tests/test_m4_ingest_curated_product.ts`)

#### Suite 1: CLI Documentation & Help Interface
- **Probe 1.1**: `--help` returns exit code 0 and contains description of flags (`--url`, `--affiliate-url`, `--category`, `--seller-type`, `--dry-run`).
- **Probe 1.2**: `-h` alias returns exit code 0 with identical documentation.

#### Suite 2: Dry Run Mode & Schema Validation (`--dry-run`)
- **Probe 2.1**: Full CLI flags with `--dry-run` exits code 0 and prints valid JSON matching `fortunato.products` schema.
- **Probe 2.2**: `--dry-run` performs ZERO network requests (no external HTTP connections dispatched).
- **Probe 2.3**: `--dry-run` generates valid JSONB `especificacoes` matching input attributes.
- **Probe 2.4**: `--dry-run` auto-generates consultative `gatilho_pre_compra` when omitted by caller.

#### Suite 3: Category & Seller Type Constraint Enforcement
- **Probe 3.1**: `--category "eletronicos"` fails with exit code 1 and descriptive error message.
- **Probe 3.2**: `--category "calcados"` (plural) fails with exit code 1 (must be `'calcado'`).
- **Probe 3.3**: `--category "perfumes"` (plural) fails with exit code 1 (must be `'perfume'`).
- **Probe 3.4**: `--seller-type "vendedor_comum"` fails with exit code 1 and lists valid seller tiers.
- **Probe 3.5**: `--seller-type "mercado_lider"` fails with exit code 1 (must be `'mercadolider_gold'` or `'mercadolider_platinum'`).

#### Suite 4: Numeric Boundary & Range Validation
- **Probe 4.1**: Negative `--current-price -10` fails with exit code 1.
- **Probe 4.2**: Negative `--lowest-price-90d -5` fails with exit code 1.
- **Probe 4.3**: Negative `--rating-average -0.5` fails with exit code 1.
- **Probe 4.4**: Out-of-range `--rating-average 5.5` fails with exit code 1.
- **Probe 4.5**: Negative `--rating-count -10` fails with exit code 1.
- **Probe 4.6**: Boundary values `--rating-average 0.0` and `--rating-average 5.0` succeed with exit code 0.
- **Probe 4.7**: Brazilian currency strings (e.g. `"R$ 149,90"`) are parsed accurately into float `149.90`.

#### Suite 5: Missing Mandatory Fields Detection
- **Probe 5.1**: Missing `--url` fails with exit code 1.
- **Probe 5.2**: Missing `--affiliate-url` fails with exit code 1.
- **Probe 5.3**: Missing `--title` fails with exit code 1.
- **Probe 5.4**: Missing `--category` fails with exit code 1.
- **Probe 5.5**: Missing `--current-price` fails with exit code 1.
- **Probe 5.6**: Missing `--seller-name` fails with exit code 1.

#### Suite 6: JSON File Ingestion (`--file`) & Slug/Clean URL Derivation
- **Probe 6.1**: `--file nonexistent.json` fails with exit code 1 ("File not found").
- **Probe 6.2**: `--file malformed.json` fails with exit code 1 ("Invalid JSON syntax").
- **Probe 6.3**: `--file valid_sample.json --dry-run` succeeds with exit code 0 and emits validated product.
- **Probe 6.4**: Slug generation correctly strips Portuguese accents, special characters, and produces kebab-case.
- **Probe 6.5**: Clean URL derivation strips tracking query parameters (`matt_tool`, `utm_*`, `ref`).
- **Probe 6.6**: Product ID derivation extracts canonical `MLB<number>` from Mercado Livre PDP URL.

---

## 5. Logic Chain

1. **Step 1 (Scope & Contract Establishment)**:
   - Evaluated `ORIGINAL_REQUEST.md` §R4, `PROJECT.md`, and predecessor handoff `orchestrator_affiliate_gen2/handoff.md`.
   - Identified that Milestone 4 requires the creation of `scripts/ingest-curated-product.ts` and the complete green verification of all 6 test suites plus the extension build.
2. **Step 2 (Empirical Test Ecosystem Audit)**:
   - Executed each of the 6 test files independently using `npx tsx`.
   - Directly recorded results:
     - `tests/e2e_harness.ts`: 56 assertions, exit code 0
     - `tests/test_r1_accessibility.ts`: 20 probes, exit code 0
     - `tests/stress_content_script_r2.ts`: 21 probes, exit code 0
     - `tests/keyword_engine.test.ts`: 15 assertions, exit code 0
     - `tests/adversarial_salva_compras_challenger.test.ts`: 38 probes, exit code 0
     - `tests/adversarial_m3_2_shadow_dom_a11y.ts`: 23 probes, exit code 0
   - Computed sum: 173 total assertions across all existing suites, 100% green.
3. **Step 3 (Toolchain Build Audit)**:
   - Executed `npm --prefix extension run build`.
   - Confirmed Vite + TypeScript bundling completes in <6 seconds with 0 errors, outputting all chunks (`dist/content-script.js`, `dist/background.js`, `dist/assets/popup-*.js`).
4. **Step 4 (Database Schema Constraints Mapping)**:
   - Inspected `supabase/migrations/20261110000001_fortunato_affiliate_catalog_jsonb.sql` lines 10-38.
   - Mapped all mandatory columns, check constraints (`category IN ('roupa', 'calcado', 'perfume')`, `seller_type IN ('mercadolider_platinum', 'mercadolider_gold', 'official_store')`, `current_price >= 0`, `rating_average >= 0 AND rating_average <= 5.0`), and JSONB defaults.
5. **Step 5 (CLI Specification & Failure Matrix Formulation)**:
   - Designed CLI arguments, interactive flags, `--dry-run`, and `--file` ingestion interfaces.
   - Mapped exact error behaviors and exit code 1 triggers for each violation.
   - Structured 24 specific probes across 6 test suites for the implementation of `tests/test_m4_ingest_curated_product.ts`.

---

## 6. Caveats

1. **Supabase Cloud PostgREST Live Network Ingestion**:
   - In production live mode (without `--dry-run`), `scripts/ingest-curated-product.ts` requires network connectivity to `https://vkqzbedbobqaregtdcbz.supabase.co`.
   - If network is offline or service role key is not configured, the script must handle HTTP / fetch failures gracefully and report an actionable connection error with exit code 1.
   - For automated test suites (`tests/test_m4_ingest_curated_product.ts`), all validation, slug derivation, JSON file parsing, and schema probes MUST use `--dry-run` to ensure 100% deterministic, hermetic, and offline execution.
2. **Build Working Directory**:
   - As observed, running `npm run build` from root fails because `package.json` is in `extension/`. The orchestrator and workers must use `npm --prefix extension run build` or `cd extension && npm run build`.

---

## 7. Conclusion

Milestone 4's specification and test ecosystem validation map is 100% complete and authoritative:
1. **Existing Baseline**: All 6 pre-existing test suites (173 assertions) and the extension build are fully operational and passing 100% green.
2. **PO Ingestion CLI Specification**: The requirements, argument interfaces, CHECK constraints, error behaviors (exit code 1), dry-run behavior (exit code 0), and PostgREST contracts for `scripts/ingest-curated-product.ts` are fully defined.
3. **Acceptance Test Suite Architecture**: A complete test design (`tests/test_m4_ingest_curated_product.ts`) containing 24 probes across 6 suites is mapped and ready for implementation by Worker M4.

---

## 8. Verification Method

To independently verify the observations and findings in this report, execute the following commands from the project root (`c:\Users\Vaio\Documents\Elite-Bot`):

```powershell
# 1. Verify Extension Build (Exit Code 0)
npm --prefix extension run build

# 2. Verify Canonical E2E Test Suite (56/56 assertions)
npx tsx tests/e2e_harness.ts

# 3. Verify R1 Accessibility Suite (20/20 probes)
npx tsx tests/test_r1_accessibility.ts

# 4. Verify R2 Stress Content Script Suite (21/21 probes)
npx tsx tests/stress_content_script_r2.ts

# 5. Verify Keyword Engine Suite (15/15 assertions)
npx tsx tests/keyword_engine.test.ts

# 6. Verify Challenger Salva-Compras Suite (38/38 probes)
npx tsx tests/adversarial_salva_compras_challenger.test.ts

# 7. Verify Challenger Shadow DOM & A11y Suite (23/23 probes)
npx tsx tests/adversarial_m3_2_shadow_dom_a11y.ts
```

All 7 verification commands are confirmed to exit with code 0 on the current codebase.
