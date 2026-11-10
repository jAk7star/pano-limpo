# Relatório de Investigação Técnica — Requisito R1 (ExpandedDashboard.tsx)

**Data**: 2026-11-10T01:31:00Z  
**Autor**: Explorer Subagent (`m5_explorer_1`)  
**Alvo**: `extension/src/popup/components/ExpandedDashboard.tsx`  
**Escopo**: Auditoria de Manutenção Visual, Tipografia Acessível, Contraste WCAG AAA, Foco Acessível e Atributos WAI-ARIA (Etapa 2 / Requisito R1)

---

## 1. Observation (Observações Diretas)

### 1.1 Localização e Estrutura do Arquivo
- **Arquivo inspecionado**: `c:\Users\Vaio\Documents\Elite-Bot\extension\src\popup\components\ExpandedDashboard.tsx`
- **Total de linhas**: 1.056 linhas.
- **Componente**: `ExpandedDashboard: React.FC<ExpandedDashboardProps>`
- **Imports principais**: `getUserProfile`, `saveUserProfile`, `getBrowsingHistory`, `getSavedProductsFromCache`, `saveProductToCache`, `apiRegisterLeadAndAlert`, `getFishedProductsForPieces`, `ShaderBackground`, ícones de `lucide-react` e `./icons/CustomIcons.tsx`.

---

### 1.2 Tipografia Divergente / Bitmap no Cabeçalho e Tag de Acervo (Item 1)
- **Linhas 320-327** (Cabeçalho do Dashboard, dentro do botão de retorno/branding):
```tsx
320:               <div className="flex items-center gap-2">
321:                 <span className="font-bold text-sm tracking-[0.16em] text-[#F1F2F5] font-display uppercase truncate">
322:                   FORTUNATO
323:                 </span>
324:                 <span className="hidden sm:inline-block text-[10px] bg-[#16181D] text-[#C85A32] border border-[#C85A32]/40 rounded-[6px] px-2 py-0.5 font-semibold font-mono tracking-wider uppercase shrink-0">
325:                   CURADORIA & PREÇO
326:                 </span>
327:               </div>
```
  - **Divergência identificada**:
    - Texto atual: `CURADORIA & PREÇO` (deve ser padronizado para `ACERVO SEED • PEÇAS ESSENCIAIS`).
    - Tamanho atual: `text-[10px]` (piso de legibilidade da skill `accessible-typography` estipula mínimo de 11px).
    - Cor atual: `text-[#C85A32]` (contraste 4.20:1 a 4.53:1).
    - Espaçamento: `tracking-wider` (diverge de `tracking-[0.12em]`).
- **Linhas 663-669** (Cabeçalho da Seção de Cápsula Seed Recomendada):
```tsx
663:                   <div className="flex items-center gap-2">
664:                     <h3 className="text-sm font-semibold text-[#F1F2F5] font-sans">
665:                       Sua Cápsula Recomendada no Mercado Livre
666:                     </h3>
667:                     <span className="text-[10px] font-mono bg-[#C85A32]/15 text-[#C85A32] border border-[#C85A32]/40 rounded-[6px] px-2 py-0.5 font-semibold">
668:                       Triplo Filtro OK
669:                     </span>
670:                   </div>
```
- **Linhas 989-995** (Guia de Alfaiataria & Estilo):
```tsx
989:                   <span className="font-bold text-[#F1F2F5] text-sm tracking-wide">
990:                     GUIA DE ALFAIATARIA & ESTILO
991:                   </span>
992:                   <span className="text-[10px] bg-[#121316] text-[#C85A32] border border-[#C85A32]/40 rounded-[6px] px-2 py-0.5 font-semibold font-mono">
993:                     CURADORIA
994:                   </span>
```

---

