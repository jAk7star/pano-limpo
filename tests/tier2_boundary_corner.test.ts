/**
 * ============================================================================
 * TIER 2: BOUNDARY VALUE ANALYSIS & CORNER CASES (ROBUSTNESS & RESILIENCE)
 * ============================================================================
 * Tests boundary conditions, input sanitization, price thresholds,
 * queue concurrency under lock contention, and failure handling.
 */

import {
  describe,
  it,
  expect,
  MockEcosystemDB,
} from './e2e_harness.js';

describe('Tier 2 — BVA 1: Phone Normalization & Input Sanitization', () => {
  const db = new MockEcosystemDB();

  it('normalizes Brazilian phone formats: masked, country code, dots, spaces', () => {
    // Standard 11 digits
    expect(db.normalizePhone('11999998888')).toBe('11999998888');

    // With mask (DDD + 9 digits)
    expect(db.normalizePhone('(96) 99999-9999')).toBe('96999999999');

    // With country code (+55)
    expect(db.normalizePhone('+55 (11) 98765-4321')).toBe('5511987654321');

    // With dots and dashes
    expect(db.normalizePhone('55.96.99999-9999')).toBe('5596999999999');

    // 10 digits (DDD + 8 digits)
    expect(db.normalizePhone('(11) 3456-7890')).toBe('1134567890');
  });

  it('rejects invalid, short, alphabetic, or empty phone numbers in RPC', () => {
    db.reset();
    const { mainProduct } = db.seedBenchmarkQAData();

    // Less than 10 digits (e.g. 9 digits without DDD or short code)
    expect(() => {
      db.rpcRegisterLeadAndAlert({
        p_product_id: mainProduct.id,
        p_target_price: 250.00,
        p_whatsapp: '999998888',
      });
    }).toThrow(/Número de WhatsApp inválido/);

    // Pure letters
    expect(() => {
      db.rpcRegisterLeadAndAlert({
        p_product_id: mainProduct.id,
        p_target_price: 250.00,
        p_whatsapp: 'invalid_phone',
      });
    }).toThrow(/Número de WhatsApp inválido/);

    // Empty string
    expect(() => {
      db.rpcRegisterLeadAndAlert({
        p_product_id: mainProduct.id,
        p_target_price: 250.00,
        p_whatsapp: '',
      });
    }).toThrow(/Número de WhatsApp inválido/);

    // Only special characters
    expect(() => {
      db.rpcRegisterLeadAndAlert({
        p_product_id: mainProduct.id,
        p_target_price: 250.00,
        p_whatsapp: '() - ++',
      });
    }).toThrow(/Número de WhatsApp inválido/);
  });
});

