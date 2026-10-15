# 📑 Technical Survey Report: Automation Pipeline & E2E Testing Strategy
**Project:** Elite-Bot / Homem Acima da Média  
**Role:** Explorer 3 (Automation Pipeline & E2E Testing Specialist)  
**Date:** 2026-10-14  
**Authoritative Reference:** `ORIGINAL_REQUEST.md` (Requirement R3) & `ARCHITECTURE_CONTEXT.md`

---

## 1. Executive Summary & Problem Boundary

This survey establishes the complete technical specifications and end-to-end testing strategy for the **Automation Pipeline** (Requirement R3) of the **Elite-Bot / Homem Acima da Média** ecosystem.

The system connects a crowdsourced Chrome Extension (MV3) with a local Supabase PostgreSQL backend, an asynchronous notification queue, a 30-second polling consumer (n8n & standalone worker), and the **OpenClaw AI Stylist Agent** communicating via WhatsApp.

### Key Objectives Addressed:
1. **Asynchronous Notification Queue Architecture:** Safe, concurrent processing of `WARMUP_NEW_LEAD` and `PRICE_DROP_ALERT` events using PostgreSQL's `FOR UPDATE SKIP LOCKED`.
2. **OpenClaw Stylist Agent Integration:** System prompt (`openclaw_soul.md`) defining the "Homem Acima da Média" persona and executable skills (`supabase_stylist_skill.js`) configured for container-to-host networking (`host.docker.internal`).
3. **n8n Workflow Specification:** Production-grade visual workflow (`n8n_queue_workflow.json`) handling scheduling, locking queries, event branching, copy generation, and WhatsApp dispatch.
4. **4-Tier E2E Testing Strategy:** Exhaustive testing framework verifying every layer from DOM interaction through Supabase RPCs, database triggers, queue ingestion, consumer polling, and WhatsApp message delivery.

---

## 2. Codebase Survey & Current State Gap Analysis

### 2.1 Workspace Findings

| Directory / File | Current Status | Findings & Gaps |
|---|---|---|
| `automation/` | **Does not exist** | Directory must be created with `n8n_queue_workflow.json`, `openclaw_soul.md`, `supabase_stylist_skill.js`, and optionally `queue_consumer.ts`. |
| `worker/` | Implemented (legacy) | Has Node.js worker with `job-process-alerts.ts` and `notification-service.ts` (Evolution API, Z-API, Resend email). Can serve as code reference for message formatting. |
| `supabase/` | Partially populated | Contains `20261012000001_init_supabase.sql` (legacy schema). Explorer 1 is defining the R1 migrations (`01_init_men_upgrade_schema.sql` and `02_backend_automation.sql`) which introduce `notification_queue`, `leads`, `user_tracked_items`, and `style_combinations`. |
| `extension/` | In development | Explorer 2 is surveying the Chrome Extension MV3, Shadow DOM injection (`#ham-upgrade-host`), and the 4 messaging contracts (`CHECK_PRODUCT`, `TRACK_ITEM`, `GET_CHECKLIST`, `LOG_AFFILIATE_CLICK`). |
| `tests/` | **Zero automated tests** | No automated tests exist currently in the repository. Newman/Postman collection in `postman/` covers only legacy REST endpoints. |
| Host Environment | Verified | Node.js v24.14.1, npm 11.19.1, Docker v29.6.1, Supabase CLI v2.118.0 installed and functional. |

---

## 3. Requirement R3: Automation Pipeline Technical Architecture

### 3.1 `notification_queue` Schema & Concurrency Dynamics

The table `notification_queue` acts as the decoupled messaging bus between synchronous client operations (RPC calls, database triggers) and asynchronous external communications (WhatsApp dispatches, email alerts).

#### Database Schema Contract:
```sql
CREATE TABLE IF NOT EXISTS public.notification_queue (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_type VARCHAR(30) NOT NULL CHECK (event_type IN ('WARMUP_NEW_LEAD', 'PRICE_DROP_ALERT')),
    lead_id UUID NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    processed BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    processed_at TIMESTAMPTZ,
    error_message TEXT,
    retry_count INT NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_notification_queue_unprocessed 
    ON public.notification_queue (created_at ASC) 
    WHERE processed = FALSE;
```