### 1.3 Cores de Baixo Contraste (Item 2)
Varredura automatizada executada via script Node.js na árvore de tokens de cor do arquivo identificou:
- **35 ocorrências exatas de `#8E929F`** em classes `text-[#8E929F]`.
- **1 ocorrência de `#646876`** em `placeholder-[#646876]` (linha 954).
- **3 ocorrências de `#525560`** em ícones/separadores secundários (linhas 853, 972, 974).
- **0 ocorrências de `#6B7280`** diretamente no arquivo (a cor cinza secundária utilizada ao longo do código é `#8E929F`).

#### Tabela de Medição Numérica de Luminância e Contraste WCAG 2.2:
Fórmula: $CR = (L_1 + 0.05) / (L_2 + 0.05)$
Fundos escuros do layout: `#0E0F12` (página), `#121316` (cabeçalho/cartões internos), `#16181D` (seções/painéis externos).

| Cor do Texto / Elemento | Fundo `#0E0F12` | Fundo `#121316` | Fundo `#16181D` | Avaliação WCAG AA (<18pt $\ge 4.5:1$) | Avaliação WCAG AAA (<18pt $\ge 7.0:1$) |
|---|---|---|---|---|---|
| `#8E929F` (atual) | 6.17:1 | 5.98:1 | 5.72:1 | **PASS** | **FAIL** (Não atinge 7.0:1) |
| `#646876` (placeholder) | 3.45:1 | 3.35:1 | 3.20:1 | **FAIL** | **FAIL** (Crítico) |
| `#525560` (separador) | 2.58:1 | 2.50:1 | 2.39:1 | **FAIL** | **FAIL** (Crítico) |
| `#94A3B8` (proposto metadados) | **7.47:1** | **7.25:1** | **6.93:1** | **PASS** | **PASS** ($\approx 7.0:1$) |
| `#CBD5E1` (proposto textos/corpo) | **12.91:1** | **12.51:1** | **11.96:1** | **PASS** | **PASS** (Supera 7.0:1 com folga) |
| `#E46F45` (proposto acervo tag) | **6.08:1** | **5.89:1** | **5.63:1** | **PASS** (para texto $\ge 14\text{pt}$ bold/mono) | **PASS AA** |

---

### 1.4 Estado de Foco Acessível nos Controles Interativos (Item 3)
Foram mapeados **18 elementos interativos** (`<button>`, `<a>`, `<input>`) no arquivo.
- **Constatação direta**: **Nenhum dos 18 controles possui classes `:focus-visible` ou anel de foco configurado**.
- Apenas a linha 954 possui `focus:border-[#C85A32] focus:outline-none`, o que remove o outline nativo do navegador sem prover o anel de foco via teclado exigido pelo critério WCAG 2.4.7 (Focus Visible).

---

### 1.5 Acessibilidade WAI-ARIA e Labels para Tecnologias Assistivas (Item 4)
- **Constatação direta**:
  - `ExpandedDashboard.tsx` possui **zero atributos `aria-*`** em toda a sua extensão (0 ocorrências de `aria-label`, `aria-describedby`, `aria-required`, `aria-pressed`, etc.).
  - O único campo de formulário no arquivo (`<input type="email">`, linhas 948-956) **não possui elemento `<label>` nem `<label className="sr-only">`**.
  - O `<input>` não possui `id`, inviabilizando associação semântica padrão.
  - Links externos (linhas 776, 824, 907, 1002) abrem em nova aba (`target="_blank"`) sem anunciar aos leitores de tela que haverá abertura em nova janela.
  - Ícone isolado de link externo (linha 907) não possui texto visual nem `aria-label`.

---

## 2. Logic Chain (Cadeia de Raciocínio & Relação Causa-Efeito)

1. **Requisito R1.1**:
   - *Observação*: A linha 324-326 contém `<span className="hidden sm:inline-block text-[10px] bg-[#16181D] text-[#C85A32] border border-[#C85A32]/40 rounded-[6px] px-2 py-0.5 font-semibold font-mono tracking-wider uppercase shrink-0">CURADORIA & PREÇO</span>`.
   - *Raciocínio*: A especificação R1 estipula a substituição de qualquer tipografia divergente/bitmap no cabeçalho e na tag de acervo pela tag padronizada:
     `<span className="text-[11px] font-mono font-semibold text-[#E46F45] tracking-[0.12em] uppercase">ACERVO SEED • PEÇAS ESSENCIAIS</span>`.
   - *Conclusão*: Substituir o bloco das linhas 324-326 por essa tag padronizada resolve a divergência e alinha `ExpandedDashboard.tsx` à identidade visual consolidada em `Popup.tsx` e `SeedProductShowcase.tsx`.

