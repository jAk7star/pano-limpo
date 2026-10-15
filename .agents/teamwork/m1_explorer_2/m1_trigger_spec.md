# Technical Specification: Trigger & Notification Queue Logic (Milestone 1)
**Project:** Elite-Bot / Homem Acima da Média  
**Author:** Explorer 2 (Trigger & Notification Queue Specialist)  
**Date:** 2026-10-14  
**Working Directory:** `.agents/teamwork/m1_explorer_2/`  
**Reference Documents:** `ORIGINAL_REQUEST.md`, `PROJECT.md`, `ARCHITECTURE_CONTEXT.md`, `survey_report.md`

---

## 1. Executive Summary

This specification defines the complete architecture, behavioral semantics, and SQL implementation for the database trigger `trg_on_price_history_insert`, its associated trigger function `fn_process_new_price()`, and the asynchronous notification pipeline (`public.notification_queue`) for Milestone 1 (M1).

The trigger sits at the critical boundary between price ingestion (crowdsourced scraping from Chrome MV3 extension and automated crawlers) and zero-party lead monetization (WhatsApp / n8n / OpenClaw alerts).

### Core Responsibilities
1. **Real-Time Price Reflection**: Updates `public.products.current_price` and recalculates the dynamic 90-day minimum price `public.products.lowest_price_90d` whenever a valid price is inserted into `public.price_history`.
2. **Target Matching & Drop Detection**: Evaluates whether the newly ingested price constitutes a genuine price drop below each lead's registered `target_price`.
3. **Queue Enqueuing**: Emits structured `'PRICE_DROP_ALERT'` events into `public.notification_queue` with complete lead contact info, pricing deltas, and affiliate links.
4. **Resilience & Concurrency**: Handles NULL/zero prices, prevents duplicate alerts, serializes concurrent updates via row locks, and guarantees transactional atomicity.

---

## 2. System Architecture & Interaction Flow

```
[Chrome Extension MV3 / Scraper Worker]
                 │
                 │ INSERT INTO public.price_history (product_id, price_cash, recorded_at)
                 ▼
    ┌─────────────────────────────────────────────────────────┐
    │ public.price_history                                    │
    └────────────────────────────┬────────────────────────────┘
                                 │ AFTER INSERT (FOR EACH ROW)
                                 ▼
    ┌─────────────────────────────────────────────────────────┐
    │ trg_on_price_history_insert                             │
    │ └── fn_process_new_price() [SECURITY DEFINER]           │
    └──────────┬─────────────────┬──────────────────────┬─────┘
               │                 │                      │
       (1) Lock & Read   (2) Recalculate 90d   (3) Match Tracked Items
               │                 │                      │
               ▼                 ▼                      ▼
    ┌──────────────────────┐ ┌───────────────┐ ┌──────────────────────┐
    │ public.products      │ │ price_history │ │ user_tracked_items   │
    │ - current_price      │ │ MIN(price)    │ │ WHERE is_active=true │
    │ - lowest_price_90d   │ │ [NOW - 90d]   │ │   AND target>=new    │
    └──────────────────────┘ └───────────────┘ └──────────┬───────────┘
                                                          │
                                         (4) Enqueue Event│
                                                          ▼
                                            ┌─────────────────────────┐
                                            │ public.notification_    │
                                            │ queue                   │
                                            │ (event_type:            │
                                            │  'PRICE_DROP_ALERT')    │
                                            └─────────────┬───────────┘
                                                          │
                                     FOR UPDATE SKIP LOCKED (Port 54322)
                                                          ▼
                                            ┌─────────────────────────┐
                                            │ n8n / OpenClaw Consumer │
                                            │ (WhatsApp Dispatch)     │
                                            └─────────────────────────┘
```

---

## 3. Schema Prerequisites & Alignment

To ensure compatibility between existing tables, the survey report, and the authoritative dispatch requirements, the underlying tables must conform to the following specifications:

### 3.1 `public.price_history` Adaptations
```sql
ALTER TABLE public.price_history
    ALTER COLUMN offer_id DROP NOT NULL,
    ADD COLUMN IF NOT EXISTS product_id UUID REFERENCES public.products(id) ON DELETE CASCADE,
    ADD COLUMN IF NOT EXISTS price_cash NUMERIC(12,2),
    ADD COLUMN IF NOT EXISTS recorded_at TIMESTAMPTZ DEFAULT NOW();

-- Performance index for 90-day minimum price window queries
CREATE INDEX IF NOT EXISTS idx_price_history_prod_window 
    ON public.price_history(product_id, recorded_at DESC) 
    WHERE product_id IS NOT NULL;
```