#### Event Generation Sources:
1. **`WARMUP_NEW_LEAD`**: Enqueued synchronously by RPC `register_lead_and_alert` when a shopper enters their WhatsApp in the extension widget.
   - **Payload Content:**
     ```json
     {
       "whatsapp": "5511999998888",
       "email": "lead@exemplo.com",
       "product_id": "8b3f2b1d-...",
       "product_title": "Bota Chelsea Couro Legítimo Nobuck Masculina",
       "target_price": 289.00,
       "current_price": 349.90,
       "blog_article_url": "https://homemacimadamedia.com.br/blog/como-usar-bota-chelsea",
       "pillar": "footwear_accessories"
     }
     ```
2. **`PRICE_DROP_ALERT`**: Enqueued automatically by database trigger `trg_on_price_history_insert` executing `fn_process_new_price()` when a price is inserted that satisfies `price_cash <= target_price` for active leads in `user_tracked_items`.
   - **Payload Content:**
     ```json
     {
       "whatsapp": "5511999998888",
       "product_id": "8b3f2b1d-...",
       "product_title": "Bota Chelsea Couro Legítimo Nobuck Masculina",
       "target_price": 289.00,
       "current_price": 269.00,
       "lowest_price_90d": 269.00,
       "affiliate_url": "https://homemacimadamedia.com.br/r?p=8b3f2b1d&tag=elitebot-20",
       "blog_article_url": "https://homemacimadamedia.com.br/blog/como-usar-bota-chelsea",
       "pillar": "footwear_accessories"
     }
     ```

#### The `FOR UPDATE SKIP LOCKED` Polling Query:
To process items every 30 seconds with 100% concurrency safety (preventing duplicate sends across worker instances or multiple n8n trigger cycles):
```sql
BEGIN;

SELECT q.id,
       q.event_type,
       q.lead_id,
       q.product_id,
       q.payload,
       q.created_at,
       l.whatsapp,
       l.email,
       p.title AS product_title,
       p.current_price,
       p.affiliate_url,
       p.blog_article_url
  FROM public.notification_queue q
  JOIN public.leads l ON l.id = q.lead_id
  JOIN public.products p ON p.id = q.product_id
 WHERE q.processed = FALSE
 ORDER BY q.created_at ASC
 LIMIT 10
   FOR UPDATE SKIP LOCKED;
```
Once dispatched:
```sql
UPDATE public.notification_queue
   SET processed = TRUE,
       processed_at = NOW()
 WHERE id = $1;

COMMIT;
```

---

### 3.2 Event Handlers & Message Copy Design

The copy strictly embodies the **Homem Acima da Média** philosophy: direct, masculine, zero fluff, eliminating technical objections, and highlighting savings.

#### A. `WARMUP_NEW_LEAD` Message:
```text
Fala meu caro! Aqui é o consultor de estilo do Homem Acima da Média. 👊

Vi que você começou a monitorar o produto:
👟 *{{product_title}}*

Sei que antes de comprar bate aquela dúvida clássica: *"Como eu combino isso no dia a dia sem parecer arrumado demais?"* ou *"Qual o caimento ideal?"*.

Pra você não errar na escolha e já saber exatamente como usar quando o preço baixar, preparei este guia prático no nosso blog:
🔗 {{blog_article_url}}

Assim que o radar detectar uma queda de preço para a sua meta, te aviso aqui no WhatsApp na hora. Abraço!
```

#### B. `PRICE_DROP_ALERT` Message:
```text
🔥 *ALERTA DE PREÇO: HOMEM ACIMA DA MÉDIA* 🔥

Boa notícia! O produto que você estava de olho atingiu o preço desejado:

🏷️ *{{product_title}}*
💰 *Preço Alvo:* R$ {{target_price}}
⚡ *Preço Atual:* R$ {{current_price}} (Menor preço verificado dos últimos 90 dias!)

Garanta o seu no link oficial com desconto aplicado antes que acabe a numeração ou o estoque promocional:
🛒 {{affiliate_url}}

Dúvidas de como combinar essa peça? Veja nosso guia de estilo:
📖 {{blog_article_url}}
```

---

### 3.3 n8n Workflow Specification (`automation/n8n_queue_workflow.json`)

The n8n workflow operates as the visual orchestrator running on the Docker network.

#### Structural Breakdown:
1. **Cron / Schedule Trigger**:
   - Interval: Every 30 seconds (`"rule": { "interval": [{ "field": "seconds", "secondsInterval": 30 }] }`).
2. **Postgres Node — Fetch Queue Batch**:
   - Credentials: Host `host.docker.internal`, Port `54322`, Database `postgres`, User `postgres`.
   - Query: The `FOR UPDATE SKIP LOCKED` query detailed in Section 3.1.