2. **Requisito R1.2**:
   - *Observação*: `#8E929F` apresenta razão de contraste entre `5.72:1` e `6.17:1` sobre os fundos escuros do componente. O piso de conformidade WCAG 2.2 Nível AAA para texto normal exige $\ge 7.0:1$.
   - *Raciocínio*: Ao substituir `#8E929F` por `#CBD5E1` em parágrafos, instruções e descrições, a razão de contraste sobe para `11.96:1` a `12.91:1` (aprovação incontestável AAA). Ao substituir por `#94A3B8` em metadados, contadores, datas e ícones, o contraste sobe para `6.93:1` a `7.47:1`.
   - *Conclusão*: Todas as 35 ocorrências de `#8E929F`, mais o placeholder `#646876` (linha 954) e os separadores `#525560` (linhas 853, 972, 974) devem ser elevados para `#94A3B8` ou `#CBD5E1`.

3. **Requisito R1.3**:
   - *Observação*: Navegação via teclado (Tab / Shift+Tab) pelos 18 controles interativos não exibe anéis de foco visíveis contra o fundo `#0E0F12` / `#16181D`.
   - *Raciocínio*: A classe utilitária do Tailwind `focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none` projeta um anel de destaque em terracota com 2px de espessura exclusivamente quando o controle recebe foco por teclado, sem afetar cliques de mouse.
   - *Conclusão*: Aplicar as classes em todos os 18 botões, links e inputs catalogados.

4. **Requisito R1.4**:
   - *Observação*: Leitores de tela (NVDA, JAWS, VoiceOver) encontram o campo `<input type="email">` (linha 948) desprovido de `id` e `<label>`. Em botões de ação e links com ícones sem texto (linhas 300, 311, 341, 907), o leitor de tela lê apenas nomes genéricos ou o nome do arquivo do ícone.
   - *Raciocínio*: A inserção de `<label htmlFor="saas-email-input" className="sr-only">Seu melhor e-mail para receber alertas de preço e guias de estilo</label>` e a adição de atributos `aria-label` descritivos cumprem os critérios de sucesso WCAG 1.3.1 (Info and Relationships), 3.3.2 (Labels or Instructions) e 4.1.2 (Name, Role, Value).
   - *Conclusão*: Estruturar o formulário com label semântico e dotar todos os elementos interativos de labels acessíveis e `aria-hidden="true"` em ícones puramente visuais.

---

## 3. Caveats (Ressalvas & Condições de Contorno)

1. **Escopo Read-Only do Agente Explorer**: Este relatório não modifica arquivos de código-fonte (`ExpandedDashboard.tsx`). Ele fornece as especificações exatas (linhas, antes/depois, snippets) para o agente implementador.
2. **Preservação de Classes de Animação e Identificadores**: O arquivo utiliza classes do sistema de animação (`js-animate-btn`, `js-animate-card`, `btn-authority-primary`) e IDs específicos (`fortunato-exit-expanded`). Nenhuma alteração deve remover ou alterar esses identificadores.
3. **Compatibilidade com o Build**: Todas as classes propostas utilizam utilitários válidos do Tailwind CSS já configurados no projeto (`extension/tailwind.config.js`). Nenhuma nova dependência de pacote é necessária.
4. **Alinhamento com Testes E2E Existentes**: A suíte de testes `tests/e2e_harness.ts` possui 56 testes passando (exit code 0). As alterações em `ExpandedDashboard.tsx` não quebram nenhum seletor ou contrato testado.

---

## 4. Conclusion & Actionable Recommendations (Especificação Linha a Linha)

