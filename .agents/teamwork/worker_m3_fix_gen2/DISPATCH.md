# Task Assignment — Worker M3 Fix (Salva-Compras Category Collision Mitigations)

## Mission
Fix the 3 category collision and sportswear exclusion defects in `extension/src/content-script/index.ts` identified by Challenger 1 and Challenger 2 during Gate Milestone 3 Iteration 1.

## Write Ownership
You have EXCLUSIVE write ownership of:
- `extension/src/content-script/index.ts`
Do NOT modify any other files.

## Mandatory Integrity Warning
DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A teamwork_auditor will independently verify your work. Integrity violations WILL be detected and your work WILL be rejected.

## Input Documents to Read
1. `c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\ORIGINAL_REQUEST.md` (§R3, §AC)
2. `c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\orchestrator_affiliate_gen2\PROJECT.md`
3. `c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\challenger_m3_1_gen2\handoff.md` (Defect analysis & empirical test cases)
4. `c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\challenger_m3_2_gen2\handoff.md` (Defect analysis & empirical test cases)
5. `c:\Users\Vaio\Documents\Elite-Bot\extension\src\content-script\index.ts`

## Specific Defect Fixes Required in `extension/src/content-script/index.ts`

### 1. Fix Category Priority in `findBestCuratedAlternative`:
Currently, lines 627–634 match the bare token `social` as a shirt before checking pants or footwear. Because Brazilian menswear commonly uses "social" for pants (`Calça Social`) and shoes (`Sapato Social`), this causes non-shirts to recommend a linen shirt (`MLB3418529011`).
**Fix**:
- Evaluate Calçados (`/(t[eê]nis|sapato|loafer|oxford|derby|bota|chelsea|mocassim)/i`) and Calças (`/(cal[cç]a|chino|sarja|alfaiataria|bermuda)/i`) BEFORE evaluating shirts.
- In the shirt matcher, replace the standalone `social` token with `(camisa|blusa)\s+social` so that "Calça Social" or "Sapato Social" does not trigger the shirt rule.

### 2. Fix Greedy Shirt Classification in `analyzeSalvaCompras`:
Currently, `isSummerOrShirt` includes `social`, `casual`, and `verão`. When a pair of shoes or pants has `social` or `casual` in its title (e.g., `Sapato Social Preto`, `Loafer Masculino Casual Verão`) and has synthetic PU material, it enters `isSummerOrShirt`, claims it is a polyester shirt, and recommends a linen shirt.
**Fix**:
- Determine `isFootwear` and `isTailoringPants` first.
- Guard `isSummerOrShirt` with `!isFootwear && !isTailoringPants`.
- Require an explicit garment noun (`camisa|camiseta|polo|linho|bata|guayabera`) or qualified phrase (`(camisa|blusa)\s+social`) for `isSummerOrShirt`.

### 3. Fix Sportswear Exclusion Regex in `analyzeSalvaCompras`:
Currently, the regex `/dry\s*fit/` does not match hyphenated `dry-fit`, Nike's trademark `dri-fit`, or `corrida`/`treino`.
**Fix**:
- Update the sportswear exclusion regex to:
  `!/t[eé]rmica|dr[yi][\s-]*fit|ciclismo|futebol|academia|corrida|treino|esportiv[ao]/i.test(cleanTitle)`.

## Verification Commands
After applying these fixes in `extension/src/content-script/index.ts`, run:
1. `npx tsx tests/adversarial_salva_compras_challenger.test.ts` (All 38 probes must PASS)
2. `npx tsx tests/adversarial_m3_2_shadow_dom_a11y.ts` (All 23 probes must PASS)
3. `cd extension; npm run build; cd ..` (Exit code 0, 0 TS errors)
4. `npx tsx tests/e2e_harness.ts` (56/56 PASS)
5. `npx tsx tests/test_r1_accessibility.ts` (20/20 PASS)
6. `npx tsx tests/stress_content_script_r2.ts` (21/21 PASS)
7. `npx tsx tests/keyword_engine.test.ts` (15/15 PASS)

Document all commands and verbatim outputs in your `handoff.md` (`c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\worker_m3_fix_gen2\handoff.md`).


## 2026-11-10T23:25:58Z
You are Worker M3 Fix. Fix the category collision and sportswear exclusion defects in extension/src/content-script/index.ts.

MANDATORY INTEGRITY WARNING:
DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A teamwork_auditor will independently verify your work. Integrity violations WILL be detected and your work WILL be rejected.

Working directory: c:\Users\Vaio\Documents\Elite-Bot
Your state folder: c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\worker_m3_fix_gen2\
Read your task description in: c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\worker_m3_fix_gen2\DISPATCH.md
Read the immutable request in: c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\ORIGINAL_REQUEST.md
Read the project blueprint in: c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\orchestrator_affiliate_gen2\PROJECT.md
Read Challenger 1's report in: c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\challenger_m3_1_gen2\handoff.md
Read Challenger 2's report in: c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\challenger_m3_2_gen2\handoff.md
Your exclusive write target: extension/src/content-script/index.ts ONLY.

Apply the 3 scoped mitigations:
1. Re-order findBestCuratedAlternative so Calçados and Calças are evaluated before Camisas, and replace bare "social" with "(camisa|blusa)\\s+social".
2. In analyzeSalvaCompras, evaluate isFootwear and isTailoringPants first, guard isSummerOrShirt with !isFootwear && !isTailoringPants, and require explicit garment nouns.
3. Update sportswear exclusion regex to /t[eé]rmica|dr[yi][\\s-]*fit|ciclismo|futebol|academia|corrida|treino|esportiv[ao]/i.

Run all 7 test suites:
npx tsx tests/adversarial_salva_compras_challenger.test.ts
npx tsx tests/adversarial_m3_2_shadow_dom_a11y.ts
cd extension; npm run build; cd ..
npx tsx tests/e2e_harness.ts
npx tsx tests/test_r1_accessibility.ts
npx tsx tests/stress_content_script_r2.ts
npx tsx tests/keyword_engine.test.ts

Document all outputs in: c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\worker_m3_fix_gen2\handoff.md
Update progress.md in your state folder.
Send a message to your parent when done.