### 3.2 `public.products` Schema Additions
```sql
ALTER TABLE public.products
    ADD COLUMN IF NOT EXISTS marketplace VARCHAR(50),
    ADD COLUMN IF NOT EXISTS external_id VARCHAR(100),
    ADD COLUMN IF NOT EXISTS title TEXT,
    ADD COLUMN IF NOT EXISTS pillar public.upgrade_pillar DEFAULT 'wardrobe_basics',
    ADD COLUMN IF NOT EXISTS is_essential_checklist BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS current_price NUMERIC(12,2),
    ADD COLUMN IF NOT EXISTS lowest_price_90d NUMERIC(12,2),
    ADD COLUMN IF NOT EXISTS clean_url TEXT,
    ADD COLUMN IF NOT EXISTS affiliate_url TEXT,
    ADD COLUMN IF NOT EXISTS blog_article_url TEXT,
    ADD COLUMN IF NOT EXISTS replenish_cycle_days INT;
```

### 3.3 `public.user_tracked_items` Alignment (CRITICAL)
> **Key Finding:** The survey report omitted the `is_active` column in `user_tracked_items`, using only `funnel_status`. However, the dispatch explicitly requires:
> `WHERE product_id = NEW.product_id AND is_active = true AND target_price >= NEW.price_cash`
> Therefore, both `is_active` and `funnel_status` must exist.

```sql
CREATE TABLE IF NOT EXISTS public.user_tracked_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lead_id UUID NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    target_price NUMERIC(12,2) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    funnel_status VARCHAR(50) NOT NULL DEFAULT 'researching',
    notified_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_lead_product_tracked UNIQUE (lead_id, product_id),
    CONSTRAINT chk_target_price_positive CHECK (target_price > 0)
);

CREATE INDEX IF NOT EXISTS idx_tracked_items_active_target 
    ON public.user_tracked_items (product_id, target_price) 
    WHERE is_active = TRUE;
```

### 3.4 `public.notification_queue` Schema & Partial Index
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

-- Crucial partial index for 30s polling performance with FOR UPDATE SKIP LOCKED
CREATE INDEX IF NOT EXISTS idx_notification_queue_unprocessed 
    ON public.notification_queue (created_at ASC) 
    WHERE processed = FALSE;

CREATE INDEX IF NOT EXISTS idx_notification_queue_lead ON public.notification_queue(lead_id);
CREATE INDEX IF NOT EXISTS idx_notification_queue_product ON public.notification_queue(product_id);
```

---

## 4. Production Implementation: Trigger & Function

### 4.1 Trigger Function `fn_process_new_price()`
```sql
CREATE OR REPLACE FUNCTION public.fn_process_new_price()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_product_id UUID;
    v_new_price NUMERIC(12,2);
    v_min_price NUMERIC(12,2);
    v_old_price NUMERIC(12,2);
    v_product_title TEXT;
    v_clean_url TEXT;
    v_affiliate_url TEXT;
    v_blog_url TEXT;
    v_pillar public.upgrade_pillar;
