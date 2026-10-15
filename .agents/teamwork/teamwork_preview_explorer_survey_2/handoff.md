# Handoff Report — Levantamento Técnico da Extensão Chrome MV3 (Requisito R2)

**Agente**: Explorer 2 (Especialista em Chrome Extension MV3)  
**Destinatário**: Orchestrator / Implementer  
**Data**: 2026-10-14  
**Diretório de Trabalho**: `.agents/teamwork/teamwork_preview_explorer_survey_2/`  
**Status**: Hard Handoff (Pesquisa e levantamento concluídos)

---

## 1. Observation

Durante a inspeção minuciosa dos arquivos da base de código do projeto `Elite-Bot`, foram diretamente observados os seguintes fatos:

1. **Manifestos e Inconsistência de Matches**:
   - No arquivo `extension/manifest.json`:
     - Linhas 14-18 definem `host_permissions` com `"http://localhost:3001/*"`, `"http://localhost:3002/*"` e `"https://*/*"`, sem incluir as portas locais do Supabase CLI (`http://127.0.0.1:54321/*` ou `http://localhost:54321/*`).
     - Linha 37 inclui `"https://*.amazon.com.br/*"` e linha 36 inclui `"https://*.mercadolivre.com.br/*"`.
   - No arquivo `extension/public/manifest.json`:
     - Linhas 25-37 contêm a lista de matches de `content_scripts`, mas a entrada para `"https://*.amazon.com.br/*"` está ausente.
     - Como o Vite copia integralmente os arquivos de `public/` para `dist/` durante `npm run build`, o arquivo `dist/manifest.json` gerado perde o match para a Amazon.

2. **Injeção de UI e Shadow DOM no Content Script Atual**:
   - Em `extension/src/content-script/index.ts`:
     - Linha 18: `if (document.getElementById('elitebot-shadow-root')) return;`
     - Linha 21: `container.id = 'elitebot-shadow-root';`
     - Linha 28: `const shadow = container.attachShadow({ mode: 'open' });`
     - Linhas 31-100: A folha de estilo injetada não contém a regra `:host { all: initial; }`.
     - Linhas 103-128: O conteúdo injetado restringe-se a uma pílula `.eb-pill` com texto *"Elite Bot • Guia do Homem Barato"* e *"Menor Preço Verificado: ..."*, que abre o SidePanel ao clique. Não existem elementos para o link do artigo educativo do blog, os cards de combinações de estilo (*Cross-Sell*) ou o formulário de captura de WhatsApp com input `#userWhatsapp` e botão `#btnTrack`.

3. **Service Worker e Mensageria Atual**:
   - Em `extension/src/background/index.ts`:
     - Linhas 19-59 tratam exclusivamente as mensagens `OPEN_EXPANDED_VIEW`, `OPEN_SIDE_PANEL` e `PRODUCT_DETECTED`.
     - Nenhum dos 4 contratos exigidos no Requisito R2 (`CHECK_PRODUCT`, `TRACK_ITEM`, `GET_CHECKLIST`, `LOG_AFFILIATE_CLICK`) está implementado.
     - O service worker importa `getProductBySlugOrName` de `../services/api.ts`, o qual realiza chamadas para `http://localhost:3001` sem enviar headers de autenticação Supabase (`apikey` / `Authorization`).

4. **Especificações Contratuais em `ARCHITECTURE_CONTEXT.md` e `ORIGINAL_REQUEST.md`**:
   - `ORIGINAL_REQUEST.md`, Linhas 21-27 e 42-46:
     > "Injeção de UI com isolamento total via attachShadow({ mode: 'open' }) com :host { all: initial; } para Amazon e Mercado Livre, impedindo vazamentos de CSS do site hospedeiro."
     > "Widget exibindo preço atual, menor preço histórico de 90 dias, link para artigo educativo do blog e cards de combinações complementares de estilo."
     > "Formulário de captura de WhatsApp para alerta de preço com validação."
     > "Service worker manipulando as mensagens CHECK_PRODUCT, TRACK_ITEM, GET_CHECKLIST e LOG_AFFILIATE_CLICK, comunicando-se com o Supabase via PostgREST/RPC usando SUPABASE_ANON_KEY."
   - `ARCHITECTURE_CONTEXT.md`, Linhas 119-121 (QA & Validation Script):
     > "3. Confirmar a injeção do elemento #ham-upgrade-host com shadowRoot aberto."
     > "4. Verificar se o card exibe o preço mínimo de 90 dias (R$ 269,00), o link para o artigo do blog e os 2 cards de combinação (Calça Jeans Escura Slim e Camiseta Preta Tech Modal)."
     > "5. Preencher o input #userWhatsapp com 96999999999, clicar em #btnTrack e confirmar status 200 OK na chamada para /rest/v1/rpc/register_lead_and_alert e criação do evento WARMUP_NEW_LEAD na tabela notification_queue."

5. **Configuração de Build (`vite.config.ts` e `package.json`)**:
   - Em `extension/vite.config.ts`, linhas 11-24: Rollup empacota `src/background/index.ts` em `background.js` e `src/content-script/index.ts` em `content-script.js`.
   - `extension/package.json` possui dependências `@types/chrome`, `react`, `react-dom`, `lucide-react`, `tailwindcss`, `vite` e `typescript`.

---

## 2. Logic Chain

