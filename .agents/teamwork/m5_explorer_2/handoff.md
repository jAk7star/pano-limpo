# Relatório de Investigação — Requisito R1: Popup.tsx e Componentes Relacionados (Etapa 2)

**Autor:** Explorer Agent (`m5_explorer_2`)  
**Data:** 2026-11-10T01:32:00Z  
**Destinatário:** Orquestrador (`4459d22c-e395-4e79-a158-9cca6e0c614c`)  
**Escopo:** `extension/src/popup/Popup.tsx` e componentes filhos em `extension/src/popup/components/`  
**Objetivo:** Especificação detalhada linha a linha para execução do Requisito R1 da Etapa 2 do Plano de Manutenção Visual e Acessibilidade.

---

## 1. Observation

Durante a investigação minuciosa de `Popup.tsx` e seus 13 componentes em `extension/src/popup/components/`, foram analisados todos os elementos visuais, classes Tailwind, estados de foco, tags semânticas, formulários e atributos WAI-ARIA.

Abaixo estão as observações diretas extraídas dos arquivos-fonte:

### 1.1 Tipografia de Cabeçalho e Tag de Acervo

- **Arquivo:** `extension/src/popup/components/SeedProductShowcase.tsx` (linhas 70–73):
  Componente diretamente renderizado na tela inicial de `Popup.tsx` (linha 1183).
  ```tsx
  70: <div className="flex items-center gap-1.5">
  71:   <span className="text-[10px] font-mono font-semibold uppercase tracking-[0.12em] text-[#C85A32]">
  72:     Acervo Seed • Peças Essenciais
  73:   </span>
  ```
  *Divergência observada:* A tag atual utiliza tamanho `text-[10px]`, cor terracota padrão `text-[#C85A32]` e texto em mixed-case `"Acervo Seed • Peças Essenciais"`. A especificação R1 exige:
  `<span className="text-[11px] font-mono font-semibold text-[#E46F45] tracking-[0.12em] uppercase">ACERVO SEED • PEÇAS ESSENCIAIS</span>`.

- **Arquivo:** `extension/src/popup/components/Header.tsx` (linhas 125–129):
  ```tsx
  125: <FortunatoMark size={24} className="shrink-0" />
  126: <span className="text-xs font-bold tracking-[0.16em] text-[#F1F2F5] font-display uppercase truncate">
  127:   FORTUNATO
  128: </span>
  ```
  *Observação:* No header principal do popup, não há tag divergente; a marca utiliza tipografia limpa `font-display uppercase text-xs font-bold tracking-[0.16em] text-[#F1F2F5]`.

- **Arquivo:** `extension/src/popup/components/ProductHero.tsx` (linhas 43–45):
  ```tsx
  43: <span className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#C85A32] block font-semibold truncate">
  44:   {categoryLabel}
  45: </span>
  ```
  *Observação:* Tag de categoria de produto ativa no card hero (`ProductHero.tsx`).

- **Arquivo:** `extension/src/popup/Popup.tsx` (linhas 901–905, 1164–1166, 1198–1200):
  - Linha 901–905: Banner fora do Mercado Livre: `<p className="text-[11px] text-[#8E929F] mt-0.5 font-sans leading-tight">Menu Inicial ativo • Explorando Acervo Seed verificado.</p>`
  - Linha 1164: Card de Anúncio da Aba Atual: `<span className="text-[10px] font-mono font-semibold text-[#C85A32] uppercase tracking-[0.1em] block">Anúncio na Aba Atual</span>`
  - Linha 1198: Categoria de Refinamento: `<span className="text-[10px] font-mono font-semibold uppercase tracking-[0.1em] text-[#C85A32]">{refinementData.categoryTitle}</span>`

---

### 1.2 Ocorrências de Cores Cinzas de Baixo Contraste (#8E929F, #71717A, #52525B, #646876)

Foram identificadas 58 ocorrências de cores secundárias abaixo do padrão de contraste WCAG AAA (mínimo de 7:1 contra o fundo escuro `#0E0F12` / `#16181D` / `#121316`):

