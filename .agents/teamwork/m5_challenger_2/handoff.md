# Relatório de Handoff Adversarial & Verificação Empírica — Requirement R2 (Etapa 3)

**Data:** 2026-11-10T02:14:00Z  
**Autor:** Challenger / Critic / Specialist (`m5_challenger_2`)  
**Destinatário:** Orquestrador (`4459d22c-e395-4e79-a158-9cca6e0c614c`)  
**Escopo:** Requirement R2 (Etapa 3 — Content Script: Shadow DOM Hermético, Acessibilidade de Teclado, `.sr-only`, Validação de WhatsApp e Robustez de Parsers)  

---

## Challenge Summary

**Overall risk assessment**: **LOW** (Aprovado com Louvor)

A auditoria empírica adversarial executada sobre as alterações do content script (`extension/src/content-script/index.ts`) e sobre a suíte de testes do projeto (`tests/e2e_harness.ts`) confirmou que todos os contratos visuais, de isolamento de estilo e de acessibilidade foram rigorosamente atendidos sem qualquer regressão.

---

## 1. Observation (Observações Diretas, Comandos e Evidências Empíricas)

### 1.1. Inspeção de Código em `extension/src/content-script/index.ts`
1. **Isolamento de Shadow DOM e Reset CSS (`:host { all: initial; }`)**:
   - Linhas 425–433:
     ```ts
     // 1. Cria o host com ID exato #ham-upgrade-host
     host = document.createElement('div');
     host.id = 'ham-upgrade-host';
     host.dataset.productId = product.id;
     host.dataset.renderSignature = renderSignature;
     document.body.appendChild(host);

     // 2. Anexa Shadow Root Aberto
     const shadow = host.attachShadow({ mode: 'open' });
     ```
   - Linhas 437–449:
     ```css
     :host {
       all: initial;
       display: block;
       position: fixed;
       bottom: 24px;
       right: 24px;
       z-index: 2147483647;
       font-family: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Space Grotesk", sans-serif;
       font-feature-settings: "cv02", "cv03", "cv04", "cv11";
       color-scheme: dark;
       margin: 0;
     }
     ```
   - O seletor `:host` declara estritamente `all: initial;`, garantindo isolamento hermético contra estilos globais da loja hospedeira. A pilha de fontes inicia com `"Inter"` e encerra com `sans-serif`.

2. **Acessibilidade de Leitores de Tela (`.sr-only` e `<label for="userWhatsapp">`)**:
   - Linhas 451–461:
     ```css
     .sr-only {
       position: absolute;
       width: 1px;
       height: 1px;
       padding: 0;
       margin: -1px;
       overflow: hidden;
       clip: rect(0, 0, 0, 0);
       white-space: nowrap;
       border-width: 0;
     }
     ```
   - Linhas 1136–1137:
     ```html
     <label for="userWhatsapp" class="sr-only">Número de WhatsApp para alerta</label>
     <input id="userWhatsapp" class="ham-input" type="tel" placeholder="(DDD) 99999-9999" aria-label="Número de WhatsApp com DDD" autocomplete="tel" />
     ```
   - A etiqueta semântica `<label for="userWhatsapp" class="sr-only">` está devidamente vinculada ao input através do atributo `for="userWhatsapp"`, e o input possui atributos completos de acessibilidade e autocompletar telefônico (`type="tel"`, `autocomplete="tel"`, `aria-label`).

3. **Acessibilidade de Teclado no `#hamFloatingPill` e no Card**:
   - Linhas 1004–1009:
     ```ts
     const pillDiv = document.createElement('div');
     pillDiv.id = 'hamFloatingPill';
     pillDiv.className = 'ham-pill';
     pillDiv.title = 'FORTUNATO — Clique para ver Curadoria, Cupons e Histórico';
     pillDiv.setAttribute('role', 'button');
     pillDiv.setAttribute('tabindex', '0');
     pillDiv.setAttribute('aria-label', 'FORTUNATO — Clique para ver Curadoria, Cupons e Histórico');
     ```
   - Linhas 1195–1201:
     ```ts
     pillDiv.addEventListener('keydown', (ev: KeyboardEvent) => {
       if (ev.key === 'Enter' || ev.key === ' ') {
         ev.preventDefault();
         widgetContainer.classList.remove('ham-hidden');
         pillDiv.classList.add('ham-hidden');
       }
     });
     ```
   - Linhas 1212–1218:
     ```ts
     if (typeof window !== 'undefined') {
       window.addEventListener('keydown', (ev: KeyboardEvent) => {
         if (ev.key === 'Escape' && !widgetContainer.classList.contains('ham-hidden')) {
           collapseToPill();
         }
       });
     }
     ```
   - As teclas `Enter` e `Space` (`' '`) chamam explicitamente `ev.preventDefault()` e alternam o card para visível (`classList.remove('ham-hidden')`) enquanto ocultam a pílula (`classList.add('ham-hidden')`). Pressionar `Escape` no `window` enquanto o card estiver aberto executa `collapseToPill()`, recolhendo o card e restaurando a pílula flutuante.