3. **IF / Switch Node (`event_type` Router)**:
   - Route 1: `event_type === 'WARMUP_NEW_LEAD'`
   - Route 2: `event_type === 'PRICE_DROP_ALERT'`
4. **Code Node (Message Formatter)**:
   - Injects lead phone, formats markdown text with line breaks and emoji triggers.
5. **HTTP Request Node (WhatsApp / OpenClaw Dispatch)**:
   - URL: `http://host.docker.internal:8080/api/send` (or Evolution API / Webhook bridge).
   - Method: `POST`.
   - Headers: `Content-Type: application/json`.
   - Body: `{ "number": $json.whatsapp, "message": $json.messageText }`.
6. **Postgres Node (Mark Processed)**:
   - Query: `UPDATE notification_queue SET processed = true, processed_at = NOW() WHERE id = $json.id;`.
7. **Error Trigger Node**:
   - On error, increments `retry_count` and records `error_message`.

---

### 3.4 OpenClaw Integration Artifacts

OpenClaw operates as the autonomous WhatsApp Conversational Stylist.

#### 1. System Prompt (`automation/openclaw_soul.md`)
Defines the Persona, Behavioral Rules, Pillars, and Decision Protocols:
- **Identity**: "Consultor de Imagem e Estilo Homem Acima da Média".
- **Tone**: Sóbrio, assertivo, elegante, prático, encorajador, sem termos pomposos ou elitistas.
- **The 5 Upgrade Pillars**:
  1. `wardrobe_basics`: Peças atemporais neutras (preto, branco, cinza, azul-marinho, verde-militar), caimento slim/regular ajustado, tecidos com tecnologia (modal, pima).
  2. `footwear_accessories`: Botas chelsea/coturno sóbrio, tênis minimalista (sem logos chamativos), derby, cinto combinando com calçado, relógio analógico limpo.
  3. `skincare_routine`: Sabonete anti-oleosidade, hidratante facial matte, protetor solar sem brilho.
  4. `hair_beard_grooming`: Alinhamento de barba, navalhete no pescoço, pomada capilar matte/argila.
  5. `fragrance`: Assinatura para o dia a dia (cítrico amadeirado) vs. perfume de impacto noturno (oriental, especiado, tabaco/couro).
- **Tool Directives**:
  - Whenever asked about matching/combinations: always call `search_catalog_and_combos`.
  - When asked about wardrobe essentials: call `get_essential_checklist`.
  - When user requests a price watch in chat: call `register_alert_from_chat`.
  - Never fabricate URLs; use exclusively verified links returned by skills.

#### 2. OpenClaw Tools (`automation/supabase_stylist_skill.js`)
Executable JavaScript module exporting tools for OpenClaw:
- **Network Configuration**:
  - Postgres: `postgres://postgres:postgres@host.docker.internal:54322/postgres`
  - PostgREST: `http://host.docker.internal:54321/rest/v1`
- **Exported Tool Functions**:
  1. `search_catalog_and_combos({ query, pillar, max_price })`:
     - Queries `products` filtered by search query or pillar.
     - Joins `style_combinations` to return stylist tips and complementary product cards with titles and affiliate URLs.
  2. `get_essential_checklist({ pillar })`:
     - Queries `products WHERE is_essential_checklist = TRUE`.
     - Returns checklist items grouped by pillar to help user build a capsule wardrobe.
  3. `register_alert_from_chat({ product_id, target_price, whatsapp, email })`:
     - Calls Supabase RPC `register_lead_and_alert` via PostgREST.
     - Returns confirmation status and `lead_id`.
  4. `check_price_history({ product_id })`:
     - Fetches 90-day price trend and confirms if current price is at or near historical low.

---

## 4. End-to-End Testing Strategy Across the Complete Ecosystem

### 4.1 Complete Lifecycle Data Flow