#### Em `extension/src/popup/Popup.tsx`:
1. **Linha 827**: Tab Início inativa: `'text-[#8E929F] hover:text-[#F1F2F5]'`
2. **Linha 847**: Tab Produto inativa: `'text-[#8E929F] hover:text-[#F1F2F5]'`
3. **Linha 859**: Tab Salvos inativa: `'text-[#8E929F] hover:text-[#F1F2F5]'`
4. **Linha 868**: Nome/domínio da loja ativa: `<span className="text-[11px] font-mono text-[#8E929F] truncate max-w-[96px]">{activeStoreName}</span>`
5. **Linha 877**: Botão sincronizar aba: `text-[#8E929F] hover:text-[#F1F2F5]`
6. **Linha 890**: Label "Menu Inicial": `<span className="text-[10.5px] font-mono text-[#8E929F] truncate max-w-[110px]">Menu Inicial</span>`
7. **Linha 904**: Texto do banner fora do ML: `<p className="text-[11px] text-[#8E929F] mt-0.5 font-sans leading-tight">`
8. **Linha 923**: Card de alerta de recarregamento: `text-[11px] text-[#8E929F]`
9. **Linha 944**: Ícone da busca: `<Search className="w-3.5 h-3.5 text-[#8E929F] mr-2 shrink-0" />`
10. **Linha 950**: Placeholder do input de busca: `placeholder-[#646876]`
11. **Linha 976**: Texto do loader de contexto: `<div className="py-16 flex flex-col items-center justify-center gap-2 text-[#8E929F]">`
12. **Linha 991**: Mensagem de produto fora de escopo: `<p className="text-xs text-[#8E929F] leading-relaxed">`
13. **Linha 1000**: Caixa de integridade de dados: `text-[11px] text-[#8E929F]`
14. **Linha 1171**: Preço do anúncio na aba atual: `<p className="text-[11px] text-[#8E929F] font-sans tabular-nums">`
15. **Linha 1205**: Botão limpar busca: `text-[10px] font-mono text-[#8E929F] hover:text-[#C85A32]`
16. **Linha 1267**: Texto do rodapé: `<footer className="... text-[10px] text-[#71717A] ...">`
17. **Linha 1268**: Texto FORTUNATO no rodapé: `<span className="tracking-[0.12em] uppercase text-[#8E929F]">FORTUNATO</span>`

#### Em `extension/src/popup/components/Header.tsx`:
1. **Linha 109**: Botão voltar (`id="fortunato-btn-back-home"`): `text-[#8E929F] hover:text-[#F1F2F5]`
2. **Linha 147**: Label do switch do radar (`ON` / `OFF`): `<span className="text-[10px] font-mono font-semibold tracking-wider text-[#8E929F] select-none">`
3. **Linha 169**: Botão expandir painel (`id="fortunato-btn-open-expanded"`): `text-[#8E929F] hover:text-[#F1F2F5]`

#### Em `extension/src/popup/components/ProductHero.tsx`:
1. **Linha 58**: Preço original tachado: `<span className="text-xs text-[#71717A] line-through font-sans tabular-nums whitespace-nowrap">`
2. **Linha 64**: Fallback de preço: `<span className="text-xs font-medium text-[#8E929F] font-sans">Ver preço no anúncio</span>`

