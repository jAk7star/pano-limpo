# Original User Request

## Initial Request — 2026-11-09T23:48:24Z

Executar as Etapas 2 e 3 do plano de manutenção visual e acessibilidade para o projeto Elite-Bot / Fortunato.

Integrity mode: development

## Requirements

### R1. Manutenção Visual e Acessibilidade em ExpandedDashboard.tsx e Popup.tsx (Etapa 2)
Em `ExpandedDashboard.tsx` e `Popup.tsx`:
- Substituir qualquer tipografia divergente/bitmap no cabeçalho e na tag de acervo pela tag padronizada: `<span className="text-[11px] font-mono font-semibold text-[#E46F45] tracking-[0.12em] uppercase">ACERVO SEED • PEÇAS ESSENCIAIS</span>`.
- Elevar o contraste de textos secundários e metadados de `#8E929F` / `#6B7280` para `#94A3B8` / `#CBD5E1` (WCAG AAA).
- Adicionar estados de foco acessíveis `:focus-visible` nos botões e links (`focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none`).
- Adicionar atributos WAI-ARIA e `<label className="sr-only">` nos campos de formulário e inputs.

### R2. Sincronização de Estilos do Content Script e Testes (Etapa 3)
- Em `extension/src/content-script/index.ts`, sincronizar os estilos injetados no Shadow DOM aberto sob o host `#ham-upgrade-host` (`:host { all: initial; }`) com a nova hierarquia de fontes e cores, preservando estritamente os contratos testados.
- Executar o build da extensão (`npm run build` dentro de `extension/`).
- Executar a suíte completa de testes (`npx tsx tests/e2e_harness.ts`) garantindo que todos os 56 testes permaneçam 100% aprovados com exit code 0.

## Verification Resources
- Build da extensão: `npm run build` dentro de `extension/`
- Suíte completa de testes: `npx tsx tests/e2e_harness.ts`

## Acceptance Criteria

### Integridade Visual e Acessibilidade (Etapa 2)
- [x] O cabeçalho e a tag de acervo utilizam a tag padronizada `<span className="text-[11px] font-mono font-semibold text-[#E46F45] tracking-[0.12em] uppercase">ACERVO SEED • PEÇAS ESSENCIAIS</span>` em `ExpandedDashboard.tsx` e `Popup.tsx`.
- [x] Textos secundários e metadados utilizam `#94A3B8` ou `#CBD5E1` (WCAG AAA) no lugar de `#8E929F` ou `#6B7280`.
- [x] Todos os botões e links possuem classes de foco acessível `focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none`.
- [x] Campos de formulário e inputs possuem atributos WAI-ARIA e `<label className="sr-only">`.

### Sincronização e Validação do Content Script (Etapa 3)
- [x] Em `extension/src/content-script/index.ts`, os estilos injetados no Shadow DOM aberto sob `#ham-upgrade-host` refletem a nova hierarquia de fontes e cores, mantendo `:host { all: initial; }` e os contratos testados.
- [x] O comando `npm run build` executado na pasta `extension/` conclui com sucesso sem erros de compilação TypeScript ou bundling do Vite.
- [x] A execução de `npx tsx tests/e2e_harness.ts` passa em todos os 56 testes com exit code 0.


## Follow-up — 2026-11-10T21:41:22Z

Implementar em produção o ecossistema ponta a ponta do Catálogo de Produtos Afiliados de Alta Conversão e Mecanismo "Salva-Compras" para o Elite-Bot / Fortunato.

Working directory: c:\Users\Vaio\Documents\Elite-Bot
Integrity mode: development

## Requirements

