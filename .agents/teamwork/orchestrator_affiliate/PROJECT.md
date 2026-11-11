# Project: Catálogo de Produtos Afiliados & Mecanismo "Salva-Compras" (Elite-Bot / Fortunato)

## Architecture
- **Backend (Supabase/PostgREST)**:
  - Custom schema `fortunato` with tables `fortunato.products` and `fortunato.affiliate_clicks`.
  - JSONB specifications with GIN `jsonb_path_ops` index.
  - Defense of Two Gates: Grant-level restrictions + Row Level Security (RLS).
  - 12 canonical seed products conforming to the Triplo Filtro de Autoridade.
- **Extension Services (Chrome MV3)**:
  - `storage.ts`: Node/Chrome safe in-memory fallback, eliminating `localStorage` ReferenceError. SWR cache storage (`curatedCatalogCache`, 6h TTL).
  - `api.ts`: PostgREST integration with schema header `fortunato`. Granular telemetry logging (`apiLogAffiliateClick` with `reason` and `source`).
  - `manifest.json` & `background/index.ts`: `"alarms"` permission, 6h periodic alarm `sync_curated_catalog_6h`, startup revalidation.
- **Content Script UI & In-Page Widget (DOM / Shadow DOM)**:
  - `content-script/index.ts`: Lightweight DOM extractors for fabric composition (100% Poliéster/Sintético) and seller reputation (<4.5★ or no medal).
  - Isolated Shadow DOM (`#ham-upgrade-host`) with discrete floating pill (`#hamFloatingPill`) displaying amber/terracotta micro-badge (`⚠️ DICA DE TECIDO` / `⚠️ ALERTA DE COMPRA`).
  - Expanded card displaying Pre-Purchase Alert with Critical Stylist Verdict and Curated Alternative card with direct official affiliate link.
  - WAI-ARIA and keyboard navigation (Enter/Space open, Escape collapse).
- **PO Ingestion CLI Tool**:
  - `scripts/ingest-curated-product.ts`: Interactive/CLI tool to analyze announcements, generate JSONB `especificacoes`, format consultative `gatilho_pre_compra`, and perform atomic upsert to `fortunato.products`.

## Code Layout
- `supabase/migrations/20261110000001_fortunato_affiliate_catalog_jsonb.sql`: Supabase migration file (M1).
- `extension/manifest.json`: Extension Manifest V3 permissions (M2).
- `extension/src/services/storage.ts`: Storage client with in-memory fallback & SWR cache methods (M2).
- `extension/src/services/api.ts`: Supabase PostgREST client & affiliate click telemetry (M2).
- `extension/src/services/messaging.ts`: Messaging bus contracts & action payloads (M2).
- `extension/src/background/index.ts`: Service worker alarm listener & 6h periodic sync (M2).
- `extension/src/content-script/index.ts`: DOM extractors, Shadow DOM styles, micro-badge pill, pre-purchase alert card, keyboard handlers (M3).
- `scripts/ingest-curated-product.ts`: PO CLI ingestion tool (M4).
- `tests/`: Canonical verification test suites (M4).