#### Em `extension/src/popup/components/PriceAlertForm.tsx`:
1. **Linha 255**: Domínio no topo do card ativo: `<span className="text-[11px] font-mono text-[#8E929F]">`
2. **Linha 263**: Rótulo "Preço-Alvo": `<span className="text-[11px] text-[#8E929F] font-medium block font-sans">`
3. **Linha 275**: Rótulo "Economia Projetada": `<span className="text-[11px] text-[#8E929F] font-medium block font-sans">`
4. **Linha 291**: Status "No Preço Ideal": `<span className="text-xs font-semibold text-[#8E929F] mt-1 block font-sans">`
5. **Linha 300**: Rótulo "Canais ativos": `<span className="text-[11px] text-[#8E929F] font-medium block font-sans">`
6. **Linha 316**: Badge "Sem e-mail": `text-[10px] text-[#71717A]`
7. **Linha 340**: Ícone de edição: `<Edit3 className="w-3.5 h-3.5 text-[#A1A1AA]" />`
8. **Linha 348**: Botão "Parar Alerta": `text-[#A1A1AA] hover:text-[#EF4444]`
9. **Linha 365**: Descrição no modal de exclusão: `<p className="text-[11px] text-[#8E929F] leading-relaxed">`
10. **Linha 420**: Botão cancelar edição: `text-[11px] text-[#8E929F] hover:text-[#F1F2F5]`
11. **Linha 444**: Label do botão -10% inativo: `'text-[#8E929F]'`
12. **Linha 467**: Label do botão -20% inativo: `'text-[#8E929F]'`
13. **Linha 490**: Label do botão Menor 90d inativo: `'text-[#8E929F]'`
14. **Linha 503**: Prefixo de moeda "R$": `text-[#8E929F]`
15. **Linha 513**: Placeholder do target price: `placeholder-[#646876]`
16. **Linha 519**: Ícone de e-mail: `<Mail className="w-3.5 h-3.5 text-[#8E929F] ... />`
17. **Linha 526**: Placeholder do input de e-mail: `placeholder-[#646876]`

#### Em `extension/src/popup/components/SavedProductsList.tsx`:
1. **Linha 49**: Loader de salvos: `text-xs text-[#8E929F] font-sans`
2. **Linha 66**: Mensagem de lista vazia: `<p className="text-xs text-[#8E929F] max-w-[240px] mx-auto leading-relaxed font-sans">`
3. **Linha 86**: Cabeçalho da seção: `<h3 className="text-[10px] font-mono font-semibold uppercase tracking-[0.12em] text-[#8E929F] ...">`
4. **Linha 114**: Preço atual e meta: `<p className="text-[11px] text-[#8E929F] flex items-center gap-2 font-sans ...">`
5. **Linha 121**: Ponto separador: `<span className="text-[#525560]">•</span>`
6. **Linha 142**: Botão remover: `text-[#8E929F] hover:text-[#EF4444]`
7. **Linha 157**: Label "Monitorando": `<span className="text-[11px] text-[#8E929F] flex items-center gap-1.5">`

#### Em `extension/src/popup/components/SeedProductShowcase.tsx`:
1. **Linha 78**: Subtítulo explicativo: `<p className="text-[11px] text-[#8E929F] font-sans mt-0.5 leading-tight">`
2. **Linha 102**: Chips de filtro inativos: `text-[#8E929F] hover:text-[#F1F2F5]`
3. **Linha 117**: Mensagem de filtro sem resultados: `<p className="text-[11px] text-[#8E929F]">`
4. **Linha 171**: Avaliação por estrelas: `<span className="text-[9px] font-mono text-[#8E929F] ml-auto">`
5. **Linha 180**: Veredito do stylist: `<p className="text-[10.5px] text-[#8E929F] font-sans leading-tight line-clamp-1 italic">`
6. **Linha 193**: Preço original tachado: `<span className="text-[10px] text-[#8E929F] font-mono line-through">`

#### Em `extension/src/popup/components/KeywordSuggestions.tsx`:
1. **Linha 71**: Subtítulo: `<p className="text-[11px] text-[#8E929F] mt-0.5 font-sans leading-tight">`
2. **Linha 102**: Ícone de busca dentro do chip: `<Search className="w-3 h-3 text-[#8E929F] shrink-0" />`
3. **Linha 110**: Botão copiar no chip: `text-[#8E929F] hover:text-[#C85A32]`
4. **Linha 126**: Botão abrir em nova aba no chip: `text-[#8E929F] hover:text-[#C85A32]`
5. **Linha 161**: Dica sartorial no card: `<p className="text-[11px] text-[#8E929F] font-sans leading-tight line-clamp-1">`
6. **Linha 171**: Botão copiar no card: `text-[#8E929F] hover:text-[#C85A32]`