### R1. Backend & Migrations (Supabase)
Criar a migration `supabase/migrations/20261110000001_fortunato_affiliate_catalog_jsonb.sql` com schema `fortunato` contendo:
- Tabela `fortunato.products`:
  - Colunas: `id` (TEXT PK), `title` (TEXT), `name` (TEXT), `slug` (TEXT UNIQUE), `pillar` (TEXT), `category` (TEXT CHECK 'roupa', 'calcado', 'perfume'), `current_price` (NUMERIC(10,2)), `lowest_price_90d` (NUMERIC(10,2)), `original_price` (NUMERIC(10,2)), `clean_url` (TEXT), `affiliate_url` (TEXT), `image_url` (TEXT), `blog_article_url` (TEXT), `is_essential_checklist` (BOOLEAN DEFAULT false), `is_full` (BOOLEAN DEFAULT true), `seller_type` (TEXT CHECK 'mercadolider_platinum', 'mercadolider_gold', 'official_store'), `seller_name` (TEXT), `rating_average` (NUMERIC(2,1)), `rating_count` (INTEGER), `coupon` (TEXT), `stylist_verdict` (TEXT), `gatilho_pre_compra` (TEXT), `especificacoes` (JSONB DEFAULT '{}'), `is_active` (BOOLEAN DEFAULT true).
  - Índices especializados: B-Tree parciais e GIN em `especificacoes` com `jsonb_path_ops`.
  - Defesa dos Dois Portões (GRANTs estritos + RLS): anon e authenticated com SELECT apenas em `is_active = true`; service_role com controle total.
  - Tabela `fortunato.affiliate_clicks` com RLS estrita (anon INSERT apenas, sem SELECT/DELETE) para telemetria granular (`product_id`, `source`, `reason`, `clicked_at`).
  - Seeds canônicos dos produtos do Triplo Filtro com `ON CONFLICT (id) DO UPDATE`.

### R2. Sincronização & Serviços da Extensão (Cache SWR)
Em `extension/src/services/api.ts` e `extension/src/services/storage.ts`:
- Implementar estratégia Stale-While-Revalidate (SWR): renderização instantânea a partir de `chrome.storage.local` e fallback embutido em `curatedCapsuleProducts.ts`.
- Sincronização silenciosa em background com Supabase a cada 6h (TTL).
- Telemetria assíncrona granular de cliques via RPC / PostgREST (`source`: 'salva_compras' vs 'vitrine_seed', `reason`: 'substituicao_poliester', etc.).

### R3. Mecânica "Salva-Compras" no Content Script
Em `extension/src/content-script/index.ts`:
- Extratores leves no DOM para detectar tecidos desfavoráveis (ex: 100% Poliéster/Sintético em camisas de verão) e reputação de vendedor (nota < 4.5★ ou sem medalha).
- A pílula discreta `#hamFloatingPill` exibe micro-badge elegante em tom âmbar/terracota (`⚠️ DICA DE TECIDO` / `⚠️ ALERTA DE COMPRA`) sem invadir a tela do usuário.
- Ao expandir o card, exibir o Alerta de Pré-Compra com o Veredito Crítico da peça atual e card com a peça superior curada do acervo e botão com link de afiliado oficial.
- Navegação por teclado: Enter/Space para abrir, Esc para recolher de volta à pílula.

### R4. Ferramenta de Ingestão do PO
Criar CLI `scripts/ingest-curated-product.ts`:
- O PO informa a URL do anúncio (Mercado Livre/Amazon) e o link de afiliado.
- O script analisa o anúncio, gera os metadados e o subdocumento `especificacoes JSONB`, monta o `gatilho_pre_compra` consultivo e executa upsert atômico no Supabase.

## Acceptance Criteria

### Compilação e Build
- [x] O comando `npm run build` executado em `extension/` conclui com 0 erros.

### Suíte Canônica
- [x] O comando `npx tsx tests/e2e_harness.ts` conclui com 56/56 testes verdes (exit code 0).

### Acessibilidade WCAG 2.2 AAA
- [x] O comando `npx tsx tests/test_r1_accessibility.ts` conclui com 20/20 probes verdes (exit code 0).

### Estresse de Shadow DOM e Teclado
- [x] O comando `npx tsx tests/stress_content_script_r2.ts` conclui com 21/21 probes verdes (exit code 0).

### Motor Curatorial
- [x] O comando `npx tsx tests/keyword_engine.test.ts` conclui com 15/15 asserções verdes (exit code 0).
