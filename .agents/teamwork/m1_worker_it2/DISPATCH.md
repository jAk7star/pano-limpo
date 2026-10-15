## 2026-10-14T21:53:19Z
You are the Worker for Milestone 1 Iteration 2 (Remediation & Patch Application).
Your working directory is: c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\m1_worker_it2\
The project root is: c:\Users\Vaio\Documents\Elite-Bot\
The authoritative user request is: c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\ORIGINAL_REQUEST.md
The project specification is: c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\PROJECT.md

Explorer remediation findings to incorporate:
- Explorer 1 (Queue Retry & Error Columns): c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\m1_it2_explorer_1\remediation_plan.md
- Explorer 2 (Seed Data & Checklist Flag): c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\m1_it2_explorer_2\remediation_plan.md
- Explorer 3 (RPC Concurrency & Phone Normalization): c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\m1_it2_explorer_3\remediation_plan.md

MANDATORY INTEGRITY WARNING:
DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A teamwork_preview_auditor will independently verify your work. Integrity violations WILL be detected and your work WILL be rejected.

Write ownership:
You exclusively own:
- `supabase/migrations/20261014000001_men_upgrade_ecosystem.sql`
- `supabase/seed.sql`

Your tasks:
1. Apply the 4 formulated patches to `supabase/migrations/20261014000001_men_upgrade_ecosystem.sql`:
   a. Add `retry_count INT NOT NULL DEFAULT 0` and `error_message TEXT` to `public.notification_queue`.
   b. In Section 11 seed data, set `is_essential_checklist = TRUE` on "Calça Jeans Escura Slim Masculina" (`MLB_JEANS_SLIM_01`) and "Camiseta Preta Tech Modal Gola Redonda" (`B0MODALPRETO`), and include `is_essential_checklist` in `ON CONFLICT (slug) DO UPDATE`.
   c. In `upsert_discovered_product`, add `ON CONFLICT (marketplace, external_id) WHERE marketplace IS NOT NULL AND external_id IS NOT NULL DO UPDATE ...` and exception handling against duplicate key race conditions.
   d. In `register_lead_and_alert` and lead triggers, add `fn_normalize_brazil_phone` to properly normalize Brazilian country code `55` on 12/13-digit numbers.
2. Synchronize `supabase/seed.sql` Section 7 with `is_essential_checklist = TRUE` for the complement products.
3. Verify SQL syntax and file integrity.
4. Run tests if applicable (`npx tsx tests/run_all.ts` or individual tiers) to ensure full compatibility.
5. Write `m1_it2_implementation_report.md` and `handoff.md` in your working directory.
6. Once finished, send a message to your caller with your summary and handoff link.
