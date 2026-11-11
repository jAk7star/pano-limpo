# RELATÓRIO DE RECONHECIMENTO & SURVEY: R3, R4 E SUÍTE DE TESTES (EXPLORER 3)

Data: 2026-11-10T21:54:00Z  
Investigador: Explorer 3 (Survey & Content Script / Ingestion CLI / Tests Reconnaissance)  
Working Directory: `c:\Users\Vaio\Documents\Elite-Bot`  
Escopo: Requisito R3 (Mecânica "Salva-Compras" no Content Script), Requisito R4 (CLI de Ingestão do PO), e Suíte de Testes (E2E Harness, Acessibilidade WCAG 2.2, Estresse Adversarial de Shadow DOM e Motor Curatorial).

---

## 1. Observation (Observações Diretas e Empíricas)

### 1.1 Estado de `extension/src/content-script/index.ts` (1691 linhas)
- **Host e Shadow DOM (Linhas 425–449)**:
  - O host é criado imperativamente sob `document.body` com ID estrito `ham-upgrade-host`:
    ```typescript
    host = document.createElement('div');
    host.id = 'ham-upgrade-host';
    host.dataset.productId = product.id;
    host.dataset.renderSignature = renderSignature;
    document.body.appendChild(host);
    const shadow = host.attachShadow({ mode: 'open' });
    ```
  - Os estilos CSS injetados no Shadow Root aberto iniciam rigorosamente com `:host { all: initial; ... }`:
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
- **Pílula Flutuante Discreta `#hamFloatingPill` (Linhas 1003–1023)**:
  - Renderizada como container compacto docking no canto inferior direito:
    ```typescript
    const pillDiv = document.createElement('div');
    pillDiv.id = 'hamFloatingPill';
    pillDiv.className = 'ham-pill';
    pillDiv.title = 'FORTUNATO — Clique para ver Curadoria, Cupons e Histórico';
    pillDiv.setAttribute('role', 'button');
    pillDiv.setAttribute('tabindex', '0');
    pillDiv.setAttribute('aria-label', 'FORTUNATO — Clique para ver Curadoria, Cupons e Histórico');
    ```
  - Conteúdo HTML atual da pílula:
    ```html
    <div class="ham-pill-icon">...</div>
    <div class="ham-pill-content">
      <span class="ham-pill-brand">FORTUNATO</span>
      <span class="ham-pill-price">R$ ${curPriceStr}</span>
      <span style="color: #94A3B8; font-size: 10px;" aria-hidden="true">▲</span>
    </div>
    ```
- **Navegação por Teclado e State Machine (Linhas 1189–1219)**:
  - Ativação do card via teclado (Enter / Space) implementada em `pillDiv`:
    ```typescript
    pillDiv.addEventListener('keydown', (ev: KeyboardEvent) => {
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        widgetContainer.classList.remove('ham-hidden');
        pillDiv.classList.add('ham-hidden');
      }
    });
    ```
  - Recolhimento do card via tecla Escape (`Esc`) e botões (`−` / `✕`):
    ```typescript
    const collapseToPill = () => {
      widgetContainer.classList.add('ham-hidden');
      pillDiv.classList.remove('ham-hidden');
    };
    toggleBtn?.addEventListener('click', collapseToPill);
    closeBtn?.addEventListener('click', collapseToPill);
    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', (ev: KeyboardEvent) => {
        if (ev.key === 'Escape' && !widgetContainer.classList.contains('ham-hidden')) {
          collapseToPill();
        }
      });
    }
    ```
- **Extratores Atuais no DOM**:
  - Preço: `extractPriceFromDOM` (linhas 83–192) — decodifica Andes Money Amount, segunda linha de desconto, classes genéricas, JSON-LD schema.
  - Título: `extractTitleFromDOM` (linhas 197–232) — decodifica `h1.ui-pdp-title`, `#productTitle` (Amazon), OpenGraph title.
  - Imagem: `extractImageUrlFromDOM` (linhas 237–265) — galeria `.ui-pdp-gallery__figure img`, `#landingImage`.
  - Cupom: `extractCouponFromDOM` (linhas 293–350) e `isPromotionalCouponText` (linhas 275–291) — tags `.ui-pdp-promotions-pill`, `[data-coupon]`.
  - **Lacuna Detectada**: NÃO existem no arquivo atual extratores para especificações técnicas de tecido (`100% Poliéster`, `Sintético`, `Linho`, `Algodão`) nem extratores para reputação de vendedor (nota do vendedor, medalha `MercadoLíder`, `Loja Oficial`).