```text
[Amazon / Mercado Livre PDP]
        │
        ▼ (DOM Extractor)
[Extension Content Script] ──(CHECK_PRODUCT)──> [Service Worker] ──(RPC: upsert_discovered_product)──> [Supabase DB]
        │                                                                                             │
        ▼ (Renders Shadow DOM Widget)                                                                 ▼ (Returns Combos & 90d Low)
[User Enters WhatsApp] ────(TRACK_ITEM)───────> [Service Worker] ──(RPC: register_lead_and_alert)──> [leads & user_tracked_items]
                                                                                                      │
                                                                                                      ▼
                                                                                           [notification_queue]
                                                                                               (WARMUP_NEW_LEAD)
                                                                                                      │
                                                                                                      ▼ (30s Polling / SKIP LOCKED)
                                                                                           [n8n / Polling Consumer]
                                                                                                      │
                                                                                                      ▼
                                                                                           [OpenClaw WhatsApp Stylist]
                                                                                             (Sends Warmup + Blog Link)
                                                                                                      │
[Subsequent Price Drop in Worker/DB] ─────────────────────────────────────────────────────────────────┼─────────┐
                                                                                                      │         │
                                                                                                      ▼         ▼
                                                                                    [trg_on_price_history_insert]
                                                                                                      │
                                                                                                      ▼
                                                                                           [notification_queue]
                                                                                              (PRICE_DROP_ALERT)
                                                                                                      │
                                                                                                      ▼ (30s Polling / SKIP LOCKED)
                                                                                           [n8n / Polling Consumer]
                                                                                                      │
                                                                                                      ▼
                                                                                           [OpenClaw WhatsApp Stylist]
                                                                                            (Sends Urgent Affiliate Link)
                                                                                                      │
                                                                                                      ▼
                                                                                           [User Clicks Affiliate Link]
                                                                                                      │
                                                                                                      ▼
                                                                                           [affiliate_clicks Table]
```

---

### 4.2 The 4-Tier Test Matrix

```text
┌────────────────────────────────────────────────────────────────────────┐
│                      TIER 4: REAL-WORLD SCENARIOS                      │
│     (Full Shopper Flows, Warmup Journey, Flash Price Drop Alert)       │
├────────────────────────────────────────────────────────────────────────┤
│                  TIER 3: CROSS-FEATURE COMBINATIONS                    │
│    (Extension ↔ RPC, RPC ↔ Queue, Queue ↔ Poller, Stylist ↔ DB)        │
├────────────────────────────────────────────────────────────────────────┤
│                  TIER 2: BOUNDARY & CORNER CASES                       │
│  (Malformed Phone, Zero/Negative Price, Queue Concurrency / Contention)│
├────────────────────────────────────────────────────────────────────────┤
│                      TIER 1: FEATURE COVERAGE                          │
│     (Each RPC, Trigger, Message Contract, Poller Handler, Tool)       │
└────────────────────────────────────────────────────────────────────────┘
```

#### Detailed Breakdown of the 4 Tiers:

### Tier 1: Feature Coverage (Component & Contract Verification)
- **TC-T1-01 (RPC `upsert_discovered_product`)**:
  - Test new product insertion with valid marketplace (`amazon`/`mercadolivre`), external ID, title, price, and clean URL.
  - Verify pillar regex classification infers `'footwear_accessories'` for "Bota Chelsea" or `'fragrance'` for "Malbec".
  - Verify returned object contains `found: true`, `product`, and array of `combinations`.
  - Test second invocation with same product ID and altered price: verify insertion into `price_history` without product duplication.
- **TC-T1-02 (RPC `register_lead_and_alert`)**:
  - Test lead creation with valid WhatsApp number and target price.
  - Verify record created in `leads`.
  - Verify record created in `user_tracked_items` with `funnel_status = 'researching'`.
  - Verify event `WARMUP_NEW_LEAD` enqueued in `notification_queue` with `processed = false`.
- **TC-T1-03 (Trigger `trg_on_price_history_insert`)**:
  - Insert record into `price_history` with `price_cash <= target_price`.
  - Verify `products.current_price` is updated.
  - Verify `products.lowest_price_90d` is recalculated.
  - Verify event `PRICE_DROP_ALERT` is automatically inserted into `notification_queue`.
- **TC-T1-04 (Extension Messaging Contracts)**:
  - Verify `service_worker.js` handles `CHECK_PRODUCT`, `TRACK_ITEM`, `GET_CHECKLIST`, and `LOG_AFFILIATE_CLICK`.
  - Verify correct HTTP headers (`apikey`, `Authorization: Bearer <anon_key>`) sent to PostgREST.
- **TC-T1-05 (Queue Polling Consumer Logic)**:
  - Test polling query fetch of pending queue items.
  - Test routing of `WARMUP_NEW_LEAD` to welcome message generator.
  - Test routing of `PRICE_DROP_ALERT` to alert message generator.
  - Test update of `processed = true` and `processed_at = NOW()`.
- **TC-T1-06 (OpenClaw Stylist Skills)**:
  - Test `search_catalog_and_combos` returns matching items with complement combinations.
  - Test `get_essential_checklist` returns items flagged with `is_essential_checklist = true`.
  - Test `register_alert_from_chat` executes RPC and returns `lead_id`.