BEGIN
    -- ---------------------------------------------------------
    -- 1. Resolve Target Product ID
    -- ---------------------------------------------------------
    v_product_id := NEW.product_id;
    IF v_product_id IS NULL AND NEW.offer_id IS NOT NULL THEN
        SELECT product_id INTO v_product_id 
          FROM public.offers 
         WHERE id = NEW.offer_id;
    END IF;

    -- Exit if product cannot be resolved
    IF v_product_id IS NULL THEN
        RETURN NEW;
    END IF;

    -- ---------------------------------------------------------
    -- 2. Validate and Resolve Effective Price
    -- ---------------------------------------------------------
    v_new_price := COALESCE(NEW.price_cash, NEW.price);
    
    -- Edge Case Guard: Reject NULL, 0, or negative prices
    IF v_new_price IS NULL OR v_new_price <= 0 THEN
        RETURN NEW;
    END IF;

    -- ---------------------------------------------------------
    -- 3. Lock Product Row & Fetch Previous State
    -- ---------------------------------------------------------
    -- FOR UPDATE ensures serialized updates and prevents race conditions
    SELECT
        current_price,
        COALESCE(title, name),
        clean_url,
        affiliate_url,
        blog_article_url,
        pillar
    INTO
        v_old_price,
        v_product_title,
        v_clean_url,
        v_affiliate_url,
        v_blog_url,
        v_pillar
    FROM public.products
    WHERE id = v_product_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN NEW;
    END IF;

    -- ---------------------------------------------------------
    -- 4. Calculate 90-Day Minimum Price
    -- ---------------------------------------------------------
    -- Window covers recorded_at within the past 90 days.
    -- Include NEW row (already committed into price_history in AFTER INSERT).
    SELECT MIN(COALESCE(ph.price_cash, ph.price))
      INTO v_min_price
      FROM public.price_history ph
     WHERE (ph.product_id = v_product_id OR ph.offer_id IN (SELECT o.id FROM public.offers o WHERE o.product_id = v_product_id))
       AND COALESCE(ph.recorded_at, ph.captured_at) >= (NOW() - INTERVAL '90 days')
       AND COALESCE(ph.price_cash, ph.price) > 0;

    -- Defensive fallback
    IF v_min_price IS NULL OR v_new_price < v_min_price THEN
        v_min_price := v_new_price;
    END IF;

    -- ---------------------------------------------------------
    -- 5. Update Product Table with New Prices
    -- ---------------------------------------------------------
    UPDATE public.products
       SET current_price = v_new_price,
           lowest_price_90d = v_min_price,
           updated_at = NOW()
     WHERE id = v_product_id;

    -- ---------------------------------------------------------
    -- 6. Enqueue PRICE_DROP_ALERT for Qualifying Active Leads
    -- ---------------------------------------------------------
    -- Criteria:
    --  a. uti.is_active = TRUE
    --  b. uti.target_price >= v_new_price (target threshold satisfied)
    --  c. Price Drop Condition: (v_old_price IS NULL OR v_new_price < v_old_price)
    --     Prevents false triggers on price increases or identical re-inserts.
    INSERT INTO public.notification_queue (
        event_type,
        lead_id,
        product_id,
        payload,
        processed
    )
    SELECT
        'PRICE_DROP_ALERT',
        uti.lead_id,
        uti.product_id,
        jsonb_build_object(
            'event', 'PRICE_DROP_ALERT',
            'event_type', 'PRICE_DROP_ALERT',
            'lead_id', uti.lead_id,
            'product_id', uti.product_id,
            'phone', l.whatsapp,
            'whatsapp', l.whatsapp,
            'lead_phone', l.whatsapp,
            'email', l.email,
            'product_title', v_product_title,
            'title', v_product_title,
            'old_price', v_old_price,
            'new_price', v_new_price,
            'current_price', v_new_price,
            'target_price', uti.target_price,
            'lowest_price_90d', v_min_price,
            'clean_url', v_clean_url,
            'affiliate_url', v_affiliate_url,
            'blog_article_url', v_blog_url,
            'pillar', v_pillar
        ),
        FALSE
    FROM public.user_tracked_items uti
    JOIN public.leads l ON l.id = uti.lead_id
    WHERE uti.product_id = v_product_id
      AND uti.is_active = TRUE
      AND uti.target_price >= v_new_price
      AND (v_old_price IS NULL OR v_new_price < v_old_price);

    -- ---------------------------------------------------------
    -- 7. Update Tracked Items Notified Timestamp
    -- ---------------------------------------------------------
    UPDATE public.user_tracked_items
       SET notified_at = NOW(),
           updated_at = NOW()
     WHERE product_id = v_product_id
       AND is_active = TRUE
       AND target_price >= v_new_price
       AND (v_old_price IS NULL OR v_new_price < v_old_price);

    RETURN NEW;
END;
$$;
```

### 4.2 Trigger Definition
```sql
DROP TRIGGER IF EXISTS trg_on_price_history_insert ON public.price_history;

CREATE TRIGGER trg_on_price_history_insert
    AFTER INSERT ON public.price_history
    FOR EACH ROW
    EXECUTE FUNCTION public.fn_process_new_price();
