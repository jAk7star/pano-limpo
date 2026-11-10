## 2026-11-10T01:34:18Z
You are the Worker agent responsible for implementing Etapa 2 and Etapa 3 of the visual maintenance and accessibility plan for Elite-Bot / Fortunato.

MANDATORY FIRST STEP:
Read c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\ORIGINAL_REQUEST.md before doing any work.
Also read c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\PROJECT.md for architectural context.

READ THE THREE EXPLORER HANDOFF REPORTS (they contain line-by-line instructions, code snippets, and exact locations):
- c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\m5_explorer_1\handoff.md (ExpandedDashboard.tsx)
- c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\m5_explorer_2\handoff.md (Popup.tsx & components)
- c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\m5_explorer_3\handoff.md (content-script/index.ts & tests)

YOUR ASSIGNMENT & OWNED FILES:
You exclusively own and will modify:
- extension/src/popup/components/ExpandedDashboard.tsx
- extension/src/popup/Popup.tsx
- extension/src/popup/components/SeedProductShowcase.tsx
- extension/src/popup/components/Header.tsx
- extension/src/popup/components/ProductHero.tsx
- extension/src/popup/components/PriceAlertForm.tsx
- extension/src/popup/components/SavedProductsList.tsx
- extension/src/popup/components/KeywordSuggestions.tsx
- extension/src/popup/components/OlfactoryAccords.tsx
- extension/src/popup/components/PriceHistoryChart.tsx
- extension/src/popup/components/SizeSelector.tsx
- extension/src/popup/components/StoreComparison.tsx
- extension/src/content-script/index.ts

Your working directory is: c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\m5_worker\

MANDATORY INTEGRITY WARNING:
DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A teamwork_auditor will independently verify your work. Integrity violations WILL be detected and your work WILL be rejected.

REQUIREMENTS TO IMPLEMENT:

1. Requirement R1 (Etapa 2 — ExpandedDashboard.tsx, Popup.tsx and child components):
   - Replace any divergent/bitmap typography in the header and acervo tag with the standardized tag:
     `<span className="text-[11px] font-mono font-semibold text-[#E46F45] tracking-[0.12em] uppercase">ACERVO SEED • PEÇAS ESSENCIAIS</span>`
     (In ExpandedDashboard.tsx lines 324-326: use `<span className="hidden sm:inline-block text-[11px] font-mono font-semibold text-[#E46F45] tracking-[0.12em] uppercase shrink-0">ACERVO SEED • PEÇAS ESSENCIAIS</span>`; in SeedProductShowcase.tsx lines 71-73: replace mixed-case with the uppercase standardized tag).
   - Elevate secondary text and metadata colors from `#8E929F`, `#6B7280`, `#71717A`, `#646876` to `#94A3B8` (metadata, secondary labels, placeholders) or `#CBD5E1` (body text, instructions) for WCAG AAA compliance (ratio >= 7:1).
   - Add accessible focus states `:focus-visible` (`focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none`) to all buttons, interactive controls, and links.
   - Add WAI-ARIA attributes (`aria-label`, `aria-required`, `aria-invalid`, `role="search"`, `role="tablist"`, `role="tab"`) and `<label className="sr-only">` to all form inputs (`target-price-input`, `lead-email-input`, search input, etc.).

2. Requirement R2 (Etapa 3 — Content Script Style Sync & Test Validation):
   - In `extension/src/content-script/index.ts`:
     - Synchronize the styles injected into the open Shadow DOM host `#ham-upgrade-host` with the new hierarchy of fonts (`"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Space Grotesk", sans-serif;`) and colors (`#94A3B8` replacing `#8E929F`), strictly preserving `:host { all: initial; }`.
     - Add `:focus-visible` rules inside the Shadow DOM (`outline: 2px solid #C85A32; outline-offset: 2px;`) for all buttons, links, and the floating pill.
     - Add `.sr-only` CSS class and `<label for="userWhatsapp" class="sr-only">` for the WhatsApp input, plus appropriate WAI-ARIA attributes (`aria-label`, `role="button"`, etc.).
     - Strictly preserve all tested contracts, IDs (`#ham-upgrade-host`, `#userWhatsapp`, `#btnTrack`, `#hamBlogLink`, `data-badge`, etc.), and exported functions (`extractCouponFromDOM`, `isPromotionalCouponText`, `parseBrazilianPrice`).

3. Verification:
   - Run the extension build command: `npm run build` inside `extension/`. Ensure TypeScript compilation and Vite bundling succeed with exit code 0.
   - Run the complete test suite: `npx tsx tests/e2e_harness.ts`. Ensure all 56 tests pass with exit code 0.

## 2026-11-10T01:50:22Z
**Context**: Verificação de liveness e status de execução.
**Content**: Solicito atualização de progresso: qual a situação atual da implementação das alterações nos arquivos do popup, ExpandedDashboard e content-script, e a execução dos testes?
**Action**: Envie uma resposta de status e atualize seu progress.md com o timestamp corrente.
