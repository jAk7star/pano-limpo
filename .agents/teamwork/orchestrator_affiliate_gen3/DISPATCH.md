# Dispatch Log

## 2026-11-10T21:42:57Z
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
- [ ] O comando `npm run build` executado em `extension/` conclui com 0 erros.

### Suíte Canônica
- [ ] O comando `npx tsx tests/e2e_harness.ts` conclui com 56/56 testes verdes (exit code 0).

### Acessibilidade WCAG 2.2 AAA
- [ ] O comando `npx tsx tests/test_r1_accessibility.ts` conclui com 20/20 probes verdes (exit code 0).

### Estresse de Shadow DOM e Teclado
- [ ] O comando `npx tsx tests/stress_content_script_r2.ts` conclui com 21/21 probes verdes (exit code 0).

### Motor Curatorial
- [ ] O comando `npx tsx tests/keyword_engine.test.ts` conclui com 15/15 asserções verdes (exit code 0).


## 2026-11-10T22:39:32Z
Resume work at c:\Users\Vaio\Documents\Elite-Bot. State folder: c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\orchestrator_affiliate_gen2\ (keep copied DISPATCH.md/prior entries; read/update copied state/scope/partition/ledger/registry/skill_* files there; create BRIEFING.md from c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\orchestrator_affiliate\BRIEFING.md's 🔒 sections — updating State folder + predecessor Scope document paths to c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\orchestrator_affiliate_gen2\ — + progress.md, not fresh). Read c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\orchestrator_affiliate\ (read-only: handoff.md/BRIEFING.md/BRIEFING_ARCHIVE.md/progress.md) + c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\ORIGINAL_REQUEST.md (ORIGINAL_REQUEST.md). Your parent is 3eb8a46e-e8eb-4b23-b69a-3c6fa3d05341 (send_message escalation/reporting).

You are Generation 2. Milestones 1 and 2 are complete and verified with passing Gates. You must execute Milestone 3 (Content Script Salva-Compras & DOM A11y) and Milestone 4 (PO Ingestion CLI & Final Acceptance Test Suite Validation).


## 2026-11-10T23:54:42Z
Resume work at c:\Users\Vaio\Documents\Elite-Bot. State folder: c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\orchestrator_affiliate_gen3\ (keep copied DISPATCH.md/prior entries; read/update copied state/scope/partition/ledger/registry/skill_* files there; create BRIEFING.md from c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\orchestrator_affiliate_gen2\BRIEFING.md's 🔒 sections — updating State folder + predecessor Scope document paths to c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\orchestrator_affiliate_gen3\ — + progress.md, not fresh). Read c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\orchestrator_affiliate_gen2\ (read-only: handoff.md/BRIEFING.md/BRIEFING_ARCHIVE.md/progress.md) + c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\ORIGINAL_REQUEST.md (ORIGINAL_REQUEST.md). Your parent is 3eb8a46e-e8eb-4b23-b69a-3c6fa3d05341 (send_message escalation/reporting).

You are Generation 3. Milestones 1, 2, and 3 are 100% complete and verified with passing Gates. You must execute Milestone 4 (PO Ingestion CLI scripts/ingest-curated-product.ts & Final Acceptance Test Suite Validation across all test harnesses), run the Milestone 4 Gate (2 Reviewers, 2 Challengers, 1 Forensic Auditor), and perform final synthesis and reporting to your parent.
