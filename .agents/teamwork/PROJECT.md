# Project: Elite-Bot / Homem Acima da Média Ecosystem

## Architecture
The Elite-Bot / Homem Acima da Média platform connects intelligent e-commerce price monitoring, masculine style education, lead capture via WhatsApp, and automated notification dispatch.

```
+-----------------------------------------------------------------------------------------+
|                                     BROWSER DOM                                         |
|  Amazon (amazon.com.br) / Mercado Livre (mercadolivre.com.br)                           |
|  +-----------------------------------------------------------------------------------+  |
|  | #ham-upgrade-host (Shadow Root: open, :host { all: initial; })                   |  |
|  | - Current price & 90-day lowest price badge                                       |  |
|  | - Educational blog link                                                           |  |
|  | - 2 Style combination cards (Cross-Sell)                                          |  |
|  | - WhatsApp lead capture (#userWhatsapp, #btnTrack)                                |  |
|  +-----------------------------------------------------------------------------------+  |
+--------------------------------------------|--------------------------------------------+
                                             | chrome.runtime.sendMessage
                                             v
+-----------------------------------------------------------------------------------------+
|                          CHROME EXTENSION MV3 BACKGROUND WORKER                         |
|  Contracts: CHECK_PRODUCT, TRACK_ITEM, GET_CHECKLIST, LOG_AFFILIATE_CLICK               |
|  Auth: SUPABASE_ANON_KEY                                                                |
+--------------------------------------------|--------------------------------------------+
                                             | HTTP / PostgREST & RPCs (Port 54321)
                                             v
+-----------------------------------------------------------------------------------------+
|                                SUPABASE LOCAL POSTGRES                                  |
|  - Schema & ENUM: upgrade_pillar                                                        |
|  - Tables: products, style_combinations, leads, user_tracked_items,                     |
|            notification_queue, affiliate_clicks, price_history                          |
|  - Trigger: trg_on_price_history_insert -> fn_process_new_price()                       |
|  - RPCs (SECURITY DEFINER):                                                             |
|      * upsert_discovered_product -> returns product + style combinations                |
|      * register_lead_and_alert   -> creates lead, tracked item & WARMUP_NEW_LEAD        |
+--------------------------------------------|--------------------------------------------+
                                             | FOR UPDATE SKIP LOCKED polling (Port 54322)
                                             v
+-----------------------------------------------------------------------------------------+
|                                   AUTOMATION PIPELINE                                   |
|  - Standalone Polling Consumer (queue_consumer.ts / 30s interval)                        |
|  - n8n Workflow (n8n_queue_workflow.json with FOR UPDATE SKIP LOCKED)                   |
|  - OpenClaw Stylist Agent (openclaw_soul.md, supabase_stylist_skill.js) via              |
|    host.docker.internal                                                                 |
|  - Dispatches: WARMUP_NEW_LEAD (blog advice), PRICE_DROP_ALERT (affiliate link)         |
+-----------------------------------------------------------------------------------------+
```

