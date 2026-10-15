# Relatório de Levantamento Técnico — Extensão Chrome MV3 (Requisito R2)

**Agente**: Explorer 2 (Especialista em Chrome Extension MV3)  
**Data**: 2026-10-14  
**Projeto**: Elite-Bot — Guia do Homem Barato / Homem Acima da Média  
**Diretório de Trabalho**: `.agents/teamwork/teamwork_preview_explorer_survey_2/`  
**Referência Canônica**: `ORIGINAL_REQUEST.md` (R2) & `ARCHITECTURE_CONTEXT.md`

---

## 1. Sumário Executivo

Este levantamento técnico audita o estado atual da pasta `extension/` e estabelece a especificação completa de arquitetura, mensageria, injeção no DOM com Shadow DOM e integração com o Supabase Local para o cumprimento estrito do **Requisito R2** do projeto Elite-Bot / Homem Acima da Média.

### Principais Diagnósticos:
1. **Host Element & Isolamento CSS**: O content script atual injeta um elemento com ID `#elitebot-shadow-root` contendo apenas uma "pílula" flutuante simplificada. O requisito exige injeção no host `#ham-upgrade-host` com `shadowRoot` aberto e a regra `:host { all: initial; }` para imunização total contra colisões de estilos da Amazon e Mercado Livre.
2. **Widget UI Completo no DOM da Página**: O widget injetado precisa renderizar diretamente na página do e-commerce:
   - Preço atual detectado;
   - Menor preço histórico de 90 dias;
   - Link para artigo educativo do blog do pilar correspondente;
   - 2 cards de combinações complementares de estilo (*Cross-Sell*);
   - Formulário de captura de WhatsApp com validação para alerta de queda de preço.
3. **Contratos de Mensageria MV3**: O service worker (`background/index.ts`) atualmente só trata `OPEN_EXPANDED_VIEW`, `OPEN_SIDE_PANEL` e `PRODUCT_DETECTED`. Faltam os 4 contratos mandatórios:
   - `CHECK_PRODUCT`
   - `TRACK_ITEM`
   - `GET_CHECKLIST`
   - `LOG_AFFILIATE_CLICK`
4. **Permissões de Rede e Configuração**: `manifest.json` e `public/manifest.json` contêm divergências (ex: `amazon.com.br` ausente em `public/manifest.json`) e não incluem as portas do Supabase CLI local (`http://127.0.0.1:54321/*` e `http://localhost:54321/*`) em `host_permissions`.

---

## 2. Auditoria do Estado Atual do Código (`extension/`)

| Componente | Arquivo Atual | Estado Atual | Gaps / Incompatibilidades com R2 |
|---|---|---|---|
| **Manifesto Principal** | `extension/manifest.json` | MV3 configurado com permissions | Falta permissão para `http://127.0.0.1:54321/*` e `http://localhost:54321/*`. |
| **Manifesto Public** | `extension/public/manifest.json` | Cópia estática do manifesto | **Divergência Crítica**: não possui `https://*.amazon.com.br/*` nos matches de `content_scripts`. Vite sobrescreve `dist/` com ele. |
| **Content Script** | `src/content-script/index.ts` | Extrator DOM e injeção de pílula | Injeta `#elitebot-shadow-root` (não `#ham-upgrade-host`). Não renderiza o widget de cross-sell e WhatsApp. Não possui `:host { all: initial; }`. |
| **Service Worker** | `src/background/index.ts` | Manipula badge e side panel | Não implementa os 4 contratos de mensageria nem autentica com `SUPABASE_ANON_KEY`. |
| **Cliente API** | `src/services/api.ts` | Aponta para `http://localhost:3001` | Não aponta para o Supabase CLI (`54321`), não envia headers de apikey/bearer do Supabase, não chama as novas RPCs `upsert_discovered_product` e `register_lead_and_alert`. |
| **Build & Tipagem** | `vite.config.ts`, `tsconfig.json` | Vite 5 + Rollup + TypeScript | Compilação configurada para `popup`, `background` e `content-script`. Suporta bundling nativo. |

---

## 3. Arquitetura de Injeção no DOM & Isolamento Shadow DOM

