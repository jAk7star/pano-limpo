---
name: visual-motion-lab-test
description: >-
  Token-efficient test and verification runbook for the Elite-Bot Visual & Motion
  Lab (landing-lab.html, Paper Shaders Inspector, ShaderButton, and Puck editor).
  Use ONLY when testing, auditing, or verifying the lab—not for creating new features.
---

# Visual & Motion Lab — Fluxo de Teste Econômico (Low-Token)

Use esta skill **apenas para testar/validar** o Lab visual (`extension/src/editor/landingLab.tsx`, `ShaderButton.tsx`, `puck.config.tsx`). Não leia os arquivos-fonte inteiros antes de rodar as checagens.

## Regras de Economia de Tokens

1. **Zero leitura especulativa:** Rode primeiro o script de verificação rápida. Só abra arquivos se houver erro de compilação ou falha de teste.
2. **Um único subagente `browser` (`Model: "flash"`):** Quando precisar de validação visual/WebGL ao vivo, envie um checklist único e objetivo ao subagente `browser` em vez de múltiplos turnos.
3. **Reaproveitar servidor Vite:** Nunca suba um novo `vite` se a porta `5173` já estiver respondendo.

## Passo 1 — Verificação Estática + Unitária (1 comando)

Execute na raiz do repositório:

```powershell
powershell -ExecutionPolicy Bypass -File .agents/skills/visual-motion-lab-test/scripts/verify-lab.ps1
```

Esse script valida em sequência (`tsc && vite build` + `tests/test_puck_editor.ts`) e verifica se `http://localhost:5173/landing-lab.html` está ativo.

## Passo 2 — Verificação ao Vivo no Navegador (somente se necessário)

Só execute este passo se a mudança envolver **shader, animação contínua, layout ou Inspector**:

1. Se a porta `5173` estiver fechada (reportado pelo Passo 1), inicie em background (`IsDaemon: true`, `WaitMsBeforeAsync: 500`):
   `cd extension; npx vite --port 5173 --strictPort`
2. Delegue ao subagente `browser` (`Model: "flash"`) com este checklist enxuto:
   - Abrir `http://localhost:5173/landing-lab.html`
   - Confirmar `0` erros no console e `0` erros de página
   - Se testar animação cíclica: garantir `Pulsing (Cíclico)` + `Forçar loop` ativos, mover o cursor para fora do botão `(10, 10)`, alterar uma cor/slider no **Inspector** e comparar 2 screenshots com ~700 ms de intervalo para provar continuidade sem hover
   - Retornar apenas: status pass/fail, lista de erros do console (se houver) e caminho do screenshot final

## Critério de Aprovação

- `verify-lab.ps1` sai com código `0` (`tsc`, `vite build` e `2/2` testes Puck).
- `0` erros no console do navegador e continuidade visual confirmada no screenshot quando aplicável.
