# Kit de Submissão Chrome Web Store (ASO) + Runbook do Loop 1 (Dossiê de Terça)

## 1. Listagem Oficial da Chrome Web Store (`/aso`)

### Nome da Extensão (Máx. 75 caracteres)
`Fortunato — Custo-Benefício com Autoridade (Preços e Cupons Mercado Livre)`

### Descrição Curta (Máx. 132 caracteres — Atual: 125 caracteres)
`Custo-benefício com autoridade: histórico de preços 90 dias, testador de cupons em 1 clique e curadoria no Mercado Livre.`

### Categoria Principal
`Shopping` (Compras)

### Descrição Completa (Otimizada para Busca e Conversão na CWS)
```text
Vista-se com autoridade pagando o mínimo histórico no Mercado Livre.

O Fortunato é o assistente de compras e inteligência sartorial criado para homens que buscam peças de alta qualidade (camisas 100% linho puro, calças chino, calçados em couro bovino e alta perfumaria) no Mercado Livre sem cair em falsas promoções ou tecidos sintéticos disfarçados.

POR QUE INSTALAR O FORTUNATO?

1. Pílula In-Page 100% Discreta (Zero Poluição Visual)
• Nada de janelas invasivas cobrindo o botão de compra ou as fotos do anúncio.
• O Fortunato fica recolhido como uma pílula discreta no canto inferior direito do Mercado Livre e só expande quando você clica.

2. Preço-Alvo Inteligente em 1 Clique (-10%, -20% e Menor 90 Dias)
• Compare o preço de hoje com a mínima verificada dos últimos 90 dias.
• Ative alertas nativos no Chrome (e opcionalmente no seu e-mail) para ser avisado no exato minuto em que a peça atingir sua meta.

3. Testador e Rastreador de Cupons no Mercado Livre
• Detecta automaticamente badges de cupom ativos na página do produto e testa descontos diretamente no anúncio.

4. Acervo Seed & Filtros Sartoriais de Alta Conversão
• Mesmo quando você está fora de um anúncio, o SidePanel oferece termos técnicos prontos para filtrar linho puro, algodão pima, sola blaqueada e perfumes originais de lojas oficiais e envio FULL.

5. Integridade de Dados (Honestidade Radical)
• Foco 100% dedicado ao Mercado Livre: zero links quebrados e zero métricas falsas em produtos fora do escopo masculino.

Privacidade em Primeiro Lugar:
O Fortunato opera sob Manifest V3 estrito, armazena sua lista localmente no navegador e só sincroniza alertas que você criar explicitamente.
```

---

## 2. Especificação Operacional do Loop 1: `Weekly Drip & Drop Loop` (`/marketing-loops`)

* **Cadência de Checagem:** Toda segunda-feira às 18h00 (preparação para envio na terça-feira às 08h00).
* **Condição de Ação (`Acts when`):** Pelo menos 3 produtos monitorados no Supabase ou no `curatedCapsuleProducts.ts` estão com `current_price <= lowest_price_90d * 1.03` e com estoque ativo no Mercado Livre.
* **Self-Check (Antes de Agir):**
  1. Verificar se a URL do anúncio responde HTTP 200 e não contém `"Anúncio pausado"`.
  2. Verificar se o `product_id` não foi destaque nas últimas 4 edições (cooldown de 28 dias).
  3. Validar que todos os links contêm `matt_tool=elitebot&matt_word=homem_barato`.
* **Stop / Bail-out Condition:** Se menos de 3 produtos cumprirem a regra de preço mínimo real, abortar o envio promocional e gerar a edição educativa *"Radar em Espera: 3 termos de busca para evitar poliéster caro esta semana"*.