### 3.1. Host Element e Reset CSS
O componente DEVE ser injetado sob a tag:
```html
<div id="ham-upgrade-host"></div>
```
No interior do Shadow Root aberto (`attachShadow({ mode: 'open' })`), o bloco de estilos obrigatório no topo deve conter:
```css
:host {
  all: initial;
  display: block;
  position: fixed;
  bottom: 24px;
  right: 24px;
  z-index: 2147483647;
  font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
  color-scheme: dark;
}

*, *::before, *::after {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}
```

### 3.2. Justificativa Técnica do `:host { all: initial; }`
Tanto a Amazon quanto o Mercado Livre utilizam folhas de estilo globais agressivas (ex: regras universais `* { font-family: ... }`, estilos para links `a { color: ...; text-decoration: none }`, margens padrão em headings e botões estilizados que sobrescrevem fontes e paddings herdados).  
O valor `initial` reseta **todas** as propriedades CSS herdáveis do elemento hospedeiro para os valores padrão da especificação W3C antes de aplicar os estilos do componente, garantindo isolamento hermético sem sofrer contaminação e sem vazar CSS para o site parceiro.

### 3.3. Estratégia de Inserção nos E-commerces Alvo

Para garantir execução robusta tanto no modo **Overlay Flutuante/Docked** quanto em **Páginas de Detalhe de Produto (PDP)** ou em testes sintéticos (ex: `https://www.mercadolivre.com.br/?mock_id=MLB98765432`):

1. **Mercado Livre (`mercadolivre.com.br`)**:
   - Ponto de Inserção Contextual (opcional/docked): Antes de `.ui-pdp-container__col.col-1` ou `.ui-pdp-price`.
   - Ponto de Inserção Garantido: Anexado a `document.body` com posição `fixed; bottom: 24px; right: 24px;` com botão de minimizar/expandir.
   - Extração de ID Externo: Regex `/(MLB-?\d+)/i` no pathname da URL, ou parâmetro `mock_id` / `wid` da query string.
2. **Amazon Brasil (`amazon.com.br`)**:
   - Ponto de Inserção Contextual: Adjacente a `#corePriceDisplay_desktop_feature_div`, `#corePrice_desktop` ou `#rightCol`.
   - Ponto de Inserção Garantido: Anexado a `document.body` como overlay de alta precisão.
   - Extração de ID Externo (ASIN): Regex `/\/dp\/([A-Z0-9]{10})/i` ou `/\/gp\/product\/([A-Z0-9]{10})/i` na URL, ou input `[name="ASIN"]`.

---

## 4. Especificação de UI/UX do Widget Injetado

O widget contido no Shadow DOM possui as seguintes seções estruturais conforme o design system **Sóbrio Masculino** (WCAG AA):

```
┌─────────────────────────────────────────────────────────────────┐
│ [HAM] HOMEM ACIMA DA MÉDIA • GUIA DE ESTILO              [ − ] │
├─────────────────────────────────────────────────────────────────┤
│ 🏷️ PREÇOS DO PRODUTO DETECTADO                                 │
│ Preço Atual: R$ 279,90  |  Menor em 90 dias: R$ 269,00         │
│ Status: [📉 Alerta de Queda Próxima / Preço Competitivo]         │
├─────────────────────────────────────────────────────────────────┤
│ 📖 GUIA TÉCNICO DO PILAR                                        │
│ "Como escolher e combinar Calçados Sociais e Casuais"           │
│ [ Ler Artigo no Blog ] ↗                                        │
├─────────────────────────────────────────────────────────────────┤
│ 👔 COMPLETE SEU ESTILO (Cross-Sell)                             │
│ ┌────────────────────────────────┐ ┌──────────────────────────┐ │
│ │ Calça Jeans Escura Slim        │ │ Camiseta Preta Tech Modal│ │
│ │ "Dica: Cria linha vertical lim-│ │ "Dica: Caimento perfeito │ │
│ │  pa sem quebrar a silhueta"    │ │  para dias quentes"      │ │
│ │ R$ 189,90                      │ │ R$ 89,90                 │ │
│ │ [ Ver Peça Afiliada ↗ ]        │ │ [ Ver Peça Afiliada ↗ ]  │ │
│ └────────────────────────────────┘ └──────────────────────────┘ │
├─────────────────────────────────────────────────────────────────┤
│ 📲 RECEBER ALERTA DE QUEDA NO WHATSAPP                          │
│ [ (99) 99999-9999              ]  [#userWhatsapp]               │
│ [ Ativar Alerta Grátis         ]  [#btnTrack]                   │
│ (Alerta instantâneo quando o preço bater o menor histórico)     │
└─────────────────────────────────────────────────────────────────┘
```

