# Dispatch Log

## 2026-10-15T19:17:49Z
Task:
Implementar o módulo central do SaaS Elite Bot focado exclusivamente no Mercado Livre: captura de anúncios com botões de Preço-Alvo Inteligente (-10%, -20%, Menor dos 90d), rastreamento de cupons ativos do anúncio e entrega híbrida de alertas (Notificação Nativa do Chrome + Fila de WhatsApp no Supabase).

Requirements:
### R1. Salvamento de Produto com Preço-Alvo Inteligente (Mercado Livre)
Adicionar ao popup da extensão botões de seleção de preço-alvo pré-calculados em 1 clique (-10%, -20% e Menor Preço dos 90 dias) com base no preço ativo do Mercado Livre, permitindo salvar o produto com número de WhatsApp opcional no Supabase (register_lead_and_alert).

### R2. Auto-Detecção e Armazenamento de Cupons no Anúncio
Extrair cupons de desconto visíveis no anúncio do Mercado Livre (ex: tags de cupom, banners de desconto percentual ou valor fixo) durante a inspeção do produto e registrar essas condições promocionais para acionamento de alerta.

### R3. Sistema de Entrega Híbrida de Alertas
Implementar o mecanismo duplo de alerta:
1. Notificação nativa no navegador via Chrome Notifications API (chrome.notifications.create) exibindo o nome do produto, o desconto obtido e link direto para o anúncio no Mercado Livre ao clicar.
2. Enfileiramento automático de mensagem de alta conversão na tabela notification_queue do Supabase para disparo via WhatsApp quando o lead possuir telefone cadastrado.

Verification Resources:
- Test suite: npx tsx tests/e2e_harness.ts
- Script de compilação da extensão: npm run build dentro de extension/
- Schema e RPCs locais do Supabase: supabase/migrations/20261014000001_men_upgrade_ecosystem.sql

Acceptance Criteria:
- No card "Salvar & Definir Preço Pretendido" do popup, exibir botões de 1 clique calculando -10%, -20% e Menor 90d a partir do preço vigente.
- Ao clicar em um dos botões, o campo de valor é preenchido instantaneamente sem necessidade de digitação manual.
- O salvamento registra com sucesso o lead e o item monitorado em user_tracked_items no Supabase local.
- Se o anúncio possuir cupom aplicável informado pelo Mercado Livre, exibir badge destacando o cupom no popup.
- Salvar o cupom detectado junto ao contexto do produto para inclusão nos alertas.
- Disparo de notificação nativa no Chrome (chrome.notifications.create) contendo título, valor promocional e redirecionamento direto para a página do Mercado Livre ao ser clicada.
- Inserção de registro na tabela notification_queue com o payload de copy personalizado para WhatsApp.
- Execução com 100% de sucesso de npx tsx tests/e2e_harness.ts e compilação limpa em npm run build.