#### Em `OlfactoryAccords.tsx` e `PriceHistoryChart.tsx`:
1. `OlfactoryAccords.tsx` Linha 26: `text-[#71717a]`
2. `OlfactoryAccords.tsx` Linha 39: `text-[#71717a]`
3. `PriceHistoryChart.tsx` Linha 21: `text-[#71717a]`
4. `PriceHistoryChart.tsx` Linha 29: `text-[#71717a]`
5. `PriceHistoryChart.tsx` Linha 30: `bg-[#71717a]`
6. `PriceHistoryChart.tsx` Linha 46: `stroke="#71717a"`
7. `PriceHistoryChart.tsx` Linha 64: `text-[#52525b]`

---

### 1.3 Botões, Controles e Links sem `:focus-visible` Acessível

Nenhum elemento interativo possui as classes padronizadas `focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none`.

#### Elementos interativos catalogados:
- **`Header.tsx`**:
  - Linha 105: `button id="fortunato-btn-back-home"`
  - Linha 117: `button id="fortunato-brand-home"`
  - Linha 134: `button role="switch" id="fortunato-verifier-switch"`
  - Linha 165: `button id="fortunato-btn-open-expanded"`
- **`Popup.tsx`**:
  - Linha 820: `button id="nav-tab-home"`
  - Linha 832: `button id="nav-tab-product"`
  - Linha 852: `button id="nav-tab-saved"`
  - Linha 872: `button id="elitebot-sync-active-tab"`
  - Linha 908: `a` (Abrir ML)
  - Linha 928: `button id="elitebot-reload-active-tab"`
  - Linha 953: `button type="submit"` (Pesquisar)
  - Linha 1008: `button id="btn-out-of-scope-go-home"`
  - Linha 1018: `button id="btn-track-out-of-scope-anyway"`
  - Linha 1072: `button id="btn-auto-apply-coupons"`
  - Linha 1160: `div` clicável (Card de anúncio na aba ativa) — necessita conversão para acessibilidade por teclado (`role="button" tabIndex={0} onKeyDown`)
  - Linha 1202: `button` (Limpar busca)
- **`PriceAlertForm.tsx`**:
  - Linha 334: `button id="btn-edit-target"`
  - Linha 344: `button id="btn-stop-tracking"`
  - Linha 371: `button` (Manter)
  - Linha 379: `button id="btn-confirm-delete"`
  - Linha 417: `button` (Cancelar edição)
  - Linha 430: `button id="btn-target-minus-10"`
  - Linha 454: `button id="btn-target-minus-20"`
  - Linha 476: `button id="btn-target-lowest-90d"`
  - Linha 536: `button id="btn-save-and-track"`
- **`SavedProductsList.tsx`**:
  - Linha 71: `button` (Voltar para Tela Inicial)
  - Linha 140: `button` (Remover produto dos salvos)
  - Linha 163: `button` (Ir à Loja)
- **`SeedProductShowcase.tsx`**:
  - Linha 95: `button` (Chips de filtro de pilar)
  - Linha 120: `button` (Ver todos os itens seed)
  - Linha 203: `button` (Monitorar produto)
  - Linha 227: `a` (Ver no ML)
- **`KeywordSuggestions.tsx`**:
  - Linha 97: `button` (Pesquisar termo chip)
  - Linha 107: `button` (Copiar termo chip)
  - Linha 123: `button` (Abrir busca em nova aba)
  - Linha 149: `div` clicável no card (deve ter teclado acessível)
  - Linha 168: `button` (Copiar no card)
  - Linha 182: `button` (Buscar no card)
- **`SizeSelector.tsx`**:
  - Linha 29: `button` (Tamanhos)
- **`StoreComparison.tsx`**:
  - Linha 91: `button` (Ir ao Produto)

