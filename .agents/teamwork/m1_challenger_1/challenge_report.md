# Challenge Report — Milestone 1: Database & Supabase Local Implementation

**Author**: Challenger 1 (Empirical Challenger / Critic Specialist)  
**Date**: 2026-10-14  
**Target Migration**: `supabase/migrations/20261014000001_men_upgrade_ecosystem.sql`  
**Test Suite**: `tests/tier2_boundary_corner.test.ts` (and related tiers in `tests/`)  
**Verdict**: **REQUEST_CHANGES**

---

## 1. Challenge Summary

**Overall risk assessment**: **HIGH**

While the core database migration provides a solid foundation for the Homem Acima da Média ecosystem (correctly implementing ENUM `upgrade_pillar`, 90-day lowest price recalculation with row locking via `FOR UPDATE`, and clean boundary behavior around the `0.01` price drop threshold), rigorous empirical and static stress analysis revealed **3 critical discrepancies/vulnerabilities** and **2 architectural risks** that compromise real-world deployment reliability and cross-tier contract fidelity.

| # | Severity | Category | Summary | Impact |
|---|---|---|---|---|
| **C1** | **HIGH** | Schema Omission | `notification_queue` table missing `retry_count` and `error_message` columns | Breaks BVA 5 retry mechanics & error auditing in external consumers |
| **C2** | **HIGH** | Seed Data Divergence | Seed complement products have `is_essential_checklist = FALSE` in SQL vs `true` in harness | Breaks `GET_CHECKLIST` contract (F18) in real PostgreSQL environments |
| **C3** | **MEDIUM** | Concurrency / Race Condition | `upsert_discovered_product` INSERT lacks `ON CONFLICT` or exception handling | Concurrent product discovery crashes with 23505 unique violation |
| **C4** | **MEDIUM** | Data Integrity | Phone normalization does not strip `+55` country code | Creates duplicate lead rows for the same WhatsApp user |
| **C5** | **LOW** | Trigger Inconsistency | `fn_leads_normalize_whatsapp` does not sanitize `NEW.whatsapp`, only `NEW.whatsapp_normalized` | Potential desynchronization between raw and normalized phone |

---

## 2. Detailed Challenges & Empirical Evidence

### [High] Challenge 1: `notification_queue` Schema Missing Retry & Error Columns
- **Assumption challenged**: The test harness (`MockEcosystemDB`) and Tier 2 BVA 5 assume `notification_queue` contains fields to track worker retries (`retry_count`) and transient failure diagnostics (`error_message`).
- **Attack scenario**:
  An external worker (e.g. n8n or OpenClaw dispatch poller) encounters an HTTP 500 or timeout when calling WhatsApp API. The worker attempts to release the lock, log the error, and increment retry count:
  ```sql
  UPDATE public.notification_queue 
     SET retry_count = retry_count + 1,
         error_message = 'HTTP 500: WhatsApp instance disconnected'
   WHERE id = :id;
  ```
- **Blast radius**:
  PostgreSQL throws error: `column "retry_count" of relation "notification_queue" does not exist` (or `column "error_message"`). The transaction fails, the item remains stuck or crashes the queue consumer.
- **Direct Code Evidence**:
  - `supabase/migrations/20261014000001_men_upgrade_ecosystem.sql` lines 150–159:
    ```sql
    CREATE TABLE IF NOT EXISTS public.notification_queue (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        event_type VARCHAR(50) NOT NULL,
        lead_id UUID REFERENCES public.leads(id) ON DELETE CASCADE,
        product_id UUID REFERENCES public.products(id) ON DELETE CASCADE,
        payload JSONB NOT NULL DEFAULT '{}'::jsonb,
        processed BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        processed_at TIMESTAMPTZ
    );
    ```
  - `tests/tier2_boundary_corner.test.ts` lines 314–318:
    ```ts
    expect(item.locked_by).toBe(null);
    expect(item.processed).toBe(false);
    expect(item.retry_count).toBe(1);
    expect(item.error_message).toBe('HTTP 500: WhatsApp instance disconnected');
    ```
- **Mitigation**:
  Add columns to `notification_queue` in `20261014000001_men_upgrade_ecosystem.sql`:
  ```sql
  ALTER TABLE public.notification_queue
      ADD COLUMN IF NOT EXISTS retry_count INT NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS error_message TEXT;
  ```

---

### [High] Challenge 2: Seed Data Discrepancy on `is_essential_checklist`
- **Assumption challenged**: The test suite (`tier1_feature_coverage.test.ts` F18 and `tier3_cross_feature.test.ts` Contract 4) assumes that seeding the benchmark QA dataset provides at least 2 essential checklist items for the `wardrobe_basics` pillar.
- **Attack scenario**:
  In a real Supabase environment initialized with `20261014000001_men_upgrade_ecosystem.sql`, a client calls the PostgREST endpoint:
  `GET /rest/v1/products?pillar=eq.wardrobe_basics&is_essential_checklist=eq.true`