```

---

## 5. In-Depth Analysis of Edge Cases

### 5.1 NULL, Zero, and Negative Prices
| Scenario | Behavior in `fn_process_new_price()` | Rationale |
| :--- | :--- | :--- |
| `NEW.price_cash = NULL` and `NEW.price = NULL` | Immediate `RETURN NEW;` | Prevents corrupting `products.current_price` with NULL. No notifications emitted. |
| `NEW.price_cash <= 0` (e.g. `0.00` or `-10.00`) | Immediate `RETURN NEW;` | Corrupted crawler values (e.g., out-of-stock placeholder) must not overwrite valid prices or trigger false R$ 0 alerts. |
| `NEW.product_id = NULL` and `NEW.offer_id = NULL` | Immediate `RETURN NEW;` | Orphaned records without parent product are safely ignored. |

### 5.2 Price Increases vs. Price Drops vs. Stagnant Prices
The dispatch highlights price drop notification as a central feature. The trigger distinguishes price movements as follows:
- **Case 1: Price Drop Below Target ($P_{new} < P_{old}$ AND $P_{target} \ge P_{new}$)**:
  - Example: Old = R$ 299, New = R$ 259, Target = R$ 270.
  - Action: Alert **ENQUEUED**. `products.current_price` updated to 259.
- **Case 2: Price Increase ($P_{new} > P_{old}$)**:
  - Example: Old = R$ 200, New = R$ 230, Target = R$ 250.
  - Although `250 >= 230` is mathematically true, the price increased by R$ 30.
  - Action: Alert **SUPPRESSED**. `products.current_price` updated to 230, but no notification is sent.
- **Case 3: Price Unchanged ($P_{new} = P_{old}$)**:
  - Example: Re-inserting R$ 259 after a previous crawler run.
  - Condition `v_new_price < v_old_price` is FALSE.
  - Action: Alert **SUPPRESSED**. Avoids spamming the lead every 30 minutes with identical price confirmations.
- **Case 4: First Price Observation ($P_{old} = \text{NULL}$)**:
  - If a product had no prior price recorded, `v_old_price IS NULL` allows qualifying leads (if any were pre-seeded) to receive notification.

### 5.3 Duplicate Trigger Firings & Row Serialization
1. **Bulk Ingestion**: When multiple rows are inserted via `INSERT INTO price_history (...) VALUES (...), (...)`, the trigger executes once per row.
   - The first row locks the product row (`FOR UPDATE`), updates `current_price` and `lowest_price_90d`, and commits or proceeds.
   - The second row's `SELECT ... FOR UPDATE` reads the *updated* `current_price` as its `v_old_price`. If the second row has the same or higher price, no duplicate alert is emitted.
2. **Concurrent Crawlers**:
   - Two parallel scraper workers inserting prices for the same product will serialize on the `FOR UPDATE` product row lock.
   - Race conditions leading to dirty writes or inverted price comparisons are strictly prevented.

### 5.4 90-Day Rolling Window Expiration
- When prices in `price_history` age past 90 days, they drop out of `recorded_at >= (NOW() - INTERVAL '90 days')`.
- If an older historical low of R$ 150 from 95 days ago expires, the next price insertion will calculate `SELECT MIN(...)` over the remaining active 90-day window.
- The `products.lowest_price_90d` field is therefore self-healing and accurately tracks rolling market reality.

### 5.5 Transaction Boundaries & Rollback Guarantees
- The trigger runs in the **same transaction** as the outer `INSERT INTO price_history`.
- If the batch insertion fails or is rolled back, all updates to `public.products` and queued records in `public.notification_queue` are rolled back together.
- No orphan notifications can ever be dispatched for a price that failed to persist.
- Consumers using `FOR UPDATE SKIP LOCKED` only see committed rows in `notification_queue`.

### 5.6 Notification Cooldown on `user_tracked_items`
- When an alert is enqueued, `user_tracked_items.notified_at` is updated to `NOW()`.
- If downstream consumer logic wishes to enforce a minimum interval between alerts (e.g. 12 hours), the `notified_at` column is readily available.
- `is_active` remains `TRUE` so the user continues tracking subsequent drops unless explicitly unsubscribed.

---

## 6. Complete Notification Payload Specification

The payload in `notification_queue` is stored as `JSONB`. To satisfy all consumers (`n8n`, `OpenClaw`, unit tests, and telemetry), the payload includes canonical keys and convenient aliases:

```json
{
  "event": "PRICE_DROP_ALERT",
  "event_type": "PRICE_DROP_ALERT",
  "lead_id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
  "product_id": "f0e1d2c3-b4a5-6789-0123-456789abcdef",
  "phone": "96999999999",
  "whatsapp": "96999999999",
  "lead_phone": "96999999999",
  "email": "lead@elitebot.com",
  "product_title": "Camisa Linho Masculina Premium Manga Longa",
  "title": "Camisa Linho Masculina Premium Manga Longa",
  "old_price": 299.00,
  "new_price": 259.00,
  "current_price": 259.00,
  "target_price": 270.00,
  "lowest_price_90d": 259.00,
  "clean_url": "https://www.mercadolivre.com.br/?mock_id=MLB98765432",
  "affiliate_url": "https://mercadolivre.com.br/sec/mock-camisa-linho?matt_tool=elitebot",
  "blog_article_url": "https://homemacimadamedia.com/artigos/camisa-linho-guia-estilo",
  "pillar": "wardrobe_basics"
}
```

---

## 7. Verification & Testing Protocol

### 7.1 Test Case 1: Standard Price Drop Trigger
```sql
-- 1. Setup Test Product & Active Tracked Lead
INSERT INTO public.products (id, marketplace, external_id, title, name, slug, current_price, lowest_price_90d)
VALUES ('00000000-0000-0000-0000-000000000001', 'mercadolivre', 'MLB_TEST_01', 'Camisa Teste', 'Camisa Teste', 'camisa-teste-01', 300.00, 280.00)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.leads (id, whatsapp)
VALUES ('00000000-0000-0000-0000-000000000002', '11999990001')
ON CONFLICT (whatsapp) DO NOTHING;