## Feature Inventory
| # | Feature | Description | Milestone | Source |
|---|---------|-------------|-----------|--------|
| F1 | ENUM `upgrade_pillar` | 5 pillars: wardrobe_basics, footwear_accessories, skincare_routine, hair_beard_grooming, fragrance | M1 | ORIGINAL_REQUEST §R1 |
| F2 | `products` table compatibility | Columns for pillars, prices (lowest_price_90d, current_price), URLs, title, unique (marketplace, external_id) | M1 | ORIGINAL_REQUEST §R1 |
| F3 | `style_combinations` table | Complementary cross-sell pairings between products with weights | M1 | ORIGINAL_REQUEST §R1 |
| F4 | `leads` table | Lead capture storing WhatsApp phone, optional email, normalized format | M1 | ORIGINAL_REQUEST §R1 |
| F5 | `user_tracked_items` table | Junction between leads and products with target_price and active status | M1 | ORIGINAL_REQUEST §R1 |
| F6 | `notification_queue` table | Reliable queue with processed flag, event_type, payload, partial index | M1 | ORIGINAL_REQUEST §R1 |
| F7 | `affiliate_clicks` & `price_history` fixes | Decouple mandatory offer_id, add direct product_id and lead_id references | M1 | Survey 1 Findings |
| F8 | Trigger `trg_on_price_history_insert` | Trigger running `fn_process_new_price()` to recalculate lowest 90d price and enqueue `PRICE_DROP_ALERT` | M1 | ORIGINAL_REQUEST §R1 |
| F9 | RPC `upsert_discovered_product` | SECURITY DEFINER, anon/authenticated execution, upserts product, returns details and style combinations | M1 | ORIGINAL_REQUEST §R1 |
| F10 | RPC `register_lead_and_alert` | SECURITY DEFINER, anon/authenticated execution, registers lead and enqueues `WARMUP_NEW_LEAD` | M1 | ORIGINAL_REQUEST §R1 |
| F11 | Benchmark QA Seed Data | Product `MLB98765432` with R$ 269,00 90d low, blog link, and 2 style combos ("Calça Jeans Escura Slim", "Camiseta Preta Tech Modal") | M1 | ARCHITECTURE_CONTEXT §7 |
| F12 | Open Shadow DOM Injection | Host `#ham-upgrade-host` with `attachShadow({ mode: 'open' })` and `:host { all: initial; }` | M2 | ORIGINAL_REQUEST §R2 |
| F13 | Manifest & Host Permissions Sync | Amazon (`amazon.com.br`) and Mercado Livre (`mercadolivre.com.br`) matches; local Supabase ports (`54321`) | M2 | Survey 2 Findings |
| F14 | Widget UI Components | Injected UI displaying current price, 90-day lowest price, blog educational link, and 2 style combination cards | M2 | ORIGINAL_REQUEST §R2 |
| F15 | WhatsApp Lead Capture Form | Input `#userWhatsapp`, button `#btnTrack`, phone validation (DDD+9 digits), feedback states | M2 | ORIGINAL_REQUEST §R2 |
| F16 | Message Contract `CHECK_PRODUCT` | Calls `upsert_discovered_product` via PostgREST/RPC with SUPABASE_ANON_KEY | M2 | ORIGINAL_REQUEST §R2 |
| F17 | Message Contract `TRACK_ITEM` | Calls `register_lead_and_alert` via PostgREST/RPC with SUPABASE_ANON_KEY | M2 | ORIGINAL_REQUEST §R2 |
| F18 | Message Contract `GET_CHECKLIST` | Queries essential checklist products for pillar via PostgREST | M2 | ORIGINAL_REQUEST §R2 |
| F19 | Message Contract `LOG_AFFILIATE_CLICK` | Logs affiliate click events via PostgREST | M2 | ORIGINAL_REQUEST §R2 |
| F20 | Strict MV3 & TS Compilation | Clean TypeScript build, zero inline scripts, bundled CSS styles in content script | M2 | ORIGINAL_REQUEST §R2 |
| F21 | Queue Polling Consumer | Standalone 30s polling consumer handling `WARMUP_NEW_LEAD` and `PRICE_DROP_ALERT` | M3 | ORIGINAL_REQUEST §R3 |
| F22 | OpenClaw Soul Specification | `automation/openclaw_soul.md` persona and prompt for masculine style consultant | M3 | ORIGINAL_REQUEST §R3 |
| F23 | OpenClaw Stylist Skill | `automation/supabase_stylist_skill.js` tools using `host.docker.internal` | M3 | ORIGINAL_REQUEST §R3 |
| F24 | n8n Queue Workflow | `automation/n8n_queue_workflow.json` with `FOR UPDATE SKIP LOCKED` query logic | M3 | ORIGINAL_REQUEST §R3 |
| F25 | Dual Track E2E Test Suite | Automated test suite across Tiers 1-4 derived from requirements | M4 | Project Architecture |
| F26 | Adversarial Coverage Hardening | Tier 5 white-box stress testing and coverage gap closure | M4 | Project Architecture |
| F27 | Visual Maintenance & A11y in React Components | Standardized seed tag, WCAG AAA contrast, focus-visible, WAI-ARIA | M5 | ORIGINAL_REQUEST §R1 |
| F28 | Content Script Style Sync & Tests | :host { all: initial; } font & color sync, .sr-only, :focus-visible, 56 E2E tests | M5 | ORIGINAL_REQUEST §R2 |

## Milestones
| # | Name | Scope | Dependencies | Status |
|---|------|-------|--------------|--------|
| M1 | Supabase DB & RPCs | Migration `20261014000001_men_upgrade_ecosystem.sql`, ENUM, tables, trigger, RPCs, seed | None | DONE |
| M2 | Chrome Extension MV3 | Manifest sync, Shadow DOM `#ham-upgrade-host`, widget UI, WhatsApp form, 4 message contracts | M1 | DONE |
| M3 | Automation Pipeline | Polling consumer, OpenClaw soul/skills (`host.docker.internal`), n8n workflow (`SKIP LOCKED`) | M1 | DONE |
| M4 | Integration & E2E Testing | 100% pass of Tiers 1-4 tests, Tier 5 adversarial hardening | M1, M2, M3 | DONE |
| M5 | Visual Maintenance & A11y (Etapas 2 & 3) | Standardized Seed tag, WCAG AAA contrast, focus-visible, WAI-ARIA, content-script sync | M2, M4 | DONE |

## Interface Contracts

### Chrome Extension ↔ Supabase PostgREST/RPC
- **`CHECK_PRODUCT`**:
  - Request: `POST http://127.0.0.1:54321/rest/v1/rpc/upsert_discovered_product`
  - Headers: `apikey: <SUPABASE_ANON_KEY>`, `Authorization: Bearer <SUPABASE_ANON_KEY>`, `Content-Type: application/json`
  - Body: `{"p_marketplace": string, "p_external_id": string, "p_title": string, "p_detected_price": number, "p_clean_url": string}`
  - Response: `{"found": boolean, "product": object, "style_combinations": array}`
