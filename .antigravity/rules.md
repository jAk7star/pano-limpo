# 🦅 SYSTEM CONTEXT & ARCHITECTURE: "Homem Acima da Média" (MV3 + Supabase + n8n + OpenClaw)

## 1. Visão do Produto e Modelo de Monetização
Ecossistema de **Mídia + Affiliate Commerce orientado a Dados de Intenção (Zero-Party Data)** voltado ao desenvolvimento pessoal masculino (Guarda-Roupa Cápsula, Calçados, Skincare, Cabelo/Barba e Perfumaria).
- **Sem Paywall/Assinatura:** A extensão Chrome é 100% gratuita.
- **Tese Central:** O usuário não deixa de comprar apenas por preço; ele trava por **insegurança técnica** (caimento, combinação de cores, ordem de uso de cosméticos).
- **Fluxo de Conversão:**
  1. **Captura & Crowdsourced Scraping (Extensão Chrome):** Lê preços na Amazon/Mercado Livre, exibe histórico de 90 dias, sugere peças complementares (*Cross-Sell*) e captura o WhatsApp do usuário para alertas de queda.
  2. **Aquecimento Técnico (Blog + Newsletter):** Enquanto o preço não cai, o usuário recebe guias práticos que destroem a objeção técnica e oferecem alternativas em promoção imediata (*Downsell*) com links de afiliado.
  3. **Fechamento & Atendimento 24/7 (n8n + OpenClaw):** Dispara alertas instantâneos no WhatsApp/Telegram quando o preço bate a meta e responde dúvidas de estilo consultando o banco via Skills.

---

## 2. Regras Estritas para o Agente de Código (Antigravity Guardrails)
1. **Stack da Extensão:** Vanilla JavaScript (ES Modules), Manifest V3 estrito, zero dependências externas ou bundlers obrigatórios na v1.
2. **Isolamento de UI no DOM:** Todo componente injetado em sites de terceiros (`amazon.com.br`, `mercadolivre.com.br`) **DEVE** usar `attachShadow({ mode: 'open' })` com `:host { all: initial; }`.
3. **Design System & Acessibilidade (WCAG AA):**
   - Paleta Sóbria Masculina: Fundo base `#09090B`, Superfície `#121214`, Card `#18181B`, Bordas `#27272A`, Texto Principal `#F4F4F5`, Texto Secundário `#A1A1AA`, Destaque Primário `#D97706` (Hover `#B45309`), Sucesso `#10B981`.
   - Tipografia nativa (`system-ui`), áreas clicáveis mínimas de `34px` e navegação limpa sem scripts inline no HTML (respeitando o CSP do MV3).
4. **Segurança e Backend Local:**
   - Endpoint local do Supabase CLI (Docker): `http://127.0.0.1:54321`.
   - **PROIBIDO** usar `service_role` na extensão. Use exclusivamente a `SUPABASE_ANON_KEY` chamando PostgREST e funções RPC (`SECURITY DEFINER`).
   - A parametrização de tags de afiliados acontece **no servidor** (dentro da RPC do PostgreSQL), nunca exposta de forma editável no client.

---

## 3. Topologia de Diretórios do Monorepo
```text
📦 root-project/
 ┣ 📂 .antigravity/
 ┃ ┗ 📜 rules.md                        # Este documento de contexto
 ┣ 📂 supabase/
 ┃ ┣ 📂 migrations/
 ┃ ┃ ┣ 📜 01_init_men_upgrade_schema.sql # Tabelas base, ENUMs e RLS
 ┃ ┃ ┗ 📜 02_backend_automation.sql      # Leads, Fila, Cliques, RPCs e Triggers
 ┃ ┗ 📜 seed.sql                         # Catálogo inicial essencial + Combinações
 ┣ 📂 extension/
 ┃ ┣ 📂 src/
 ┃ ┃ ┣ 📂 background/
 ┃ ┃ ┃ ┗ 📜 service_worker.js            # Orquestrador REST/RPC com Supabase Local
 ┃ ┃ ┣ 📂 content/
 ┃ ┃ ┃ ┗ 📜 dom_injector.js              # Extrator DOM + Widget Shadow DOM
 ┃ ┃ ┗ 📂 ui/
 ┃ ┃   ┣ 📜 sidepanel.html               # Interface do Checklist Essencial
 ┃ ┃   ┗ 📜 sidepanel.js                 # Lógica de estado, filtros e progresso
 ┃ ┗ 📜 manifest.json                    # Configuração MV3
 ┗ 📂 automation/
   ┣ 📜 n8n_queue_workflow.json          # Consumidor da notification_queue (30s)
   ┣ 📜 openclaw_soul.md                 # System Prompt do Consultor no WhatsApp
   ┗ 📜 supabase_stylist_skill.js        # Tools do OpenClaw para consultar o Postgres
```

---

## 4. Contrato do Banco de Dados (Supabase CLI - Porta 54321 / DB 54322)

### 4.1. ENUM e Tabelas Principais

* **`upgrade_pillar` (ENUM):** `'wardrobe_basics'`, `'footwear_accessories'`, `'skincare_routine'`, `'hair_beard_grooming'`, `'fragrance'`.
* **`public.products`:**
  - `id` (UUID, PK), `marketplace` (`'amazon'`, `'mercadolivre'`), `external_id` (ASIN/MLB), `title` (TEXT), `pillar` (`upgrade_pillar`), `is_essential_checklist` (BOOL), `current_price` (NUMERIC), `lowest_price_90d` (NUMERIC), `clean_url` (TEXT), `affiliate_url` (TEXT), `blog_article_url` (TEXT), `replenish_cycle_days` (INT).
* **`public.style_combinations` (Cross-Sell):**
  - `main_product_id` (UUID, FK), `complement_product_id` (UUID, FK), `stylist_tip` (TEXT).
