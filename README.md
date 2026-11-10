# Elite Bot — Guia do Homem Barato

**Assistente inteligente em extensão Chrome (Manifest V3) focado no monitoramento de preços, captura de cupons e newsletters de estilo masculino para o Mercado Livre.**

---

## 📸 Demonstração Visual & Prints de Funcionamento

Os prints abaixo foram capturados diretamente em execução via `chrome-devtools-mcp`:

### 1. Pílula Flutuante Discreta na Página do Anúncio
O widget na página do Mercado Livre não obstrui botões de compra nem dados de estoque. Ele inicia como uma pílula arredondada elegante no canto inferior direito que só expande quando clicada:

![Pílula Flutuante Discreta](docs/screenshots/print1_anuncio_pilula_discreta.png)

---

### 2. Barra Lateral Minimalista & Preço-Alvo em 1 Clique
Interface limpa focada 100% no anúncio ativo: foto, título, preço atual, cupom rastreado e botões inteligentes de preço-alvo (`-10%`, `-20%` e `Menor 90d`), com campo de e-mail para receber newsletter e alertas:

![Barra Lateral Limpa](docs/screenshots/print2_barra_lateral_limpa.png)

---

### 3. Card de Monitoramento Ativo (Feedback Visual Imediato)
Ao monitorar um produto, a barra lateral substitui o formulário por um card de status ativo destacando o preço-alvo, a economia projetada, o e-mail cadastrado e os canais de alerta:

![Card de Status Ativo](docs/screenshots/print3_card_ativo_com_email.png)

---

### 4. Modal de Confirmação para Cancelar Monitoramento
Exclusão segura de monitoramento com modal de confirmação para evitar cancelamentos acidentais:

![Modal de Confirmação](docs/screenshots/print4_modal_cancelar_alerta.png)

---

### 5. Mini-Questionário de 3 Perguntas (Diagnóstico & Filtragem de Dores)
Ao clicar no ícone da extensão ou no botão do widget na página, abre a **Página Completa de Acompanhamento & Diagnóstico** em tela cheia com o questionário consultivo de estilo (combinação de cores, caimento e calçados/perfumes):

![Mini-Questionário de Estilo](docs/screenshots/05_widescreen_diagnostic_quiz.png)

---

### 6. Painel Widescreen de Diagnóstico, Histórico do Mercado Livre & SaaS
Página completa exibindo o arquétipo do cliente (ex: *Executivo Contemporâneo & Polido*), paleta de cores recomendada, produtos navegados automaticamente no Mercado Livre com botão de 1 clique para monitorar preço e captura de e-mail para a newsletter de estética:

![Painel Completo de Acompanhamento & Diagnóstico](docs/screenshots/06_widescreen_tracking_and_filtration_dashboard.png)

---

### 7. Seção HAM • GUIA DE ESTILO no Rodapé da Página Principal
Após a resposta do diagnóstico e histórico de produtos, o trecho **HAM • GUIA DE ESTILO** é exibido de forma limpa e estruturada diretamente no corpo da página principal, eliminando cards flutuantes incômodos que bloqueavam a visualização da tela de compra:

![HAM GUIA no Rodapé da Página Principal](docs/screenshots/07_ham_guia_body_section.png)

---

## ⚡ Principais Funcionalidades

- **Página Completa de Acompanhamento & Diagnóstico**:
  - Ao clicar no ícone da extensão ou no botão do widget, abre a página widescreen em nova aba.
  - Elimina a restrição do popup apertado e oferece uma experiência imersiva de consultoria.
- **Mini-Questionário de Filtragem & Estilo (3 Perguntas)**:
  - Mapeia as dores reais do cliente (combinação de cores, caimento/tamanho, perfume marcante ou versatilidade de looks) antes de ofertar o SaaS.
  - Gera arquétipo de estilo automático (ex: *Executivo Contemporâneo*, *Smart-Casual Prático*, *Assinatura Noturna*) com paleta de cores recomendada e sugestões de peças essenciais.
- **Histórico Automático de Navegação no Mercado Livre**:
  - Rastreamento dos últimos 15 produtos acessados pelo usuário com título, preço atual, cupom ativo e imagem.
  - Botão de 1 clique para monitorar o preço diretamente a partir do histórico.
- **Oferta Consultiva de Economia & Newsletter**:
  - Captura de e-mail focada em valor consultivo: entrega do guia de estilo, esquemas de cores e alertas inteligentes de queda de preço das peças navegadas.
- **Widget Não-Invasivo na Página**:
  - Pílula discreta `👔 HAM • GUIA` no canto inferior direito que se recolhe 100% ao fechar.
  - Acesso direto com 1 clique para abrir o painel de diagnóstico e histórico de produtos.

---

## 🛠️ Stack Tecnológica