---

### 1.4 Formulários, Inputs e Atributos WAI-ARIA Faltantes

1. **Campo de Busca (`Popup.tsx`, linhas 942–959):**
   - O formulário `<form>` não possui `role="search"` nem `aria-label="Buscar produtos no Mercado Livre"`.
   - O input de busca não possui `<label className="sr-only">`.
   - O `<input>` não possui `id="popup-search-input"` associado a um label nem `aria-label`.
   - O ícone `<Search>` não possui `aria-hidden="true"`.

2. **Navegação em Abas (`Popup.tsx`, linhas 818–864):**
   - O container de botões não possui `role="tablist"` nem `aria-label="Navegação de abas"`.
   - Os botões `nav-tab-home`, `nav-tab-product`, `nav-tab-saved` não possuem `role="tab"` nem `aria-selected`.

3. **Formulário de Alerta de Preço (`PriceAlertForm.tsx`, linhas 404–556):**
   - `<input id="target-price-input">` (linha 507): **Falta `<label htmlFor="target-price-input" className="sr-only">Preço-alvo desejado em Reais</label>`**. Falta `aria-label`, `aria-required="true"`, `aria-invalid` e `aria-describedby`.
   - `<input id="lead-email-input">` (linha 521): **Falta `<label htmlFor="lead-email-input" className="sr-only">E-mail para notificações de preço (opcional)</label>`**. Falta `aria-label`.
   - Botões de meta inteligente `-10%`, `-20%` e `Menor 90d` (linhas 430–498): Faltam `aria-pressed={isMinus10Active}` e `aria-label`.
   - Mensagem de erro (linha 531): Falta `id="target-price-error" role="alert" aria-live="assertive"`.
   - Botão de envio (linha 536): Falta `aria-busy={loading}`.
   - Modal de exclusão (linhas 356–395): Falta `role="dialog" aria-modal="true" aria-labelledby="delete-modal-title"`.

4. **Switch Mecânico do Radar (`Header.tsx`, linha 134):**
   - Possui `role="switch"` e `aria-checked`, mas **falta `aria-label="Radar de monitoramento de preços"`**.

---

## 2. Logic Chain

A inferência das modificações necessárias baseia-se diretamente nos seguintes elos lógicos:

1. **Elo 1 (Tipografia e Identidade de Acervo):**  
   - *Premissa da solicitação:* Substituir qualquer tipografia divergente no cabeçalho e na tag de acervo pela tag padronizada:  
     `<span className="text-[11px] font-mono font-semibold text-[#E46F45] tracking-[0.12em] uppercase">ACERVO SEED • PEÇAS ESSENCIAIS</span>`.  
   - *Evidência observada:* `SeedProductShowcase.tsx:71-73` é o único local no ecossistema do popup que renderiza o título da seção de peças essenciais ("Acervo Seed • Peças Essenciais"), mas utiliza `text-[10px]` e cor `#C85A32`.  
   - *Dedução:* A substituição em `SeedProductShowcase.tsx:71-73` padroniza a exibição em 100% da visualização do catálogo Seed em `Popup.tsx`. Adicionalmente, `Popup.tsx:1164` e `ProductHero.tsx:43` devem manter coerência na escala semântica.

2. **Elo 2 (Acessibilidade de Cores — WCAG 2.2 AAA):**  
   - *Premissa da solicitação:* Elevar o contraste de textos secundários e metadados de `#8E929F` / `#6B7280` para `#94A3B8` / `#CBD5E1`.  
   - *Evidência observada:* Sobre o fundo escuro (`#0E0F12` / `#16181D`), `#8E929F` atinge ~4.8:1 e `#71717A` atinge ~3.6:1 (ambos reprovados no critério AAA para texto regular, que exige 7:1). Já `#94A3B8` alcança ~7.2:1 (aprovado AAA) e `#CBD5E1` alcança ~11.5:1 (aprovado AAA).  
   - *Dedução:* Substituir todas as instâncias dessas classes (`text-[#8E929F]`, `text-[#71717A]`, `placeholder-[#646876]`, etc.) por `#94A3B8` ou `#CBD5E1` garante conformidade total WCAG AAA sem alterar o design system dark mode.