describe('Tier 2 — BVA 2: Price Boundaries & 0.01 Drop Thresholds', () => {
  const db = new MockEcosystemDB();

  it('rejects zero or negative target prices', () => {
    db.reset();
    const { mainProduct } = db.seedBenchmarkQAData();

    // Zero price
    expect(() => {
      db.rpcRegisterLeadAndAlert({
        p_product_id: mainProduct.id,
        p_target_price: 0,
        p_whatsapp: '11999998888',
      });
    }).toThrow(/Preço-alvo deve ser maior que zero/);

    // Negative price
    expect(() => {
      db.rpcRegisterLeadAndAlert({
        p_product_id: mainProduct.id,
        p_target_price: -49.90,
        p_whatsapp: '11999998888',
      });
    }).toThrow(/Preço-alvo deve ser maior que zero/);
  });

  it('preserves 2 decimal places precision for currency cents without rounding drift', () => {
    db.reset();
    const { mainProduct } = db.seedBenchmarkQAData();

    db.insertPriceHistory({
      product_id: mainProduct.id,
      price_cash: 268.99,
    });

    const updated = db.products.get(mainProduct.id)!;
    expect(updated.current_price).toBe(268.99);
    expect(updated.lowest_price_90d).toBe(268.99);
  });

  it('verifies exact boundary condition: price = target + 0.01 does NOT fire, target exact and target - 0.01 DOES fire', () => {
    db.reset();
    const { mainProduct } = db.seedBenchmarkQAData();

    // Lead monitoring at target R$ 270.00
    db.rpcRegisterLeadAndAlert({
      p_product_id: mainProduct.id,
      p_target_price: 270.00,
      p_whatsapp: '11999998888',
    });

    // Initial queue has only the WARMUP_NEW_LEAD event
    expect(db.notificationQueue).toHaveLength(1);
    expect(db.notificationQueue[0].event_type).toBe('WARMUP_NEW_LEAD');

    // Case A: Price drops to R$ 270.01 (target_price + 0.01) -> MUST NOT trigger alert
    db.insertPriceHistory({
      product_id: mainProduct.id,
      price_cash: 270.01,
    });
    let alertEvents = db.notificationQueue.filter(q => q.event_type === 'PRICE_DROP_ALERT');
    expect(alertEvents).toHaveLength(0);

    // Case B: Price drops to exactly R$ 270.00 (target_price) -> MUST trigger alert
    db.insertPriceHistory({
      product_id: mainProduct.id,
      price_cash: 270.00,
    });
    alertEvents = db.notificationQueue.filter(q => q.event_type === 'PRICE_DROP_ALERT');
    expect(alertEvents).toHaveLength(1);
    expect(alertEvents[0].payload.current_price).toBe(270.00);

    // Case C: Price drops further to R$ 269.99 (target_price - 0.01) -> MUST trigger alert
    db.insertPriceHistory({
      product_id: mainProduct.id,
      price_cash: 269.99,
    });
    alertEvents = db.notificationQueue.filter(q => q.event_type === 'PRICE_DROP_ALERT');
    expect(alertEvents).toHaveLength(2);
    expect(alertEvents[1].payload.current_price).toBe(269.99);
  });

  it('handles massive 90% flash sale drop without overflow or calculation errors', () => {
    db.reset();
    const { mainProduct } = db.seedBenchmarkQAData();

    db.rpcRegisterLeadAndAlert({
      p_product_id: mainProduct.id,
      p_target_price: 270.00,
      p_whatsapp: '11999998888',
    });

    // Massive 90% drop to R$ 29.90
    db.insertPriceHistory({
      product_id: mainProduct.id,
      price_cash: 29.90,
    });

    const updated = db.products.get(mainProduct.id)!;
    expect(updated.current_price).toBe(29.90);
    expect(updated.lowest_price_90d).toBe(29.90);

    const alert = db.notificationQueue.find(q => q.event_type === 'PRICE_DROP_ALERT');
    expect(alert).toBeTruthy();
    expect(alert?.payload.current_price).toBe(29.90);
    expect(alert?.payload.lowest_price_90d).toBe(29.90);
  });

  it('does NOT lower 90d lowest price when price increases', () => {
    db.reset();
    const { mainProduct } = db.seedBenchmarkQAData();

    // Baseline lowest 90d price is R$ 269.00
    expect(mainProduct.lowest_price_90d).toBe(269.00);

    // Price hikes to R$ 349.00
    db.insertPriceHistory({
      product_id: mainProduct.id,
      price_cash: 349.00,
    });

    const updated = db.products.get(mainProduct.id)!;
    expect(updated.current_price).toBe(349.00);
    expect(updated.lowest_price_90d).toBe(269.00); // Maintained lowest 90d price!
  });
});