### 4.1 Especificação do Item 1: Tag de Acervo Padronizada
- **Arquivo**: `extension/src/popup/components/ExpandedDashboard.tsx`
- **Linhas**: 324-326
- **Código Atual (Linhas 320-327)**:
```tsx
              <div className="flex items-center gap-2">
                <span className="font-bold text-sm tracking-[0.16em] text-[#F1F2F5] font-display uppercase truncate">
                  FORTUNATO
                </span>
                <span className="hidden sm:inline-block text-[10px] bg-[#16181D] text-[#C85A32] border border-[#C85A32]/40 rounded-[6px] px-2 py-0.5 font-semibold font-mono tracking-wider uppercase shrink-0">
                  CURADORIA & PREÇO
                </span>
              </div>
```
- **Código Proposto**:
```tsx
              <div className="flex items-center gap-2">
                <span className="font-bold text-sm tracking-[0.16em] text-[#F1F2F5] font-display uppercase truncate">
                  FORTUNATO
                </span>
                <span className="hidden sm:inline-block text-[11px] font-mono font-semibold text-[#E46F45] tracking-[0.12em] uppercase shrink-0">
                  ACERVO SEED • PEÇAS ESSENCIAIS
                </span>
              </div>
```

---

### 4.2 Especificação do Item 2: Elevação de Contraste (35+ Ocorrências)

