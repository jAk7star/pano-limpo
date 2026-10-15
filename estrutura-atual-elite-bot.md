# Estrutura Atual — Elite Bot V1
> Gerado para análise de gaps contra a [`000-matriz-agents.md`](000-matriz-agents.md)

---

## 1. Visão geral do repositório

```text
elite-bot/
├── database/
│   └── migrations/
│       ├── 001_initial_schema.sql   ✅ schema completo
│       └── 002_security.sql         ✅ roles + RLS
├── postgrest/
│   └── postgrest.conf               ✅ configuração PostgREST
├── worker/
│   └── src/
│       ├── index.ts                 ✅ scheduler (node-cron)
│       ├── database/
│       │   └── client.ts            ✅ pool PostgreSQL
│       ├── agents/
│       │   ├── product-agent.ts     ✅ AG-001
│       │   ├── price-agent.ts       ✅ AG-002
│       │   ├── matching-agent.ts    ✅ AG-003
│       │   ├── deal-agent.ts        ✅ AG-004
│       │   ├── alert-agent.ts       ✅ AG-005
│       │   └── affiliate-agent.ts   ✅ AG-006
│       └── jobs/
│           ├── job-ingest-prices.ts    ✅ JOB-001 (stub — sem connectors)
│           ├── job-match-products.ts   ✅ JOB-002
│           ├── job-calculate-deals.ts  ✅ JOB-003
│           └── job-process-alerts.ts   ✅ JOB-004
├── Specs/
│   ├── Elite Bot-Guia do Homem Barato.md      ✅ spec fundamental
│   ├── Elite-Bot-Backend-Specification.md     ✅ spec backend
│   ├── Elite-Bot-Frontend-Specification.md    ✅ spec frontend
│   ├── Elite-Bot-API-Specification.md         ✅ spec API
│   └── Elite-Bot-Postman-Specification.md     ✅ spec Postman
├── docker-compose.yml               ✅ ambiente local completo
├── .env.example                     ✅
├── fase-3-store-connector-plan.md   ✅ plano ativo (Fase 3)
└── README.md                        ✅
```

---

## 2. Banco de dados — o que existe

### Tabelas implementadas

| Tabela               | Status | Observação                              |
| -------------------- | ------ | --------------------------------------- |
| `categories`         | ✅      | seed com Perfumes, Skincare, Roupas     |
| `brands`             | ✅      |                                         |
| `products`           | ✅      | gender, size, category, brand           |
| `product_identifiers`| ✅      | EAN, GTIN, SKU, MPN, brand_sku          |
| `stores`             | ✅      | affiliate_network, affiliate_base_url   |
| `offers`             | ✅      | price, shipping, affiliate_url, status  |
| `price_history`      | ✅      | histórico de preços por oferta          |
| `product_matches`    | ✅      | match_type, confidence, verified        |
| `deal_scores`        | ✅      | score 0–100, classification, avg, min   |
| `users`              | ✅      | sem autenticação própria ainda          |
| `alerts`             | ✅      | target_price, last_triggered_at         |
| `affiliate_clicks`   | ✅      | source, campaign, user opcional         |

### Views implementadas

| View                    | Status | Propósito                                   |
| ----------------------- | ------ | ------------------------------------------- |
| `best_product_offers`   | ✅      | melhor oferta por produto com deal score    |
| `product_price_history` | ✅      | histórico completo com loja                 |
| `product_deal_summary`  | ✅      | resumo: melhor preço, média, mínimo, score  |

### Segurança (migration 002)

| Item                     | Status |
| ------------------------ | ------ |
| Role `web_anon`          | ✅      |
| Role `authenticated`     | ✅      |
| Role `authenticator`     | ✅      |
| RLS em `users`           | ✅      |
| RLS em `alerts`          | ✅      |
| RLS em `affiliate_clicks`| ✅      |
| `auth.uid()` via JWT     | ✅      |

---