* **`public.price_history`:**
  - `id` (BIGINT), `product_id` (UUID, FK), `price_cash` (NUMERIC), `recorded_at` (TIMESTAMPTZ).
  - *Trigger associada:* `trg_on_price_history_insert` -> Executa `fn_process_new_price()`, que atualiza `products.current_price`, recalcula `lowest_price_90d` e insere alertas atingidos em `notification_queue`.
* **`public.leads`:**
  - `id` (UUID, PK), `whatsapp` (VARCHAR, UNIQUE), `email` (VARCHAR), `focus_pillar` (`upgrade_pillar`).
* **`public.user_tracked_items`:**
  - `id` (UUID, PK), `lead_id` (UUID, FK), `product_id` (UUID, FK), `target_price` (NUMERIC), `funnel_status` (`'researching'`, `'warmed_by_blog'`, `'clicked_affiliate'`), `notified_at` (TIMESTAMPTZ).
* **`public.notification_queue`:**
  - `id` (UUID, PK), `event_type` (`'WARMUP_NEW_LEAD'` | `'PRICE_DROP_ALERT'`), `lead_id` (UUID), `product_id` (UUID), `payload` (JSONB), `processed` (BOOL).
* **`public.affiliate_clicks`:**
  - `id` (BIGINT), `lead_id` (UUID), `product_id` (UUID), `source` (VARCHAR), `clicked_at` (TIMESTAMPTZ).

### 4.2. Contratos das RPCs (Chamadas pelo `service_worker.js`)

1. **`POST /rest/v1/rpc/upsert_discovered_product`**
   - **Input:** `{ p_marketplace, p_external_id, p_title, p_detected_price, p_clean_url }`
   - **Comportamento:** Busca o produto. Se não existir, infere o `upgrade_pillar` via Regex no título, gera o `affiliate_url` e o `blog_article_url` padrão, insere em `products` e `price_history`. Se já existir e o preço mudou, insere em `price_history` (disparando a trigger).
   - **Output:** `{ found: true, product: {...}, combinations: [{ stylist_tip, complement: {...} }] }`

2. **`POST /rest/v1/rpc/register_lead_and_alert`**
   - **Input:** `{ p_product_id, p_target_price, p_whatsapp, p_email }`
   - **Comportamento:** Faz UPSERT em `leads`, cria o vínculo em `user_tracked_items` com status `'researching'` e enfileira um evento `'WARMUP_NEW_LEAD'` em `notification_queue`.
   - **Output:** `{ success: true, lead_id: "uuid" }`

---

## 5. Contratos de Mensageria da Extensão (`chrome.runtime.sendMessage`)

| Action (`message.action`) | Origem $\rightarrow$ Destino | Payload de Entrada | Resposta Esperada |
| --- | --- | --- | --- |
| `CHECK_PRODUCT` | `dom_injector.js` $\rightarrow$ `service_worker.js` | `{ marketplace, external_id, detected_price, title, clean_url }` | `{ found: boolean, product: Object, combinations: Array }` |
| `TRACK_ITEM` | `dom_injector.js` $\rightarrow$ `service_worker.js` | `{ product_id, target_price, whatsapp }` | `{ success: boolean, lead_id: string }` |
| `GET_CHECKLIST` | `sidepanel.js` $\rightarrow$ `service_worker.js` | `{}` | `{ success: boolean, items: Array<Product> }` |
| `LOG_AFFILIATE_CLICK` | `dom_injector` / `sidepanel` $\rightarrow$ `service_worker.js` | `{ product_id, source }` | `{ success: boolean }` |

---

## 6. Integração Assíncrona: n8n + OpenClaw (Docker Network)

* **Host de comunicação entre containers:** `host.docker.internal` (Postgres na porta `54322`, API Supabase na `54321`).
* **Consumidor n8n:** Executa polling a cada 30s na tabela `public.notification_queue` usando `WHERE processed = false FOR UPDATE SKIP LOCKED`.
  - Rota `WARMUP_NEW_LEAD`: Envia mensagem de boas-vindas no WhatsApp via OpenClaw com o link educativo (`blog_article_url`) para aquecer o lead indeciso.
  - Rota `PRICE_DROP_ALERT`: Dispara alerta urgente no WhatsApp privado do lead + publicação no Canal do Telegram contendo `affiliate_url` e `blog_article_url`.
* **Skills do Agente OpenClaw:**
  - `search_catalog_and_combos`: Consulta `products` + `style_combinations` para responder dúvidas de estilo no WhatsApp sempre anexando o link de afiliado e peças que combinam.
  - `register_alert_from_chat`: Chama a RPC `register_lead_and_alert` quando o usuário envia um link ou meta de preço diretamente pelo WhatsApp.

---

## 7. Roteiro de Validação e QA para o `/browser` Agent do Antigravity

Sempre que uma alteração for feita na extensão ou nas migrations, execute este protocolo de verificação:

1. Verificar se o container do Supabase está ativo em `http://127.0.0.1:54321`.
2. Abrir `https://www.mercadolivre.com.br/?mock_id=MLB98765432` no `/browser`.
3. Confirmar a injeção do elemento `#ham-upgrade-host` com `shadowRoot` aberto.
4. Verificar se o card exibe o preço mínimo de 90 dias (`R$ 269,00`), o link para o artigo do blog e os 2 cards de combinação (Calça Jeans Escura Slim e Camiseta Preta Tech Modal).
5. Preencher o input `#userWhatsapp` com `96999999999`, clicar em `#btnTrack` e confirmar status `200 OK` na chamada para `/rest/v1/rpc/register_lead_and_alert` e criação do evento `WARMUP_NEW_LEAD` na tabela `notification_queue`.