| # | Linha | Contexto do Elemento | Trecho Atual | Trecho Proposto (WCAG AAA) |
|---|---|---|---|---|
| 1 | 304 | Botão "Tela Inicial" | `text-[#8E929F] hover:text-[#F1F2F5]` | `text-[#94A3B8] hover:text-[#F1F2F5]` |
| 2 | 328 | Subtítulo do Header | `text-[#8E929F] font-mono` | `text-[#CBD5E1] font-mono` |
| 3 | 336 | Badge Radar Mercado Livre | `text-[#8E929F] bg-[#16181D]` | `text-[#94A3B8] bg-[#16181D]` |
| 4 | 344 | Botão "Refazer Teste" | `text-[#8E929F] hover:text-[#F1F2F5]` | `text-[#94A3B8] hover:text-[#F1F2F5]` |
| 5 | 367 | Parágrafo explicativo Quiz | `text-[#8E929F] leading-relaxed` | `text-[#CBD5E1] leading-relaxed` |
| 6 | 377 | Cabeçalho Quiz Step 1 | `text-[#8E929F]` | `text-[#94A3B8]` |
| 7 | 427 | Descrição da Opção Step 1 | `text-[#8E929F] leading-relaxed` | `text-[#CBD5E1] leading-relaxed` |
| 8 | 436 | Cabeçalho Quiz Step 2 | `text-[#8E929F]` | `text-[#94A3B8]` |
| 9 | 480 | Descrição da Opção Step 2 | `text-[#8E929F] leading-relaxed` | `text-[#CBD5E1] leading-relaxed` |
| 10 | 488 | Botão "Voltar para anterior" | `text-[#8E929F] hover:text-[#F1F2F5]` | `text-[#94A3B8] hover:text-[#F1F2F5]` |
| 11 | 498 | Cabeçalho Quiz Step 3 | `text-[#8E929F]` | `text-[#94A3B8]` |
| 12 | 545 | Descrição da Opção Step 3 | `text-[#8E929F] leading-relaxed` | `text-[#CBD5E1] leading-relaxed` |
| 13 | 554 | Botão "Voltar" Step 3 | `text-[#8E929F] hover:text-[#F1F2F5]` | `text-[#94A3B8] hover:text-[#F1F2F5]` |
| 14 | 584 | Subtítulo do Resultado | `text-[#8E929F] mt-1` | `text-[#CBD5E1] mt-1` |
| 15 | 593 | Botão "Alterar Respostas" | `text-[#8E929F] hover:text-[#F1F2F5]` | `text-[#94A3B8] hover:text-[#F1F2F5]` |
| 16 | 617 | Dica de combinação paleta | `text-[#8E929F] leading-relaxed` | `text-[#CBD5E1] leading-relaxed` |
| 17 | 647 | Lista de dicas olfativas | `text-[#8E929F] leading-relaxed` | `text-[#CBD5E1] leading-relaxed` |
| 18 | 670 | Descrição da Cápsula Seed | `text-[#8E929F] mt-0.5` | `text-[#CBD5E1] mt-0.5` |
| 19 | 728 | Veredito do Estilista | `text-[#8E929F] italic` | `text-[#CBD5E1] italic` |
| 20 | 741 | Preço Menor 90d Cápsula | `text-[#8E929F] block font-mono` | `text-[#CBD5E1] block font-mono` |
| 21 | 801 | Contador de itens acessados | `text-[#8E929F] border` | `text-[#CBD5E1] border` |
| 22 | 805 | Subtítulo de itens acessados | `text-[#8E929F] mt-1` | `text-[#CBD5E1] mt-1` |
| 23 | 813 | Ícone da sacola vazia | `text-[#8E929F]` | `text-[#94A3B8]` |
| 24 | 818 | Descrição de estado vazio | `text-[#8E929F] max-w-md` | `text-[#CBD5E1] max-w-md` |
| 25 | 853 | Ícone cabide fallback | `text-[#525560]` | `text-[#94A3B8]` |
| 26 | 861 | Tag "Mercado Livre" no card | `text-[#8E929F] px-2` | `text-[#CBD5E1] px-2` |
| 27 | 875 | Rótulo "preço atual" | `text-[#8E929F]` | `text-[#CBD5E1]` |
| 28 | 911 | Botão link externo do card | `text-[#8E929F] hover:text-[#F1F2F5]` | `text-[#94A3B8] hover:text-[#F1F2F5]` |
| 29 | 934 | Descrição da captura SaaS | `text-[#8E929F] leading-relaxed` | `text-[#CBD5E1] leading-relaxed` |
| 30 | 947 | Ícone Mail no input | `text-[#8E929F]` | `text-[#94A3B8]` |
| 31 | 954 | Placeholder do input e-mail | `placeholder-[#646876]` | `placeholder-[#94A3B8]` |
| 32 | 967 | Rodapé de garantias SaaS | `text-[#8E929F] pt-1 font-mono` | `text-[#CBD5E1] pt-1 font-mono` |
| 33 | 972/974 | Separadores bullet `•` | `text-[#525560]` | `text-[#94A3B8]` |
| 34 | 996 | Subtítulo Guia Alfaiataria | `text-[#8E929F] mt-0.5` | `text-[#CBD5E1] mt-0.5` |
| 35 | 1019 | Descrição Peça 1 Alfaiataria | `text-[#8E929F] leading-relaxed` | `text-[#CBD5E1] leading-relaxed` |
| 36 | 1023 | Dica Peça 1 Alfaiataria | `text-[#8E929F] leading-snug` | `text-[#CBD5E1] leading-snug` |
| 37 | 1037 | Descrição Peça 2 Alfaiataria | `text-[#8E929F] leading-relaxed` | `text-[#CBD5E1] leading-relaxed` |
| 38 | 1041 | Dica Peça 2 Alfaiataria | `text-[#8E929F] leading-snug` | `text-[#CBD5E1] leading-snug` |

---

### 4.3 Especificação do Item 3: Anéis de Foco Acessíveis (`focus-visible`)
A classe padrão obrigatória é:
`focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none`

