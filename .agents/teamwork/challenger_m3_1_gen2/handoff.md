# Adversarial Evaluation & Handoff Report — Challenger M3-1

**Milestone**: M3 — Salva-Compras DOM Extraction & Heuristics  
**Agent**: Challenger M3-1 (`challenger_m3_1_gen2`)  
**Target Code**: `extension/src/content-script/index.ts`  
**Parent Agent ID**: `de7dcc1b-1a1e-43c6-82d8-db04661dc304`  
**Binary Verdict**: **`REQUEST_CHANGES`**  
**Overall Risk Assessment**: **HIGH**

---

## 1. Observation

### 1.1 Direct Source Code Observations
Investigation of `extension/src/content-script/index.ts` revealed three logical failure modes:

1. **Greedy Shirt Matching in `findBestCuratedAlternative` (lines 627–634)**:
   ```typescript
   // 1. Camisa de Linho / Camisa Social / Camisa Casual de Verão
   if (/(camisa|social|linho|bata|manga longa|manga curta|gola padre|guayabera)/i.test(titleLower)) {
     const pureLinen = safeCatalog.find((p) => p.id === 'MLB3418529011' || /linho puro/i.test(p.title));
     if (pureLinen) return pureLinen;
     const anyLinen = safeCatalog.find((p) => /linho/i.test(p.title));
     if (anyLinen) return anyLinen;
   }
   ```
   *Observation*: The word `social` is evaluated as a standalone token before checking pants (`calça|chino|sarja|alfaiataria`) or footwear (`tênis|sapato|loafer|oxford`). Because "social" is an adjective commonly modifying pants (`Calça Social`) and shoes (`Sapato Social`), this causes non-shirt items to be treated as shirts.

2. **Greedy Shirt Classification Masking Pants and Footwear in `analyzeSalvaCompras` (lines 691–696, 704–724)**:
   ```typescript
   const isSummerOrShirt =
     /camisa|camiseta|polo|linho|bata|social|casual|ver[aã]o/i.test(cleanTitle) &&
     !/t[eé]rmica|dry\s*fit|ciclismo|futebol|academia/i.test(cleanTitle);

   const isTailoringPants = /cal[cç]a|chino|sarja|alfaiataria/i.test(cleanTitle);
   const isFootwear = /sapato|loafer|tenis|t[eé]nis|mocassim|bota/i.test(cleanTitle);
   ```
   *Observation*: `isSummerOrShirt` includes `social`, `casual`, and `verão`. In the subsequent `if (isSummerOrShirt) ... else if (isTailoringPants) ... else if (isFootwear)` structure, any pants or footwear containing `social`, `casual`, or `verão` in their title (e.g. `Calça Social Masculina`, `Sapato Social Preto`, `Loafer Masculino Casual Verão`) enter `isSummerOrShirt`. If they have synthetic materials (such as PU leather on shoes), they are misdiagnosed as shirts made of polyester (`fabricDetected: 'Poliéster Sintético'`), giving the user a nonsensical critique about shirts trapping body heat and recommending a linen shirt.

3. **Incomplete Sportswear Exclusion in `analyzeSalvaCompras` (line 693)**:
   ```typescript
   !/t[eé]rmica|dry\s*fit|ciclismo|futebol|academia/i.test(cleanTitle)
   ```
   *Observation*: The regex uses `dry\s*fit`. The token `\s` does NOT match the hyphen `-`. Furthermore, it does not match Nike's official spelling `dri-fit` / `drifit`, nor sportswear terms `corrida` or `treino`. Athletic running shirts such as `Camiseta Dry-Fit Corrida Masculina` or `Camiseta Dri-FIT Treino` bypass the exclusion and trigger false alarms.

### 1.2 Verbatim Empirical Tool Execution & Output
Empirical reproduction commands executed from project root:

1. **Reproduction of Category Inversion in Curated Alternative Engine**:
   ```powershell
   npx tsx -e "import { findBestCuratedAlternative } from './extension/src/content-script/index.ts'; console.log('Calça Social Alt:', findBestCuratedAlternative('Calça Social Masculina Slim').title); console.log('Sapato Social Alt:', findBestCuratedAlternative('Sapato Social Masculino Couro').title);"
   ```
   Verbatim Output:
   ```text
   Calça Social Alt: Camisa Masculina 100% Linho Puro Manga Longa Slim Tradicional
   Sapato Social Alt: Camisa Masculina 100% Linho Puro Manga Longa Slim Tradicional
   ```
   *Failure*: The alternative engine recommends a 100% Linho Puro **shirt** when the user is viewing **pants** or **shoes**.

