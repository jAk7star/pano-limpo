# Original User Request

## Initial Request — 2026-10-14T21:01:01Z

This is a focused implementation; keep it small and focused.

Implementar e integrar o ecossistema completo do Elite-Bot / Homem Acima da Média: migrações e RPCs no Supabase local, injeção de widget no DOM com Shadow DOM isolado e mensageria na Extensão Chrome MV3, e componentes de automação para consumo da fila de notificações.

Working directory: c:\Users\Vaio\Documents\Elite-Bot
Integrity mode: development

## Requirements

### R1. Banco de Dados & RPCs no Supabase Local
Implementar as migrações no Supabase (`supabase/migrations/`) definindo:
- ENUM `upgrade_pillar`: `'wardrobe_basics'`, `'footwear_accessories'`, `'skincare_routine'`, `'hair_beard_grooming'`, `'fragrance'`.
- Tabelas: compatibilização de `products` com colunas de pilares, preços (`lowest_price_90d`, `current_price`) e URLs (`clean_url`, `affiliate_url`, `blog_article_url`); criação de `style_combinations` (Cross-Sell), `leads` (WhatsApp e e-mail), `user_tracked_items`, `notification_queue` e `affiliate_clicks`.
- Trigger `trg_on_price_history_insert` que executa `fn_process_new_price()` para recalcular menor preço e enfileirar alertas de queda (`PRICE_DROP_ALERT`).
- RPCs `upsert_discovered_product` e `register_lead_and_alert` com `SECURITY DEFINER` e permissões de execução para `anon` e `authenticated`.

### R2. Extensão Chrome MV3 (Shadow DOM & Mensageria)
Implementar na pasta `extension/`:
- Injeção de UI com isolamento total via `attachShadow({ mode: 'open' })` com `:host { all: initial; }` para Amazon e Mercado Livre, impedindo vazamentos de CSS do site hospedeiro.
- Widget exibindo preço atual, menor preço histórico de 90 dias, link para artigo educativo do blog e cards de combinações complementares de estilo.
- Formulário de captura de WhatsApp para alerta de preço com validação.
- Service worker manipulando as mensagens `CHECK_PRODUCT`, `TRACK_ITEM`, `GET_CHECKLIST` e `LOG_AFFILIATE_CLICK`, comunicando-se com o Supabase via PostgREST/RPC usando `SUPABASE_ANON_KEY`.
- Compatibilidade estrita com Manifest V3 e sem scripts inline no HTML.

### R3. Pipeline de Automação & Fila
Implementar na pasta `automation/`:
- Definição do consumidor em polling (30s) para `notification_queue` tratando `WARMUP_NEW_LEAD` (envio de boas-vindas com link educativo do blog) e `PRICE_DROP_ALERT` (alerta de preço com link de afiliado).
- Especificação dos artefatos de integração com OpenClaw (`openclaw_soul.md` e tools em `supabase_stylist_skill.js`) e workflow para n8n (`n8n_queue_workflow.json`).

## Acceptance Criteria

### Supabase & RPCs
- [ ] As migrações executam sem erros e as tabelas `upgrade_pillar`, `products`, `style_combinations`, `leads`, `user_tracked_items`, `notification_queue` e `affiliate_clicks` estão acessíveis.
- [ ] A chamada para `POST /rest/v1/rpc/upsert_discovered_product` via PostgREST com anon key cadastra/atualiza o produto e retorna os complementos de estilo.
- [ ] A chamada para `POST /rest/v1/rpc/register_lead_and_alert` registra o lead e enfileira um evento `WARMUP_NEW_LEAD` na `notification_queue`.
- [ ] Inserções em `price_history` abaixo do preço-alvo geram eventos `PRICE_DROP_ALERT` automaticamente via trigger.