3. **Elo 3 (Navegação Acessível por Teclado — Foco Visível):**  
   - *Premissa da solicitação:* Adicionar estados de foco acessíveis `:focus-visible` nos botões e links com `focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none`.  
   - *Evidência observada:* Atualmente, botões no popup possuem classes de estilo como `hover:bg-[#1E2028]`, mas nenhum define anel de foco. Navegação via teclado (`Tab`) resulta em foco invisível.  
   - *Dedução:* Injetar `focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none` em todos os elementos interativos restaura a conformidade WCAG 2.4.7 (Focus Visible) mantendo a estética limpa para usuários de mouse.

4. **Elo 4 (WAI-ARIA e Leitores de Tela):**  
   - *Premissa da solicitação:* Adicionar atributos WAI-ARIA e `<label className="sr-only">` nos campos de formulário e inputs.  
   - *Evidência observada:* `target-price-input`, `lead-email-input` e o input de busca não possuem tags `<label>`, confiando unicamente no atributo visual `placeholder` (violação do critério WCAG 1.3.1 e 4.1.2).  
   - *Dedução:* A introdução de `<label htmlFor="..." className="sr-only">` e atributos complementares (`aria-label`, `aria-required`, `aria-invalid`, `role="tablist"`, `role="tab"`) assegura suporte pleno a leitores de tela (NVDA, VoiceOver, JAWS) sem impacto na geometria visual da interface.

---

## 3. Caveats

1. **Separação de Escopos:** O arquivo `ExpandedDashboard.tsx` foi investigado por outro agente (`m5_explorer_1`). As recomendações deste relatório concentram-se estritamente em `Popup.tsx` e seus componentes filhos (`Header.tsx`, `ProductHero.tsx`, `PriceAlertForm.tsx`, `SavedProductsList.tsx`, `SeedProductShowcase.tsx`, `KeywordSuggestions.tsx`, etc.).
2. **Preservação de IDs de Teste:** IDs como `target-price-input`, `lead-email-input`, `btn-save-and-track`, `btn-target-minus-10`, `btn-target-minus-20`, `btn-target-lowest-90d`, `nav-tab-home`, `nav-tab-product`, `nav-tab-saved`, `elitebot-sync-active-tab`, `fortunato-btn-back-home`, `fortunato-verifier-switch`, etc., **não devem ser alterados nem removidos**, pois são referenciados em testes e contratos MCP.
3. **Escopo de Responsabilidade Read-Only:** Este agente atuou exclusivamente em modo de leitura e análise. Nenhuma alteração foi realizada nos arquivos do código-fonte.
4. **Sem Efeitos Colaterais no Build ou Testes:** As modificações recomendadas são 100% no nível de marcação JSX e classes Tailwind, sem alterar contratos de dados, chamadas assíncronas ou assinaturas de funções.

---

## 4. Conclusion & Actionable Remediation Plan

Para a execução da Etapa 2 pelo agente trabalhador (`worker`), as seguintes intervenções lineares devem ser aplicadas:

### 4.1 `extension/src/popup/components/SeedProductShowcase.tsx`
- **Linhas 71–73**:
  Substituir:
  ```tsx
  <span className="text-[10px] font-mono font-semibold uppercase tracking-[0.12em] text-[#C85A32]">
    Acervo Seed • Peças Essenciais
  </span>
  ```
  Por:
  ```tsx
  <span className="text-[11px] font-mono font-semibold text-[#E46F45] tracking-[0.12em] uppercase">
    ACERVO SEED • PEÇAS ESSENCIAIS
  </span>
  ```
- **Linhas 78, 102, 117, 171, 180, 193**:
  Substituir todas as ocorrências de `text-[#8E929F]` por `text-[#94A3B8]`.