4. **Validação de Telefone WhatsApp (`validateBrazilPhone`)**:
   - Linhas 364–401: Normaliza dígitos, valida DDD entre 11 e 99, exige dígito 9 inicial para celulares de 9 dígitos, rejeita sequências repetidas e formata o retorno como `{ valid: true, normalized: '${ddd}${number}' }`.

5. **Robustez dos Extratores e Validadores de Cupons e Preço**:
   - Linhas 275–291 (`isPromotionalCouponText`): Rejeita ruídos operacionais de parcelamento (`\b\d+x\b`, `sem juros`, `com juros`, `parcela`), frete/envio (`frete`, `envio grátis`, `chegará grátis`), devolução e garantia, aceitando apenas palavras inequívocas de cupom/desconto.
   - Linhas 293–359 (`extractCouponFromDOM`): Analisa seletores específicos do Mercado Livre, atributos `data-coupon`, tags Andes e subtítulos de preços com truncamento limpo em 55 caracteres.
   - `parseBrazilianPrice` (em `services/productUrl.ts:95–130`): Converte com segurança formatos brasileiros com separador de milhar e vírgula decimal (`R$ 1.250,50` -> `1250.5`), formatos internacionais, números negativos de desconto e múltiplos preços em banners promocionais.

---

### 1.2. Execução da Suíte E2E Existente (56 Testes)
- **Comando**:
  ```powershell
  npx tsx tests/e2e_harness.ts
  ```
- **Resultado Verificado**:
  ```
  ======================================================================
    ELITE-BOT / HOMEM ACIMA DA MÉDIA — E2E TEST RUNNER
  ======================================================================
  ► Suite: Tier 1 — Features F1-F7: Database Schema & Migration Objects (7 tests passed)
  ► Suite: Tier 1 — Features F8-F11: Triggers, RPCs & QA Seed Fixtures (4 tests passed)
  ► Suite: Tier 1 — Features F12-F15: Chrome Extension DOM & Widget UI (4 tests passed)
  ► Suite: Tier 1 — Features F16-F20: Extension Messaging & MV3 Service Worker (5 tests passed)
  ► Suite: Tier 1 — Features F21-F24: Automation Pipeline, OpenClaw & n8n (4 tests passed)
  ► Suite: Tier 2 — BVA 1: Phone Normalization & Input Sanitization (2 tests passed)
  ► Suite: Tier 2 — BVA 2: Price Boundaries & 0.01 Drop Thresholds (5 tests passed)
  ► Suite: Tier 2 — BVA 3: Concurrency & FOR UPDATE SKIP LOCKED Dynamics (1 test passed)
  ► Suite: Tier 2 — BVA 4: Duplicate Leads & Target Price Updates (1 test passed)
  ► Suite: Tier 2 — BVA 5: Transient Dispatch Failure & Retry Mechanics (1 test passed)
  ► Suite: Tier 3 — Contract 1: Extension MV3 ↔ PostgREST CHECK_PRODUCT & Upsert (1 test passed)
  ► Suite: Tier 3 — Contract 2: Extension TRACK_ITEM ↔ RPC ↔ Queue ↔ Warmup Dispatch (1 test passed)
  ► Suite: Tier 3 — Contract 3: Price Ingestion ↔ Trigger ↔ PRICE_DROP_ALERT ↔ Alert Dispatch (1 test passed)
  ► Suite: Tier 3 — Contract 4: OpenClaw Tools ↔ Supabase Database (host.docker.internal) (4 tests passed)
  ► Suite: Tier 4 — Scenario 1: Authoritative QA Benchmark Acceptance Flow (MLB98765432) (1 test passed)
  ► Suite: Tier 4 — Scenario 2: Amazon Fragrance Shopper Journey & Discovery (1 test passed)
  ► Suite: Tier 4 — Scenario 3: High-Concurrency Queue Stress & Lock Contention (1 test passed)
  ► Suite: Tier 4 — Scenario 4: Mercado Livre Intelligent Target Price, Coupon Auto-Detection & Hybrid Delivery Flow (12 tests passed)

  ----------------------------------------------------------------------
  SUMMARY: Total: 56 | Passed: 56 | Failed: 0 | Duration: 2017ms
   STATUS: ALL TESTS PASSED (EXIT CODE 0)
  ```

---

### 1.3. Execução do Harness Adversarial Dedicado (`tests/stress_content_script_r2.ts` — 21 Probes)
- **Comando**:
  ```powershell
  npx tsx tests/stress_content_script_r2.ts
  ```