2. **Reproduction of Misdiagnosis & Cross-Category Replacement in `analyzeSalvaCompras`**:
   ```powershell
   npx tsx -e "import { analyzeSalvaCompras } from './extension/src/content-script/index.ts'; const res = analyzeSalvaCompras('Sapato Social Masculino Preto', { materialPrincipal: 'Material Sintético PU', raw: {} }, { sellerType: 'official_store', hasMedal: false, isOfficialStore: true, isReputable: true, sellerDetected: true }); console.log('Critique:', res.stylistCritique); console.log('Alt Title:', res.curatedAlternative?.title);"
   ```
   Verbatim Output:
   ```text
   Critique: ⚠️ Dica de Tecido: Peça confeccionada em Material Sintético PU. No dia a dia masculino, tecidos puramente sintéticos esquentam e perdem a estrutura rapidamente. Priorize fibras nobres naturais.
   Alt Title: Camisa Masculina 100% Linho Puro Manga Longa Slim Tradicional
   ```
   *Failure*: A pair of dress shoes (`Sapato Social`) made of PU is evaluated under the shirt logic, diagnosed with the shirt copy ("tecidos puramente sintéticos esquentam"), and recommends buying a linen shirt instead of leather shoes.

3. **Reproduction of Sportswear False Alarm (Hyphenated Dry-Fit & Running)**:
   ```powershell
   npx tsx -e "import { analyzeSalvaCompras } from './extension/src/content-script/index.ts'; const res = analyzeSalvaCompras('Camiseta Dry-Fit Corrida Masculina', { composicao: '100% Poliester', raw: {} }, { sellerType: 'official_store', hasMedal: false, isOfficialStore: true, isReputable: true, sellerDetected: true }); console.log('Triggered:', res.triggered, 'Reason:', res.reason, 'Alt:', res.curatedAlternative?.title);"
   ```
   Verbatim Output:
   ```text
   Triggered: true Reason: alerta_tecido Alt: Camisa Masculina 100% Linho Puro Manga Longa Slim Tradicional
   ```
   *Failure*: An athletic 100% polyester running shirt (`Camiseta Dry-Fit Corrida`) triggers a false positive "Dica de Tecido" alarm and tells the user to replace it with a pure linen dress shirt.

4. **Empirical Challenger Suite Execution (`tests/adversarial_salva_compras_challenger.test.ts`)**:
   ```powershell
   npx tsx tests/adversarial_salva_compras_challenger.test.ts
   ```
   Output:
   ```text
   Total Probes: 38 | Passed: 37 | Failed: 1
   ❌ SOME PROBES FAILED (EXIT CODE 1)
   ```
   Probe 2.10 failed because `Calça Alfaiataria Masculina Slim Social` matched `social` under `isSummerOrShirt` and recommended a linen shirt instead of pants.

---

## 2. Logic Chain

```
[Observation 1.1: 'social' token inside shirt regex at line 628]
                         │
                         ▼
[Step 1: Token Matching in Portuguese Menswear]
In Brazilian e-commerce, 'social' is an adjective applied across categories:
  - 'Camisa Social' (shirt)
  - 'Calça Social' (pants)
  - 'Sapato Social' (footwear)
  - 'Terno Social' (suit)
                         │
                         ▼
[Step 2: Rule Priority Collision]
findBestCuratedAlternative evaluates:
  Rule 1: /(camisa|social|linho...)/i -> matches any title with 'social'
  Rule 3: /(calça|chino|sarja|alfaiataria...)/i -> never reached for 'Calça Social'
  Rule 4: /(tênis|sapato|loafer...)/i -> never reached for 'Sapato Social'
                         │
                         ▼
[Step 3: Verification of Bad Recommendation]
Observation 1.2 Probe 1 confirms:
  findBestCuratedAlternative('Calça Social Masculina Slim') => Linen Shirt
  findBestCuratedAlternative('Sapato Social Masculino Couro') => Linen Shirt
                         │
                         ▼
[Step 4: Cascade to analyzeSalvaCompras]
isSummerOrShirt includes /social|casual|verão/.
When evaluating 'Sapato Social' or 'Loafer Casual Verão':
  isSummerOrShirt = true
  isTailoringPants / isFootwear = bypassed
  If PU leather or synthetic: fabricDetected = 'Poliéster Sintético'
  curatedAlternative = 'Camisa 100% Linho Puro'
Observation 1.2 Probe 2 proves this empirical failure.
                         │
                         ▼
[Step 5: Sportswear Exclusion Failure]
Regex /dry\s*fit/ does not match '-' (hyphen) or 'dri-fit' or 'corrida'.
Observation 1.2 Probe 3 proves athletic shirts trigger false alarms.
                         │
                         ▼
[Conclusion: User Trust & Conversion Hazard]
Recommending a linen shirt when viewing dress shoes or dress pants,
and alarming buyers about athletic running shirts, directly violates
the Core UX and trust contract of the extension. REQUEST_CHANGES.
```