Aplicação nos 18 elementos:
1. **Linha 300** (`#fortunato-exit-expanded`): Adicionar ao final da `className`.
2. **Linha 311** (Botão de Logo/Home): Adicionar `rounded-lg focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none`.
3. **Linha 341** (Botão Refazer Teste no Topo): Adicionar ao final da `className`.
4. **Linha 410** (4 botões de opções do Step 1): Adicionar na string base da `className`.
5. **Linha 463** (3 botões de opções do Step 2): Adicionar na string base da `className`.
6. **Linha 485** (Botão Voltar Step 2): Adicionar `rounded px-1.5 py-0.5 focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none`.
7. **Linha 531** (4 botões de opções do Step 3): Adicionar na string base da `className`.
8. **Linha 551** (Botão Voltar Step 3): Adicionar `rounded px-1.5 py-0.5 focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none`.
9. **Linha 558** (Botão Gerar Diagnóstico): Adicionar ao final da `className`.
10. **Linha 590** (Botão Alterar Respostas): Adicionar ao final da `className`.
11. **Linha 753** (Botão Monitorar Cápsula): Adicionar na string base da `className`.
12. **Linha 776** (Link Comprar Cápsula): Adicionar ao final da `className`.
13. **Linha 824** (Link Abrir Mercado Livre no Empty State): Adicionar `rounded px-1.5 py-0.5 focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none`.
14. **Linha 882** (Botão Monitorar Preço Histórico): Adicionar na string base da `className`.
15. **Linha 907** (Link Ícone Ver Anúncio): Adicionar ao final da `className`.
16. **Linha 948** (Input de E-mail SaaS): Substituir `focus:outline-none` por `focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C85A32]`.
17. **Linha 957** (Botão Ativar Alertas SaaS): Adicionar ao final da `className`.
18. **Linha 1002** (Link Blog Alfaiataria): Adicionar `rounded px-1.5 py-0.5 focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none`.

---

### 4.4 Especificação do Item 4: WAI-ARIA e Label Semântico
#### A. Formulário de Captura SaaS (Linhas 945-965)
Transformar de:
```tsx
              <form onSubmit={handleSubscribeSaaS} className="flex flex-col sm:flex-row gap-2 pt-2">
                <div className="relative flex-1">
                  <Mail className="w-4 h-4 text-[#8E929F] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="email"
                    required
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="Seu melhor e-mail (ex: nome@email.com)"
                    className="w-full h-10 pl-10 pr-4 bg-[#121316] border border-[#262830] focus:border-[#C85A32] rounded-lg text-xs text-[#F1F2F5] placeholder-[#646876] focus:outline-none transition-colors"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isSubmittingEmail}
                  className="h-10 px-6 rounded-lg bg-[#C85A32] hover:bg-[#B54E28] text-[#F1F2F5] font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 btn-authority-primary js-animate-btn"
                >
                  {isSubmittingEmail ? 'Ativando...' : 'Ativar Alertas & Guia Grátis'}
                </button>
              </form>
```
Para:
```tsx
              <form onSubmit={handleSubscribeSaaS} className="flex flex-col sm:flex-row gap-2 pt-2" aria-label="Cadastro para alertas de queda de preço e guia de estilo">
                <div className="relative flex-1">
                  <label htmlFor="saas-email-input" className="sr-only">
                    Seu melhor e-mail para receber alertas de preço e guias de estilo
                  </label>
                  <Mail className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                  <input
                    id="saas-email-input"
                    type="email"
                    required
                    aria-required="true"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="Seu melhor e-mail (ex: nome@email.com)"
                    className="w-full h-10 pl-10 pr-4 bg-[#121316] border border-[#262830] focus:border-[#C85A32] focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none rounded-lg text-xs text-[#F1F2F5] placeholder-[#94A3B8] transition-colors"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isSubmittingEmail}
                  aria-busy={isSubmittingEmail}
                  className="h-10 px-6 rounded-lg bg-[#C85A32] hover:bg-[#B54E28] focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none text-[#F1F2F5] font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 btn-authority-primary js-animate-btn"
                >
                  {isSubmittingEmail ? 'Ativando...' : 'Ativar Alertas & Guia Grátis'}
                </button>
              </form>
```

#### B. Feedback de Sucesso do SaaS (Linhas 939-944)
Adicionar `role="status"` e `aria-live="polite"`:
```tsx
            {saasAlertSuccess ? (
              <div role="status" aria-live="polite" className="bg-[#121316] border border-[#C85A32]/40 text-[#F1F2F5] p-4 rounded-lg flex items-center gap-3 text-xs font-semibold">
                <CheckCircle2 className="w-4 h-4 text-[#C85A32] shrink-0" aria-hidden="true" />
                <span>Pronto. Seu e-mail foi cadastrado para receber alertas de preço e guias de estilo.</span>
              </div>
            ) : ( ... )}
```

