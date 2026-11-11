# Challenger M3-1 Dispatch

## Mission
Adversarially challenge and stress-test the Salva-Compras DOM extraction and heuristic analysis in `extension/src/content-script/index.ts`.

## Relevant Files to Read
- `c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\ORIGINAL_REQUEST.md` (§R3)
- `c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\orchestrator_affiliate_gen2\PROJECT.md`
- `c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\worker_m3_gen2\handoff.md`
- `c:\Users\Vaio\Documents\Elite-Bot\extension\src\content-script\index.ts`

## Challenge Focus
1. **Adversarial Input Testing for `analyzeSalvaCompras`**:
   - Test false linen combinations: `Camisa Linho` with specs `100% Poliéster`, `Poliéster`, `Sintético`.
   - Test legitimate linen: `Camisa 100% Linho` with legitimate specs.
   - Test sportswear exclusion: `Camiseta Dry Fit Academia`, `Camisa Térmica Ciclismo` with polyester (must NOT flag false positive).
   - Test seller reputation variations: rating 4.1 vs 4.8, official store vs unverified seller.
2. **Stress Testing of DOM Extractors**:
   - Feed corrupted, null, empty, or multi-nested DOM structures to `extractSpecificationsFromDOM` and `extractSellerReputationFromDOM`.
3. **Execution**:
   - Write a standalone test script under `tests/` or execute via `npx tsx` to empirically prove correctness and resilience.
   - Run existing suites: `npx tsx tests/e2e_harness.ts`, `tests/stress_content_script_r2.ts`.
4. Output your verdict (`APPROVE` or `REQUEST_CHANGES`) in `handoff.md` in your state folder (`c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\challenger_m3_1_gen2\handoff.md`).


## 2026-11-10T23:10:21Z
You are Challenger M3-1. Adversarially challenge the Salva-Compras DOM extractors and heuristic analysis in extension/src/content-script/index.ts.
Working directory: c:\Users\Vaio\Documents\Elite-Bot
Your state folder: c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\challenger_m3_1_gen2\
Read your task description in: c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\challenger_m3_1_gen2\DISPATCH.md
Read the immutable request in: c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\ORIGINAL_REQUEST.md
Read the project blueprint in: c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\orchestrator_affiliate_gen2\PROJECT.md
Read Worker M3's handoff in: c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\worker_m3_gen2\handoff.md
Stress test extractSpecificationsFromDOM, extractSellerReputationFromDOM, analyzeSalvaCompras, and findBestCuratedAlternative with edge cases (false linen, legitimate linen, sportswear, corrupted DOM).
Run tests:
npx tsx tests/e2e_harness.ts
npx tsx tests/stress_content_script_r2.ts
Write your adversarial evaluation and binary verdict (APPROVE or REQUEST_CHANGES) to: c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\challenger_m3_1_gen2\handoff.md
Send a message to your parent when done.