## 3. Worker — o que existe

### Agents de domínio (módulos TypeScript)

| Agent                                                         | ID     | Status | Limitações conhecidas                        |
| ------------------------------------------------------------- | ------ | ------ | -------------------------------------------- |
| [`product-agent.ts`](worker/src/agents/product-agent.ts)     | AG-001 | ✅      | Semantic match (`TODO AG-003`) não implementado |
| [`price-agent.ts`](worker/src/agents/price-agent.ts)         | AG-002 | ✅      | Lógica de update + histórico completa        |
| [`matching-agent.ts`](worker/src/agents/matching-agent.ts)   | AG-003 | ✅      | Salva e busca matches; sem lógica semântica  |
| [`deal-agent.ts`](worker/src/agents/deal-agent.ts)           | AG-004 | ✅      | Classificação e score implementados          |
| [`alert-agent.ts`](worker/src/agents/alert-agent.ts)         | AG-005 | ✅      | `TODO`: integração com notificações reais    |
| [`affiliate-agent.ts`](worker/src/agents/affiliate-agent.ts) | AG-006 | ✅      | Registra clique e retorna URL afiliada       |

### Jobs agendados (node-cron)

| Job                                                                 | ID      | Schedule       | Status | Limitação                              |
| ------------------------------------------------------------------- | ------- | -------------- | ------ | -------------------------------------- |
| [`job-ingest-prices.ts`](worker/src/jobs/job-ingest-prices.ts)     | JOB-001 | a cada 30 min  | ⚠️ stub | **Sem store connectors reais** (TODO)  |
| [`job-match-products.ts`](worker/src/jobs/job-match-products.ts)   | JOB-002 | a cada hora    | ✅      |                                        |
| [`job-calculate-deals.ts`](worker/src/jobs/job-calculate-deals.ts) | JOB-003 | a cada hora    | ✅      |                                        |
| [`job-process-alerts.ts`](worker/src/jobs/job-process-alerts.ts)   | JOB-004 | a cada 15 min  | ⚠️ stub | Notificação só vai para `console.log`  |

---

## 4. Roadmap — status das fases (Atualizado em 15/10/2026)

| Fase | Descrição                                     | Status     | Observação                               |
| ---- | --------------------------------------------- | ---------- | ---------------------------------------- |
| 1    | Infraestrutura (PostgreSQL + PostgREST + Docker / Supabase CLI) | ✅ Concluída | Supabase Gateway 54321 + DB 54322 ativos |
| 2    | Core Backend (Products, Stores, Offers, Price History) | ✅ Concluída | Schema + triggers atômicos de recálculo |
| 3    | Inteligência & Ingestão (Connectors + Matching + Deals) | ✅ Concluída | Connectors no Worker + RPCs automáticas |
| 4    | Extension MV3 (Content Script Hermético, Background, Popup/SidePanel) | ✅ Concluída | React + Vite + Shadow DOM hermético (:host all initial) |
| 5    | Monetização (Affiliate Tracking, Telemetria & Redirect) | ✅ Concluída | Tabela affiliate_clicks + RPCs de atribuição |
| 6    | Retenção & Alertas (Leads, Fila de Notificações, Triggers) | ✅ Concluída | notification_queue (WARMUP_NEW_LEAD, PRICE_DROP_ALERT) |
| 7    | Acquisition & Chatbot (n8n Consumer + OpenClaw Stylist Skills) | ⏳ Em andamento | Workflows e prompts definidos em automation/ |

---

## 5. Status da Integração Híbrida (Elite Bot V1 + Homem Acima da Média)