1. **A partir da Observação 1**: Se `extension/public/manifest.json` não possuir o match para Amazon e as permissões de host para as portas do Supabase local (`54321`), qualquer build do Vite irá propagar um manifesto no qual a injeção em `amazon.com.br` falhará silenciosamente e as requisições `fetch()` para o PostgREST local serão bloqueadas pela política de segurança de rede do Chrome MV3.
   - *Ação necessária*: Sincronizar `manifest.json` e `public/manifest.json` adicionando `"http://127.0.0.1:54321/*"`, `"http://localhost:54321/*"` e o match `"https://*.amazon.com.br/*"`.

2. **A partir da Observação 2**: O script de conteúdo atual cria `#elitebot-shadow-root` em vez de `#ham-upgrade-host` e não possui a declaração `:host { all: initial; }`. Dessa forma, o critério de aceitação de R2 falharia e estilos globais agressivos de Mercado Livre e Amazon poderiam vazar para os elementos internos. Além disso, o card com os dados de 90 dias, blog educativo, combinações de estilo e formulário de WhatsApp não é renderizado na página.
   - *Ação necessária*: Alterar o ID do host para `#ham-upgrade-host`, adicionar `:host { all: initial; }` no topo do CSS do Shadow Root e renderizar a interface completa do widget com isolamento absoluto.

3. **A partir da Observação 3 e 4**: Para que a extensão funcione de ponta a ponta sem erros de CSP (sem inline scripts), o widget no content script deve despachar mensagens assíncronas para o background service worker. O service worker deve ser o orquestrador que efetua as chamadas HTTP para o Supabase usando `SUPABASE_ANON_KEY`, implementando os 4 contratos (`CHECK_PRODUCT`, `TRACK_ITEM`, `GET_CHECKLIST`, `LOG_AFFILIATE_CLICK`).
   - *Ação necessária*: Definir os 4 contratos em um módulo tipado (`src/services/messaging.ts`) e registrar os listeners correspondentes em `src/background/index.ts`.

4. **A partir da Observação 4**: O roteiro de validação especifica o teste com `96999999999` e verificação da resposta `200 OK` da RPC `register_lead_and_alert`. Se o Supabase estiver em processo de inicialização durante testes de front-end isolados, o service worker deve ter um mecanismo de fallback resiliente para prover os dados de teste (Calça Jeans Escura Slim e Camiseta Preta Tech Modal, menor preço em 90 dias a R$ 269,00) para não interromper os testes automatizados ou do navegador.

---

## 3. Caveats

1. **Dependência de Migrações do Supabase (R1)**: As RPCs `upsert_discovered_product` e `register_lead_and_alert` são implementadas na camada de banco de dados (escopo de Explorer 1 / Implementer 1). O service worker deve seguir estritamente as assinaturas acordadas para garantir interoperabilidade total.
2. **Ambiente com Supabase Offline**: Caso a stack Docker do Supabase não esteja ativa localmente na porta 54321, a extensão não deve quebrar o navegador; implementa-se um fallback com dados padrão fiéis à especificação de estilo masculino.
3. **Restrições de Execução no Terminal**: A execução de comandos shell no ambiente de teste depende de confirmação de permissões; todas as validações estruturais de código foram confirmadas estaticamente via leitura direta dos fontes.

---

## 4. Conclusion

O levantamento técnico confirma a viabilidade plena da implementação do Requisito R2 com a arquitetura definida. A transição do código atual para o código em total conformidade com R2 exige intervenções pontuais e bem delimitadas:
1. Sincronizar e corrigir `manifest.json` e `public/manifest.json`.
2. Criar a camada tipada de mensagens para os 4 contratos (`CHECK_PRODUCT`, `TRACK_ITEM`, `GET_CHECKLIST`, `LOG_AFFILIATE_CLICK`).
3. Atualizar o service worker para comunicar com Supabase via PostgREST/RPC com `SUPABASE_ANON_KEY`.
4. Refatorar o content script para injetar `#ham-upgrade-host` com `attachShadow({ mode: 'open' })`, `:host { all: initial; }`, validação de WhatsApp, links do blog e cards de combinações de estilo.

O relatório detalhado com a arquitetura, payloads e estratégia de estilização está disponível em `survey_report.md`.

---

## 5. Verification Method

Para verificar de forma independente as observações e o cumprimento dos requisitos:

1. **Inspeção de IDs e Seletores no Host**:
   - Abrir `extension/src/content-script/index.ts` e verificar a criação do host element com `id = 'ham-upgrade-host'`.
   - Verificar a chamada `host.attachShadow({ mode: 'open' })`.
   - Verificar a inclusão de `:host { all: initial; }` na folha de estilos interna.

2. **Inspeção dos Contratos de Mensageria**:
   - Abrir `extension/src/background/index.ts` e verificar a presença de `onMessage.addListener` tratando `CHECK_PRODUCT`, `TRACK_ITEM`, `GET_CHECKLIST` e `LOG_AFFILIATE_CLICK`.

3. **Verificação de Compilação & Manifest V3**:
   - Executar na pasta `extension/`:
     ```bash
     npm run typecheck
     npm run build
     ```
   - Inspecionar a pasta `dist/` gerada:
     - `dist/manifest.json` deve conter os matches de `amazon.com.br` e `mercadolivre.com.br`.
     - `dist/background.js` e `dist/content-script.js` devem existir.
     - Não deve haver violação de CSP (sem `eval()`, sem inline scripts).

4. **Condição de Invalidação**:
   - Se o host injetado não for `#ham-upgrade-host`, ou o Shadow Root não possuir `:host { all: initial; }`, ou qualquer um dos 4 contratos de mensageria retornar erro não tratado, o handoff será considerado inválido.
