# Handoff Report: Notification Queue Schema & Retry Fields (C1 Remediation)

**Agent:** Explorer 1 (Queue Schema & Retry Fields Specialist)  
**Milestone:** M1 Iteration 2  
**Working Directory:** `c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\m1_it2_explorer_1\`  
**Target File:** `supabase/migrations/20261014000001_men_upgrade_ecosystem.sql`  
**Patch Artifact:** `c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\m1_it2_explorer_1\notification_queue_retry.patch`  
**Plan Artifact:** `c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\m1_it2_explorer_1\remediation_plan.md`  

---

## 1. Observation

1. **Challenger 1 Finding C1** (`c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\m1_challenger_1\challenge_report.md`, lines 29–69):
   - Categorized as **HIGH** severity schema omission: `notification_queue table missing retry_count and error_message columns`.
   - Demonstrated attack scenario: When an external worker (e.g., n8n or OpenClaw dispatch poller) encounters an HTTP 500 or timeout calling WhatsApp API, it attempts:
     ```sql
     UPDATE public.notification_queue 
        SET retry_count = retry_count + 1,
            error_message = 'HTTP 500: WhatsApp instance disconnected'
      WHERE id = :id;
     ```
     Resulting in PostgreSQL error: `column "retry_count" of relation "notification_queue" does not exist`.

2. **Database Migration DDL** (`c:\Users\Vaio\Documents\Elite-Bot\supabase\migrations\20261014000001_men_upgrade_ecosystem.sql`, lines 150–159):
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
   Directly confirmed: `retry_count` and `error_message` are absent.

3. **Test Harness Interface & Implementation** (`c:\Users\Vaio\Documents\Elite-Bot\tests\e2e_harness.ts`, lines 614–615 & 1167–1168):
   ```typescript
   export interface NotificationQueueRecord {
     id: string;
     ...
     error_message?: string;
     retry_count: number;
     ...
   }
   ```
   And `releaseQueueLock`:
   ```typescript
   releaseQueueLock(id: string, error?: string): void {
     const item = this.notificationQueue.find(q => q.id === id);
     if (item) {
       item.locked_by = null;
       item.retry_count = (item.retry_count || 0) + 1;
       if (error) item.error_message = error;
     }
   }
   ```

4. **Tier 2 Test Suite Verification** (`c:\Users\Vaio\Documents\Elite-Bot\tests\tier2_boundary_corner.test.ts`, lines 314–318):
   ```typescript
   expect(item.locked_by).toBe(null);
   expect(item.processed).toBe(false);
   expect(item.retry_count).toBe(1);
   expect(item.error_message).toBe('HTTP 500: WhatsApp instance disconnected');
   ```

5. **Function Insert Audits** (`supabase/migrations/20261014000001_men_upgrade_ecosystem.sql`):
   - Line 281 in `fn_process_new_price()` inserts `PRICE_DROP_ALERT` without specifying `retry_count` or `error_message`.
   - Line 630 in `register_lead_and_alert()` inserts `WARMUP_NEW_LEAD` without specifying `retry_count` or `error_message`.

---

## 2. Logic Chain

1. **Observation 1 & 2** demonstrate that `public.notification_queue` as created in `20261014000001_men_upgrade_ecosystem.sql` lacks `retry_count` and `error_message`.
2. **Observation 3 & 4** establish that the project's contract for transient dispatch error recovery (`releaseQueueLock` / BVA 5) requires `retry_count` (integer initialized to 0, incremented on failure) and `error_message` (text recording diagnostic reason).
3. If an external poller (such as n8n or an OpenClaw worker) connects to a real PostgreSQL instance and executes an update on failed dispatch, PostgreSQL will reject the transaction with error `42703 (undefined_column)`, causing worker crashes and blocking error recovery.
4. From **Observation 5**, inserting into `notification_queue` in existing stored functions does not enumerate all columns; therefore, assigning `retry_count INT NOT NULL DEFAULT 0` and `error_message TEXT` (nullable) preserves 100% backward compatibility for existing inserts (`fn_process_new_price` and `register_lead_and_alert`), which will automatically initialize `retry_count = 0` and `error_message = NULL`.
5. Because developers or CI environments may have already run an earlier iteration of `20261014000001_men_upgrade_ecosystem.sql`, using solely `CREATE TABLE IF NOT EXISTS` is insufficient because PostgreSQL skips table re-creation if the table already exists. Adding an idempotent `ALTER TABLE public.notification_queue ADD COLUMN IF NOT EXISTS ...` guarantees migration safety across both clean and existing databases.

---

## 3. Caveats

- **Row-locking mechanism**: PostgreSQL handles concurrency row locking in SQL transactions via `FOR UPDATE SKIP LOCKED`, whereas the test harness simulator (`MockEcosystemDB`) uses an in-memory field `locked_by?: string | null`. The `locked_by` field is a harness simulation artifact and does not need to be a physical column in PostgreSQL, as row locking is managed natively by the transaction engine.
- **Dead-letter threshold**: The database schema provides the mechanism (`retry_count`), but the policy threshold for max retries (e.g. `retry_count >= 5`) is enforced by queue consumers (n8n workflow / OpenClaw poller), not by a database check constraint, allowing flexible retry policies.

---

## 4. Conclusion

The schema discrepancy identified in Challenger 1 Challenge 1 is verified and must be remediated in `supabase/migrations/20261014000001_men_upgrade_ecosystem.sql`.

The exact, complete code replacement for Section 6 (lines 150–160) is:
```sql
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
```

A ready-to-apply patch file has been saved to:
`.agents/teamwork/m1_it2_explorer_1/notification_queue_retry.patch`

---

## 5. Verification Method

1. **Inspect Patch Applicability:**
   ```bash
   git apply --check .agents/teamwork/m1_it2_explorer_1/notification_queue_retry.patch
   ```
2. **Schema Verification Command (PostgreSQL):**
   ```sql
   SELECT column_name, data_type, is_nullable, column_default 
     FROM information_schema.columns 
    WHERE table_schema = 'public' 
      AND table_name = 'notification_queue'
      AND column_name IN ('retry_count', 'error_message');
   ```
   **Expected result:**
   - `retry_count` | `integer` | `NO` | `0`
   - `error_message` | `text` | `YES` | `NULL`
3. **Automated Test Suite Command:**
   ```bash
   npx tsx tests/tier2_boundary_corner.test.ts
   ```
   **Expected result:**
   `Tier 2 — BVA 5: Transient Dispatch Failure & Retry Mechanics` passes with 0 failures.
