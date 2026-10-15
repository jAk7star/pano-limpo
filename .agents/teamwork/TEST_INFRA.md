# E2E Test Infra: Elite-Bot / Homem Acima da Média

## Test Philosophy
- Opaque-box, requirement-driven derived strictly from `ORIGINAL_REQUEST.md` and user-facing specifications.
- Dual Track validation ensuring 100% test coverage before declaring project completion.
- Methodology: Category-Partition, Boundary Value Analysis (BVA), Pairwise Combinatorial Testing, and Real-World Workload Testing.

## Feature Inventory & Test Coverage Goals
| # | Feature | Requirement Source | Tier 1 (Features) | Tier 2 (Boundaries) | Tier 3 (Cross-Feature) | Tier 4 (Real-World) |
|---|---------|-------------------|:-----------------:|:-------------------:|:---------------------:|:-------------------:|
| F1-F7 | Database Schema & Pillars | ORIGINAL_REQUEST §R1 | >= 5 | >= 5 | ✓ | ✓ |
| F8-F10 | Triggers & RPCs | ORIGINAL_REQUEST §R1 | >= 5 | >= 5 | ✓ | ✓ |
| F12-F15 | Shadow DOM & Widget UI | ORIGINAL_REQUEST §R2 | >= 5 | >= 5 | ✓ | ✓ |
| F16-F20 | Messaging & MV3 Service Worker | ORIGINAL_REQUEST §R2 | >= 5 | >= 5 | ✓ | ✓ |
| F21-F24 | Queue Consumer & OpenClaw/n8n | ORIGINAL_REQUEST §R3 | >= 5 | >= 5 | ✓ | ✓ |

## Test Architecture
- **Location**: `tests/`
- **Runner**: Node.js / TypeScript test harness (`tests/e2e_harness.ts`) executable via `npx tsx` or `node`.
- **Pass/Fail Semantics**: All test suites must execute with exit code 0; zero uncaught exceptions, zero contract mismatches.

### Test Directory Layout
```text
tests/
├── e2e_harness.ts                 # Test runner runner and assertions library
├── tier1_feature_coverage.test.ts # Tier 1: Unit & Functional feature checks
├── tier2_boundary_corner.test.ts  # Tier 2: BVA, phone regex, concurrency, empty payloads
├── tier3_cross_feature.test.ts    # Tier 3: Pairwise contracts (Ext -> RPC -> Queue -> Poller)
└── tier4_real_world.test.ts       # Tier 4: E2E user journeys & QA benchmark fixture
```

## 4-Tier Test Suite Specifications

### Tier 1: Feature Coverage (Isolation)
- Test each RPC (`upsert_discovered_product`, `register_lead_and_alert`) independently.
- Test table constraints (enum values for `upgrade_pillar`, unique constraints on marketplace/external_id and leads.phone).
- Test extension message router for the 4 action types (`CHECK_PRODUCT`, `TRACK_ITEM`, `GET_CHECKLIST`, `LOG_AFFILIATE_CLICK`).
- Test shadow DOM generation with `#ham-upgrade-host` and `:host { all: initial; }`.
- Test queue poller extraction query with `FOR UPDATE SKIP LOCKED`.

### Tier 2: Boundary & Corner Cases
- Phone number normalization (with and without country code, spaces, dashes, parentheses: `(96) 99999-9999`, `+5596999999999`, invalid length `12345`).
- Price boundary conditions (zero price, negative price rejection, decimal cents precision, price drop threshold of 0.01).
- Concurrent queue polling: multiple simultaneous consumers locking rows with zero duplicate processing.
- Missing or malformed parameters in RPC calls.

### Tier 3: Cross-Feature Combinations (Pairwise)
- Integration flow 1: Extension `CHECK_PRODUCT` -> DB upsert -> style combinations returned.
- Integration flow 2: Extension `TRACK_ITEM` -> DB `register_lead_and_alert` -> `WARMUP_NEW_LEAD` queue insertion -> poller processes lead and logs warmup copy.
- Integration flow 3: Price drop trigger -> `trg_on_price_history_insert` -> updates `lowest_price_90d` -> inserts `PRICE_DROP_ALERT` -> poller processes alert with affiliate URL.
- Integration flow 4: OpenClaw tool `search_catalog_and_combos` querying Supabase via `host.docker.internal` -> returns product with combos.

### Tier 4: Real-World Application Scenarios
- **Scenario 1: Benchmark QA Acceptance Flow**
  - Shopper browses Mercado Livre item `MLB98765432` ("Camisa Linho Masculina Premium Manga Longa").
  - Content script detects price and injects `#ham-upgrade-host`.
  - Service worker queries product; returns 90d low `R$ 269,00`, blog educational link, and 2 combinations: "Calça Jeans Escura Slim" and "Camiseta Preta Tech Modal".
  - Shopper submits WhatsApp `96999999999` with target price `R$ 270,00`.
  - Queue poller dequeues `WARMUP_NEW_LEAD` and formats styling warmup message.
  - Price drops to `R$ 250,00`; trigger enqueues `PRICE_DROP_ALERT`; queue poller dispatches urgent price drop alert with affiliate URL.
- **Scenario 2: Amazon Fragrance Shopper**
  - Shopper browses perfume on `amazon.com.br`.
  - Extension injects widget with fragrance pillar checklist and olfactory recommendations.
- **Scenario 3: High-Concurrency Queue Processing**
  - 50 leads registered concurrently; worker processes all 50 sequentially or in parallel batches with zero collisions and 100% processed status.