| Módulo                                                         | Status     | Validação                                     |
| -------------------------------------------------------------- | ---------- | --------------------------------------------- |
| Content Script Shadow DOM (`#ham-upgrade-host`)                | ✅ Concluído | Testado ao vivo na Amazon e Mercado Livre     |
| Extrator DOM Anti-Falso-Positivo (ASIN/MLB + Preços)          | ✅ Concluído | Validado via Chrome DevTools MCP              |
| RPC `upsert_discovered_product` (Supabase 54321)               | ✅ Concluído | Testada com 200 OK e categorização automática |
| RPC `register_lead_and_alert` (Supabase 54321)                 | ✅ Concluído | Lead criado e evento na notification_queue    |
| Trigger PostgreSQL `trg_on_price_history_insert`              | ✅ Concluído | Queda de preço gera PRICE_DROP_ALERT          |
| Suíte de Testes E2E (`tests/run_all.ts`)                      | ✅ Concluído | 44/44 testes passando (0 falhas)              |

---

## 6. Gaps identificados & Próximos Passos

### 🟡 Em Andamento / Próximos Passos
| # | Item | Status | Impacto |
| - | ---- | ------ | ------- |
| 1 | Subir o container n8n e testar o workflow `n8n_queue_workflow.json` consumindo a `notification_queue` via `FOR UPDATE SKIP LOCKED` | ⏳ Próximo | Disparo real de mensagens de aquecimento e alertas de preço no WhatsApp |
| 2 | Configuração de credenciais do provider WhatsApp (Z-API / Baileys / Evolution) | ⏳ Próximo | Entrega final ao usuário final |

### 🟢 Baixa prioridade / melhorias futuras

| # | Gap                                                    | Observação                               |
| - | ------------------------------------------------------ | ---------------------------------------- |
| 8 | `JOB-001` sem retry/backoff em falhas de scraping      | Tolerância a falha simples existe        |
| 9 | `deal_scores` cresce indefinidamente (sem limpeza)     | Sem job de manutenção/purge              |
| 10| Sem mecanismo de descoberta de novos produtos (crawler)| Fora do escopo da V1 por decisão do PO   |
| 11| Postman collection referenciada no README mas ausente  | Pasta `postman/` não existe no repo      |

---

## 7. Arquivos ausentes (declarados mas não criados)

| Referência                                | Onde é citado              | Status   |
| ----------------------------------------- | -------------------------- | -------- |
| `postman/Elite-Bot.postman_collection.json` | README.md, Spec Postman  | ❌ Ausente |
| `postman/Elite-Bot.postman_environment.json`| README.md, Spec Postman  | ❌ Ausente |
| `worker/src/stores/` (qualquer arquivo)   | JOB-001 TODO, Fase 3 plan  | ❌ Ausente |

---

## 8. Mapeamento contra a Matriz de Agentes

| Artefato esperado (matriz)   | Existe?    | Localização atual                                |
| ----------------------------- | ---------- | ------------------------------------------------ |
| `vision.md`                  | ⚠️ Parcial | Incorporado na Spec Fundamental                  |
| `feature specs`              | ✅          | `Specs/` com 5 documentos                        |
| `acceptance criteria`        | ⚠️ Parcial | Dentro das specs, não separado                   |
| `roadmap`                    | ✅          | `README.md` (Roadmap V1)                         |
| `decision log`               | ❌          | Não existe arquivo dedicado                      |
| `architecture.md`            | ⚠️ Parcial | Dentro da Spec Fundamental                       |
| `architecture decision records` | ❌       | Não existe                                       |
| `dependency map`             | ❌          | Não existe                                       |
| `security architecture`      | ⚠️ Parcial | `002_security.sql` tem a implementação           |
| `business-rules.md`          | ❌          | Regras estão embutidas no código (`deal-agent.ts`)|
| `domain models`              | ⚠️ Parcial | Definidos no schema SQL                          |
| `scoring rules`              | ⚠️ Parcial | Implementadas no `deal-agent.ts`, não documentadas separadamente |
| `test cases`                 | ❌          | Nenhum teste automatizado existe                 |
| `test reports`               | ❌          | Nenhum                                           |
| `regression checklist`       | ❌          | Nenhum                                           |