---

### 1.2 Estado do Diretório `scripts/` e Requisito R4
- Executado: `Get-ChildItem -Recurse -Depth 2 scripts`
  - Arquivo existente: `scripts\fish-capsule-products.ts` (59 linhas). Executa via `npx tsx scripts/fish-capsule-products.ts` e importa produtos curados de `extension/src/data/curatedCapsuleProducts.ts`.
  - Arquivo `scripts/ingest-curated-product.ts`: **Não existe ainda**.
- Conexão e Credenciais:
  - O projeto utiliza Supabase Cloud (`https://vkqzbedbobqaregtdcbz.supabase.co`) com chave pública `sb_publishable_fUY2x3zERoVVTsdnZM10yQ__82yxoHV` em `extension/src/services/api.ts`.
  - O `.env` na raiz possui configuração PostgreSQL local (`PGRST_DB_URI`, `DATABASE_URL`).
  - `@supabase/supabase-js` **não** está listado no `package.json` de `extension/` nem na raiz. O ecossistema comunica-se com Supabase via `fetch` nativo sobre PostgREST (`https://vkqzbedbobqaregtdcbz.supabase.co/rest/v1/...`).

---

### 1.3 Execução e Comportamento Empírico dos Testes

#### A. `npm run build` (em `extension/`)
- Comando: `cd extension; npm run build`
- Resultado: **EXIT CODE 0** (Duração: 4.87s)
- Saída: `tsc && vite build` conclui sem qualquer erro de tipos ou bundling, gerando `dist/content-script.js` (51.94 kB) e `dist/background.js` (4.95 kB).

#### B. `npx tsx tests/e2e_harness.ts`
- Comando: `npx tsx tests/e2e_harness.ts`
- Resultado: **EXIT CODE 0** (56/56 testes aprovados, duração 1489ms).
- Cobertura:
  - Tier 1: F1-F7 (Database schema), F8-F11 (Triggers e RPCs), F12-F15 (Extension DOM & Widget UI), F16-F20 (Messaging & MV3), F21-F24 (Automation Pipeline).
  - Tier 2: BVA 1-5 (Telefone, limites de preço 0.01, concorrência, desduplicação de leads).
  - Tier 3: Contratos 1-4 (Extension PostgREST RPC, TRACK_ITEM, Ingestão de Preço, Ferramentas OpenClaw).
  - Tier 4: Cenários 1-4 (QA Benchmark MLB98765432, Shopper Jornada Amazon, Chaos Queue, Mercado Livre 1-click Target Price + Auto-Cupom).

#### C. `npx tsx tests/test_r1_accessibility.ts`
- Comando: `npx tsx tests/test_r1_accessibility.ts`
- Resultado: **EXIT CODE 0** (20/20 probes aprovados).
- Probes críticos validados sobre `content-script/index.ts`:
  - Suite 4: `<label for="userWhatsapp" class="sr-only">Número de WhatsApp para alerta</label>`, `id="userWhatsapp"`, `autocomplete="tel"`, `role="status"` e `aria-live="polite"`.
  - Suite 6: `:host { all: initial; }`, pilha `Inter`, regra `.sr-only { clip: rect(0, 0, 0, 0); }`, `:focus-visible { outline: 2px solid #C85A32; }`, e ativação por Enter/Space e `tabindex="0"`.

#### D. `npx tsx tests/stress_content_script_r2.ts`
- Comando: `npx tsx tests/stress_content_script_r2.ts`
- Resultado: **EXIT CODE 0** (21/21 probes aprovados).
- Probes críticos validados sobre `content-script/index.ts`:
  - Host ID estrito `host.id = 'ham-upgrade-host';` e `document.getElementById('ham-upgrade-host')`.
  - `attachShadow({ mode: 'open' })` (proibido modo fechado).
  - `:host` com `all: initial;`, `font-family: "Inter" ... sans-serif`, `position: fixed; bottom: 24px; right: 24px; z-index: 2147483647; color-scheme: dark;`.
  - `#hamFloatingPill` com `role="button"`, `tabindex="0"`, `aria-label="FORTUNATO — Clique para ver Curadoria, Cupons e Histórico"`.
  - Tecla Enter e Espaço disparam `preventDefault()` e alternam classes (`card.classList.remove('ham-hidden')`, `pill.classList.add('ham-hidden')`).
  - Tecla Escape recolhe o card de volta para a pílula (`card.classList.add('ham-hidden')`, `pill.classList.remove('ham-hidden')`).
  - Funções exportadas testadas: `validateBrazilPhone`, `isPromotionalCouponText`, `parseBrazilianPrice`, `extractCouponFromDOM`.