- **Linhas 95, 120, 203**:
  Adicionar nos botões: `focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none`.
- **Linha 227**:
  Adicionar no link `<a>`: `focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none`.
- **Linhas 94–108**:
  Adicionar no wrapper de filtros: `role="group" aria-label="Filtrar peças do acervo por categoria"` e `aria-pressed={isActive}` em cada chip.

### 4.2 `extension/src/popup/components/PriceAlertForm.tsx`
- **Linhas 255, 263, 275, 291, 300, 316, 340, 348, 365, 420, 444, 467, 490, 503, 513, 519, 526**:
  Substituir `text-[#8E929F]`, `text-[#71717A]`, `text-[#A1A1AA]` e `placeholder-[#646876]` por `text-[#94A3B8]` e `placeholder-[#94A3B8]`.
- **Linhas 334, 344, 371, 379, 417, 430, 454, 476, 536**:
  Adicionar em todos os botões: `focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none`.
- **Linha 506 (Antes do input de preço-alvo)**:
  Inserir label oculto:
  ```tsx
  <label htmlFor="target-price-input" className="sr-only">
    Preço-alvo desejado em Reais
  </label>
  ```
  E no `<input id="target-price-input">`, adicionar:
  `aria-label="Preço-alvo desejado em Reais" aria-required="true" aria-invalid={Boolean(errorMessage)} aria-describedby={errorMessage ? "target-price-error" : undefined}`.
- **Linha 520 (Antes do input de e-mail)**:
  Inserir label oculto:
  ```tsx
  <label htmlFor="lead-email-input" className="sr-only">
    E-mail para notificações de preço (opcional)
  </label>
  ```
  E no `<input id="lead-email-input">`, adicionar:
  `aria-label="E-mail para notificações de preço" aria-required="false"`.
- **Linha 531**:
  Adicionar no parágrafo de erro: `id="target-price-error" role="alert" aria-live="assertive"`.
- **Linhas 430, 454, 476**:
  Adicionar `aria-pressed={isMinus10Active}`, `aria-pressed={isMinus20Active}` e `aria-pressed={isLowest90Active}`.

### 4.3 `extension/src/popup/Popup.tsx`
- **Linhas 827, 847, 859, 868, 877, 890, 904, 923, 944, 950, 976, 991, 1000, 1171, 1205, 1267, 1268**:
  Substituir todas as ocorrências de `text-[#8E929F]`, `text-[#71717A]` e `placeholder-[#646876]` por `text-[#94A3B8]` e `placeholder-[#94A3B8]`.
- **Linhas 820, 832, 852, 872, 908, 928, 953, 1008, 1018, 1072, 1202**:
  Adicionar: `focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none`.
- **Linhas 819–864 (Barra de Abas)**:
  Adicionar no container: `role="tablist" aria-label="Visualização do painel"`.
  Em cada botão de aba:
  - `id="nav-tab-home"`: `role="tab" aria-selected={viewMode === 'list'}`
  - `id="nav-tab-product"`: `role="tab" aria-selected={viewMode === 'detail' || viewMode === 'out_of_scope'}`
  - `id="nav-tab-saved"`: `role="tab" aria-selected={viewMode === 'saved'}`
- **Linhas 942–959 (Formulário de Busca)**:
  - No `<form>`: adicionar `role="search" aria-label="Buscar produtos no Mercado Livre"`.
  - Antes do `<input>` (linha 946): inserir:
    ```tsx
    <label htmlFor="popup-search-input" className="sr-only">
      Buscar termo ou peça no Mercado Livre
    </label>
    ```
  - No `<input>`: adicionar `id="popup-search-input" aria-label="Buscar termo ou peça no Mercado Livre"`.
  - No ícone `<Search>` (linha 944): adicionar `aria-hidden="true"`.
- **Linha 1160 (Card clicável da aba atual)**:
  Adicionar: `role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleSelectProductTab(); } }} focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none`.