- **Blast radius**:
  The database returns only **1 item** (`MLB98765432`). The test assertions in Tier 1 and Tier 3:
  ```ts
  expect(response.items.length).toBeGreaterThanOrEqual(2);
  expect(titles).toContain('Calça Jeans Escura Slim Masculina');
  ```
  will **FAIL** in real PostgreSQL because the SQL migration explicitly set `is_essential_checklist = FALSE` for both complement products.
- **Direct Code Evidence**:
  - `supabase/migrations/20261014000001_men_upgrade_ecosystem.sql` lines 721–736 & 746–762:
    ```sql
    -- Curated Complement 1: Calça Jeans Escura Slim Masculina
    INSERT INTO public.products ( ... is_essential_checklist ... )
    VALUES ( ... FALSE, NOW() ); -- Line 734: FALSE!

    -- Curated Complement 2: Camiseta Preta Tech Modal Gola Redonda
    INSERT INTO public.products ( ... is_essential_checklist ... )
    VALUES ( ... FALSE, NOW() ); -- Line 760: FALSE!
    ```
  - `tests/e2e_harness.ts` lines 708 & 727:
    ```ts
    const combo1: ProductRecord = {
      ...
      is_essential_checklist: true, // TRUE in simulator!
    };
    ```
- **Mitigation**:
  Update `supabase/migrations/20261014000001_men_upgrade_ecosystem.sql` lines 734 and 760 to insert `TRUE` for `is_essential_checklist` on the curated wardrobe basics complements.

---

### [Medium] Challenge 3: Unhandled Race Condition in `upsert_discovered_product`
- **Assumption challenged**: `upsert_discovered_product` assumes that checking `SELECT ... WHERE marketplace = ... AND external_id = ...` prior to `INSERT` is safe for new product creation.
- **Attack scenario**:
  Two extension users navigate to a newly discovered product page at the same time. Both clients fire `CHECK_PRODUCT` concurrently.
  - Client A executes `SELECT ...`: not found.
  - Client B executes `SELECT ...`: not found.
  - Client A executes `INSERT INTO public.products ...`: succeeds.
  - Client B executes `INSERT INTO public.products ...`: throws `23505 (unique_violation)` on index `uq_products_marketplace_external_id`.
- **Blast radius**:
  Client B receives HTTP 500 / PostgREST error, causing the Chrome Extension widget injection to fail silently or crash.
- **Direct Code Evidence**:
  - `supabase/migrations/20261014000001_men_upgrade_ecosystem.sql` lines 424–455:
    `INSERT INTO public.products (...) VALUES (...) RETURNING * INTO v_prod;`
    Has no `ON CONFLICT` and no `EXCEPTION WHEN unique_violation THEN`.
- **Mitigation**:
  Add an `EXCEPTION` handler in `upsert_discovered_product`:
  ```sql
  BEGIN
      INSERT INTO public.products (...) VALUES (...) RETURNING * INTO v_prod;
  EXCEPTION WHEN unique_violation THEN
      SELECT * INTO v_prod
        FROM public.products
       WHERE marketplace = v_clean_marketplace
         AND external_id = v_clean_external_id
       LIMIT 1;
  END;
  ```

---

### [Medium] Challenge 4: Inconsistent Country Code Normalization in Phone Captures
- **Assumption challenged**: Sanitizing phone inputs with `REGEXP_REPLACE(..., '[^0-9]', '', 'g')` guarantees that the same user will be recognized across different interactions.
- **Attack scenario**:
  User enters `+55 (11) 98765-4321` when tracking product A.
  Resulting normalized phone: `'5511987654321'` (13 digits).
  Later, the same user enters `(11) 98765-4321` when tracking product B.
  Resulting normalized phone: `'11987654321'` (11 digits).
- **Blast radius**:
  The system creates two distinct `leads` records for the same physical person. Lead history, tracking intent, and stylist context are fragmented across multiple records.
- **Direct Code Evidence**:
  - `supabase/migrations/20261014000001_men_upgrade_ecosystem.sql` lines 578:
    `v_clean_phone := REGEXP_REPLACE(COALESCE(p_whatsapp, ''), '[^0-9]', '', 'g');`
- **Mitigation**:
  Standardize Brazilian country codes: if length is 12 or 13 and starts with `'55'`, strip `'55'` (or prepend `'55'` consistently to all 10/11-digit numbers).

---

