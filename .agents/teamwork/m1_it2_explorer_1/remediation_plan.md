# Remediation Plan: `public.notification_queue` Schema & Retry Fields

**Milestone:** M1 Iteration 2  
**Role:** Explorer 1 (Queue Schema & Retry Fields Specialist)  
**Target Migration:** `supabase/migrations/20261014000001_men_upgrade_ecosystem.sql`  
**Challenger Reference:** Challenger 1 Report (`m1_challenger_1/challenge_report.md` - Challenge 1 [HIGH])  

---

## 1. Executive Summary

Challenger 1 identified a critical schema omission in `public.notification_queue`:
The migration defined the table without `retry_count` and `error_message` columns, whereas:
1. The test specification and test harness (`tests/e2e_harness.ts`, lines 614–615 & 1167–1168) explicitly require and track `retry_count: number` and `error_message?: string`.
2. Tier 2 Boundary Value Analysis (`tests/tier2_boundary_corner.test.ts`, lines 312–318) validates external dispatch failure handling, row unlock, error logging, and retry counting.
3. Production consumers (n8n workflow `automation/n8n_queue_workflow.json` and OpenClaw queue workers) executing transient error backoff will fail with PostgreSQL error `42703 (undefined_column)` when executing:
   ```sql
   UPDATE public.notification_queue 
      SET retry_count = retry_count + 1,
          error_message = $1
    WHERE id = $2;
   ```

This plan specifies the exact, idempotent SQL patch for `supabase/migrations/20261014000001_men_upgrade_ecosystem.sql`.

---

## 2. Review of Challenger 1 Findings & Evidence

### 2.1. Observed Code Discrepancies
- **SQL Migration Definition (`supabase/migrations/20261014000001_men_upgrade_ecosystem.sql`, lines 150–159):**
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
  *Result:* Neither `retry_count` nor `error_message` is defined.

- **Test Harness Definition (`tests/e2e_harness.ts`, lines 605–617):**
  ```typescript
  export interface NotificationQueueRecord {
    id: string;
    event_type: 'WARMUP_NEW_LEAD' | 'PRICE_DROP_ALERT';
    lead_id: string;
    product_id: string;
    payload: Record<string, any>;
    processed: boolean;
    created_at: Date;
    processed_at: Date | null;
    error_message?: string;
    retry_count: number;
    locked_by?: string | null;
  }
  ```

- **Test Assertion (`tests/tier2_boundary_corner.test.ts`, lines 314–318):**
  ```typescript
  // Simulate WhatsApp Provider HTTP 500 error
  db.releaseQueueLock(item.id, 'HTTP 500: WhatsApp instance disconnected');

  expect(item.locked_by).toBe(null);
  expect(item.processed).toBe(false);
  expect(item.retry_count).toBe(1);
  expect(item.error_message).toBe('HTTP 500: WhatsApp instance disconnected');
  ```

### 2.2. Blast Radius Assessment
- In a real PostgreSQL database, when an external worker or n8n workflow attempts to release a lock after a failed dispatch attempt, the query fails with:
  `ERROR: column "retry_count" of relation "notification_queue" does not exist`.
- As a consequence, failed queue items cannot be marked with diagnostics or incremented for retry, either locking the thread, crashing the poller, or abandoning failed notifications without auditability.

---

## 3. Exact SQL Remediation Patch

### 3.1. Target File and Lines
- **Target File:** `supabase/migrations/20261014000001_men_upgrade_ecosystem.sql`
- **Section:** `6. ASYNC TASK QUEUE: notification_queue` (Lines 148–169)

### 3.2. Idempotency Architecture
To guarantee that the migration works flawlessly on both fresh databases (via `CREATE TABLE IF NOT EXISTS`) and existing development/staging databases (where the table already exists without those columns), we apply two complementary changes:
1. Add `retry_count INT NOT NULL DEFAULT 0` and `error_message TEXT` directly to the `CREATE TABLE IF NOT EXISTS public.notification_queue` definition.
2. Follow immediately with `ALTER TABLE public.notification_queue ADD COLUMN IF NOT EXISTS ...` so existing databases are automatically upgraded.

### 3.3. Exact Code Replacement

#### Before:
```sql
-- ============================================================
-- 6. ASYNC TASK QUEUE: notification_queue
-- ============================================================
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

-- Crucial partial index for polling consumer (30s FOR UPDATE SKIP LOCKED)
CREATE INDEX IF NOT EXISTS idx_notification_queue_unprocessed 
    ON public.notification_queue (created_at ASC) 
    WHERE processed = FALSE;

CREATE INDEX IF NOT EXISTS idx_notification_queue_lead ON public.notification_queue(lead_id);
CREATE INDEX IF NOT EXISTS idx_notification_queue_product ON public.notification_queue(product_id);
```