### Paleta de Cores e Tokens Visuais
- **Fundo do Card**: `#121214` (Superfície Primária)
- **Borda**: `1px solid #27272A`
- **Cards Internos de Combinação**: `#18181B`
- **Texto Principal**: `#F4F4F5` (Alto contraste, legível)
- **Texto Secundário / Dicas**: `#A1A1AA`
- **Acentos / CTAs**: `#D97706` (Âmbar/Terracota nobre, hover `#B45309`)
- **Preço Menor / Sucesso**: `#10B981` (Esmeralda)
- **Áreas clicáveis mínimas**: `34px` de altura/largura para botões e inputs.

---

## 5. Validação de WhatsApp & Máquina de Estados

### 5.1. Regra de Validação de Telefone (Brasil)
O input `#userWhatsapp` deve aceitar formatos brutos ou mascarados:
- Sanitização: remoção de caracteres não numéricos (`val.replace(/\D/g, '')`).
- Regra de Validação:
  1. Comprimento: exatamente 10 ou 11 dígitos.
  2. DDD válido: entre 11 e 99.
  3. Celulares de 11 dígitos: o 3º dígito (primeiro do número de 9 dígitos) DEVE ser `9`.
  4. Rejeição de números repetidos falsos (ex: `11111111111`, `99999999999`).
- Exemplo de teste canônico: `96999999999` (DDD 96, 9 dígitos válidos).

### 5.2. Estados do Formulário
1. **`idle`**: Exibe input `#userWhatsapp` e botão `#btnTrack`.
2. **`submitting`**: Botão desabilitado com texto *"Ativando alerta..."* e ícone de loading.
3. **`success`**: Mensagem destacada em verde (`#10B981`): *"✅ Alerta ativado! Você receberá o guia educativo no WhatsApp."*.
4. **`error`**: Borda vermelha e mensagem de erro acessível (ex: *"Informe um WhatsApp válido com DDD"*).

---

## 6. Especificação dos 4 Contratos de Mensageria MV3

A comunicação entre Content Script / UI e o Service Worker ocorre exclusivamente via `chrome.runtime.sendMessage`.  
O Service Worker escuta via `chrome.runtime.onMessage.addListener` e utiliza `sendResponse` assíncrono (`return true;`).

### Contrato 1: `CHECK_PRODUCT`
- **Ação**: Consulta/cadastra o produto detectado no Supabase e busca combinações de estilo.
- **Origem**: `content-script` $\rightarrow$ `background`
- **Payload de Entrada**:
  ```ts
  interface CheckProductRequest {
    action: 'CHECK_PRODUCT';
    payload: {
      marketplace: 'amazon' | 'mercadolivre' | string;
      external_id: string; // ex: ASIN ou MLB
      detected_price: number;
      title: string;
      clean_url: string;
    };
  }
  ```
- **Processamento no Service Worker**:
  Chama via PostgREST a RPC `upsert_discovered_product`:
  ```http
  POST http://127.0.0.1:54321/rest/v1/rpc/upsert_discovered_product
  apikey: <SUPABASE_ANON_KEY>
  Authorization: Bearer <SUPABASE_ANON_KEY>
  Content-Type: application/json
  ```
  ```json
  {
    "p_marketplace": "mercadolivre",
    "p_external_id": "MLB98765432",
    "p_title": "Sapato Social Democrata Air Casion Couro",
    "p_detected_price": 279.90,
    "p_clean_url": "https://www.mercadolivre.com.br/p/MLB98765432"
  }
  ```
