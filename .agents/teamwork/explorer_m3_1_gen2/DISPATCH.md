# Task Assignment — Explorer M3-1

## Mission
Analyze DOM Extractors for fabric composition & seller reputation in `extension/src/content-script/index.ts` for the Salva-Compras mechanism.

## Working Directory
`c:\Users\Vaio\Documents\Elite-Bot`

## State Folder
`c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\explorer_m3_1_gen2\`

## Relevant Files to Read
- `c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\ORIGINAL_REQUEST.md` (Verbatim requirements §R3)
- `c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\orchestrator_affiliate_gen2\PROJECT.md`
- `c:\Users\Vaio\Documents\Elite-Bot\extension\src\content-script\index.ts`
- `c:\Users\Vaio\Documents\Elite-Bot\tests\stress_content_script_r2.ts`

## Scope & Instructions
1. Inspect `extension/src/content-script/index.ts` where DOM extraction functions live (`extractPriceFromDOM`, `extractTitleFromDOM`, `extractCouponFromDOM`).
2. Design `extractSpecificationsFromDOM`: parse specifications table/lists on Mercado Livre (e.g., `.ui-vpp-striped-specs__table tr`, `.andes-table__row`, `.ui-pdp-specs__table tr`, `[data-testid="specifications-table"] tr`, `.ui-pdp-features`) for composition, fabric, and material (`Composição`, `Material principal`, `Tecido`).
3. Design `extractSellerReputationFromDOM`: parse seller info (`.ui-seller-info`, `.ui-seller-data`, `.ui-pdp-seller__reputation-info`, `.ui-box-component--seller-info`) for rating average (< 4.5★) and medal (`MercadoLíder Platinum`, `Gold`, `Loja oficial`).
4. Design `analyzeSalvaCompras`: evaluate if title/category indicates summer shirts/linho/camisetas/polo, check if fabric has `100% Poliéster`, `Poliéster`, `Sintético`, or `Microfibra` (flag `alerta_tecido`), and check if seller rating < 4.5★ or lacks medal/official store (flag `alerta_vendedor`).
5. Write your comprehensive findings to `handoff.md` in your state folder (`.agents/teamwork/explorer_m3_1_gen2/handoff.md`). Include specific code patterns and selectors.


## 2026-11-10T22:41:47Z
[Message] timestamp=2026-11-10T22:41:47Z sender=de7dcc1b-1a1e-43c6-82d8-db04661dc304 priority=MESSAGE_PRIORITY_HIGH content=You are Explorer M3-1. Investigate DOM Extractors for fabric composition & seller reputation in extension/src/content-script/index.ts for the Salva-Compras mechanism.
Working directory: c:\Users\Vaio\Documents\Elite-Bot
Your state folder: c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\explorer_m3_1_gen2\
Read your task description in: c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\explorer_m3_1_gen2\DISPATCH.md
Read the immutable request in: c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\ORIGINAL_REQUEST.md
Read the project blueprint in: c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\orchestrator_affiliate_gen2\PROJECT.md
Inspect extension/src/content-script/index.ts.
Design extractSpecificationsFromDOM, extractSellerReputationFromDOM, and analyzeSalvaCompras.
Write your complete handoff report to: c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\explorer_m3_1_gen2\handoff.md
Update progress.md in your state folder.
Send a message to your parent when done.