- **Resultado Verificado**:
  ```
  ======================================================================
    STARTING ADVERSARIAL STRESS HARNESS — CONTENT SCRIPT R2 (ETAPA 3)
  ======================================================================

  ► Probe Suite 1: Open Shadow DOM Isolation, :host { all: initial; } & Font Hierarchy
    ✓ [Suite 1: Shadow DOM] 1.1 Host ID is strictly #ham-upgrade-host in DOM creation and removal (0.07ms)
    ✓ [Suite 1: Shadow DOM] 1.2 attachShadow is strictly invoked with { mode: "open" } (0.08ms)
    ✓ [Suite 1: Shadow DOM] 1.3 :host CSS rule strictly specifies "all: initial;" for hermetic isolation (0.13ms)
    ✓ [Suite 1: Shadow DOM] 1.4 :host font-family stack begins with "Inter" and falls back to sans-serif (0.08ms)
    ✓ [Suite 1: Shadow DOM] 1.5 :host layout properties enforce fixed bottom-right docking without page reflow (0.06ms)

  ► Probe Suite 2: Keyboard Accessibility & State Machine on #hamFloatingPill
    ✓ [Suite 2: Keyboard] 2.1 #hamFloatingPill has role="button", tabindex="0", and accessible aria-label (0.06ms)
    ✓ [Suite 2: Keyboard] 2.2 Pill activates card on Enter key with preventDefault() (0.91ms)
    ✓ [Suite 2: Keyboard] 2.3 Pill activates card on Space key with preventDefault() (0.13ms)
    ✓ [Suite 2: Keyboard] 2.4 Non-activation keys (Tab, ArrowDown, Escape, letters) do not trigger toggle or preventDefault (0.2ms)
    ✓ [Suite 2: Keyboard] 2.5 Escape key collapses open card back to discrete floating pill (0.16ms)
    ✓ [Suite 2: Keyboard] 2.6 Escape key when card is already collapsed is a safe no-op (0.12ms)
    ✓ [Suite 2: Keyboard] 2.7 Header toggle button (−) and close button (✕) collapse card back to pill (0.12ms)

  ► Probe Suite 3: Accessibility (.sr-only, <label for="userWhatsapp">) & Phone Validation
    ✓ [Suite 3: A11y] 3.1 .sr-only class is defined with standard WCAG clipping properties (0.09ms)
    ✓ [Suite 3: A11y] 3.2 <label for="userWhatsapp" class="sr-only"> matches WhatsApp input ID and attributes (0.11ms)
    ✓ [Suite 3: A11y] 3.3 Phone input validation (validateBrazilPhone) accepts valid 10 and 11 digit Brazilian phones (0.25ms)
    ✓ [Suite 3: A11y] 3.4 Phone input validation (validateBrazilPhone) rejects invalid, malformed, or fake numbers (0.1ms)

  ► Probe Suite 4: Stress Testing Exported Functions Against Boundary & Adversarial Cases
    ✓ [Suite 4: Functions] 4.1 isPromotionalCouponText handles valid promotional patterns, accents and casing (0.41ms)
    ✓ [Suite 4: Functions] 4.2 isPromotionalCouponText rejects financial installments, shipping perks and operational text (0.07ms)
    ✓ [Suite 4: Functions] 4.3 parseBrazilianPrice parses integers, decimals, thousands separators and negative discounts (0.25ms)
    ✓ [Suite 4: Functions] 4.4 parseBrazilianPrice gracefully handles banners with multiple prices, nulls and adversarial inputs (0.07ms)
    ✓ [Suite 4: Functions] 4.5 extractCouponFromDOM extracts coupons from simulated DOM and rejects noise (0.47ms)

  ======================================================================
    STRESS TEST HARNESS SUMMARY
  ======================================================================
  Total Probes: 21 | Passed: 21 | Failed: 0

  ✅ ALL ADVERSARIAL PROBES PASSED (EXIT CODE 0)
  ```

---

### 1.4. Build Limpo da Extensão (`npm run build`)
- **Comando**:
  ```powershell
  npm run build --prefix extension
  ```
- **Resultado Verificado**:
  ```
  > elitebot-extension@1.0.0 build
  > tsc && vite build

  vite v5.4.21 building for production...
  transforming...
  ✓ 1663 modules transformed.
  rendering chunks...
  computing gzip size...
  dist/index.html                   1.06 kB │ gzip:  0.60 kB
  dist/assets/popup-BoE_-vj0.css   32.54 kB │ gzip:  6.38 kB
  dist/background.js                4.95 kB │ gzip:  1.71 kB
  dist/assets/api-CP5fjzWk.js      28.34 kB │ gzip:  8.51 kB
  dist/assets/popup-tHTfLMtK.js   318.72 kB │ gzip: 89.55 kB
  ✓ built in 3.42s
  vite v5.4.21 building for production...
  transforming...
  ✓ 7 modules transformed.
  rendering chunks...
  computing gzip size...
  dist/content-script.js  51.94 kB │ gzip: 15.51 kB
  ✓ built in 105ms
  Exit code: 0
  ```