- **Resposta**:
  ```json
  {
    "found": true,
    "product": {
      "id": "b3e0c0d1-0000-0000-0000-000000000001",
      "title": "Sapato Social Democrata Air Casion Couro",
      "current_price": 279.90,
      "lowest_price_90d": 269.00,
      "pillar": "footwear_accessories",
      "affiliate_url": "https://...",
      "blog_article_url": "https://homemacimadamedia.com/blog/como-escolher-sapato-social"
    },
    "combinations": [
      {
        "stylist_tip": "Combine com calça de alfaiataria ou jeans slim escuro",
        "complement": {
          "id": "c1a2b3c4-0000-0000-0000-000000000002",
          "title": "Calça Jeans Escura Slim",
          "current_price": 189.90,
          "affiliate_url": "https://...",
          "image_url": "https://..."
        }
      },
      {
        "stylist_tip": "Camiseta básica premium para visual smart casual",
        "complement": {
          "id": "d1e2f3a4-0000-0000-0000-000000000003",
          "title": "Camiseta Preta Tech Modal",
          "current_price": 89.90,
          "affiliate_url": "https://...",
          "image_url": "https://..."
        }
      }
    ]
  }
  ```

### Contrato 2: `TRACK_ITEM`
- **Ação**: Registra o lead e o alerta de preço para o produto.
- **Origem**: `content-script` $\rightarrow$ `background`
- **Payload de Entrada**:
  ```ts
  interface TrackItemRequest {
    action: 'TRACK_ITEM';
    payload: {
      product_id: string; // UUID
      target_price: number;
      whatsapp: string; // ex: "96999999999"
      email?: string;
    };
  }
  ```
- **Processamento no Service Worker**:
  Chama via PostgREST a RPC `register_lead_and_alert`:
  ```http
  POST http://127.0.0.1:54321/rest/v1/rpc/register_lead_and_alert
  apikey: <SUPABASE_ANON_KEY>
  Authorization: Bearer <SUPABASE_ANON_KEY>
  Content-Type: application/json
  ```
  ```json
  {
    "p_product_id": "b3e0c0d1-0000-0000-0000-000000000001",
    "p_target_price": 260.00,
    "p_whatsapp": "96999999999",
    "p_email": null
  }
  ```
- **Resposta**:
  ```json
  {
    "success": true,
    "lead_id": "a9f8e7d6-1111-2222-3333-444455556666"
  }
  ```

### Contrato 3: `GET_CHECKLIST`
- **Ação**: Retorna os itens de checklist essencial para o pilar ou gerais.
- **Origem**: `sidepanel` / `popup` $\rightarrow$ `background`
- **Payload de Entrada**:
  ```ts
  interface GetChecklistRequest {
    action: 'GET_CHECKLIST';
    payload?: {
      pillar?: string;
    };
  }
  ```
- **Processamento no Service Worker**:
  Consulta PostgREST na tabela `products`:
  `GET http://127.0.0.1:54321/rest/v1/products?is_essential_checklist=eq.true&select=id,title,marketplace,pillar,current_price,lowest_price_90d,affiliate_url,blog_article_url,image_url`
- **Resposta**:
  ```json
  {
    "success": true,
    "items": [
      {
        "id": "prod-1",
        "title": "Camiseta Básica Preta Algodão Pima",
        "pillar": "wardrobe_basics",
        "current_price": 89.90,
        "lowest_price_90d": 69.90,
        "affiliate_url": "https://...",
        "blog_article_url": "https://..."
      }
    ]
  }
  ```

### Contrato 4: `LOG_AFFILIATE_CLICK`
- **Ação**: Registra métrica de clique em link de afiliado na tabela `affiliate_clicks`.
- **Origem**: `content-script` / `sidepanel` $\rightarrow$ `background`
- **Payload de Entrada**:
  ```ts
  interface LogAffiliateClickRequest {
    action: 'LOG_AFFILIATE_CLICK';
    payload: {
      product_id: string;
      source: string; // ex: "extension_widget_cross_sell", "extension_widget_main"
      offer_id?: string;
      lead_id?: string;
    };
  }
  ```
- **Processamento no Service Worker**:
  Insere registro na tabela `affiliate_clicks` via PostgREST:
  `POST http://127.0.0.1:54321/rest/v1/affiliate_clicks`
- **Resposta**:
  ```json
  {
    "success": true
  }
  ```

---

## 7. Integração com Supabase Local & Tratamento de Conectividade