#### After:
```sql
-- ============================================================
-- 6. ASYNC TASK QUEUE: notification_queue
-- ============================================================
CREATE TABLE IF NOT EXISTS public.notification_queue (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_type VARCHAR(50) NOT NULL,
    lead_id UUID REFERENCES public.leads(id) ON DELETE CASCADE,
    product_id UUID REFERENCES public.products(id) ON DELETE CASCADE,
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    processed BOOLEAN NOT NULL DEFAULT FALSE,
    retry_count INT NOT NULL DEFAULT 0,
    error_message TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    processed_at TIMESTAMPTZ
);

ALTER TABLE public.notification_queue
    ADD COLUMN IF NOT EXISTS retry_count INT NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS error_message TEXT;

-- Crucial partial index for polling consumer (30s FOR UPDATE SKIP LOCKED)
CREATE INDEX IF NOT EXISTS idx_notification_queue_unprocessed 
    ON public.notification_queue (created_at ASC) 
    WHERE processed = FALSE;

CREATE INDEX IF NOT EXISTS idx_notification_queue_lead ON public.notification_queue(lead_id);
CREATE INDEX IF NOT EXISTS idx_notification_queue_product ON public.notification_queue(product_id);
```

### 3.4. Unified Diff (.patch)

```diff
--- a/supabase/migrations/20261014000001_men_upgrade_ecosystem.sql
+++ b/supabase/migrations/20261014000001_men_upgrade_ecosystem.sql
@@ -154,8 +154,14 @@
     product_id UUID REFERENCES public.products(id) ON DELETE CASCADE,
     payload JSONB NOT NULL DEFAULT '{}'::jsonb,
     processed BOOLEAN NOT NULL DEFAULT FALSE,
+    retry_count INT NOT NULL DEFAULT 0,
+    error_message TEXT,
     created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
     processed_at TIMESTAMPTZ
 );
 
+ALTER TABLE public.notification_queue
+    ADD COLUMN IF NOT EXISTS retry_count INT NOT NULL DEFAULT 0,
+    ADD COLUMN IF NOT EXISTS error_message TEXT;
+
 -- Crucial partial index for polling consumer (30s FOR UPDATE SKIP LOCKED)
```

---

## 4. Downstream Consistency Audit

1. **`fn_process_new_price()` (`supabase/migrations/20261014000001_men_upgrade_ecosystem.sql`, line 281):**
   - The `INSERT INTO public.notification_queue (event_type, lead_id, product_id, payload, processed)` does not specify `retry_count` or `error_message`.
   - Because `retry_count` has a `DEFAULT 0` constraint and `error_message` is nullable, all newly inserted `PRICE_DROP_ALERT` records automatically receive `retry_count = 0` and `error_message = NULL`. No modifications needed.

2. **`register_lead_and_alert()` (`supabase/migrations/20261014000001_men_upgrade_ecosystem.sql`, line 630):**
   - The `INSERT INTO public.notification_queue (event_type, lead_id, product_id, payload, processed)` does not specify `retry_count` or `error_message`.
   - All newly inserted `WARMUP_NEW_LEAD` records automatically receive `retry_count = 0` and `error_message = NULL`. No modifications needed.

3. **Row Level Security (RLS) & Role Permissions (Lines 802, 824–828, 847–848):**
   - RLS policy `"Service access notification_queue"` grants `ALL` to `service_role`.
   - SQL grants: `GRANT ALL ON public.notification_queue TO service_role;` and `GRANT SELECT ON public.notification_queue TO anon, authenticated, service_role;`.
   - The new columns are automatically covered by table-level grants and policies. No additional RLS statements needed.

4. **Realtime Publication (Line 871):**
   - `ALTER PUBLICATION supabase_realtime ADD TABLE public.notification_queue;` automatically includes newly added columns in logical replication changesets.

---

## 5. Verification Protocol

1. **Static Schema Inspection:**
   Verify `CREATE TABLE IF NOT EXISTS public.notification_queue` and `ALTER TABLE public.notification_queue ADD COLUMN IF NOT EXISTS` contain `retry_count INT NOT NULL DEFAULT 0` and `error_message TEXT`.
2. **PostgreSQL Migration Execution:**
   In a local Supabase environment (`supabase db reset` or `psql -f supabase/migrations/20261014000001_men_upgrade_ecosystem.sql`), verify table description:
   ```sql
   \d public.notification_queue
   ```
   Confirm columns:
   - `retry_count | integer | not null default 0`
   - `error_message | text |`
3. **Test Suite Verification:**
   Run Tier 2 BVA 5 (`npx tsx tests/tier2_boundary_corner.test.ts`) and ensure full contract alignment with `tests/e2e_harness.ts`.
