# Task Assignment — Explorer M3-3

## Mission
Analyze Shadow DOM isolated styling, Amber/Terracotta Micro-Badge on `#hamFloatingPill`, and Keyboard Accessibility (WCAG 2.2 AAA) in `extension/src/content-script/index.ts`.

## Working Directory
`c:\Users\Vaio\Documents\Elite-Bot`

## State Folder
`c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\explorer_m3_3_gen2\`

## Relevant Files to Read
- `c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\ORIGINAL_REQUEST.md` (Verbatim requirements §R3)
- `c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\orchestrator_affiliate_gen2\PROJECT.md`
- `c:\Users\Vaio\Documents\Elite-Bot\extension\src\content-script\index.ts`
- `c:\Users\Vaio\Documents\Elite-Bot\tests\test_r1_accessibility.ts`
- `c:\Users\Vaio\Documents\Elite-Bot\tests\stress_content_script_r2.ts`

## Scope & Instructions
1. Inspect how `#hamFloatingPill` is styled and created in `extension/src/content-script/index.ts` (lines 1000–1200).
2. Design the amber/terracotta micro-badge (`⚠️ DICA DE TECIDO` or `⚠️ ALERTA DE COMPRA`) inside `#hamFloatingPill`:
   - Colors: `#E46F45` / `#C85A32` / `#D97706` background, readable typography, subtle border.
   - Sizing: discrete, maintaining pill compactness, never obstructing buy buttons or screen.
3. Review accessibility contracts tested in `tests/test_r1_accessibility.ts` and `tests/stress_content_script_r2.ts`:
   - `host.id = 'ham-upgrade-host'`
   - `attachShadow({ mode: 'open' })`
   - `:host { all: initial; ... font-family: "Inter" ... }`
   - `pillDiv.setAttribute('role', 'button')`
   - `pillDiv.setAttribute('tabindex', '0')`
   - `pillDiv.setAttribute('aria-label', 'FORTUNATO — Clique para ver Curadoria, Cupons e Histórico')`
   - Enter/Space keydown on pill opens widget card (`widgetContainer.classList.remove('ham-hidden')`, `pillDiv.classList.add('ham-hidden')`).
   - Escape keydown on window collapses widget card back to pill.
4. Verify that the micro-badge does NOT break any of these strings or assertions.
5. Write your comprehensive findings to `handoff.md` in your state folder (`.agents/teamwork/explorer_m3_3_gen2/handoff.md`).


## 2026-11-10T22:41:59Z
You are Explorer M3-3. Investigate Shadow DOM isolated styling, Amber/Terracotta Micro-Badge on #hamFloatingPill, and Keyboard Accessibility (WCAG 2.2 AAA) in extension/src/content-script/index.ts.
Working directory: c:\Users\Vaio\Documents\Elite-Bot
Your state folder: c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\explorer_m3_3_gen2\
Read your task description in: c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\explorer_m3_3_gen2\DISPATCH.md
Read the immutable request in: c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\ORIGINAL_REQUEST.md
Read the project blueprint in: c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\orchestrator_affiliate_gen2\PROJECT.md
Inspect extension/src/content-script/index.ts, tests/test_r1_accessibility.ts, and tests/stress_content_script_r2.ts.
Design the discrete micro-badge styling and verify all accessibility contracts.
Write your complete handoff report to: c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\explorer_m3_3_gen2\handoff.md
Update progress.md in your state folder.
Send a message to your parent when done.