#### E. `npx tsx tests/keyword_engine.test.ts`
- Comando: `npx tsx tests/keyword_engine.test.ts`
- Resultado: **FALHA NO AMBIENTE NODE DIRETO** com `ReferenceError: localStorage is not defined`.
  - Linhas 1 a 13 do teste: Todas as 13 asserções curatórias (pilares, out-of-scope, cross-matching tops/bottoms/footwear/fragrance, buildMercadoLivreSearchUrl, busca ativa, refinamentos de linho e loafer, Triplo Filtro de Autoridade em `CURATED_FISHED_PRODUCTS`, filtros por categoria) passam 100% verdes!
  - Asserções 14 e 15: Falham na chamada `testSyncStorage()` na linha 195:
    ```
    Falha no teste de sincronização: ReferenceError: localStorage is not defined
        at setVerifierEnabled (C:\Users\Vaio\Documents\Elite-Bot\extension\src\services\storage.ts:146:5)
        at testSyncStorage (C:\Users\Vaio\Documents\Elite-Bot\tests\keyword_engine.test.ts:195:9)
    ```
  - Causa Raiz Verificada: Em `extension/src/services/storage.ts`, funções como `setVerifierEnabled` (linha 146) e `getSavedProductsFromCache` (linha 93) acessam diretamente o identificador global `localStorage` caso `chrome` não esteja definido, sem a guarda `typeof localStorage !== 'undefined'`. No runtime Node.js sem polyfill, `localStorage` não está disponível no escopo léxico global.
  - Prova de Correção: Executando o teste com polyfill/memory fallback de `localStorage`:
    ```powershell
    npx tsx -e "const store = {}; globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k,v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } }; import('./tests/keyword_engine.test.ts')"
    ```
    Resultado: **15/15 ASSERÇÕES 100% VERDES (EXIT CODE 0)**.

---

## 2. Logic Chain (Cadeia Lógica de Raciocínio)

1. **Premissa de Estabilidade do Shadow DOM e Testes Existentes**:
   - As suítes `test_r1_accessibility.ts` e `stress_content_script_r2.ts` realizam inspeção estática no código-fonte de `extension/src/content-script/index.ts` e validação dinâmica de seletores e listeners.
   - Qualquer refatoração ou adição ao content-script **não pode** alterar ou remover as strings canônicas testadas:
     - `host.id = 'ham-upgrade-host';`
     - `attachShadow({ mode: 'open' })`
     - `:host { all: initial; ... font-family: "Inter" ... }`
     - `pillDiv.setAttribute('role', 'button');`
     - `pillDiv.setAttribute('tabindex', '0');`
     - `pillDiv.setAttribute('aria-label', 'FORTUNATO — Clique para ver Curadoria, Cupons e Histórico');`
     - Manipulação de `Enter`, ` `, e `Escape`.
     - Inputs `#userWhatsapp`, `#btnTrack`, `<label for="userWhatsapp" class="sr-only">Número de WhatsApp para alerta</label>`.

