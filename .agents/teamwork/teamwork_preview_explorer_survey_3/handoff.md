# Handoff Report: Automation Pipeline & E2E Testing Strategy

**Agent:** Explorer 3 (Automation Pipeline & E2E Testing Specialist)  
**Task:** Survey Requirement R3 and define 4-Tier E2E Testing Strategy  
**Working Directory:** `c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\teamwork_preview_explorer_survey_3\`  
**Target Handoff:** Orchestrator (`a8315362-1fe3-49a9-be08-9e1aa02735be`)  
**Type:** Hard Handoff (Investigation Complete)

---

## 1. Observation

1. **User Request & Acceptance Criteria (`ORIGINAL_REQUEST.md`)**:
   - Lines 29-33:
     ```text
     ### R3. Pipeline de Automação & Fila
     Implementar na pasta `automation/`:
     - Definição do consumidor em polling (30s) para `notification_queue` tratando `WARMUP_NEW_LEAD` (envio de boas-vindas com link educativo do blog) e `PRICE_DROP_ALERT` (alerta de preço com link de afiliado).
     - Especificação dos artefatos de integração com OpenClaw (`openclaw_soul.md` e tools em `supabase_stylist_skill.js`) e workflow para n8n (`n8n_queue_workflow.json`).
     ```
   - Lines 48-49:
     ```text
     ### Automação & Consumidor
     - [ ] Arquivo `automation/n8n_queue_workflow.json` configurado para consultar `notification_queue` com `FOR UPDATE SKIP LOCKED`.
     - [ ] Artefatos do agente OpenClaw (`openclaw_soul.md` e `supabase_stylist_skill.js`) criados com os parâmetros de conexão para `host.docker.internal`.
     ```

2. **System Context & Architectural Blueprint (`ARCHITECTURE_CONTEXT.md`)**:
   - Lines 47-51:
     ```text
      ┣ 📂 automation/
        ┣ 📜 n8n_queue_workflow.json          # Consumidor da notification_queue (30s)
        ┣ 📜 openclaw_soul.md                 # System Prompt do Consultor no WhatsApp
        ┗ 📜 supabase_stylist_skill.js        # Tools do OpenClaw para consultar o Postgres
     ```
   - Lines 101-110:
     ```text
     ## 6. Integração Assíncrona: n8n + OpenClaw (Docker Network)

     * Host de comunicação entre containers: host.docker.internal (Postgres na porta 54322, API Supabase na 54321).
     * Consumidor n8n: Executa polling a cada 30s na tabela public.notification_queue usando WHERE processed = false FOR UPDATE SKIP LOCKED.
       - Rota WARMUP_NEW_LEAD: Envia mensagem de boas-vindas no WhatsApp via OpenClaw com o link educativo (blog_article_url) para aquecer o lead indeciso.
       - Rota PRICE_DROP_ALERT: Dispara alerta urgente no WhatsApp privado do lead + publicação no Canal do Telegram contendo affiliate_url e blog_article_url.
     * Skills do Agente OpenClaw:
       - search_catalog_and_combos: Consulta products + style_combinations para responder dúvidas de estilo no WhatsApp sempre anexando o link de afiliado e peças que combinam.
       - register_alert_from_chat: Chama a RPC register_lead_and_alert quando o usuário envia um link ou meta de preço diretamente pelo WhatsApp.
     ```

3. **Workspace State**:
   - `automation/` directory: Does not exist on disk (`c:\Users\Vaio\Documents\Elite-Bot\automation`).
   - `worker/src/services/notification-service.ts`: Exists with multi-channel dispatch code (Evolution API WhatsApp, Z-API, Resend email) that provides reference implementations for HTTP notification payloads.
   - Test suites: Zero automated test files in repository (`find_by_name` for `*test*` returned 0 results). Only legacy manual Postman collection in `postman/Elite-Bot.postman_collection.json`.
   - Runtimes verified: Node.js `v24.14.1`, npm `11.19.1`, Docker `29.6.1`, Supabase CLI `2.118.0`.

---

## 2. Logic Chain

1. **From Observation 1 & 2 to Queue Design**:
   - The queue `notification_queue` decouples synchronous database actions (the user submitting their phone in the Chrome extension or a price drop occurring via trigger) from asynchronous message delivery via WhatsApp.
   - High concurrency and zero double-processing require `SELECT ... WHERE processed = false FOR UPDATE SKIP LOCKED LIMIT 10`. This locks the selected records against concurrent pollers (n8n or worker instances) without deadlocks or latency.

2. **From Observation 1 & 2 to Event Handling**:
   - Event `WARMUP_NEW_LEAD` is triggered by `register_lead_and_alert` and aims to warm an indecisive shopper by providing styling guidance (`blog_article_url`) based on the product's upgrade pillar.
   - Event `PRICE_DROP_ALERT` is triggered by `trg_on_price_history_insert` and converts intent into purchase by providing the lowest 90-day price comparison and verified affiliate link (`affiliate_url`).

3. **From Observation 1 & 2 to OpenClaw & n8n Artifacts**:
   - The n8n workflow (`automation/n8n_queue_workflow.json`) must poll every 30s using the `FOR UPDATE SKIP LOCKED` query, branch by event type, generate message copy, dispatch via HTTP, and update `processed = true`.
   - OpenClaw operates inside Docker and requires container-to-host network routing using `host.docker.internal` (Supabase API on `54321`, Postgres on `54322`).
   - `openclaw_soul.md` provides the agent's persona ("Homem Acima da Média" stylist) and guardrails.
   - `supabase_stylist_skill.js` exposes the 4 essential tools (`search_catalog_and_combos`, `get_essential_checklist`, `register_alert_from_chat`, and `check_price_history`).

4. **From Observation 3 to 4-Tier E2E Testing Strategy**:
   - Since no automated tests currently exist, a structured test suite is required to validate the complete chain across 4 progressive tiers:
     - **Tier 1 (Feature Coverage)**: Each RPC, database trigger, extension messaging action, queue handler, and OpenClaw tool tested independently.
     - **Tier 2 (Boundary & Corner Cases)**: Phone number sanitization, price boundary conditions (zero/negative, exact match, 0.01 threshold), queue concurrency under lock contention, and network failures.
     - **Tier 3 (Cross-Feature Contracts)**: Schema and authorization contracts between Extension MV3, Supabase PostgREST, `notification_queue`, and OpenClaw.
     - **Tier 4 (Real-World Scenarios)**: Complete end-to-end user journeys (indecisive shopper warmup, price drop flash alert, in-chat stylist consultation).

---

## 3. Caveats

1. **Docker Host Resolution on Windows**: `host.docker.internal` resolves correctly on Docker Desktop for Windows; in Linux server environments, `--add-host=host.docker.internal:host-gateway` must be specified in `docker-compose.yml`.
2. **Supabase Local State**: Supabase CLI container was observed stopped during survey (`supabase status` exited with code 1). Starting it is an implementation task for Phase 1/Phase 2 and was not executed in this read-only survey.
3. **External WhatsApp API Providers**: Evolution API and Z-API require active credentials and live WhatsApp instances. For automated CI/CD testing, a local mock HTTP server must be used to intercept and assert dispatches.

---

## 4. Conclusion

The Automation Pipeline (Requirement R3) and E2E Testing architecture are fully analyzed, specified, and ready for implementation:
1. `automation/` must contain:
   - `n8n_queue_workflow.json`: Scheduled 30s queue poller with `FOR UPDATE SKIP LOCKED`.
   - `openclaw_soul.md`: Persona and system prompt for the WhatsApp stylist.
   - `supabase_stylist_skill.js`: OpenClaw tools connecting to `host.docker.internal`.
   - `queue_consumer.ts`: Standalone TypeScript polling consumer for automated testing without requiring live n8n.
2. The 4-Tier Testing Strategy provides complete verification from DOM extraction to Supabase RPCs, database triggers, queue ingestion, consumer polling, and WhatsApp message delivery.
3. Detailed specifications and schemas are published in `survey_report.md`.

---

## 5. Verification Method

To verify the findings of this survey independently:

1. **Inspect Survey Report**:
   - View file: `c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\teamwork_preview_explorer_survey_3\survey_report.md`
2. **Verify Architecture Alignment**:
   - View file: `c:\Users\Vaio\Documents\Elite-Bot\ARCHITECTURE_CONTEXT.md` (Sections 4, 5, 6, 7).
3. **Verify Environment Readiness**:
   ```powershell
   node -v      # Must return v24.x
   npm -v       # Must return 11.x
   docker -v    # Must return Docker version 29.x
   supabase -v  # Must return 2.118.x
   ```
4. **Invalidation Conditions**:
   - If `notification_queue` does not use `FOR UPDATE SKIP LOCKED`, concurrent consumers will cause duplicate WhatsApp messages to leads.
   - If OpenClaw tools fail to resolve `host.docker.internal`, containerized stylist agents cannot access Supabase data.