## Feature Inventory
| # | Feature | Description | Milestone | Source |
|---|---------|-------------|-----------|--------|
| 1 | Schema `fortunato` & DDL | Create schema `fortunato` and table `products` with all specified columns and CHECK constraints | M1 | ORIGINAL_REQUEST §R1 |
| 2 | Specialized Indices | Partial B-Tree indices on active products and GIN index with `jsonb_path_ops` on `especificacoes` | M1 | ORIGINAL_REQUEST §R1 |
| 3 | Two Gates Defense | Strict GRANTs and RLS for `products` and `affiliate_clicks` | M1 | ORIGINAL_REQUEST §R1 |
| 4 | Telemetry Table `affiliate_clicks` | Telemetry table with anon INSERT only and service_role full access | M1 | ORIGINAL_REQUEST §R1 |
| 5 | Canonical Seeds | 12 Triplo Filtro products seeded with `ON CONFLICT (id) DO UPDATE` | M1 | ORIGINAL_REQUEST §R1 |
| 6 | Storage Safe Fallback | In-memory store fallback in `storage.ts` resolving Node `localStorage is not defined` | M2 | ORIGINAL_REQUEST §R2, §AC |
| 7 | SWR Cache Architecture | Instant rendering from cache with fallback to `curatedCapsuleProducts.ts`, 6h TTL | M2 | ORIGINAL_REQUEST §R2 |
| 8 | 6-Hour Background Sync | Chrome alarm `sync_curated_catalog_6h` and startup revalidation in `background/index.ts` | M2 | ORIGINAL_REQUEST §R2 |
| 9 | Granular Click Telemetry | Extended `LogAffiliateClickPayload` with `reason` and `source` dispatched via RPC/PostgREST | M2 | ORIGINAL_REQUEST §R2 |
| 10 | Salva-Compras DOM Extractors | Extractors for fabric (polyester/synthetic) and seller reputation (<4.5★ or no medal) | M3 | ORIGINAL_REQUEST §R3 |
| 11 | Amber Micro-Badge on Floating Pill | `#hamFloatingPill` micro-badge (`⚠️ DICA DE TECIDO` / `⚠️ ALERTA DE COMPRA`) | M3 | ORIGINAL_REQUEST §R3 |
| 12 | Pre-Purchase Alert Card & Curated Alternative | Card displaying critical verdict, superior curated item, and official affiliate button | M3 | ORIGINAL_REQUEST §R3 |
| 13 | Keyboard Accessibility | Enter/Space to expand card, Escape to collapse back to floating pill | M3 | ORIGINAL_REQUEST §R3, §AC |
| 14 | PO Ingestion CLI | `scripts/ingest-curated-product.ts` CLI tool for metadata, JSONB, and atomic upsert | M4 | ORIGINAL_REQUEST §R4 |
| 15 | Canonical Test Suite Validation | 56/56 e2e_harness, 20/20 a11y, 21/21 stress, 15/15 keyword engine, 0 errors build | M4 | ORIGINAL_REQUEST §AC |

## Milestones
| # | Name | Scope | Dependencies | Status |
|---|------|-------|-------------|--------|
| M1 | Backend & Migrations (Supabase) | `supabase/migrations/20261110000001_fortunato_affiliate_catalog_jsonb.sql` | none | DONE |
| M2 | SWR Sync & Extension Services | `storage.ts`, `api.ts`, `manifest.json`, `background/index.ts`, `messaging.ts` | M1 contracts | DONE |
| M3 | Content Script Salva-Compras & DOM A11y | `content-script/index.ts` DOM extractors, micro-badge, alert card, keyboard a11y | M2 contracts | IN_PROGRESS |
| M4 | PO Ingestion CLI & Test Suite Validation | `scripts/ingest-curated-product.ts`, full verification run across all test suites | M1, M2, M3 | PLANNED |

## Interface Contracts

### M1 ↔ M2: Supabase PostgREST & Product Schema
- Table: `fortunato.products`
- Fields: `id` (string), `title`, `name`, `slug`, `pillar`, `category` ('roupa'|'calcado'|'perfume'), `current_price`, `lowest_price_90d`, `original_price`, `clean_url`, `affiliate_url`, `image_url`, `is_full`, `seller_type` ('mercadolider_platinum'|'mercadolider_gold'|'official_store'), `seller_name`, `rating_average`, `rating_count`, `coupon`, `stylist_verdict`, `gatilho_pre_compra`, `especificacoes` (JSONB), `is_active` (boolean).
- Endpoint: `GET ${SUPABASE_URL}/rest/v1/products?is_active=eq.true` with headers `'Accept-Profile': 'fortunato'`, `'apikey': SUPABASE_ANON_KEY`.
- Telemetry: `POST ${SUPABASE_URL}/rest/v1/affiliate_clicks` with body `{ product_id, source, reason, clicked_url, lead_id, offer_id }`.

### M2 ↔ M3: SWR Catalog & Telemetry Messaging
- `getCuratedProductsSWR()`: Returns `{ items: FishedCapsuleProduct[], isStale: boolean }`.
- Telemetry action: `chrome.runtime.sendMessage({ action: 'LOG_AFFILIATE_CLICK', payload: { product_id, source, reason, clicked_url } })`.

### M3 ↔ User: DOM & Accessibility
- Host: `#ham-upgrade-host` with open Shadow DOM.
- Pill: `#hamFloatingPill` with `role="button"`, `tabindex="0"`, `aria-label="FORTUNATO — Clique para ver Curadoria, Cupons e Histórico"`.
- Keyboard: Enter/Space expand card, Escape collapse to pill.