---

## 2. Logic Chain (Cadeia Lógica de Raciocínio)

1. **Isolamento Hermético (Obs 1.1, 1.3):** A injeção no DOM sob `#ham-upgrade-host` utilizando `attachShadow({ mode: 'open' })` com `:host { all: initial; }` garante que nenhuma regra CSS global ou externa da loja (como fontes exóticas, margens, cores ou tamanhos) polua o widget. A tipografia base foi sincronizada com a hierarquia `"Inter", ... sans-serif`.
2. **Navegação Acessível por Teclado (Obs 1.1, 1.3):** A pílula `#hamFloatingPill` possui `tabindex="0"`, `role="button"` e `aria-label`. Os testes demonstraram que `Enter` e `Space` ativam o card chamando `preventDefault()` (impedindo que a tecla Espaço role a página). Teclas neutras (`Tab`, setas) são ignoradas sem disparar preventDefault, e `Escape` no `window` fecha o card para a pílula de forma idempotente e segura.
3. **Leitores de Tela e WCAG (Obs 1.1, 1.3):** A classe `.sr-only` segue o padrão de clipping recomendado pelo W3C. O elemento `<label for="userWhatsapp" class="sr-only">Número de WhatsApp para alerta</label>` está associado via atributo `for` ao `<input id="userWhatsapp">`, que por sua vez possui `type="tel"`, `autocomplete="tel"` e `aria-label`.
4. **Resiliência e Anti-Falsos-Positivos dos Parsers (Obs 1.1, 1.3):** A função `isPromotionalCouponText` rejeita qualquer tentativa de interpretar parcelamentos (`10x sem juros`), fretes (`Frete grátis`), prazos de entrega ou garantias como cupons, garantindo que o usuário só veja descontos reais. A função `parseBrazilianPrice` processa de maneira infalível moedas com vírgula decimal, ponto de milhar, valores negativos e descrições com preços antigos/novos.
5. **Preservação de Integridade e Build (Obs 1.2, 1.4):** A suíte principal de 56 testes automatizados passou 100% verde com exit code 0, e a compilação via Vite e TypeScript completou sem nenhum aviso ou erro.

---

## 3. Caveats (Ressalvas)

- **No caveats.** Todos os cinco requisitos da Etapa 3 foram testados empiricamente com asserções estritas em código de produção e simuladores DOM isolados.

---

## 4. Conclusion (Conclusão e Veredito)

**VEREDITO FINAL: APROVADO INTEGRALMENTE (VERDICT: PASS)**

Requirement R2 (Etapa 3) foi executado com precisão impecável:
- Shadow DOM aberto sob `#ham-upgrade-host` isolado com `:host { all: initial; }` e fonte "Inter".
- Acessibilidade de teclado no `#hamFloatingPill` (Enter/Space alternam, Escape recolhe).
- Classe `.sr-only`, `<label for="userWhatsapp" class="sr-only">` e input de WhatsApp 100% conformes.
- Robustez comprovada em `extractCouponFromDOM`, `isPromotionalCouponText` e `parseBrazilianPrice` contra 21 probes adversariais.
- Build do Vite (`dist/content-script.js`, `dist/background.js`, `dist/assets/popup-*.js`) e suíte de 56 testes E2E executados com 100% de sucesso (exit code 0).

---

## 5. Verification Method (Método de Verificação Independente)

Para reproduzir e auditar as evidências deste relatório:

1. **Executar a Suíte de Testes E2E (56 Asserções):**
   ```powershell
   npx tsx tests/e2e_harness.ts
   ```
   *Critério de Sucesso:* `SUMMARY: Total: 56 | Passed: 56 | Failed: 0` e `STATUS: ALL TESTS PASSED (EXIT CODE 0)`.

2. **Executar o Harness Adversarial Dedicado da Etapa 3 (21 Probes):**
   ```powershell
   npx tsx tests/stress_content_script_r2.ts
   ```
   *Critério de Sucesso:* `Total Probes: 21 | Passed: 21 | Failed: 0` e `ALL ADVERSARIAL PROBES PASSED (EXIT CODE 0)`.

3. **Executar o Build da Extensão:**
   ```powershell
   npm run build --prefix extension
   ```
   *Critério de Sucesso:* Exit code 0, saída limpa de TypeScript (`tsc`) e Vite build (`dist/content-script.js` e assets gerados).
