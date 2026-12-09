# Pano Limpo

**Extensão Chrome (Manifest V3) para comprar moda masculina no Mercado Livre pelo que a peça realmente vale: auditoria de etiqueta e tecido na página, reputação do vendedor, cupom testado e menor preço real dos últimos 90 dias.**

---

## O problema que ninguém vê na foto do anúncio

Você abre um anúncio de *"Camisa de Linho Masculina — 35% OFF"* no Mercado Livre. A foto está bem iluminada, o preço riscado parece vantajoso e o botão **Comprar agora** fica logo abaixo. Só três rolagens para baixo, escondido na tabela técnica, aparece o dado que muda a compra: **Composição: 100% Poliéster**. E o desconto de 35% veio de um preço inflado na véspera.

Extensões comuns de cupom e cashback ignoram isso. Elas jogam modais pesados em cima da galeria de fotos, mostram preços velhos de outras lojas ou empurram códigos expirados.

O **Pano Limpo** nasce para entregar **mais do que um rastreador de preço comum**. Você instala esperando um alerta silencioso para quando a peça baixar de valor. Na primeira página aberta, recebe um raio-X objetivo da etiqueta, bloqueio contra falso linho e couro sintético, verificação da medalha do vendedor, teste automático de cupons e notificações que só disparam quando o anúncio tem estoque confirmado na API oficial do Mercado Livre.

---

## Por que manter o Pano Limpo instalado

| Problema comum no Mercado Livre | O que o Pano Limpo entrega na prática |
| :--- | :--- |
| **Poliéster vendido como linho ou algodão** | O motor `Salva-Compras` lê as especificações reais do DOM antes do checkout e sinaliza fibras sintéticas ou couro PU. |
| **Popups cobrindo o botão de compra** | Começa como uma pílula discreta isolada em Shadow DOM (`#ham-upgrade-host`) no canto inferior direito e recolhe 100% ao fechar. |
| **Desconto artificial ("metade do dobro")** | Compara o valor atual com a mínima de 90 dias e define metas em 1 clique (`-10%`, `-20%`, `Menor 90d`) sem exigir criação de conta. |
| **Dados trocados ao alternar entre abas** | Sincronização **Tab-First**: extrai título, preço, cupom e ID `MLB` direto da aba ativa, sem misturar cache de produtos anteriores. |
| **E-mail de alerta com anúncio pausado** | Dupla validação na API do Mercado Livre (antes do envio no backend e no redirecionador `/r` com *auto-healing* e descadastro LGPD em 1 clique). |

---

## Tour visual das funcionalidades em execução

Todas as capturas abaixo foram geradas diretamente a partir dos bundles compilados da extensão (`extension/dist/`), do painel operacional (`studio/pano-limpo-ops-mcp/`) e dos templates de e-mail em produção no Supabase.

### 1. Auditoria de etiqueta e widget hermético na página do anúncio
Quando um anúncio anuncia *"Linho"* no título mas declara `100% Poliéster` na ficha técnica, o widget in-page aciona o alerta de compra e exibe o menor preço de 90 dias e o cupom detectado sem obstruir o botão **Comprar agora**:

![Auditoria de etiqueta e pílula expansível na página do Mercado Livre](docs/screenshots/01_inpage_pill_and_fabric_audit.png)

### 2. Barra lateral (SidePanel) ao vivo no Mercado Livre com metas em 1 clique
Ao abrir um anúncio real no Mercado Livre, a extensão sincroniza título, preço e cupom (`20% OFF Pix`) em tempo real e oferece atalhos de preço-alvo (`-10%`, `-20%`, `Menor 90d`) sem exigir cadastro:

![SidePanel Pano Limpo em uso real no Mercado Livre](docs/screenshots/02_sidepanel_real_ml.jpg)

#### Monitoramento salvo, Acervo Seed e buscas refinadas (capturas reais)
| Base Monitorada & Salvos | Acervo Seed & Critério Têxtil | Peças Complementares & Categorias |
| :---: | :---: | :---: |
| ![Aba Salvos com monitoramento ativo](docs/screenshots/06_salvos_monitoramento_real.png) | ![Acervo Seed e Critério Têxtil](docs/screenshots/07_acervo_seed_criterio_textil.png) | ![Peças Complementares e Categorias no ML](docs/screenshots/08_termos_e_pecas_complementares.png) |

### 3. Sistema visual Pano Limpo anti-slop (Landing Claro + SidePanel Escuro e Claro)
A landing page compilada (`docs/index.html`, padrão Claro `#F8F8F7`) e o SidePanel oficial (`extension/dist/index.html`, Escuro `#111214` e Claro `#F8F8F7`) compartilham o mesmo Selo Geométrico Editorial, superfícies sólidas com divisórias retas de `1px`, alternância sincronizada Claro/Escuro, tipografia `Geist` + `Geist Mono` (`tabular-nums`) e cores reservadas para sinal semântico:

![Sistema visual anti-slop Pano Limpo unificado na landing page e extensão em tema escuro e claro](docs/screenshots/03_anti_slop_ui_dark_light.png)

### 4. E-mails transacionais e edição semanal sem ruído visual
Os disparos de `send-price-alert`, `send-newsletter` e as confirmações de opt-out/pausa em `/r` abandonaram os cards aninhados e passaram a entregar leitura direta em Claro/Escuro automático (`prefers-color-scheme`), grade `1px` comparando **Preço agora**, **Sua meta** e **Antes**, e descadastro LGPD em 1 clique:

![Comparativo antes e depois dos templates de e-mail do Pano Limpo](docs/screenshots/04_emails_and_newsletter_pano_limpo.png)

### 5. Painel operacional Pano Limpo Ops (MCP App conectado ao Supabase)
Para operar o catálogo sem vazar dados pessoais, o repositório inclui um servidor MCP App isolado (`studio/pano-limpo-ops-mcp/`) autenticado por hash SHA-256 no schema `fortunato`. Ele exibe KPIs reais (`products`, `coupons`, `price_alerts`, `newsletter_subscribers` e cliques), mascara e-mails por padrão conforme a LGPD e permite pausar itens, validar cupons e ajustar status de alertas direto no painel lateral do IDE:

![Painel operacional Pano Limpo Ops conectado ao Supabase](docs/screenshots/05_pano_limpo_ops_dashboard.png)

---

## Arquitetura em 5 camadas

```text
1. Content Script & Shadow DOM    extension/src/content-script/index.ts, couponTester.ts
2. Barramento Tab-First & Storage extension/src/services/messaging.ts, storage.ts, productUrl.ts, tracking.ts
3. Background Service Worker MV3  extension/src/background/index.ts
4. SidePanel, Labs & MCP App      extension/src/popup/, studio/pano-limpo-ops-mcp/ (0 bytes no bundle dist/)
5. Supabase Cloud (sa-east-1)     supabase/migrations/, supabase/functions/{check-price-alerts,send-price-alert,send-newsletter,r}
```

- **Extensão:** TypeScript + React 18 + Tailwind CSS + Vite (Manifest V3) com isolamento `#ham-upgrade-host` (`:host { all: initial; }`).
- **Backend & Automação:** PostgreSQL 17 no Supabase (schema `fortunato` com RLS), `pg_cron` para monitoramento e envio semanal, e Edge Functions em Deno integradas à API oficial do Mercado Livre e Resend.
- **Privacidade:** telemetria de funil (`tracking.ts`) sem PII usando UUID local e SHA-256; mascaramento automático no painel operacional e descadastro LGPD em 1 clique.

---

## Como testar no Chrome (60 segundos)

### 1. Compilar a extensão
```bash
npm --prefix extension install
npm --prefix extension run build
```
O bundle final será gerado em `extension/dist/`.

### 2. Carregar no navegador
1. Acesse `chrome://extensions/` e ative o **Modo do desenvolvedor**.
2. Clique em **Carregar sem compactação** e selecione a pasta `extension/dist/`.
3. Abra qualquer página de produto de moda masculina ou perfumaria no **Mercado Livre** para ver a pílula no canto inferior direito e sincronizar o SidePanel.

---

## Testes automatizados

A suíte E2E cobre contratos de banco, RPCs, mensageria MV3, limites de preço, concorrência, integridade estática de HTML/UTF-8 e ícones do manifesto:

```bash
npx tsx tests/e2e_harness.ts
```

Resultado validado no estado atual do repositório:

```text
SUMMARY: Total: 64 | Passed: 64 | Failed: 0
STATUS: ALL TESTS PASSED (EXIT CODE 0)
```

Para validar também o servidor MCP App operacional (`Pano Limpo Ops`) em modo integrado:

```bash
npm --prefix studio/pano-limpo-ops-mcp run build
npm --prefix studio/pano-limpo-ops-mcp test
```

---

## Estrutura do projeto

```text
Elite-Bot/
├── extension/                   # Extensão Chrome MV3 (content-script, background, popup/sidepanel)
├── studio/pano-limpo-ops-mcp/   # MCP App operacional anti-slop (isolado do bundle da extensão)
├── supabase/
│   ├── functions/               # Edge Functions: check-price-alerts, send-price-alert, send-newsletter, r
│   └── migrations/              # Migrações SQL do schema fortunato, RLS, pg_cron e RPCs
├── docs/
│   └── screenshots/             # Capturas reais em alta resolução usadas neste README
├── tests/                       # Suíte E2E (e2e_harness.ts), stress e testes unitários
└── README.md
```

---

## Licença

Projeto proprietário **Pano Limpo (Elite-Bot)**. Todos os direitos reservados.