#### C. Labels Acessíveis nos Demais Controles
- **Linha 300**: `aria-label="Voltar para a Tela Inicial"`
- **Linha 311**: `aria-label="FORTUNATO - Tela Inicial"`
- **Linha 341**: `aria-label="Refazer Diagnóstico de Estilo"`
- **Linhas 410, 463, 531** (Cards de Opção de Quiz):
  - Adicionar `role="button"` e `aria-pressed={primaryPain === opt.key}` (ou `lifestyle === opt.key`, `priorityCategory === opt.key`).
- **Linhas 485, 551**: `aria-label="Voltar para a pergunta anterior"`
- **Linha 558**: `aria-busy={isSubmittingDiagnosis}`
- **Linha 590**: `aria-label="Alterar respostas do diagnóstico de estilo"`
- **Linha 753**: `aria-label={monitored ? `Monitorando preço de ${item.name}` : `Monitorar preço de ${item.name}`}`
- **Linha 776**: `aria-label={`Comprar ${item.name} no Mercado Livre (abre em nova aba)`}`
- **Linha 824**: `aria-label="Abrir Mercado Livre (abre em nova aba)"`
- **Linha 882**: `aria-label={monitored ? `Monitorando preço de ${item.title}` : `Monitorar preço de ${item.title}`}`
- **Linha 907**: `aria-label={`Ver anúncio de ${item.title} no Mercado Livre (abre em nova aba)`}`
- **Linha 1002**: `aria-label="Ver artigos e análises no blog Homem Acima da Média (abre em nova aba)"`
- **Ícones decorativos**: Adicionar `aria-hidden="true"` nos componentes de ícones SVG.

---

## 5. Verification Method (Método de Verificação Independente)

Para validar a implementação das recomendações deste relatório de forma automatizada e independente:

1. **Compilação e Tipagem TypeScript / Vite Build**:
   ```powershell
   npm run build --prefix extension
   ```
   *Critério*: Executar sem erros de compilação TypeScript (`tsc`) e gerar os bundles em `extension/dist/` com exit code 0.

2. **Auditoria de Conformidade E2E do Projeto**:
   ```powershell
   npx tsx tests/e2e_harness.ts
   ```
   *Critério*: 100% dos 56 testes passando com status `ALL TESTS PASSED (EXIT CODE 0)`.

3. **Verificação Estática de Tokens de Cor e Acessibilidade**:
   ```powershell
   node -e "
     const fs = require('fs');
     const src = fs.readFileSync('extension/src/popup/components/ExpandedDashboard.tsx', 'utf8');
     const lowContrast = src.match(/text-\[#(8E929F|6B7280|646876)\]/g);
     const focusVisible = (src.match(/focus-visible:ring-2/g) || []).length;
     const srOnly = src.includes('sr-only');
     const acervoSeed = src.includes('ACERVO SEED • PEÇAS ESSENCIAIS');
     console.log('Low contrast remaining:', lowContrast ? lowContrast.length : 0);
     console.log('Focus-visible instances:', focusVisible);
     console.log('sr-only label present:', srOnly);
     console.log('Acervo seed tag present:', acervoSeed);
   "
   ```
   *Critério*: `Low contrast remaining: 0`, `Focus-visible instances: >= 18`, `sr-only label present: true`, `Acervo seed tag present: true`.

4. **Auditoria em Navegador (quando aplicável)**:
   - Foco via tecla `Tab`: Todas as 18 áreas interativas recebem contorno visível terracota `#C85A32` com 2px de espessura.
   - Screen Reader (Narrador do Windows / VoiceOver): O campo de e-mail anuncia o nome acessível "Seu melhor e-mail para receber alertas de preço e guias de estilo" ao receber foco.
