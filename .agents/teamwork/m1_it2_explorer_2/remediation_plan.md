# Remediation Plan: Seed Data & Essential Checklist Flag

**Specialist**: Explorer 2 (Seed Data & Checklist Flag Specialist)  
**Target Milestone**: Milestone 1 Iteration 2  
**Files Analyzed**:
- `supabase/migrations/20261014000001_men_upgrade_ecosystem.sql`
- `supabase/seed.sql`
- `tests/e2e_harness.ts`
- `tests/tier1_feature_coverage.test.ts`
- `tests/tier3_cross_feature.test.ts`
- `.agents/teamwork/m1_challenger_1/challenge_report.md`

---

## 1. Problem Statement & Root Cause

In Challenger 1's Challenge Report (`m1_challenger_1/challenge_report.md`, Finding **C2**), a critical discrepancy was identified between the test harness in-memory database (`tests/e2e_harness.ts`) and the persistent SQL migration/seed files (`supabase/migrations/20261014000001_men_upgrade_ecosystem.sql` and `supabase/seed.sql`).

### Root Cause
1. **Hardcoded `FALSE` in SQL**:
   In `supabase/migrations/20261014000001_men_upgrade_ecosystem.sql` (lines 734 and 760) and `supabase/seed.sql` (lines 380 and 404), the curated complementary products:
   - `MLB_JEANS_SLIM_01` ("Calça Jeans Escura Slim Masculina")
   - `B0MODALPRETO` ("Camiseta Preta Tech Modal Gola Redonda")
   were inserted with `is_essential_checklist = FALSE`.
   Meanwhile, in `tests/e2e_harness.ts` (lines 708 and 727), both items were seeded with `is_essential_checklist: true`.

2. **Incomplete `ON CONFLICT` Target in SQL**:
   Both complement product inserts in the migration and seed used:
   ```sql
   ON CONFLICT (slug) DO UPDATE
   SET current_price = EXCLUDED.current_price,
       lowest_price_90d = EXCLUDED.lowest_price_90d,
       updated_at = NOW()
   ```
   Crucially, `is_essential_checklist` was omitted from the `DO UPDATE` clause. Consequently, even re-running the migration or seed on an existing Supabase database would fail to update `is_essential_checklist` from `FALSE` to `TRUE`.

3. **Downstream Blast Radius**:
   - **F18 (`GET_CHECKLIST`) in Tier 1**:
     ```ts
     // tests/tier1_feature_coverage.test.ts:420-422
     const items = Array.from(db.products.values()).filter(
       p => p.pillar === msg.payload.pillar && p.is_essential_checklist
     );
     // Line 489-491:
     expect(response.items.length).toBeGreaterThanOrEqual(2);
     expect(titles).toContain('Calça Jeans Escura Slim Masculina');
     ```
     In real PostgreSQL environments, querying `WHERE pillar = 'wardrobe_basics' AND is_essential_checklist = TRUE` returned only **1 item** (the main linen shirt `MLB98765432`), causing F18 and capsule wardrobe UI components to fail.
   - **Contract 4 (`get_essential_checklist`) in Tier 3**:
     ```ts
     // tests/tier3_cross_feature.test.ts:289-296
     const checklist = await openClawTools.get_essential_checklist({
       pillar: 'wardrobe_basics',
     });
     expect(checklist.length).toBeGreaterThanOrEqual(2);
     expect(titles).toContain('Calça Jeans Escura Slim Masculina');
     ```
     Fails when backed by real Postgres because the essential wardrobe staples are omitted.

---

## 2. Remediation Patches

### Patch 1: `supabase/migrations/20261014000001_men_upgrade_ecosystem.sql`

```diff
--- a/supabase/migrations/20261014000001_men_upgrade_ecosystem.sql
+++ b/supabase/migrations/20261014000001_men_upgrade_ecosystem.sql
@@ -731,12 +731,17 @@
         'https://www.mercadolivre.com.br/calca-jeans-slim',
         'https://www.mercadolivre.com.br/calca-jeans-slim?matt_tool=elitebot',
         'https://homemacimadamedia.com/artigos/calca-jeans-guia-estilo',
-        FALSE,
+        TRUE,
         NOW()
     )
     ON CONFLICT (slug) DO UPDATE
-    SET current_price = EXCLUDED.current_price,
+    SET marketplace = EXCLUDED.marketplace,
+        external_id = EXCLUDED.external_id,
+        title = EXCLUDED.title,
+        current_price = EXCLUDED.current_price,
         lowest_price_90d = EXCLUDED.lowest_price_90d,
+        clean_url = EXCLUDED.clean_url,
+        affiliate_url = EXCLUDED.affiliate_url,
+        blog_article_url = EXCLUDED.blog_article_url,
+        is_essential_checklist = EXCLUDED.is_essential_checklist,
         updated_at = NOW()
     RETURNING id INTO v_comp1_id;
 
@@ -757,12 +762,17 @@
         'https://www.amazon.com.br/dp/B0MODALPRETO',
         'https://www.amazon.com.br/dp/B0MODALPRETO?tag=homemacimadamedia-20',
         'https://homemacimadamedia.com/artigos/camiseta-modal-guia-estilo',
-        FALSE,
+        TRUE,
         NOW()
     )
     ON CONFLICT (slug) DO UPDATE
-    SET current_price = EXCLUDED.current_price,
+    SET marketplace = EXCLUDED.marketplace,
+        external_id = EXCLUDED.external_id,
+        title = EXCLUDED.title,
+        current_price = EXCLUDED.current_price,
         lowest_price_90d = EXCLUDED.lowest_price_90d,
+        clean_url = EXCLUDED.clean_url,
+        affiliate_url = EXCLUDED.affiliate_url,
+        blog_article_url = EXCLUDED.blog_article_url,
+        is_essential_checklist = EXCLUDED.is_essential_checklist,
         updated_at = NOW()
     RETURNING id INTO v_comp2_id;
```