### 4.4 `extension/src/popup/components/Header.tsx`
- **Linhas 109, 147, 169**:
  Substituir `text-[#8E929F]` por `text-[#94A3B8]`.
- **Linhas 105, 117, 134, 165**:
  Adicionar em todos os botões: `focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none`.
- **Linha 134 (Switch do radar)**:
  Adicionar `aria-label={isVerifierEnabled ? 'Radar ativo nas páginas (clique para pausar)' : 'Radar pausado (clique para ativar)'}`.

### 4.5 `extension/src/popup/components/SavedProductsList.tsx`
- **Linhas 49, 66, 86, 114, 121, 142, 157**:
  Substituir `text-[#8E929F]` e `text-[#525560]` por `text-[#94A3B8]`.
- **Linhas 71, 140, 163**:
  Adicionar nos botões: `focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none`.
- **Linha 163 (Botão Ir à Loja)**:
  Adicionar `aria-label={`Ir à loja Mercado Livre para comprar ${item.name} (abre em nova aba)`}`.

### 4.6 `extension/src/popup/components/KeywordSuggestions.tsx`
- **Linhas 71, 102, 110, 126, 161, 171**:
  Substituir `text-[#8E929F]` por `text-[#94A3B8]`.
- **Linhas 97, 107, 123, 168, 182**:
  Adicionar nos botões: `focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none`.

### 4.7 `ProductHero.tsx`, `OlfactoryAccords.tsx`, `PriceHistoryChart.tsx`, `SizeSelector.tsx`, `StoreComparison.tsx`
- `ProductHero.tsx:58,64`: Substituir `text-[#71717A]` e `text-[#8E929F]` por `text-[#94A3B8]`.
- `OlfactoryAccords.tsx:26,39`: Substituir `text-[#71717a]` por `text-[#94A3B8]`.
- `PriceHistoryChart.tsx:21,29,30,46,64`: Substituir `text-[#71717a]`, `bg-[#71717a]`, `stroke="#71717a"`, `text-[#52525b]` por `#94A3B8`.
- `SizeSelector.tsx:29`: Adicionar `type="button" focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none`.
- `StoreComparison.tsx:91`: Adicionar `type="button" focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none`.

---

## 5. Verification Method

Qualquer agente revisor ou implementador pode verificar independentemente a exatidão deste relatório e validar a conformidade das futuras alterações através dos seguintes passos:

1. **Inspeção Estática de Linhas:**
   Verificar cada arquivo e linha apontados nas seções 1 e 4 deste relatório utilizando a ferramenta `view_file`.

2. **Validação de Compilação TypeScript e Bundling Vite:**
   Executar o build da extensão a partir da pasta raiz:
   ```powershell
   cd extension; npm run build
   ```
   *Critério de aprovação:* Código de saída 0, geração limpa de `dist/background.js`, `dist/content-script.js`, `dist/assets/popup-*.js` e `dist/assets/popup-*.css` sem avisos ou erros de tipagem.

3. **Execução da Suíte Completa de Testes E2E:**
   Executar a suíte de testes automatizados a partir da raiz do repositório:
   ```powershell
   npx tsx tests/e2e_harness.ts
   ```
   *Critério de aprovação:* Todos os 56 testes em todas as 4 camadas (Tiers 1–4) devem permanecer 100% aprovados com `exit code 0` e tempo de execução inferior a 3 segundos.

4. **Condição de Invalidação:**
   O relatório será considerado inválido se:
   - Qualquer elemento interativo listado na seção 4 não responder adequadamente ao foco via teclado (`Tab` / `Shift+Tab`) exibindo o anel terracota `ring-2 ring-[#C85A32]`.
   - Restar alguma ocorrência de texto secundário ou metadado com contraste inferior a 7:1 contra o fundo (`#8E929F`, `#71717A`).
   - Algum input do formulário permanecer sem `<label className="sr-only">`.
   - O build ou a suíte de testes apresentar falha.
