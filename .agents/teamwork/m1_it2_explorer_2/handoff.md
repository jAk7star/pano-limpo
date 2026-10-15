# Handoff Report — Explorer 2: Seed Data & Checklist Flag Specialist

**Milestone**: Milestone 1 Iteration 2  
**Target Concern**: Challenge 2 (Seed Data Discrepancy on `is_essential_checklist`)  
**Artifacts Produced**:
- `remediation_plan.md` (detailed explanation & unified diff patches)
- `handoff.md` (formal 5-component report)

---

## 1. Observation

1. **Migration Discrepancy**:
   - File: `supabase/migrations/20261014000001_men_upgrade_ecosystem.sql`
   - Lines 731–741:
     ```sql
             'https://www.mercadolivre.com.br/calca-jeans-slim?matt_tool=elitebot',
             'https://homemacimadamedia.com/artigos/calca-jeans-guia-estilo',
             FALSE,
             NOW()
         )
         ON CONFLICT (slug) DO UPDATE
         SET current_price = EXCLUDED.current_price,
             lowest_price_90d = EXCLUDED.lowest_price_90d,
             updated_at = NOW()
         RETURNING id INTO v_comp1_id;
     ```
   - Lines 757–767:
     ```sql
             'https://www.amazon.com.br/dp/B0MODALPRETO?tag=homemacimadamedia-20',
             'https://homemacimadamedia.com/artigos/camiseta-modal-guia-estilo',
             FALSE,
             NOW()
         )
         ON CONFLICT (slug) DO UPDATE
         SET current_price = EXCLUDED.current_price,
             lowest_price_90d = EXCLUDED.lowest_price_90d,
             updated_at = NOW()
         RETURNING id INTO v_comp2_id;
     ```

2. **Seed Discrepancy**:
   - File: `supabase/seed.sql`
   - Lines 377–386:
     ```sql
             'https://www.mercadolivre.com.br/calca-jeans-slim?matt_tool=elitebot',
             'https://homemacimadamedia.com/artigos/calca-jeans-guia-estilo',
             FALSE,
             NOW()
         )
         ON CONFLICT (slug) DO UPDATE
         SET current_price = EXCLUDED.current_price,
             lowest_price_90d = EXCLUDED.lowest_price_90d,
             updated_at = NOW()
         RETURNING id INTO v_comp1_id;
     ```
   - Lines 402–411:
     ```sql
             'https://www.amazon.com.br/dp/B0MODALPRETO?tag=homemacimadamedia-20',
             'https://homemacimadamedia.com/artigos/camiseta-modal-guia-estilo',
             FALSE,
             NOW()
         )
         ON CONFLICT (slug) DO UPDATE
         SET current_price = EXCLUDED.current_price,
             lowest_price_90d = EXCLUDED.lowest_price_90d,
             updated_at = NOW()
         RETURNING id INTO v_comp2_id;
     ```

3. **Simulator Test Harness Baseline**:
   - File: `tests/e2e_harness.ts`
   - Lines 708 & 727:
     ```ts
     const combo1: ProductRecord = {
       ...
       title: 'Calça Jeans Escura Slim Masculina',
       pillar: 'wardrobe_basics',
       is_essential_checklist: true,
     };
     ...
     const combo2: ProductRecord = {
       ...
       title: 'Camiseta Preta Tech Modal Gola Redonda',
       pillar: 'wardrobe_basics',
       is_essential_checklist: true,
     };
     ```

4. **Test Expectations**:
   - File: `tests/tier1_feature_coverage.test.ts` lines 489–491:
     ```ts
     expect(response.items.length).toBeGreaterThanOrEqual(2);
     const titles = response.items.map((i: any) => i.title);
     expect(titles).toContain('Calça Jeans Escura Slim Masculina');
     ```
   - File: `tests/tier3_cross_feature.test.ts` lines 293–295:
     ```ts
     expect(checklist.length).toBeGreaterThanOrEqual(2);
     const titles = checklist.map(c => c.title);
     expect(titles).toContain('Calça Jeans Escura Slim Masculina');
     ```

---

## 2. Logic Chain

1. **Step 1 (Requirement Verification)**:
   Per `ORIGINAL_REQUEST.md` and `PROJECT.md`, the ecosystem must support curated capsule wardrobe essentials under the 5 pillars (`wardrobe_basics`, `footwear_accessories`, etc.), queryable via the `GET_CHECKLIST` message action and PostgREST endpoint `GET /rest/v1/products?pillar=eq.wardrobe_basics&is_essential_checklist=eq.true` (Obs 4).

