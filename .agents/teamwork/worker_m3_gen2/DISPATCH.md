# Task Assignment — Worker M3 (Content Script Salva-Compras & DOM A11y)

## Mission
Implement the Salva-Compras mechanism and DOM Accessibility in `extension/src/content-script/index.ts`.

## Write Ownership
You have EXCLUSIVE write ownership of:
- `extension/src/content-script/index.ts`
Do NOT modify any other files.

## Mandatory Integrity Warning
DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A teamwork_auditor will independently verify your work. Integrity violations WILL be detected and your work WILL be rejected.

## Working Directory
`c:\Users\Vaio\Documents\Elite-Bot`

## State Folder
`c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\worker_m3_gen2\`

## Input Documents to Read
1. `c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\ORIGINAL_REQUEST.md` (Verbatim §R3)
2. `c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\orchestrator_affiliate_gen2\PROJECT.md`
3. `c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\explorer_m3_1_gen2\handoff.md` (DOM extractors, regex & heuristics)
4. `c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\explorer_m3_2_gen2\handoff.md` (Alert card UI, curated alternative & affiliate telemetry)
5. `c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\explorer_m3_3_gen2\handoff.md` (Shadow DOM styles, micro-badge & keyboard a11y)

## Implementation Requirements in `extension/src/content-script/index.ts`
1. **DOM Extractors**:
   - `extractSpecificationsFromDOM`: parse tables (`.ui-vpp-striped-specs__table`, `.andes-table__row`, `.ui-pdp-specs__table`), feature lists, and descriptions for fabric composition (`Composição`, `Material principal`, `Tecido`).
   - `extractSellerReputationFromDOM`: parse seller info (`.ui-seller-info`, `.ui-seller-data`, `.ui-pdp-seller__reputation-info`) for rating average (< 4.5★), medals (`MercadoLíder Platinum`, `Gold`), and official store status.
   - `analyzeSalvaCompras`: flag `alerta_tecido` on summer/shirt items containing `100% Poliéster`, `Poliéster`, `Sintético`, or `Microfibra`. Flag `alerta_vendedor` on rating < 4.5★ or unverified seller without medal.
   - `findBestCuratedAlternative`: match product category to certified Triplo Filtro piece from the SWR catalog.
2. **SWR & Telemetry Integration**:
   - Import `getCuratedProductsSWR` from `../services/storage.ts` and `sendLogAffiliateClick` from `../services/messaging.ts`.
   - In `handleProductDiscovery`: extract specs and seller, call `getCuratedProductsSWR()`, run `analyzeSalvaCompras()`, and pass `salvaAlert` to `renderShadowWidget()`.
3. **Shadow DOM Isolated Styling**:
   - Add styles for `.ham-pill-pip`, `.ham-pill-micro-badge`, `.ham-micro-badge-amber`, `.ham-micro-badge-terracotta`.
   - Add styles for `.ham-alert-section`, `.ham-alert-badge`, `.ham-verdict-banner`, `.ham-verdict-title`, `.ham-verdict-desc`, `.ham-curated-alt-card`, `.ham-curated-thumb`, `.ham-curated-title`, `.ham-curated-seller`, `.ham-curated-price`, `.ham-btn-curated-cta`.
   - Ensure ZERO deprecated colors (`#8E929F`, `#6B7280`, `#71717A`, `#646876`, `#525560`). All secondary text must use `#94A3B8` or `#CBD5E1`.
   - Ensure `:focus-visible` with `outline: 2px solid #C85A32; outline-offset: 2px;` on all interactive elements.
4. **Discrete Micro-Badge on `#hamFloatingPill`**:
   - When alert is active, add `has-alert` class, inject pip and micro-badge (`⚠️ DICA DE TECIDO` / `⚠️ ALERTA DE COMPRA`).
   - Preserve exact required strings: `pillDiv.id = 'hamFloatingPill'`, `pillDiv.setAttribute('role', 'button')`, `pillDiv.setAttribute('tabindex', '0')`, and `pillDiv.setAttribute('aria-label', 'FORTUNATO — Clique para ver Curadoria, Cupons e Histórico')`.
5. **Pre-Purchase Alert Card inside `bodyDiv`**:
   - When alert is triggered, construct `#hamSalvaComprasAlert` with Stylist Critical Verdict banner and Curated Alternative card.
   - Insert via `bodyDiv.insertBefore(alertDiv, blogDiv)`.
   - Add click listener to `.ham-btn-curated-cta` triggering `sendLogAffiliateClick({ product_id: alt.id, clicked_url: alt.affiliateUrl, source: 'salva_compras', reason: telemetryReason })`.
6. **Strict Keyboard Accessibility**:
   - Enter/Space keydown listener on `pillDiv` with `ev.preventDefault()`, toggling `.ham-hidden` and shifting focus into the card.
   - Window keydown listener on Escape to collapse card back to pill and return focus to `pillDiv`.
7. **Verification**:
   - Run: `cd extension; npm run build; cd ..`
   - Run: `npx tsx tests/e2e_harness.ts`
   - Run: `npx tsx tests/test_r1_accessibility.ts`
   - Run: `npx tsx tests/stress_content_script_r2.ts`
   - Run: `npx tsx tests/keyword_engine.test.ts`
   - Document all test outputs in your `handoff.md`.


## 2026-11-10T22:51:04Z
Sender: de7dcc1b-1a1e-43c6-82d8-db04661dc304
Priority: MESSAGE_PRIORITY_HIGH
Content: You are Worker M3. Implement the Salva-Compras mechanism and DOM Accessibility in extension/src/content-script/index.ts.
MANDATORY INTEGRITY WARNING: DO NOT CHEAT.
Working directory: c:\Users\Vaio\Documents\Elite-Bot
Your state folder: c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\worker_m3_gen2\
Exclusive write ownership: extension/src/content-script/index.ts


## 2026-11-10T23:01:56Z
Sender: de7dcc1b-1a1e-43c6-82d8-db04661dc304
Priority: MESSAGE_PRIORITY_HIGH
Context: Milestone M3 Implementation
Content: Status inquiry: Please report your current progress on modifying extension/src/content-script/index.ts and running test suites.
Action: Reply with your current status and update progress.md.