---

### Tier 2: Boundary & Corner Cases (Robustness & Resilience)
- **TC-T2-01 (Phone Number Sanitization & Normalization)**:
  - Test variations: `"(11) 98765-4321"`, `"+55 11 987654321"`, `"11987654321"`, `"987654321"` (without DDD).
  - Verify RPC cleans non-digit characters and standardizes to E.164 format.
  - Test invalid inputs: letters `"abc"`, empty string `""`, symbols `"@#$"`. Verify clean rejection with user-friendly error.
- **TC-T2-02 (Price Boundaries & Floating-Point Edge Cases)**:
  - Test `target_price = 0.00` or negative: verify check constraint `chk_target_price` rejects negative numbers.
  - Test `price_cash == target_price`: verify trigger fires on exact equality.
  - Test `price_cash = target_price + 0.01`: verify trigger does NOT fire.
  - Test price drop of 90% (e.g., bug or flash deal): verify trigger handles without integer overflow.
- **TC-T2-03 (Queue Concurrency & Lock Contention)**:
  - Simulate 2 concurrent consumer workers querying `notification_queue` at the exact same millisecond.
  - Verify that `FOR UPDATE SKIP LOCKED` partitions the pending rows so that **zero rows are processed twice** and **zero deadlocks occur**.
- **TC-T2-04 (Duplicate Lead Alerts)**:
  - Register the same WhatsApp number for the same product twice with different target prices.
  - Verify `user_tracked_items` updates `target_price` rather than throwing unique constraint violation or creating duplicate spam entries.
- **TC-T2-05 (External Dispatch Failure Handling)**:
  - Simulate WhatsApp HTTP provider returning `500 Internal Server Error` or timeout.
  - Verify `notification_queue.processed` remains `FALSE`, `retry_count` is incremented to 1, and `error_message` is logged.

---

### Tier 3: Cross-Feature Integration Contracts
- **TC-T3-01 (Extension MV3 ↔ Supabase Local PostgREST Contract)**:
  - Verify that calls from extension using `SUPABASE_ANON_KEY` have execution permission on RPCs `upsert_discovered_product` and `register_lead_and_alert`.
  - Verify that direct table write (`POST /rest/v1/products`) by `anon` is blocked by RLS policies.
- **TC-T3-02 (RPC ↔ Notification Queue Payload Contract)**:
  - Verify that the JSON payload generated by `register_lead_and_alert` matches the exact keys expected by the n8n workflow and polling consumer (`whatsapp`, `product_id`, `product_title`, `blog_article_url`, `pillar`).
- **TC-T3-03 (Trigger ↔ Notification Queue Payload Contract)**:
  - Verify that the JSON payload generated by `trg_on_price_history_insert` contains `affiliate_url`, `target_price`, `current_price`, and `lowest_price_90d`.
- **TC-T3-04 (OpenClaw ↔ Docker Host Resolution Contract)**:
  - Verify that inside a Docker container, requests to `http://host.docker.internal:54321` and `host.docker.internal:54322` successfully reach the local host's Supabase instance.

---

### Tier 4: Real-World Shopper Scenarios (Full E2E Flows)

#### Scenario A: "The Indecisive Shopper (Warmup Flow)"
1. Shopper navigates to Amazon product page for "Sapato Derby Masculino Couro Nobre" (Price R$ 389,00).
2. Content script detects product, displays Shadow DOM card showing 90-day lowest price (R$ 349,00) and 2 capsule wardrobe combo cards (Chino Pants & Oxford Shirt).
3. Shopper wants to wait for a sale, enters WhatsApp `11999998888` with target price R$ 320,00, and clicks "Monitorar Preço".
4. Extension sends `TRACK_ITEM`, calling `register_lead_and_alert`.
5. Database registers lead, creates tracked item, and inserts `WARMUP_NEW_LEAD` into `notification_queue`.
6. Polling consumer (within 30s) locks the record with `FOR UPDATE SKIP LOCKED`.
7. Shopper receives a WhatsApp message from the Stylist welcoming him and providing the link to the blog article: *"Como Usar Sapato Derby sem Parecer Formal Demais"*.
8. `notification_queue` record is updated to `processed = true`.