2. **Step 2 (Divergence Identification)**:
   The simulated in-memory harness seeds both complement products with `is_essential_checklist = true` (Obs 3). However, both the production migration `20261014000001_men_upgrade_ecosystem.sql` (Obs 1) and `seed.sql` (Obs 2) explicitly specify `FALSE` for `is_essential_checklist` when inserting `Calça Jeans Escura Slim Masculina` and `Camiseta Preta Tech Modal Gola Redonda`.

3. **Step 3 (Failure Mechanism in Production / Postgres)**:
   When running against real PostgreSQL initialized with the SQL migration or seed script, `GET_CHECKLIST` with `pillar: 'wardrobe_basics'` matches only the main linen shirt (`MLB98765432`). It returns `items.length = 1`, violating the contract assertions `expect(response.items.length).toBeGreaterThanOrEqual(2)` and `expect(titles).toContain('Calça Jeans Escura Slim Masculina')`.

4. **Step 4 (Idempotency Defect in ON CONFLICT)**:
   In both SQL files, the `ON CONFLICT (slug) DO UPDATE` clause only updates `current_price` and `lowest_price_90d`. It does NOT include `is_essential_checklist = EXCLUDED.is_essential_checklist`. If a developer or staging database already ran an older migration, re-running the seed or migration would leave `is_essential_checklist` unchanged as `FALSE`.

5. **Step 5 (Remediation Design)**:
   To ensure complete fidelity across fresh deployments, test suites, and existing database migrations:
   - Change `FALSE` to `TRUE` in the `VALUES` list for both products in both files.
   - Expand `ON CONFLICT (slug) DO UPDATE` to synchronize all core attributes including `is_essential_checklist = EXCLUDED.is_essential_checklist` (mirroring the main product's `ON CONFLICT` pattern at lines 704–714 of the migration).

---

## 3. Caveats

1. **Scope Boundary**:
   This investigation is read-only per agent constraints. The code patches are provided in `remediation_plan.md` for application by the Implementer agent.
2. **Other Seed Products**:
   The catalog in `supabase/seed.sql` contains other products (e.g. `Asad Lattafa`, `Malbec`, `Kaiak`, `Camiseta Hering`, `Sapato Democrata`). These products have `is_essential_checklist = FALSE` (default) because they are broad catalog entries rather than the curated capsule wardrobe benchmark fixture. This is deliberate and complies with the specification.
3. **Running Database State**:
   If a local Postgres instance already has the products table populated with `FALSE`, applying the file edit alone without dropping the table requires running either `supabase db reset` or the direct SQL hotfix statement documented in `remediation_plan.md`.

---

## 4. Conclusion

Challenger 1's finding **C2** is 100% verified and confirmed:
- Setting `is_essential_checklist = FALSE` in `supabase/migrations/20261014000001_men_upgrade_ecosystem.sql` and `supabase/seed.sql` creates a divergence with `tests/e2e_harness.ts` and breaks `GET_CHECKLIST` (F18) in any real PostgreSQL environment.
- The exact fix requires updating `FALSE` to `TRUE` and adding `is_essential_checklist = EXCLUDED.is_essential_checklist` to `ON CONFLICT (slug) DO UPDATE` in both files.
- The exact unified diffs are ready and documented in `remediation_plan.md`.

---

## 5. Verification Method

1. **Code Review of Diffs**:
   Inspect `supabase/migrations/20261014000001_men_upgrade_ecosystem.sql` (lines 717–767) and `supabase/seed.sql` (lines 368–412) to verify `TRUE` in `VALUES` and `is_essential_checklist = EXCLUDED.is_essential_checklist` in `ON CONFLICT (slug) DO UPDATE`.

2. **SQL Independent Verification**:
   Execute against the local database:
   ```sql
   SELECT external_id, title, pillar, is_essential_checklist 
     FROM public.products 
    WHERE slug IN ('calca-jeans-escura-slim-masculina', 'camiseta-preta-tech-modal-gola-redonda');
   ```
   **Pass Condition**: Both rows return `is_essential_checklist = true`.

3. **Test Suite Verification**:
   Run:
   ```bash
   npx vitest run tests/tier1_feature_coverage.test.ts tests/tier3_cross_feature.test.ts
   ```
   **Pass Condition**: Tests for F18 and Contract 4 pass without errors.