describe('Tier 2 — BVA 3: Concurrency & FOR UPDATE SKIP LOCKED Dynamics', () => {
  const db = new MockEcosystemDB();

  it('simulates concurrent workers: zero row collisions and zero duplicate processing', () => {
    db.reset();
    const { mainProduct } = db.seedBenchmarkQAData();

    // Enqueue 20 notifications
    for (let i = 1; i <= 20; i++) {
      db.rpcRegisterLeadAndAlert({
        p_product_id: mainProduct.id,
        p_target_price: 200 + i,
        p_whatsapp: `1199999${String(i).padStart(4, '0')}`,
      });
    }

    expect(db.notificationQueue).toHaveLength(20);

    // Worker A claims batch of 8 items
    const batchA = db.pollNotificationQueue(8, 'worker-A');
    expect(batchA).toHaveLength(8);

    // Worker B simultaneously claims batch of 8 items with SKIP LOCKED
    const batchB = db.pollNotificationQueue(8, 'worker-B');
    expect(batchB).toHaveLength(8);

    // Verify zero overlap between Batch A and Batch B
    const idsA = new Set(batchA.map(item => item.id));
    const idsB = new Set(batchB.map(item => item.id));

    for (const id of idsA) {
      expect(idsB.has(id)).toBe(false);
    }

    // Worker C claims remaining items
    const batchC = db.pollNotificationQueue(8, 'worker-C');
    expect(batchC).toHaveLength(4); // Only 4 remaining unprocessed and unlocked

    const idsC = new Set(batchC.map(item => item.id));
    for (const id of idsC) {
      expect(idsA.has(id)).toBe(false);
      expect(idsB.has(id)).toBe(false);
    }

    // Process all batches
    for (const item of [...batchA, ...batchB, ...batchC]) {
      db.markQueueProcessed(item.id);
    }

    // Queue is now completely processed
    const unprocessedRemaining = db.notificationQueue.filter(q => !q.processed);
    expect(unprocessedRemaining).toHaveLength(0);
  });
});

describe('Tier 2 — BVA 4: Duplicate Leads & Target Price Updates', () => {
  const db = new MockEcosystemDB();

  it('updates target price on conflict without duplicating user_tracked_items rows', () => {
    db.reset();
    const { mainProduct } = db.seedBenchmarkQAData();

    // 1st Registration with target R$ 280.00
    const res1 = db.rpcRegisterLeadAndAlert({
      p_product_id: mainProduct.id,
      p_target_price: 280.00,
      p_whatsapp: '11999998888',
    });

    // 2nd Registration with updated target R$ 250.00
    const res2 = db.rpcRegisterLeadAndAlert({
      p_product_id: mainProduct.id,
      p_target_price: 250.00,
      p_whatsapp: '11999998888',
    });

    // Lead ID remains identical
    expect(res1.lead_id).toBe(res2.lead_id);

    // Tracked items count for this lead and product remains 1
    const key = `${res1.lead_id}:${mainProduct.id}`;
    const trackedItem = db.userTrackedItems.get(key);
    expect(trackedItem).toBeTruthy();
    expect(trackedItem?.target_price).toBe(250.00); // Updated!
  });
});

describe('Tier 2 — BVA 5: Transient Dispatch Failure & Retry Mechanics', () => {
  const db = new MockEcosystemDB();

  it('handles external dispatch error: releases lock, logs error, increments retry_count', () => {
    db.reset();
    const { mainProduct } = db.seedBenchmarkQAData();

    db.rpcRegisterLeadAndAlert({
      p_product_id: mainProduct.id,
      p_target_price: 270.00,
      p_whatsapp: '11999998888',
    });

    // Worker claims record
    const batch = db.pollNotificationQueue(1, 'worker-transient');
    expect(batch).toHaveLength(1);
    const item = batch[0];
    expect(item.locked_by).toBe('worker-transient');

    // Simulate WhatsApp Provider HTTP 500 error
    db.releaseQueueLock(item.id, 'HTTP 500: WhatsApp instance disconnected');

    // Item is unlocked and retriable
    expect(item.locked_by).toBe(null);
    expect(item.processed).toBe(false);
    expect(item.retry_count).toBe(1);
    expect(item.error_message).toBe('HTTP 500: WhatsApp instance disconnected');

    // Next polling cycle can pick it up again
    const retryBatch = db.pollNotificationQueue(1, 'worker-retry');
    expect(retryBatch).toHaveLength(1);
    expect(retryBatch[0].id).toBe(item.id);

    // Now succeeds
    db.markQueueProcessed(item.id);
    expect(item.processed).toBe(true);
  });
});