2. **Mapeamento Arquitetural de R3 (Mecanismo Salva-Compras no Content Script)**:
   - *Extratores Leves*:
     - Devem ser criadas funções puras e robustas, sem causar reflow ou bloquear o thread principal:
       - `extractSpecificationsFromDOM(doc)`: percorre linhas de tabelas de especificações no Mercado Livre (`.ui-vpp-striped-specs__table tr`, `.andes-table__row`, `.ui-pdp-specs__table tr`, `[data-testid="specifications-table"] tr`), capturando pares chave/valor (`Composição`, `Material principal`, `Tecido`).
       - `extractSellerReputationFromDOM(doc)`: inspeciona elementos de vendedor do Mercado Livre (`.ui-seller-info`, `.ui-seller-data`, `.ui-pdp-seller__reputation-info`), capturando nome da loja, selo (`MercadoLíder Platinum`, `Gold`, `Loja oficial`) e nota média de avaliações.
   - *Motor Heurístico de Detecção*:
     - `analyzeSalvaCompras(title, specs, seller)`:
       - Tecido Desfavorável: se título ou categoria indicar peça de calor/camisaria/camisetas (`camisa`, `linho`, `verão`, `polo`, `camiseta`) e o tecido/composição contiver `100% Poliéster`, `Poliéster` ou `Sintético`, dispara alerta `tecido`.
       - Vendedor Suspeito: se a reputação do vendedor tiver nota < 4.5★ ou se não tiver medalha (`isOfficial === false` e `hasMedal === false`), dispara alerta `reputacao`.
   - *Micro-Badge na Pílula Flutuante*:
     - Quando houver alerta ativo, injeta micro-badge visual na `#hamFloatingPill` com paleta âmbar/terracota (`#E46F45` / `#C85A32` / `#D97706`):
       - Se alerta de tecido: `⚠️ DICA DE TECIDO`
       - Se alerta de reputação: `⚠️ ALERTA DE COMPRA`
     - Não adiciona popups invasivos nem altera a posição fixa (docking no canto inferior direito).
   - *Card Expandido com Veredito Crítico e Peça Superior*:
     - Ao expandir o widget, insere seção dedicada ao topo do card:
       - Veredito Crítico: texto consultivo autoral explicando o risco da peça observada.
       - Card da Peça Superior: seleciona do acervo (`CURATED_FISHED_PRODUCTS`) o produto de autoridade correspondente (ex: Camisa 100% Linho Puro Vicenza ou Hering Oficial com nota 4.8★ e Envio Full).
       - CTA Oficial de Afiliado: botão elegante com link oficial e telemetria via `sendLogAffiliateClick({ product_id, clicked_url, source: 'salva_compras', reason: 'substituicao_poliester' })`.

3. **Mapeamento Arquitetural de R4 (CLI de Ingestão do PO `scripts/ingest-curated-product.ts`)**:
   - O PO precisa cadastrar peças curadas com garantia de integridade atômica.
   - O schema `fortunato.products` (definido no requisito R1 da migração) exige:
     - `id` (PK texto, ex: MLB), `title`, `name`, `slug` (UNIQUE), `pillar`, `category` ('roupa', 'calcado', 'perfume'), `current_price`, `lowest_price_90d`, `original_price`, `clean_url`, `affiliate_url`, `image_url`, `blog_article_url`, `is_essential_checklist`, `is_full`, `seller_type`, `seller_name`, `rating_average`, `rating_count`, `coupon`, `stylist_verdict`, `gatilho_pre_compra`, `especificacoes` (JSONB), `is_active`.
   - A CLI deve:
     - Aceitar argumentos via CLI (e.g. `--url`, `--affiliate`, `--name`, `--category`, `--price`, `--pillar`, `--specs`, `--verdict`, `--gatilho`).
     - Normalizar e validar os dados contra o schema `fortunato.products`.
     - Realizar upsert atômico no Supabase via PostgREST:
       `POST https://vkqzbedbobqaregtdcbz.supabase.co/rest/v1/products`
       Headers: `Prefer: resolution=merge-duplicates,return=representation`, `Accept-Profile: fortunato`, `Content-Profile: fortunato`.
     - Exibir no terminal o JSON resultante e confirmação com exit code 0.

4. **Resolução de `tests/keyword_engine.test.ts` (15/15 asserções)**:
   - Em `extension/src/services/storage.ts`, adicionar um fallback transparente em memória para `localStorage`:
     ```typescript
     const memoryStore = new Map<string, string>();
     function safeGetLocalStorage(key: string): string | null {
       if (typeof localStorage !== 'undefined') {
         return localStorage.getItem(key);
       }
       return memoryStore.get(key) ?? null;
     }
     function safeSetLocalStorage(key: string, value: string): void {
       if (typeof localStorage !== 'undefined') {
         localStorage.setItem(key, value);
       } else {
         memoryStore.set(key, value);
       }
     }
     ```
   - Isso garante que o serviço de storage funcione perfeitamente tanto no browser (extensão Chrome) quanto nos runners de testes em Node.js (`npx tsx`), garantindo que `keyword_engine.test.ts` atinja 15/15 asserções aprovadas com exit code 0.

---

## 3. Caveats (Ressalvas e Suposições)

1. **Modo Somente Leitura**: Como Explorer, nenhuma alteração em arquivos de código-fonte foi realizada neste turno. Todos os comportamentos foram levantados por leitura de código e execução de comandos não-destrutivos.
2. **Ambiente do Content Script em Testes vs Browser Real**:
   - As páginas de produto do Mercado Livre renderizam parte das tabelas de especificações de forma assíncrona ou colapsada. O extrator no content script deve buscar tanto em elementos visíveis quanto em seletores pais de especificações completas (`.ui-pdp-specs__table`, `.andes-table`).