---

## 3. Adversarial Challenge Report

### Challenge Summary
**Overall Risk Assessment**: **HIGH**

### Challenges

#### Challenge 1 (High Severity): Category Inversion in `findBestCuratedAlternative`
- **Assumption Challenged**: The assumption that the word `social` identifies a shirt.
- **Attack Scenario**: User browses Mercado Livre for dress pants (`Calça Social Masculina Slim Alfaiataria`) or dress shoes (`Sapato Social Masculino Oxford`).
- **Blast Radius**: The extension displays a consultative pre-purchase card telling the user: "Ver Peça Superior Recomendada ↗" and links to a R$ 132 linen shirt. The user is confused by the irrelevant replacement, undermining credibility and driving 0 conversions.
- **Mitigation**:
  1. In `findBestCuratedAlternative`, evaluate Calçados (`sapato|loafer|tenis|oxford|derby|bota|chelsea|mocassim`) and Calças (`calça|chino|sarja|alfaiataria|chino|bermuda`) **BEFORE** evaluating shirts.
  2. Replace the standalone word `social` in the shirt regex with `(camisa|blusa)\s+social`.

#### Challenge 2 (High Severity): Greedy Adjectives in `analyzeSalvaCompras` Masking Pants & Footwear
- **Assumption Challenged**: The assumption that titles with `social`, `casual`, or `verão` are shirts.
- **Attack Scenario**: User browses synthetic footwear (`Sapato Social Masculino Preto` or `Loafer Masculino Casual Verão` with PU material).
- **Blast Radius**: The system classifies the shoe as a shirt, claims it is "Poliéster Sintético" that "esquenta no calor e perde a estrutura", and offers a linen shirt as an alternative.
- **Mitigation**:
  1. In `analyzeSalvaCompras`, determine `isFootwear` and `isTailoringPants` first.
  2. Guard `isSummerOrShirt` with `!isFootwear && !isTailoringPants`.
  3. Ensure `isSummerOrShirt` requires an explicit garment noun (`camisa|camiseta|polo|linho|bata|guayabera`) or qualified phrase (`(camisa|blusa)\s+social`).

#### Challenge 3 (Medium Severity): Incomplete Sportswear Exclusion Regex
- **Assumption Challenged**: The assumption that `dry\s*fit` captures all performance athletic apparel.
- **Attack Scenario**: User browses athletic running apparel labeled `Camiseta Dry-Fit Corrida Masculina` or Nike `Camiseta Dri-FIT Treino` (100% polyester).
- **Blast Radius**: False positive warning on an athletic garment where 100% polyester is standard and necessary for moisture wicking.
- **Mitigation**:
  Update the exclusion regex to:
  `!/t[eé]rmica|dr[yi][\s-]*fit|ciclismo|futebol|academia|corrida|treino|esportiv[ao]/i.test(cleanTitle)`.

---

## 4. Stress Test Results Summary