INSERT INTO public.user_tracked_items (lead_id, product_id, target_price, is_active)
VALUES ('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001', 270.00, TRUE)
ON CONFLICT (lead_id, product_id) DO UPDATE SET target_price = 270.00, is_active = TRUE;

-- 2. Insert Price Drop below target (250 < 270)
INSERT INTO public.price_history (product_id, price_cash, recorded_at)
VALUES ('00000000-0000-0000-0000-000000000001', 250.00, NOW());

-- 3. Assertions
-- Check products table updated:
SELECT current_price, lowest_price_90d FROM public.products WHERE id = '00000000-0000-0000-0000-000000000001';
-- Expected: current_price = 250.00, lowest_price_90d = 250.00

-- Check notification queue:
SELECT event_type, (payload->>'new_price')::numeric AS new_price, (payload->>'phone') AS phone 
FROM public.notification_queue 
WHERE product_id = '00000000-0000-0000-0000-000000000001' AND event_type = 'PRICE_DROP_ALERT';
-- Expected: 1 row, new_price = 250.00, phone = '11999990001'
```

### 7.2 Test Case 2: Price Increase (Suppression Verification)
```sql
-- Insert Price Increase (260 > 250)
INSERT INTO public.price_history (product_id, price_cash, recorded_at)
VALUES ('00000000-0000-0000-0000-000000000001', 260.00, NOW());

-- Assertions
SELECT current_price, lowest_price_90d FROM public.products WHERE id = '00000000-0000-0000-0000-000000000001';
-- Expected: current_price = 260.00, lowest_price_90d = 250.00 (retained lowest)

-- Notification queue should NOT contain a new event for price 260
SELECT count(*) FROM public.notification_queue 
WHERE product_id = '00000000-0000-0000-0000-000000000001' 
  AND event_type = 'PRICE_DROP_ALERT' 
  AND (payload->>'new_price')::numeric = 260.00;
-- Expected count: 0
```

### 7.3 Test Case 3: Inactive Tracked Item (Suppression Verification)
```sql
-- Deactivate tracking
UPDATE public.user_tracked_items 
   SET is_active = FALSE 
 WHERE lead_id = '00000000-0000-0000-0000-000000000002' 
   AND product_id = '00000000-0000-0000-0000-000000000001';

-- Insert Price Drop to 230
INSERT INTO public.price_history (product_id, price_cash, recorded_at)
VALUES ('00000000-0000-0000-0000-000000000001', 230.00, NOW());

-- Notification queue should NOT contain an event for 230
SELECT count(*) FROM public.notification_queue 
WHERE product_id = '00000000-0000-0000-0000-000000000001' 
  AND event_type = 'PRICE_DROP_ALERT' 
  AND (payload->>'new_price')::numeric = 230.00;
-- Expected count: 0
```

---

## 8. Summary of Recommendations for Migration Author

1. **Include `is_active` in `public.user_tracked_items`**: `is_active BOOLEAN NOT NULL DEFAULT TRUE` must be created in `20261014000001_men_upgrade_ecosystem.sql`.
2. **Apply Row Locking (`FOR UPDATE`)**: The `SELECT ... FROM products WHERE id = v_product_id FOR UPDATE` inside `fn_process_new_price()` is mandatory to prevent concurrency races.
3. **Filter on `v_new_price < v_old_price`**: Enforce this condition so that price increases (even when below the target threshold) never trigger drop alerts.
4. **Use Multi-Key Aliases in JSONB**: Include `phone`, `whatsapp`, `lead_phone`, `old_price`, `new_price`, and `current_price` to ensure 100% inter-operability across consumers.
5. **Partial Index for Queue**: `CREATE INDEX idx_notification_queue_unprocessed ON public.notification_queue (created_at ASC) WHERE processed = FALSE;` must accompany the queue table.