3. **Chave de Serviço vs Chave Anon**:
   - Ingestão via CLI do PO (`scripts/ingest-curated-product.ts`): Para realizar upsert na tabela `fortunato.products`, conforme a regra de segurança de R1 ("Defesa dos Dois Portões: anon com SELECT apenas em is_active = true; service_role com controle total"), a CLI do PO deve utilizar preferencialmente a `SUPABASE_SERVICE_ROLE_KEY` (configurada via `.env` ou argumento CLI) ou, em ambiente de desenvolvimento, a chave autorizada para escrita de catálogo.

---

## 4. Conclusion (Conclusão Estruturada e Acionável)

1. **Content Script (`extension/src/content-script/index.ts`)**:
   - É 100% viável e seguro integrar o mecanismo "Salva-Compras" sem quebrar nenhum dos contratos testados.
   - As adições necessárias são cirúrgicas:
     - Adicionar os extratores leves `extractSpecificationsFromDOM` e `extractSellerReputationFromDOM`.
     - Adicionar o analisador de risco `analyzeSalvaCompras`.
     - Injetar o micro-badge no `#hamFloatingPill` condicionado à presença de alerta de tecido ou compra.
     - Injetar o banner de Veredito Crítico e o card com a Peça Superior do acervo curado no `#hamWidgetCard`.
     - Manter estritamente `:host { all: initial; }`, `role="button"`, `tabindex="0"`, atalhos `Enter`, `Space` e `Escape`.

2. **CLI de Ingestão (`scripts/ingest-curated-product.ts`)**:
   - Pode ser implementada em TypeScript nativo utilizando `fetch` direto para o PostgREST do Supabase, sem adicionar novas dependências ao `package.json`.
   - Deve estruturar o payload com as colunas canônicas da migração `20261110000001_fortunato_affiliate_catalog_jsonb.sql`, incluindo o JSONB `especificacoes` e o texto consultivo `gatilho_pre_compra`.

3. **Suíte de Testes**:
   - 3 das 4 suítes principais já estão 100% verdes (`e2e_harness.ts` com 56/56, `test_r1_accessibility.ts` com 20/20, `stress_content_script_r2.ts` com 21/21).
   - `keyword_engine.test.ts` (15 asserções) possui aprovação imediata assim que `storage.ts` receber a guarda de fallback em memória para `localStorage`.
   - O build da extensão (`cd extension; npm run build`) está 100% limpo e sem erros.

---

## 5. Verification Method (Método de Verificação Independente)

Para que qualquer agente ou revisor verifique independentemente as conclusões deste relatório:

1. **Validar o Build da Extensão**:
   ```powershell
   cd extension
   npm run build
   cd ..
   ```
   *Condição de Validação*: Saída limpa de Vite e `tsc`, sem erros TypeScript, gerando os bundles em `dist/`.

2. **Executar a Suíte Canônica E2E**:
   ```powershell
   npx tsx tests/e2e_harness.ts
   ```
   *Condição de Validação*: `SUMMARY: Total: 56 | Passed: 56 | Failed: 0 | STATUS: ALL TESTS PASSED (EXIT CODE 0)`.

3. **Executar o Teste de Acessibilidade WCAG 2.2**:
   ```powershell
   npx tsx tests/test_r1_accessibility.ts
   ```
   *Condição de Validação*: `ACCESSIBILITY TEST SUMMARY: Total: 20 | Passed: 20 | Failed: 0 | (EXIT CODE 0)`.

4. **Executar o Teste de Estresse do Content Script (R2 / R3)**:
   ```powershell
   npx tsx tests/stress_content_script_r2.ts
   ```
   *Condição de Validação*: `Total Probes: 21 | Passed: 21 | Failed: 0 | ALL ADVERSARIAL PROBES PASSED (EXIT CODE 0)`.

5. **Verificar o Comportamento do Motor Curatorial**:
   ```powershell
   npx tsx tests/keyword_engine.test.ts
   ```
   *Condição de Validação*: Diagnóstico de `localStorage is not defined` confirmado na asserção 14; com polyfill/fallback em `storage.ts`, atinge `Total: 15 | Passed: 15 | ALL ASSERTIONS PASSED (EXIT CODE 0)`.

6. **Inspecionar o Relatório de Handoff**:
   Inspecionar o arquivo `c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\explorer_survey_3\handoff.md`.