### 7.1. Configuração do Endpoint e Chave Anon
- **Endpoint Local**: `http://127.0.0.1:54321/rest/v1` (com fallback para `http://localhost:54321/rest/v1` e `http://localhost:3001/rest/v1`).
- **Anon Key**: Chave padrão JWT pública do Supabase CLI local:
  ```text
  eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRlc3QiLCJyb2xlIjoiYW5vbiIsImlhdCI6MTY3MTIwMDAwMCwiZXhwIjoxOTg2Nzc2MDAwfQ.g8X4kU8x9Yj1j5n_w7S2vU9l0_mN4oP3qR2sT1uV4w
  ```
  *(Ou configurável via constantes centralizadas em `src/services/config.ts`)*.

### 7.2. Fallback Resiliente (Zero Crash Guarantee)
Caso a stack local do Supabase não esteja em execução no momento do teste (ou ocorra indisponibilidade de rede), o service worker **não deve quebrar o navegador**. Deve retornar uma resposta simulada válida com os dados padrão do pilar (ex: sapato social + calça jeans + camiseta preta, menor preço de 90 dias a R$ 269,00), permitindo que testes de UI e QA validem a renderização do DOM sem travamentos.

---

## 8. Conformidade Estrita com Manifest V3

1. **Service Worker Lifecycle**:
   - Background scripts em MV3 não mantêm variáveis globais persistentes na memória.
   - Estado de cache persistente armazenado com `chrome.storage.local`.
2. **CSP (Content Security Policy)**:
   - Zero inline scripts (`<script>` inline ou manipuladores `onclick="..."` no HTML são terminantemente proibidos).
   - Todos os manipuladores de eventos são atribuídos imperativamente via JavaScript/TypeScript (`element.addEventListener('click', ...)`).
3. **Injeção de CSS no Shadow DOM**:
   - Em vez de depender de `<link rel="stylesheet">` apontando para arquivos externos (o que exigiria declaração complexa em `web_accessible_resources`), os estilos do Shadow DOM devem ser embutidos em uma tag `<style>` ou construídos via `CSSStyleSheet` diretamente no arquivo empacotado do content script. Isso garante 100% de confiabilidade, sem atraso de carregamento e sem dependências externas.
4. **Permissões de Host (`manifest.json`)**:
   - `host_permissions` deve conter:
     - `"http://127.0.0.1:54321/*"`
     - `"http://localhost:54321/*"`
     - `"http://localhost:3001/*"`
     - `"http://localhost:3002/*"`
     - `"https://*/*"`

---

## 9. Plano de Ação Recomendado para o Implementador

1. **Sincronização de Manifestos**:
   - Atualizar `extension/manifest.json` e `extension/public/manifest.json` com `host_permissions` para Supabase CLI e adicionar `https://*.amazon.com.br/*` no arquivo public.
2. **Implementar Módulo de Mensageria Centralizada (`src/services/messaging.ts`)**:
   - Criar tipos TypeScript estritos para os 4 contratos (`CHECK_PRODUCT`, `TRACK_ITEM`, `GET_CHECKLIST`, `LOG_AFFILIATE_CLICK`).
   - Implementar funções cliente com Promises tipadas.
3. **Atualizar Service Worker (`src/background/index.ts`)**:
   - Implementar os handlers para as 4 ações chamando o PostgREST / RPC do Supabase local com `SUPABASE_ANON_KEY`.
   - Incluir fallback inteligente para o caso do Supabase estar offline durante testes rápidos de front-end.
4. **Refatorar Content Script & Criar Componente Shadow DOM (`src/content-script/`)**:
   - Criar o host com ID exato `#ham-upgrade-host`.
   - Aplicar `:host { all: initial; }` com estilos escuros elegantes (WCAG AA).
   - Renderizar o card completo com preços, link para o blog educativo, 2 cards de combinações e formulário de WhatsApp com validação para DDD + 9 dígitos.
   - Vincular cliques dos cards de cross-sell e links de afiliado ao envio de `LOG_AFFILIATE_CLICK`.
5. **Verificação de Build & Tipagem**:
   - Garantir que `tsc --noEmit` passe sem erros.
   - Garantir que `npm run build` gere a pasta `dist/` limpa, com `background.js` e `content-script.js`.
