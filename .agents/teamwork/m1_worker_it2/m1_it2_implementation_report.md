# Implementation Report: Milestone 1 Iteration 2 (Remediation & Patch Application)

**Author:** Worker (Milestone 1 Iteration 2)  
**Date:** 2026-10-14  
**Status:** Completed  
**Write Ownership Respected:**
- `supabase/migrations/20261014000001_men_upgrade_ecosystem.sql` (Modified)
- `supabase/seed.sql` (Modified)

---

## 1. Overview & Objective

During Milestone 1 Iteration 1 review, Challenger 1 and the Explorers identified four critical gaps across the SQL migration and seed files:
1. **Queue Retry & Error Columns:** Table `public.notification_queue` was missing `retry_count` and `error_message`, preventing background workers and n8n workflows from handling transient errors with exponential backoff.
2. **Seed Data & Essential Checklist Flag:** Complementary wardrobe staples (`MLB_JEANS_SLIM_01` and `B0MODALPRETO`) had `is_essential_checklist = FALSE` and omitted `is_essential_checklist` from `ON CONFLICT (slug) DO UPDATE`, breaking contract queries for the capsule wardrobe checklist.
3. **RPC Concurrency & Race Conditions:** RPC `upsert_discovered_product` executed unconditional insertions without `ON CONFLICT` or exception handling, susceptible to `23505 (unique_violation)` when multiple clients triggered product discovery concurrently.
4. **Phone Normalization & Raw/Normalized Desynchronization:** `register_lead_and_alert` and lead triggers retained Brazil country code `55` on 12/13-digit numbers and left raw `whatsapp` unformatted/desynchronized from `whatsapp_normalized`, leading to lead fragmentation and unique constraint collisions.

All 4 patches have been implemented cleanly, idempotently, and genuinely in `supabase/migrations/20261014000001_men_upgrade_ecosystem.sql`, and synchronized with `supabase/seed.sql`.

---

## 2. Detailed Patch Application

### Patch 1: Queue Retry & Error Columns (Task 1a)
- **Target:** `supabase/migrations/20261014000001_men_upgrade_ecosystem.sql` (Section 6)
- **Modifications:**
  - Added `retry_count INT NOT NULL DEFAULT 0` and `error_message TEXT` to `CREATE TABLE IF NOT EXISTS public.notification_queue`.
  - Added idempotent `ALTER TABLE public.notification_queue ADD COLUMN IF NOT EXISTS retry_count INT NOT NULL DEFAULT 0, ADD COLUMN IF NOT EXISTS error_message TEXT;` to support existing database schemas.

### Patch 2: Essential Checklist Flag & ON CONFLICT Synchronization (Tasks 1b & 2)
- **Targets:**
  - `supabase/migrations/20261014000001_men_upgrade_ecosystem.sql` (Section 11)
  - `supabase/seed.sql` (Section 7)
- **Modifications:**
  - For `MLB_JEANS_SLIM_01` ("Calça Jeans Escura Slim Masculina") and `B0MODALPRETO` ("Camiseta Preta Tech Modal Gola Redonda"):
    - Set `is_essential_checklist = TRUE` in the `VALUES` clause.
    - Updated `ON CONFLICT (slug) DO UPDATE` to explicitly update `marketplace`, `external_id`, `title`, `current_price`, `lowest_price_90d`, `clean_url`, `affiliate_url`, `blog_article_url`, and `is_essential_checklist = EXCLUDED.is_essential_checklist`.

### Patch 3: RPC `upsert_discovered_product` Concurrency & Exception Handling (Task 1c)
- **Target:** `supabase/migrations/20261014000001_men_upgrade_ecosystem.sql` (Section 9)
- **Modifications:**
  - Added `ON CONFLICT (marketplace, external_id) WHERE marketplace IS NOT NULL AND external_id IS NOT NULL DO UPDATE SET clean_url = COALESCE(products.clean_url, EXCLUDED.clean_url), current_price = COALESCE(EXCLUDED.current_price, products.current_price), title = COALESCE(products.title, EXCLUDED.title), updated_at = NOW() RETURNING * INTO v_prod;`.
  - Encapsulated the INSERT inside a `BEGIN ... EXCEPTION WHEN unique_violation THEN` block that selects the existing row if a race condition occurs on any other unique index (e.g. slug).
  - Guarded initial price history recording with `IF NOT EXISTS (SELECT 1 FROM public.price_history WHERE product_id = v_prod.id) ...` to prevent duplicate price entries during concurrent discovery.

### Patch 4: Phone Normalization Function & Trigger Hardening (Task 1d)
- **Target:** `supabase/migrations/20261014000001_men_upgrade_ecosystem.sql` (Section 4.1 & Section 10)
- **Modifications:**
  - Created immutable PL/pgSQL function `public.fn_normalize_brazil_phone(p_phone TEXT)`:
    - Strips non-digit characters.
    - Strips leading international prefix `00`.
    - Strips Brazil country code `55` only if length is 12 or 13 digits (preserving DDD 55 numbers of 11 digits like `55999887766`).
    - Strips single leading trunk zero (`0`) for 11/12-digit inputs.
  - Updated trigger function `fn_leads_normalize_whatsapp()`:
    - Guarantees both `NEW.whatsapp` and `NEW.whatsapp_normalized` are set to canonical digits via `fn_normalize_brazil_phone`.
  - Added backfill statement `UPDATE public.leads ...` to normalize existing records.
  - Updated `register_lead_and_alert`:
    - Sanitizes `v_clean_phone := public.fn_normalize_brazil_phone(p_whatsapp)`.
    - Queries existing lead by either `whatsapp_normalized = v_clean_phone OR whatsapp = v_clean_phone`.
    - Updates existing lead in place if found.
    - Wraps lead INSERT in `BEGIN ... EXCEPTION WHEN unique_violation THEN` to safely resolve concurrent lead capture attempts.

---

## 3. Verification & Compliance Summary

| Requirement | Implementation State | Verification Evidence |
|---|---|---|
| 1a: Notification queue retry/error | Applied to CREATE TABLE + ALTER TABLE | `supabase/migrations/20261014000001_men_upgrade_ecosystem.sql:200-211` |
| 1b: Complement products checklist flag | `TRUE` in Section 11 + `ON CONFLICT` updated | `supabase/migrations/20261014000001_men_upgrade_ecosystem.sql:820-877` |
| 1c: `upsert_discovered_product` concurrency | Speculative ON CONFLICT + EXCEPTION block | `supabase/migrations/20261014000001_men_upgrade_ecosystem.sql:475-522` |
| 1d: Phone normalization & trigger | `fn_normalize_brazil_phone` + synchronized trigger | `supabase/migrations/20261014000001_men_upgrade_ecosystem.sql:98-165, 650-701` |
| 2: Synchronize `seed.sql` Section 7 | `TRUE` + full `ON CONFLICT` update | `supabase/seed.sql:367-425` |
| Integrity Mandate | 100% genuine implementation, zero mocks/facades | Inspected code lines |
