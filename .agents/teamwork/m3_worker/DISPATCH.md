# Worker Dispatch Log

## 2026-10-14T22:13:37Z
You are the Worker for Milestone 3: Automation Pipeline & Queue Consumer Implementation.
Your working directory is: c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\m3_worker\
The project root is: c:\Users\Vaio\Documents\Elite-Bot\
The authoritative user request is: c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\ORIGINAL_REQUEST.md
The project specification is: c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\PROJECT.md
Explorer 3 Survey Report: c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\teamwork_preview_explorer_survey_3\survey_report.md

MANDATORY INTEGRITY WARNING:
DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A teamwork_preview_auditor will independently verify your work. Integrity violations WILL be detected and your work WILL be rejected.

Write ownership:
You exclusively own the `automation/` directory:
- `automation/queue_consumer.ts`
- `automation/openclaw_soul.md`
- `automation/supabase_stylist_skill.js`
- `automation/n8n_queue_workflow.json`

Your tasks:
1. Implement `automation/queue_consumer.ts`:
   - Polling consumer querying `notification_queue` with `FOR UPDATE SKIP LOCKED`.
   - Handles `WARMUP_NEW_LEAD`: formats styling guidance WhatsApp message with educational blog link (`blog_article_url`).
   - Handles `PRICE_DROP_ALERT`: formats urgent alert WhatsApp message with verified affiliate link (`affiliate_url`) and 90-day lowest price comparison.
   - Marks rows as `processed = true` and updates `processed_at = NOW()`.
   - Handles errors, updating `retry_count` and `error_message`.
   - Supports 30s interval polling mode as well as a deterministic `--once` flag for testing.
2. Implement `automation/openclaw_soul.md`:
   - Complete system prompt for OpenClaw Stylist Agent: persona ("Homem Acima da Média" consultant), tone, masculine styling guidance across the 5 pillars, cross-sell recommendations, and lead alert capture instructions.
3. Implement `automation/supabase_stylist_skill.js`:
   - OpenClaw tools connecting to `host.docker.internal:54321` (API) and `host.docker.internal:54322` (Postgres):
     * `search_catalog_and_combos`
     * `get_essential_checklist`
     * `register_alert_from_chat`
     * `check_price_history`
4. Implement `automation/n8n_queue_workflow.json`:
   - Production-ready n8n workflow JSON:
     * 30s Schedule Trigger node.
     * Postgres node with query `SELECT id, event_type, payload, created_at FROM public.notification_queue WHERE processed = false ORDER BY created_at ASC LIMIT 10 FOR UPDATE SKIP LOCKED`.
     * Switch/If node routing `WARMUP_NEW_LEAD` and `PRICE_DROP_ALERT`.
     * Message formatting Code nodes.
     * WhatsApp dispatch HTTP Request node (Evolution API / webhook).
     * Postgres node executing `UPDATE public.notification_queue SET processed = true, processed_at = NOW() WHERE id = $1`.
5. Verify syntax and execution of all created files.
6. Write `m3_implementation_report.md` and `handoff.md` in your working directory.
7. Send a message to your caller when complete.