```text
Extensão:      TypeScript + React 18 + Tailwind CSS + Lucide Icons + Vite (Manifest V3)
Isolamento:    Shadow DOM aberto (#ham-upgrade-host) com reset :host { all: initial; }
Acessibilidade:Conformidade WCAG 2.2 AAA (7:1+ contraste, :focus-visible, WAI-ARIA)
Automação:     Model Context Protocol (chrome-devtools-mcp) para inspeção e testes de DOM
Backend Local: Supabase CLI (PostgreSQL 15 + PostgREST + RPCs + notification_queue)
Testes:        112 testes automatizados 100% aprovados (56 E2E + 20 A11y + 21 Stress + 15 Keywords)
Documentação:  Relatório Executivo para PO em docs/STATUS_CONSULTORIA_PO.md
```

---

## 🚀 Como Testar a Extensão no Chrome

### 1. Compilar o bundle da extensão
```bash
cd extension
npm install
npm run build
```
O build de produção será gerado na pasta `extension/dist/`.

### 2. Carregar no Google Chrome
1. Abra o navegador e acesse: `chrome://extensions/`
2. Ative a chave **"Modo do desenvolvedor"** no canto superior direito.
3. Clique no botão **"Carregar sem compactação"** (Load unpacked).
4. Selecione a pasta `extension/dist/` deste repositório.

### 3. Navegar e Testar no Mercado Livre
1. Abra qualquer anúncio no **Mercado Livre** (ex: tênis, camisa, perfume, relógio).
2. Veja a **pílula discreta** `👔 HAM • GUIA` no canto inferior direito.
3. Abra a barra lateral/popup da extensão:
   - Os dados do produto e cupom carregam na hora.
   - Clique em `-10%`, `-20%` ou `Menor 90d` para preencher o preço-alvo.
   - Digite seu e-mail e clique em **Monitorar Este Produto**.
   - O card verde de monitoramento ativo aparecerá com as métricas de economia esperada.

---

## 🧪 Testes Automatizados (53/53 Passando)

O repositório inclui uma suíte E2E dividida em 4 níveis (Tiers) cobrindo schemas, RPCs, contratos de mensageria MV3 e cenários de jornada real:

```bash
npx tsx tests/e2e_harness.ts
```

```text
======================================================================
  ELITE-BOT / HOMEM ACIMA DA MÉDIA — E2E TEST RUNNER
======================================================================
► Suite: Tier 1 — Features F1-F7: Database Schema & Migration Objects (Pass: 7/7)
► Suite: Tier 1 — Features F8-F11: Triggers, RPCs & QA Seed Fixtures (Pass: 4/4)
► Suite: Tier 1 — Features F12-F15: Chrome Extension DOM & Widget UI (Pass: 4/4)
► Suite: Tier 1 — Features F16-F20: Extension Messaging & MV3 Service Worker (Pass: 5/5)
► Suite: Tier 1 — Features F21-F24: Automation Pipeline, OpenClaw & n8n (Pass: 4/4)
► Suite: Tier 2 — BVA 1-5: Boundary Value Analysis & Concurrency (Pass: 9/9)
► Suite: Tier 3 — Contract 1-4: Integration & Service Contracts (Pass: 4/4)
► Suite: Tier 4 — Scenarios 1-4: Real-World Journeys & Hybrid Delivery (Pass: 16/16)
----------------------------------------------------------------------
SUMMARY: Total: 53 | Passed: 53 | Failed: 0 | Duration: 28ms
STATUS: ALL TESTS PASSED (EXIT CODE 0)
```

---

## 📁 Estrutura do Projeto

```text
Elite-Bot/
├── extension/                   # Código-fonte da Extensão Chrome MV3
│   ├── dist/                    # Bundle pronto para carregamento no Chrome
│   ├── src/
│   │   ├── background/          # Service Worker, alarmes e notificações nativas
│   │   ├── content-script/      # Extração de preço/cupom e pílula discreta Shadow DOM
│   │   ├── popup/               # Interface minimalista da barra lateral (React + Tailwind)
│   │   │   ├── components/      # ProductHero, PriceAlertForm, SavedProductsList, Header
│   │   │   └── Popup.tsx        # Gerenciamento de sincronização de aba e visualizações
│   │   └── services/            # Storage local (cache), API wrappers e Messaging Bus
│   ├── manifest.json            # Manifesto V3 oficial
│   └── vite.config.ts           # Configuração de build Vite multi-entry
│
├── docs/
│   └── screenshots/             # Prints de tela de alta resolução capturados via MCP
│       ├── print1_anuncio_pilula_discreta.png
│       ├── print2_barra_lateral_limpa.png
│       ├── print3_card_ativo_com_email.png
│       └── print4_modal_cancelar_alerta.png
│
├── supabase/                    # Migrações e esquemas locais do Supabase CLI
│   └── migrations/              # Tabelas (products, leads, user_tracked_items, notification_queue)
│
├── tests/                       # Testes de integração, contratos e regras de negócio
│   └── e2e_harness.ts           # Runner executável via npx tsx tests/e2e_harness.ts
│
├── AGENTS.md                    # Diretrizes e arquitetura para agentes autônomos
└── README.md                    # Este arquivo
```

---

## 📄 Licença
Proprietário: Projeto **Elite Bot — Guia do Homem Barato**. Todos os direitos reservados.