### Extensão Chrome MV3
- [ ] O componente injetado no DOM possui `#ham-upgrade-host` com `shadowRoot` aberto e `:host { all: initial; }`.
- [ ] A extensão compila/valida com sucesso sem violação de CSP nem erros de TypeScript.
- [ ] Os 4 contratos de mensageria (`CHECK_PRODUCT`, `TRACK_ITEM`, `GET_CHECKLIST`, `LOG_AFFILIATE_CLICK`) estão implementados e integrados.

### Automação & Consumidor
- [ ] Arquivo `automation/n8n_queue_workflow.json` configurado para consultar `notification_queue` com `FOR UPDATE SKIP LOCKED`.
- [ ] Artefatos do agente OpenClaw (`openclaw_soul.md` e `supabase_stylist_skill.js`) criados com os parâmetros de conexão para `host.docker.internal`.


## Follow-up — 2026-10-15T19:15:50Z

This is a single self-contained fix; keep it small and focused.
Implementar o módulo central do SaaS Elite Bot focado exclusivamente no Mercado Livre: captura de anúncios com botões de Preço-Alvo Inteligente (-10%, -20%, Menor dos 90d), rastreamento de cupons ativos do anúncio e entrega híbrida de alertas (Notificação Nativa do Chrome + Fila de WhatsApp no Supabase).

Working directory: `c:\Users\Vaio\Documents\Elite-Bot`
Integrity mode: demo

## Verification Resources
- Test suite existente: `tests/e2e_harness.ts` executável via `npx tsx tests/e2e_harness.ts`
- Script de compilação da extensão: `npm run build` executável dentro de `extension/`
- Schema e RPCs locais do Supabase: `supabase/migrations/20261014000001_men_upgrade_ecosystem.sql`

## Requirements

### R1. Salvamento de Produto com Preço-Alvo Inteligente (Mercado Livre)
Adicionar ao popup da extensão botões de seleção de preço-alvo pré-calculados em 1 clique (-10%, -20% e Menor Preço dos 90 dias) com base no preço ativo do Mercado Livre, permitindo salvar o produto com número de WhatsApp opcional no Supabase (`register_lead_and_alert`).

### R2. Auto-Detecção e Armazenamento de Cupons no Anúncio
Extrair cupons de desconto visíveis no anúncio do Mercado Livre (ex: tags de cupom, banners de desconto percentual ou valor fixo) durante a inspeção do produto e registrar essas condições promocionais para acionamento de alerta.

### R3. Sistema de Entrega Híbrida de Alertas
Implementar o mecanismo duplo de alerta:
1. Notificação nativa no navegador via Chrome Notifications API (`chrome.notifications.create`) exibindo o nome do produto, o desconto obtido e link direto para o anúncio no Mercado Livre ao clicar.
2. Enfileiramento automático de mensagem de alta conversão na tabela `notification_queue` do Supabase para disparo via WhatsApp quando o lead possuir telefone cadastrado.

## Acceptance Criteria

### Preço-Alvo Inteligente
- [ ] No card "Salvar & Definir Preço Pretendido" do popup, exibir botões de 1 clique calculando -10%, -20% e Menor 90d a partir do preço vigente.
- [ ] Ao clicar em um dos botões, o campo de valor é preenchido instantaneamente sem necessidade de digitação manual.
- [ ] O salvamento registra com sucesso o lead e o item monitorado em `user_tracked_items` no Supabase local.

### Cupons do Mercado Livre
- [ ] Se o anúncio possuir cupom aplicável informado pelo Mercado Livre, exibir badge destacando o cupom no popup.
- [ ] Salvar o cupom detectado junto ao contexto do produto para inclusão nos alertas.

### Entrega Híbrida (Chrome + WhatsApp)
- [ ] Disparo de notificação nativa no Chrome (`chrome.notifications.create`) contendo título, valor promocional e redirecionamento direto para a página do Mercado Livre ao ser clicada.
- [ ] Inserção de registro na tabela `notification_queue` com o payload de copy personalizado para WhatsApp.
- [ ] Execução com 100% de sucesso de `npx tsx tests/e2e_harness.ts` e compilação limpa em `npm run build`.