| Scenario | Expected Behavior | Actual Behavior | Result |
|---|---|---|---|
| False Linen (100% Poliéster) | Trigger `alerta_tecido` ("Cilada do Falso Linho") | Triggered `alerta_tecido` with proper critique | **PASS** |
| False Linen (Poliéster, Sintético, Microfibra) | Trigger `alerta_tecido` | Triggered `alerta_tecido` | **PASS** |
| Legitimate 100% Linho Puro | No trigger (`triggered: false`) | No trigger (`triggered: false`) | **PASS** |
| Legitimate Linho + Algodão Blend | No trigger (`triggered: false`) | No trigger (`triggered: false`) | **PASS** |
| Legitimate Algodão Pima / Modal | No trigger (`triggered: false`) | No trigger (`triggered: false`) | **PASS** |
| Sportswear (`Camiseta Dry Fit Academia`) | No trigger | No trigger | **PASS** |
| Sportswear (`Camiseta Dry-Fit Corrida`) | No trigger | **Triggered `alerta_tecido`** | **FAIL (Finding 3)** |
| Tailoring Pants (`Calça Alfaiataria 100% Poly`) | Trigger `alerta_tecido` ("Sintético sem Elastano"), recommend Chino | Triggered, but if title has "social", recommends Linen Shirt | **FAIL (Finding 1 & 2)** |
| Footwear (`Sapato Social PU`) | Trigger `alerta_tecido`, recommend leather shoe | Claims shoe is polyester shirt, recommends Linen Shirt | **FAIL (Finding 1 & 2)** |
| Seller Rating 4.3★ on Platinum | Trigger `alerta_vendedor` ("4.3★") | Triggered `alerta_vendedor` | **PASS** |
| Unverified Seller 4.8★ (no medal) | Trigger `alerta_vendedor` ("sem medalha") | Triggered `alerta_vendedor` | **PASS** |
| Compound False Linen + Unverified Seller | Trigger `reason: 'ambos'`, badge `⚠️ ALERTA DE COMPRA` | Triggered `ambos`, badge `⚠️ ALERTA DE COMPRA` | **PASS** |
| Hostile / Corrupted DOM (null, empty, 100k chars) | Safe fallback, 0 errors, linear time | Safe fallback, 0 errors, <2ms execution | **PASS** |

---

## 5. Caveats

1. **Review-Only Constraint**: In accordance with the Challenger protocol, no implementation code in `extension/src/` was modified. All findings were identified via static inspection and confirmed through empirical test execution.
2. **Curated Catalog Invariants**: The static curated catalog (`CURATED_FISHED_PRODUCTS`) contains valid items across all four categories (Linen Shirt: `MLB3418529011`, Modal Tee: `MLB3312984129`, Chino Pants: `MLB3219847120`, Leather Shoes: `MLB2981746201`). The defect is entirely in the pattern matching and category resolution in `extension/src/content-script/index.ts`.

---

## 6. Conclusion

**Binary Verdict**: **`REQUEST_CHANGES`**

While the core DOM extractors (`extractSpecificationsFromDOM`, `extractSellerReputationFromDOM`) and the majority of fabric/seller heuristics are well-designed and resilient to malformed DOM structures, the Salva-Compras engine suffers from category collision defects:
1. `findBestCuratedAlternative` erroneously classifies any product with the word `social` as a shirt, recommending a linen shirt for dress pants and dress shoes.
2. `analyzeSalvaCompras` allows generic adjectives (`social`, `casual`, `verão`) to route pants and shoes through shirt evaluation logic.
3. Sportswear exclusion omits hyphenated `dry-fit`, `dri-fit`, and `corrida`, causing false positive alarms on athletic clothing.

Worker M3 must apply the scoped mitigations to `extension/src/content-script/index.ts`.

---

## 7. Verification Method

To independently verify these findings, run the following commands:

1. **Run the 4 Empirical Bug Reproduction Probes**:
   ```powershell
   npx tsx -e "import { findBestCuratedAlternative, analyzeSalvaCompras } from './extension/src/content-script/index.ts'; console.log('BUG 1 Calça Social:', findBestCuratedAlternative('Calça Social Masculina Slim').title); console.log('BUG 1 Sapato Social:', findBestCuratedAlternative('Sapato Social Masculino Couro').title); console.log('BUG 2 Dry-Fit:', analyzeSalvaCompras('Camiseta Dry-Fit Corrida Masculina', { composicao: '100% Poliester', raw: {} }, { sellerType: 'official_store', hasMedal: false, isOfficialStore: true, isReputable: true, sellerDetected: true }).triggered); console.log('BUG 3 Calça Alt:', analyzeSalvaCompras('Calça Social Masculina', { composicao: '100% Poliester', raw: {} }, { sellerType: 'official_store', hasMedal: false, isOfficialStore: true, isReputable: true, sellerDetected: true }).curatedAlternative?.title);"
   ```

2. **Execute the Full Adversarial Challenger Suite**:
   ```powershell
   npx tsx tests/adversarial_salva_compras_challenger.test.ts
   ```

3. **Files to Inspect**:
   - `extension/src/content-script/index.ts`: lines 627–652 (`findBestCuratedAlternative`) and lines 691–724 (`analyzeSalvaCompras`).
