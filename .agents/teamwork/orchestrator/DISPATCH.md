# Dispatch Tasks

## 2026-11-09T23:49:23Z

Executar as Etapas 2 e 3 do plano de manutenção visual e acessibilidade para o projeto Elite-Bot / Fortunato.

Integrity mode: development

## Requirements

### R1. Manutenção Visual e Acessibilidade em ExpandedDashboard.tsx e Popup.tsx (Etapa 2)
Em `ExpandedDashboard.tsx` e `Popup.tsx`:
- Substituir qualquer tipografia divergente/bitmap no cabeçalho e na tag de acervo pela tag padronizada: `<span className="text-[11px] font-mono font-semibold text-[#E46F45] tracking-[0.12em] uppercase">ACERVO SEED • PEÇAS ESSENCIAIS</span>`.
- Elevar o contraste de textos secundários e metadados de `#8E929F` / `#6B7280` para `#94A3B8` / `#CBD5E1` (WCAG AAA).
- Adicionar estados de foco acessíveis `:focus-visible` nos botões e links (`focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none`).
- Adicionar atributos WAI-ARIA e `<label className="sr-only">` nos campos de formulário e inputs.

### R2. Sincronização de Estilos do Content Script e Testes (Etapa 3)
- Em `extension/src/content-script/index.ts`, sincronizar os estilos injetados no Shadow DOM aberto sob o host `#ham-upgrade-host` (`:host { all: initial; }`) com a nova hierarquia de fontes e cores, preservando estritamente os contratos testados.
- Executar o build da extensão (`npm run build` dentro de `extension/`).
- Executar a suíte completa de testes (`npx tsx tests/e2e_harness.ts`) garantindo que todos os 56 testes permaneçam 100% aprovados com exit code 0.

## Verification Resources
- Build da extensão: `npm run build` dentro de `extension/`
- Suíte completa de testes: `npx tsx tests/e2e_harness.ts`

## Acceptance Criteria

### Integridade Visual e Acessibilidade (Etapa 2)
- [ ] O cabeçalho e a tag de acervo utilizam a tag padronizada `<span className="text-[11px] font-mono font-semibold text-[#E46F45] tracking-[0.12em] uppercase">ACERVO SEED • PEÇAS ESSENCIAIS</span>` em `ExpandedDashboard.tsx` e `Popup.tsx`.
- [ ] Textos secundários e metadados utilizam `#94A3B8` ou `#CBD5E1` (WCAG AAA) no lugar de `#8E929F` ou `#6B7280`.
- [ ] Todos os botões e links possuem classes de foco acessível `focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none`.
- [ ] Campos de formulário e inputs possuem atributos WAI-ARIA e `<label className="sr-only">`.

### Sincronização e Validação do Content Script (Etapa 3)
- [ ] Em `extension/src/content-script/index.ts`, os estilos injetados no Shadow DOM aberto sob `#ham-upgrade-host` refletem a nova hierarquia de fontes e cores, mantendo `:host { all: initial; }` e os contratos testados.
- [ ] O comando `npm run build` executado na pasta `extension/` conclui com sucesso sem erros de compilação TypeScript ou bundling do Vite.
- [ ] A execução de `npx tsx tests/e2e_harness.ts` passa em todos os 56 testes com exit code 0.


## 2026-11-10T01:29:57Z

The server was restarted. Please resume execution of Etapa 2 and Etapa 3. Check on the status of your subagents (m5_explorer_1, m5_explorer_2, m5_explorer_3), revive or re-spawn them as needed, and continue through the implementation, review, challenge, and audit gates per your plan.