#### Scenario B: "Flash Price Drop Alert Flow"
1. Product price drops on marketplace to R$ 299,00 (detected by crawler or price ingestion).
2. Worker inserts new price into `price_history`.
3. Trigger `trg_on_price_history_insert` fires `fn_process_new_price()`.
4. Trigger detects `current_price (299.00) <= target_price (320.00)`.
5. Trigger enqueues `PRICE_DROP_ALERT` in `notification_queue`.
6. Polling consumer locks row with `FOR UPDATE SKIP LOCKED`.
7. WhatsApp alert dispatched with urgency copy and monetized affiliate link.
8. Shopper clicks link, which redirects and logs the click in `affiliate_clicks`.

#### Scenario C: "Direct WhatsApp Stylist Consultation"
1. Lead sends message on WhatsApp: *"Comprei a bota chelsea marrom, que calça combina melhor?"*.
2. OpenClaw Stylist Agent parses intent, evaluates `openclaw_soul.md`.
3. Agent invokes tool `search_catalog_and_combos({ query: "chelsea", pillar: "footwear_accessories" })`.
4. Tool returns dark slim denim and modal tee with stylist tips.
5. Stylist responds with actionable style guidance and verified affiliate links.

---

## 5. Automated Test Runner Architecture & Execution Plan

To execute these 4 tiers automatically in local development and CI/CD:

### 5.1 Test Framework Recommendation
- **Runner**: Node.js built-in test runner (`node --test`) using `tsx` (TypeScript Execution).
  - **Benefits**: Zero extra dependency overhead (no bulky Jest/Mocha setup), native ESM support, built-in assertion library (`node:assert/strict`), and native mocking (`test.mock`).
- **Test Suite Layout**:
  ```text
  tests/
  ├── helpers/
  │   ├── db-client.ts           # Postgres pool for test assertions
  │   ├── supabase-api.ts        # PostgREST REST client
  │   └── mock-whatsapp.ts       # In-memory webhook receiver for dispatches
  ├── tier1-features/
  │   ├── rpc-upsert.test.ts
  │   ├── rpc-register-lead.test.ts
  │   ├── trigger-price-drop.test.ts
  │   ├── extension-messages.test.ts
  │   └── openclaw-skills.test.ts
  ├── tier2-boundaries/
  │   ├── phone-normalization.test.ts
  │   ├── price-boundaries.test.ts
  │   └── queue-concurrency.test.ts
  ├── tier3-contracts/
  │   ├── extension-supabase.test.ts
  │   └── queue-consumer-payload.test.ts
  └── tier4-e2e/
      ├── scenario-warmup-flow.test.ts
      └── scenario-price-drop-flow.test.ts
  ```

### 5.2 Standalone Polling Consumer Implementation (`automation/queue_consumer.ts`)
While `n8n_queue_workflow.json` provides visual automation, a standalone TypeScript consumer script `queue_consumer.ts` should be provided in `automation/`. This allows:
1. Automated headless test execution (tests can start the poller, enqueue events, and assert dispatches programmatically).
2. Local development without requiring an active n8n instance.
3. Fallback worker mode in Docker.

---

## 6. Artifact Specifications for Implementation Phase

### Artifact 1: `automation/n8n_queue_workflow.json`
- Schema-compliant n8n JSON workflow.
- Configured with `Schedule Trigger` (30s).
- Query node with `FOR UPDATE SKIP LOCKED`.
- Router for `WARMUP_NEW_LEAD` and `PRICE_DROP_ALERT`.
- Message formatter and HTTP dispatch nodes.
- Completion update node marking `processed = true`.

### Artifact 2: `automation/openclaw_soul.md`
- Markdown document defining persona, tone, 5 pillars, objection-busting logic, and tool usage rules.

### Artifact 3: `automation/supabase_stylist_skill.js`
- JavaScript module defining OpenClaw tools:
  - `search_catalog_and_combos`
  - `get_essential_checklist`
  - `register_alert_from_chat`
  - `check_price_history`
- Configured with `host.docker.internal` parameters.

### Artifact 4: `automation/queue_consumer.ts`
- Standalone polling service running a 30s interval loop using `pg` client and `FOR UPDATE SKIP LOCKED`.

---

## 7. Next Steps for Orchestrator & Workers
1. Explorer 1 hands off R1 (Database schema & RPCs).
2. Explorer 2 hands off R2 (Extension MV3 & Shadow DOM).
3. Explorer 3 hands off R3 & E2E Testing Strategy.
4. Orchestrator synthesizes into `PROJECT.md` and `TEST_INFRA.md`.
5. Worker implementations can proceed with clear contracts and test gates.