### [Low] Challenge 5: `fn_leads_normalize_whatsapp` Leaves Raw `whatsapp` Unsanitized
- **Assumption challenged**: The trigger `trg_leads_normalize_whatsapp` guarantees synchronization between `whatsapp` and `whatsapp_normalized`.
- **Attack scenario**:
  A direct SQL insert or external integration inserts:
  `INSERT INTO public.leads (whatsapp) VALUES ('(96) 99999-9999');`
  `NEW.whatsapp` remains `'(96) 99999-9999'`, while `NEW.whatsapp_normalized` becomes `'96999999999'`.
  If another process calls `register_lead_and_alert('96999999999')`, the `ON CONFLICT (whatsapp)` clause does not trigger because `whatsapp` in the DB has formatting. The INSERT then fails on the unique index `uq_leads_whatsapp_normalized`.
- **Blast radius**:
  Duplicate key exception when trying to register a lead who already exists in the table under a formatted string.
- **Direct Code Evidence**:
  - `supabase/migrations/20261014000001_men_upgrade_ecosystem.sql` lines 103–109:
    ```sql
    IF NEW.whatsapp IS NOT NULL THEN
        NEW.whatsapp_normalized := REGEXP_REPLACE(NEW.whatsapp, '[^0-9]', '', 'g');
    ELSIF NEW.whatsapp_normalized IS NOT NULL THEN
        NEW.whatsapp := NEW.whatsapp_normalized;
    END IF;
    ```
- **Mitigation**:
  Also set `NEW.whatsapp := NEW.whatsapp_normalized;` or set `ON CONFLICT (whatsapp_normalized)`.

---

## 3. Stress Test Results Matrix (Tier 2 & Boundary Analysis)

| Scenario / Test Case | Target Logic | Expected Behavior | Observed Result | Status |
|---|---|---|---|---|
| **BVA 1.1**: Formatted phone `(96) 99999-9999` | `normalizePhone` | Returns `96999999999` | Returns `96999999999` | **PASS** |
| **BVA 1.2**: Short phone `< 10` digits | `register_lead_and_alert` | Throws validation error | Throws validation error | **PASS** |
| **BVA 1.3**: Alphabetic phone `'invalid_phone'` | `register_lead_and_alert` | Throws validation error | Throws validation error | **PASS** |
| **BVA 2.1**: Target price <= 0.00 | `register_lead_and_alert` | Throws validation error & blocked by check constraint | Throws validation error | **PASS** |
| **BVA 2.2**: Price = `target + 0.01` | `fn_process_new_price()` | Does NOT enqueue alert | Condition `target >= price` is false -> no alert | **PASS** |
| **BVA 2.3**: Price = `target` exact | `fn_process_new_price()` | Enqueues `PRICE_DROP_ALERT` | Condition `target >= price` is true -> alert enqueued | **PASS** |
| **BVA 2.4**: Price = `target - 0.01` | `fn_process_new_price()` | Enqueues `PRICE_DROP_ALERT` | Condition `target >= price` is true -> alert enqueued | **PASS** |
| **BVA 2.5**: Price increase (269.99 -> 349.00) | `fn_process_new_price()` | Does NOT lower 90d lowest price | 90d lowest price retained at 269.00 | **PASS** |
| **BVA 3.1**: Concurrent queue polling | `FOR UPDATE SKIP LOCKED` | Disjoint batches, zero duplicates | 20 items split across 3 workers with 0 collisions | **PASS** |
| **BVA 4.1**: Repeat registration with new target price | `ON CONFLICT (lead_id, product_id)` | Updates target price in place, no duplicate row | Target price updated to 250.00, lead ID identical | **PASS** |
| **BVA 5.1**: Transient dispatch failure retry | `releaseQueueLock` | Increments `retry_count`, logs `error_message` | Simulator passes; **FAILS** in SQL migration (missing columns) | **FAIL (C1)** |
| **Contract**: `GET_CHECKLIST` for wardrobe_basics | `is_essential_checklist` | Returns >= 2 essential items | Simulator passes; **FAILS** in SQL migration (`FALSE` in seed) | **FAIL (C2)** |

---

## 4. Robust Areas Verified

1. **Price Drop 0.01 Precision**: Decimal cents precision (`NUMERIC(12,2)`) prevents rounding float errors. Exact boundary behavior (`target+0.01` vs `target` vs `target-0.01`) is mathematically sound.
2. **Product Concurrency Row Lock**: `fn_process_new_price()` uses `SELECT ... FOR UPDATE` on `public.products`, guaranteeing that rapid consecutive price inserts cannot corrupt the 90-day lowest price recalculation.
3. **Queue Concurrency Semantics**: The partial index `idx_notification_queue_unprocessed` combined with `FOR UPDATE SKIP LOCKED` enables zero-collision parallel queue consumption.
4. **Portuguese Regex Pillar Inference**: Authoritative regex keywords accurately map Brazilian Portuguese fashion, grooming, and fragrance terminology into the 5 pillars with appropriate fallback.
