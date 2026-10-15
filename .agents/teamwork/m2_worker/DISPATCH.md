## 2026-10-14T22:13:37Z

You are the Worker for Milestone 2: Chrome Extension MV3 Implementation.
Your working directory is: c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\m2_worker\
The project root is: c:\Users\Vaio\Documents\Elite-Bot\
The authoritative user request is: c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\ORIGINAL_REQUEST.md
The project specification is: c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\PROJECT.md
Explorer 2 Survey Report: c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\teamwork_preview_explorer_survey_2\survey_report.md

MANDATORY INTEGRITY WARNING:
DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A teamwork_preview_auditor will independently verify your work. Integrity violations WILL be detected and your work WILL be rejected.

Write ownership:
You exclusively own the `extension/` directory:
- `extension/manifest.json` and `extension/public/manifest.json`
- `extension/src/content-script/index.ts`
- `extension/src/background/index.ts`
- `extension/src/services/messaging.ts`
- `extension/src/services/api.ts`
- `extension/src/services/storage.ts`

Your tasks:
1. Synchronize manifests (`extension/manifest.json` and `extension/public/manifest.json`):
   - Add `"http://127.0.0.1:54321/*"` and `"http://localhost:54321/*"` to `host_permissions`.
   - Ensure `content_scripts` has matches for both `"https://*.amazon.com.br/*"` and `"https://*.mercadolivre.com.br/*"`.
2. Implement open Shadow DOM widget in `extension/src/content-script/index.ts`:
   - Inject host `#ham-upgrade-host` with open `shadowRoot`: `attachShadow({ mode: 'open' })`.
   - Top of CSS must have `:host { all: initial; }` for hermetic CSS isolation.
   - Render:
     * Detected current price & 90-day lowest price badge.
     * Educational blog article link (`blog_article_url`) for pillar.
     * 2 style combination cards (cross-sell).
     * WhatsApp lead capture form with input `#userWhatsapp` and button `#btnTrack`, phone validation (DDD+9 digits), and feedback states (loading, success, error).
3. Implement 4 message contracts in `extension/src/services/messaging.ts` and `extension/src/background/index.ts`:
   - `CHECK_PRODUCT`: calls `POST http://127.0.0.1:54321/rest/v1/rpc/upsert_discovered_product` with `SUPABASE_ANON_KEY`, returns product and style combinations.
   - `TRACK_ITEM`: calls `POST http://127.0.0.1:54321/rest/v1/rpc/register_lead_and_alert` with `SUPABASE_ANON_KEY`, returns lead registration status.
   - `GET_CHECKLIST`: calls `GET http://127.0.0.1:54321/rest/v1/products?pillar=eq.<pillar>&is_essential_checklist=eq.true` with `SUPABASE_ANON_KEY`.
   - `LOG_AFFILIATE_CLICK`: calls `POST http://127.0.0.1:54321/rest/v1/affiliate_clicks` with `SUPABASE_ANON_KEY`.
   - Provide clean fallback data for benchmark MLB98765432 fixture if local Supabase HTTP endpoint is offline during isolated browser rendering.
4. Strict MV3 compliance: zero inline scripts, valid CSP, bundled CSS styles in content script.
5. Run build and type check commands inside `extension/`: `npm run typecheck` and `npm run build` to ensure clean TypeScript compilation and asset bundling into `extension/dist/`.
6. Write `m2_implementation_report.md` and `handoff.md` in your working directory.
7. Send a message to your caller when complete.
