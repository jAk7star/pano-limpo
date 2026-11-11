# Task Assignment — Explorer M3-2

## Mission
Analyze Salva-Compras Pre-Purchase Alert Card UI, Stylist Critical Verdict, Curated Alternative integration, and Affiliate Telemetry for `extension/src/content-script/index.ts`.

## Working Directory
`c:\Users\Vaio\Documents\Elite-Bot`

## State Folder
`c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\explorer_m3_2_gen2\`

## Relevant Files to Read
- `c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\ORIGINAL_REQUEST.md` (Verbatim requirements §R3)
- `c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\orchestrator_affiliate_gen2\PROJECT.md`
- `c:\Users\Vaio\Documents\Elite-Bot\extension\src\content-script\index.ts`
- `c:\Users\Vaio\Documents\Elite-Bot\extension\src\data\curatedCapsuleProducts.ts`
- `c:\Users\Vaio\Documents\Elite-Bot\extension\src\services\storage.ts`
- `c:\Users\Vaio\Documents\Elite-Bot\extension\src\services\messaging.ts`

## Scope & Instructions
1. Inspect how `widgetContainer` is constructed in `extension/src/content-script/index.ts` (lines 450–1000+).
2. Design the "Alerta de Pré-Compra" card section to insert when an alert is active:
   - Stylist Critical Verdict banner: consulting copy explaining the risk (e.g., polyester thermal retention / odor or low seller rating).
   - Curated Alternative card ("Peça Superior Curada"): how to query `CURATED_FISHED_PRODUCTS` or `getCuratedProductsSWR()` for the best matching category item (e.g. Linho Puro Vicenza, Hering Oficial).
   - CTA Button with official affiliate URL (`affiliate_url`).
3. Design click telemetry: verify how clicking the affiliate CTA triggers `chrome.runtime.sendMessage({ action: 'LOG_AFFILIATE_CLICK', payload: { product_id, source: 'salva_compras', reason: 'substituicao_poliester', clicked_url } })` using the contracts established in Milestone 2.
4. Ensure zero breakage of existing card sections (header, hero, coupon, target price, whatsapp alert).
5. Write your comprehensive findings to `handoff.md` in your state folder (`.agents/teamwork/explorer_m3_2_gen2/handoff.md`).


## 2026-11-10T22:41:54Z
You are Explorer M3-2. Investigate Salva-Compras Pre-Purchase Alert Card UI, Stylist Critical Verdict, Curated Alternative integration, and Affiliate Telemetry for extension/src/content-script/index.ts.
Working directory: c:\Users\Vaio\Documents\Elite-Bot
Your state folder: c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\explorer_m3_2_gen2\
Read your task description in: c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\explorer_m3_2_gen2\DISPATCH.md
Read the immutable request in: c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\ORIGINAL_REQUEST.md
Read the project blueprint in: c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\orchestrator_affiliate_gen2\PROJECT.md
Inspect extension/src/content-script/index.ts, extension/src/data/curatedCapsuleProducts.ts, extension/src/services/storage.ts, and extension/src/services/messaging.ts.
Design the Pre-Purchase Alert Card section, the Curated Alternative card, and the affiliate click telemetry.
Write your complete handoff report to: c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\explorer_m3_2_gen2\handoff.md
Update progress.md in your state folder.
Send a message to your parent when done.