- **`TRACK_ITEM`**:
  - Request: `POST http://127.0.0.1:54321/rest/v1/rpc/register_lead_and_alert`
  - Headers: same as above
  - Body: `{"p_product_id": string, "p_target_price": number, "p_whatsapp": string, "p_email": string | null}`
  - Response: `{"success": boolean, "lead_id": string, "tracked_item_id": string, "event_id": string}`
- **`GET_CHECKLIST`**:
  - Request: `GET http://127.0.0.1:54321/rest/v1/products?pillar=eq.<pillar>&is_essential_checklist=eq.true&select=id,title,current_price,affiliate_url,image_url`
  - Headers: same as above
- **`LOG_AFFILIATE_CLICK`**:
  - Request: `POST http://127.0.0.1:54321/rest/v1/affiliate_clicks`
  - Headers: same as above
  - Body: `{"product_id": string, "lead_id": string | null, "clicked_url": string}`

### Database Trigger ↔ Notification Queue
- Event: `INSERT ON public.price_history`
- Trigger: `trg_on_price_history_insert` executes `fn_process_new_price()`
- Action:
  * Calculates `lowest_price_90d` across 90-day window
  * Updates `products.current_price` and `products.lowest_price_90d`
  * Finds active tracking records in `user_tracked_items` where `target_price >= NEW.price`
  * Inserts record into `public.notification_queue` with `event_type = 'PRICE_DROP_ALERT'`

### Notification Queue ↔ Poller / n8n / OpenClaw
- Query: `SELECT id, event_type, payload, created_at FROM public.notification_queue WHERE processed = false ORDER BY created_at ASC LIMIT 10 FOR UPDATE SKIP LOCKED`
- On Completion: `UPDATE public.notification_queue SET processed = true, processed_at = NOW() WHERE id = <ID>`
- Docker Networking: OpenClaw connects via `host.docker.internal:54321` (API) and `host.docker.internal:54322` (Postgres)

## Code Layout
```text
c:\Users\Vaio\Documents\Elite-Bot\
├── supabase/
│   ├── config.toml
│   ├── seed.sql
│   └── migrations/
│       ├── 20261012000001_init_supabase.sql         # Base migration
│       └── 20261014000001_men_upgrade_ecosystem.sql # Additive migration (M1)
├── extension/
│   ├── manifest.json                                # MV3 Root Manifest (M2)
│   ├── package.json
│   ├── vite.config.ts
│   ├── tsconfig.json
│   ├── public/
│   │   └── manifest.json                            # Synchronized Manifest (M2)
│   └── src/
│       ├── background/index.ts                      # MV3 Service Worker (M2)
│       ├── content-script/index.ts                  # Shadow DOM Injected Widget (M2/M5)
│       ├── data/
│       │   └── curatedCapsuleProducts.ts            # Curated Capsule Database & Filter (M5)
│       ├── popup/
│       │   ├── Popup.tsx                            # Extension Popup & SidePanel Host (M5)
│       │   └── components/
│       │       ├── ExpandedDashboard.tsx            # Full Diagnostic & Style Dashboard (M5)
│       │       ├── SeedProductShowcase.tsx          # Seed Capsule Showcase & Filters (M5)
│       │       ├── KeywordSuggestions.tsx           # Sartorial Search Refinement (M5)
│       │       └── Header.tsx, ProductHero.tsx, etc.# Accessible UI Components (M5)
│       └── services/
│           ├── api.ts                               # PostgREST Client (M2)
│           ├── messaging.ts                         # Typed Message Contracts (M2)
│           ├── storage.ts                           # Chrome Storage & Active Cache (M2/M5)
│           ├── productUrl.ts                        # URL Normalization & Domain Detection (M5)
│           └── keywordEngine.ts                     # Cross-Matching & Search Refinement (M5)
├── automation/
│   ├── queue_consumer.ts                            # Standalone Polling Consumer (M3)
│   ├── n8n_queue_workflow.json                      # n8n Visual Workflow (M3)
│   ├── openclaw_soul.md                             # OpenClaw WhatsApp Stylist Prompt (M3)
│   └── supabase_stylist_skill.js                    # OpenClaw Database Tools (M3)
└── tests/
    ├── e2e_harness.ts                               # E2E Test Runner & Assertions (M4/M5)
    ├── run_all.ts                                   # Unified Test Suite Runner (M4/M5)
    ├── tier1_feature_coverage.test.ts               # Tier 1 Tests (M4)
    ├── tier2_boundary_corner.test.ts                # Tier 2 Tests (M4)
    ├── tier3_cross_feature.test.ts                  # Tier 3 Tests (M4)
    ├── tier4_real_world.test.ts                     # Tier 4 Tests (M4)
    ├── keyword_engine.test.ts                       # Keyword Engine & Seed Data Tests (M5)
    ├── test_r1_accessibility.ts                     # WCAG 2.2 AAA & A11y Stress Tests (M5)
    └── stress_content_script_r2.ts                  # Shadow DOM & Keyboard Stress Probes (M5)
```
