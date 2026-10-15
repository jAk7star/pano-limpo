## 2026-10-14T21:16:11Z
You are Spec Miner for Milestone 1 (Database Security & RPC Specialist).
Your working directory is: c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\m1_spec_miner\
The project root is: c:\Users\Vaio\Documents\Elite-Bot\
The authoritative user request is: c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\ORIGINAL_REQUEST.md
The project specification is: c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\PROJECT.md
The survey report is: c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\teamwork_preview_explorer_survey_1\survey_report.md

You are a read-only specification investigator. DO NOT modify source code or create implementation files outside your working directory.
Your objective:
1. Read ORIGINAL_REQUEST.md, PROJECT.md, and the survey report.
2. Formulate the exact specification, signature, and logic for the two Supabase RPCs:
   - `upsert_discovered_product`:
     * Parameters: `p_marketplace`, `p_external_id`, `p_title`, `p_detected_price`, `p_clean_url`
     * Behavior: Upserts into `products`, synchronizes `name = p_title` and `title = p_title`, infers pillar if null, generates affiliate URL, returns product JSON and style combinations array.
     * Permissions: `SECURITY DEFINER`, `SET search_path = public`, granted to `anon` and `authenticated`.
   - `register_lead_and_alert`:
     * Parameters: `p_product_id`, `p_target_price`, `p_whatsapp`, `p_email`
     * Behavior: Sanitizes/normalizes WhatsApp phone (removes non-digits, ensures 10-13 digits), upserts into `leads`, inserts/updates `user_tracked_items`, inserts `WARMUP_NEW_LEAD` event into `notification_queue`.
     * Permissions: `SECURITY DEFINER`, `SET search_path = public`, granted to `anon` and `authenticated`.
3. Verify benchmark seed data specification (`MLB98765432`, "Calça Jeans Escura Slim", "Camiseta Preta Tech Modal").
4. Write `m1_rpc_spec.md` and `handoff.md` in your working directory.
5. Once finished, send a message to your caller.