---

### Patch 2: `supabase/seed.sql`

```diff
--- a/supabase/seed.sql
+++ b/supabase/seed.sql
@@ -377,12 +377,17 @@
         'https://www.mercadolivre.com.br/calca-jeans-slim',
         'https://www.mercadolivre.com.br/calca-jeans-slim?matt_tool=elitebot',
         'https://homemacimadamedia.com/artigos/calca-jeans-guia-estilo',
-        FALSE,
+        TRUE,
         NOW()
     )
     ON CONFLICT (slug) DO UPDATE
-    SET current_price = EXCLUDED.current_price,
+    SET marketplace = EXCLUDED.marketplace,
+        external_id = EXCLUDED.external_id,
+        title = EXCLUDED.title,
+        current_price = EXCLUDED.current_price,
         lowest_price_90d = EXCLUDED.lowest_price_90d,
+        clean_url = EXCLUDED.clean_url,
+        affiliate_url = EXCLUDED.affiliate_url,
+        blog_article_url = EXCLUDED.blog_article_url,
+        is_essential_checklist = EXCLUDED.is_essential_checklist,
         updated_at = NOW()
     RETURNING id INTO v_comp1_id;
 
@@ -401,12 +406,17 @@
         'https://www.amazon.com.br/dp/B0MODALPRETO',
         'https://www.amazon.com.br/dp/B0MODALPRETO?tag=homemacimadamedia-20',
         'https://homemacimadamedia.com/artigos/camiseta-modal-guia-estilo',
-        FALSE,
+        TRUE,
         NOW()
     )
     ON CONFLICT (slug) DO UPDATE
-    SET current_price = EXCLUDED.current_price,
+    SET marketplace = EXCLUDED.marketplace,
+        external_id = EXCLUDED.external_id,
+        title = EXCLUDED.title,
+        current_price = EXCLUDED.current_price,
         lowest_price_90d = EXCLUDED.lowest_price_90d,
+        clean_url = EXCLUDED.clean_url,
+        affiliate_url = EXCLUDED.affiliate_url,
+        blog_article_url = EXCLUDED.blog_article_url,
+        is_essential_checklist = EXCLUDED.is_essential_checklist,
         updated_at = NOW()
     RETURNING id INTO v_comp2_id;
```

---

## 3. Direct SQL Hotfix (For Running Database Instances)

For immediate execution against an existing local or remote Supabase instance without resetting the entire schema:

```sql
-- Direct hotfix for active databases
UPDATE public.products
   SET is_essential_checklist = TRUE,
       updated_at = NOW()
 WHERE slug IN (
     'calca-jeans-escura-slim-masculina',
     'camiseta-preta-tech-modal-gola-redonda'
 );
```

---

## 4. Verification Method

### SQL Verification Query
Run in `psql` or Supabase Studio SQL editor:
```sql
SELECT external_id, title, pillar, is_essential_checklist
  FROM public.products
 WHERE pillar = 'wardrobe_basics'
   AND is_essential_checklist = TRUE;
```
**Expected Output**:
- At least 3 rows:
  1. `MLB98765432` — Camisa Linho Masculina Premium Manga Longa (`wardrobe_basics`, `TRUE`)
  2. `MLB_JEANS_SLIM_01` — Calça Jeans Escura Slim Masculina (`wardrobe_basics`, `TRUE`)
  3. `B0MODALPRETO` — Camiseta Preta Tech Modal Gola Redonda (`wardrobe_basics`, `TRUE`)

### Automated Test Verification
Run in project root:
```bash
npx vitest run tests/tier1_feature_coverage.test.ts tests/tier3_cross_feature.test.ts
```
Expected: All tests pass, specifically:
- `F18: Message contract GET_CHECKLIST retrieves curated wardrobe essentials`
- `get_essential_checklist tool retrieves capsule wardrobe essentials by pillar`
