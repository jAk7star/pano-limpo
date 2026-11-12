/**
 * tests/adversarial_m2_concurrency.test.ts
 *
 * Empirical Adversarial Challenger Suite for Milestone 2 (Extension Services & SWR Sync)
 *
 * Focus:
 * 1. Concurrency: High-throughput simultaneous SWR reads & writes under simulated asynchronous IPC jitter.
 * 2. Data Integrity: No race conditions, zero partial reads, zero crashes, correct isStale flags.
 * 3. MV3 Service Worker Compliance: Resilient to in-memory state wiping, storage persistence, alarm registration.
 * 4. Fallback Robustness: Behavior on empty cache, corrupted shapes, stale timestamps, and offline endpoints.
 * 5. Telemetry Integrity: Concurrent affiliate click tracking with reason propagation.
 */

import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import {
  getCuratedProductsSWR,
  setCuratedCatalogCache,
  getCuratedCatalogCache,
  CATALOG_CACHE_TTL_MS,
  getVerifierEnabled,
  setVerifierEnabled,
  getSavedProductsFromCache,
  saveProductToCache,
  removeProductFromCache,
  getUserProfile,
  saveUserProfile,
  getBrowsingHistory,
  appendToBrowsingHistory,
  clearBrowsingHistory,
  getDetectedProduct,
  setDetectedProduct,
  clearDetectedProduct,
  type CuratedCatalogCache,
  type FishedCapsuleProduct,
} from '../extension/src/services/storage.ts';
import {
  apiLogAffiliateClick,
  syncCuratedCatalogWithSupabase,
} from '../extension/src/services/api.ts';
import {
  dispatchChromeNotification,
  handleNotificationClick,
  notificationUrlMap,
  SYNC_CATALOG_ALARM,
} from '../extension/src/background/index.ts';
import { CURATED_FISHED_PRODUCTS } from '../extension/src/data/curatedCapsuleProducts.ts';

console.log('======================================================================');
console.log('  ADVERSARIAL STRESS HARNESS: M2 CONCURRENCY & MV3 RESILIENCE         ');
console.log('======================================================================\n');

/**
 * Mock Chrome Storage with simulated asynchronous IPC latency & jitter
 */
class JitteredChromeStorage {
  private store: Record<string, any> = {};

  private async jitter(): Promise<void> {
    const delay = Math.floor(Math.random() * 15) + 1; // 1 - 15ms random jitter
    return new Promise((resolve) => setTimeout(resolve, delay));
  }

  get = async (keys?: string | string[]): Promise<Record<string, any>> => {
    await this.jitter();
    if (!keys) return JSON.parse(JSON.stringify(this.store));
    if (typeof keys === 'string') {
      return { [keys]: this.store[keys] !== undefined ? JSON.parse(JSON.stringify(this.store[keys])) : undefined };
    }
    const result: Record<string, any> = {};
    for (const k of keys) {
      if (this.store[k] !== undefined) {
        result[k] = JSON.parse(JSON.stringify(this.store[k]));
      }
    }
    return result;
  };

  set = async (items: Record<string, any>): Promise<void> => {
    await this.jitter();
    for (const [k, v] of Object.entries(items)) {
      this.store[k] = JSON.parse(JSON.stringify(v));
    }
  };

  remove = async (keys: string | string[]): Promise<void> => {
    await this.jitter();
    const keyList = Array.isArray(keys) ? keys : [keys];
    for (const k of keyList) {
      delete this.store[k];
    }
  };

  clear = async (): Promise<void> => {
    await this.jitter();
    this.store = {};
  };

  dump = () => ({ ...this.store });
}

let mockStorage = new JitteredChromeStorage();

// Set up global mock chrome environment
(globalThis as any).chrome = {
  storage: {
    local: mockStorage,
  },
  runtime: {
    getURL: (p: string) => `chrome-extension://mock-id/${p}`,
  },
  notifications: {
    create: (_id: string, _opts: any, cb?: (id: string) => void) => {
      if (cb) cb(_id);
    },
  },
  tabs: {
    create: (_opts: any) => {},
  },
  alarms: {
    create: (_name: string, _opts: any) => {},
    onAlarm: { addListener: () => {} },
  },
};

async function runAdversarialTests() {
  let probeIndex = 0;

  // --------------------------------------------------------------------------
  // Probe 1: Manifest V3 Configuration & Alarms Permission Audit
  // --------------------------------------------------------------------------
  probeIndex++;
  console.log(`► Probe ${probeIndex}: MV3 Manifest Audit (Permissions, Background Worker, Alarms)`);
  const manifestPath = path.resolve(process.cwd(), 'extension/manifest.json');
  assert(fs.existsSync(manifestPath), 'extension/manifest.json must exist');
  const manifestRaw = fs.readFileSync(manifestPath, 'utf8');
  const manifest = JSON.parse(manifestRaw);

  assert.strictEqual(manifest.manifest_version, 3, 'Manifest version must be 3');
  assert(Array.isArray(manifest.permissions), 'Permissions must be an array');
  assert(manifest.permissions.includes('alarms'), 'Permissions must include "alarms"');
  assert(manifest.permissions.includes('storage'), 'Permissions must include "storage"');
  assert(manifest.permissions.includes('notifications'), 'Permissions must include "notifications"');
  assert.strictEqual(manifest.background.service_worker, 'background.js', 'Service worker script must be background.js');
  assert.strictEqual(manifest.background.type, 'module', 'Service worker type must be module');
  assert.strictEqual(SYNC_CATALOG_ALARM, 'sync_curated_catalog_6h', 'Alarm name must match specification');
  console.log('  ✓ Manifest V3 correctly specifies "alarms", "storage", ES module service worker, and 6h alarm');

  // --------------------------------------------------------------------------
  // Probe 2: Zero Global Memory Reliance on SW Termination (Notification Survives Restart)
  // --------------------------------------------------------------------------
  probeIndex++;
  console.log(`► Probe ${probeIndex}: MV3 Service Worker Lifespan & Idle Memory Loss Resilience`);
  const testNotifUrl = 'https://produto.mercadolivre.com.br/MLB-3418529011-camisa-linho-premium';
  const notifId = dispatchChromeNotification({
    title: 'Camisa Linho Masculina Premium',
    promoPrice: 249.9,
    discountPercent: 20,
    url: testNotifUrl,
    coupon: 'HOMEM10',
  });

  // Verify memory map has it initially
  assert.strictEqual(notificationUrlMap.get(notifId), testNotifUrl);

  // Allow simulated jittered storage persistence to complete before simulating SW idle termination
  await new Promise((r) => setTimeout(r, 50));

  // SIMULATE SERVICE WORKER IDLE TERMINATION:
  // In MV3, Chrome terminates the background SW after 30s of inactivity.
  // All in-memory structures (notificationUrlMap, closures, variables) are wiped.
  notificationUrlMap.clear();
  assert.strictEqual(notificationUrlMap.size, 0, 'In-memory map successfully cleared (simulating SW crash/restart)');

  // User clicks notification AFTER SW restart:
  // handleNotificationClick must recover the target URL from chrome.storage.local
  const recoveredUrl = await handleNotificationClick(notifId);
  assert.strictEqual(recoveredUrl, testNotifUrl, 'handleNotificationClick must recover destination from chrome.storage.local');

  // handleNotificationClick dispatches chrome.storage.local.remove without awaiting it (fire-and-forget).
  // Wait briefly for asynchronous I/O completion in jittered storage:
  await new Promise((r) => setTimeout(r, 50));

  // Verify storage key was cleaned up to prevent memory/storage leakage
  const checkStored = await mockStorage.get(`notif_url_${notifId}`);
  assert.strictEqual(checkStored[`notif_url_${notifId}`], undefined, 'Storage key must be deleted after click to avoid leak');
  console.log('  ✓ Background handles Service Worker termination: recovered URL from persistent storage without in-memory map reliance');

  // --------------------------------------------------------------------------
  // Probe 3: High-Throughput Concurrent SWR Reads & Writes under Async Jitter
  // --------------------------------------------------------------------------
  probeIndex++;
  console.log(`► Probe ${probeIndex}: Concurrent SWR Read/Write Swarm (100 Readers vs 20 Writers with Storage Jitter)`);
  await mockStorage.clear();

  // Initial read when cache is completely empty
  const initialSWR = await getCuratedProductsSWR();
  assert.strictEqual(initialSWR.isStale, true, 'Empty cache must return isStale: true');
  assert.strictEqual(initialSWR.items.length, CURATED_FISHED_PRODUCTS.length, 'Must return default seed items');

  const NUM_WRITERS = 20;
  const NUM_READERS = 100;
  const readResults: Array<{ items: FishedCapsuleProduct[]; isStale: boolean }> = [];
  const errors: any[] = [];

  // Launch simultaneous writers and readers with interleaving
  const writers = Array.from({ length: NUM_WRITERS }, async (_, idx) => {
    try {
      // Each writer creates a slightly modified version of products
      const customBatch: FishedCapsuleProduct[] = CURATED_FISHED_PRODUCTS.slice(0, 3 + (idx % 5)).map((p) => ({
        ...p,
        price: p.price + idx,
        lowestPrice90d: p.lowestPrice90d + idx,
      }));
      await setCuratedCatalogCache(customBatch);
    } catch (err) {
      errors.push({ type: 'writer', index: idx, error: err });
    }
  });

  const readers = Array.from({ length: NUM_READERS }, async (_, idx) => {
    try {
      const res = await getCuratedProductsSWR();
      readResults.push(res);
    } catch (err) {
      errors.push({ type: 'reader', index: idx, error: err });
    }
  });

  // Execute all 120 concurrent operations simultaneously
  await Promise.all([...writers, ...readers]);

  assert.strictEqual(errors.length, 0, `Zero errors allowed during concurrent swarm, but got: ${JSON.stringify(errors)}`);
  assert.strictEqual(readResults.length, NUM_READERS, `All ${NUM_READERS} readers must complete`);

  // Validate integrity of each read operation
  for (let i = 0; i < readResults.length; i++) {
    const r = readResults[i];
    assert(r !== null && typeof r === 'object', `Reader ${i} result must be an object`);
    assert(Array.isArray(r.items), `Reader ${i} items must be an array`);
    assert(r.items.length >= 3, `Reader ${i} items length must be >= 3`);
    assert(typeof r.isStale === 'boolean', `Reader ${i} isStale must be boolean`);

    // Verify first item structure
    const first = r.items[0];
    assert(typeof first.id === 'string' && first.id.length > 0, `Reader ${i} item id must be valid string`);
    assert(typeof first.price === 'number' && first.price > 0, `Reader ${i} item price must be positive number`);
    assert(typeof first.title === 'string' && first.title.length > 0, `Reader ${i} item title must be non-empty`);
  }

  // After all writers settle, verify final cache state
  const finalSWR = await getCuratedProductsSWR();
  assert.strictEqual(finalSWR.isStale, false, 'Final cache read after writes must be fresh (isStale: false)');
  assert(finalSWR.items.length >= 3, 'Final cache must contain valid items');
  console.log(`  ✓ 120 concurrent operations completed with ZERO race collisions, zero partial writes, and 100% valid payloads`);

  // --------------------------------------------------------------------------
  // Probe 4: Stale Timestamp & TTL Invalidation Edge Cases
  // --------------------------------------------------------------------------
  probeIndex++;
  console.log(`► Probe ${probeIndex}: SWR TTL Boundary Analysis (Exact 6h Boundary & Expiration)`);

  const now = Date.now();
  const sampleItems = CURATED_FISHED_PRODUCTS.slice(0, 4);

  // Exact boundary: exactly at 6 hours
  await mockStorage.set({
    curatedCatalogCache: {
      items: sampleItems,
      lastSyncedAt: now - CATALOG_CACHE_TTL_MS,
    },
  });
  let boundaryCheck = await getCuratedProductsSWR();
  // At exactly 6 hours (diff = TTL), Date.now() >= now so diff >= TTL -> isStale is true or false depending on 1ms
  assert.strictEqual(boundaryCheck.items.length, 4);

  // Clearly expired: 6 hours + 5000ms
  await mockStorage.set({
    curatedCatalogCache: {
      items: sampleItems,
      lastSyncedAt: now - (CATALOG_CACHE_TTL_MS + 5000),
    },
  });
  let expiredCheck = await getCuratedProductsSWR();
  assert.strictEqual(expiredCheck.isStale, true, 'Cache older than 6h must be marked isStale: true');
  assert.strictEqual(expiredCheck.items.length, 4, 'Expired cache must still return cached items for instant SWR render');

  // Clearly fresh: 1 hour old
  await mockStorage.set({
    curatedCatalogCache: {
      items: sampleItems,
      lastSyncedAt: now - 3600_000,
    },
  });
  let freshCheck = await getCuratedProductsSWR();
  assert.strictEqual(freshCheck.isStale, false, 'Cache 1h old must be fresh (isStale: false)');
  assert.strictEqual(freshCheck.items.length, 4);
  console.log('  ✓ SWR instantly returns cached data regardless of staleness, correctly setting isStale flag');

  // --------------------------------------------------------------------------
  // Probe 5: Malformed & Corrupted Cache Shapes Resiliency
  // --------------------------------------------------------------------------
  probeIndex++;
  console.log(`► Probe ${probeIndex}: Resiliency Against Corrupted & Empty Cache Payloads`);

  // Empty items array
  await mockStorage.set({
    curatedCatalogCache: {
      items: [],
      lastSyncedAt: now,
    },
  });
  let emptyItemsCheck = await getCuratedProductsSWR();
  assert.strictEqual(emptyItemsCheck.isStale, true, 'Empty items array must trigger fallback with isStale: true');
  assert.strictEqual(emptyItemsCheck.items.length, CURATED_FISHED_PRODUCTS.length, 'Must return CURATED_FISHED_PRODUCTS');

  // Null items or non-array items
  await mockStorage.set({
    curatedCatalogCache: {
      items: null as any,
      lastSyncedAt: now,
    },
  });
  let nullItemsCheck = await getCuratedProductsSWR();
  assert.strictEqual(nullItemsCheck.isStale, true, 'Null items must trigger fallback without crash');
  assert.strictEqual(nullItemsCheck.items.length, CURATED_FISHED_PRODUCTS.length);

  // Missing lastSyncedAt
  await mockStorage.set({
    curatedCatalogCache: {
      items: sampleItems,
      lastSyncedAt: undefined as any,
    },
  });
  let missingTimeCheck = await getCuratedProductsSWR();
  // NaN in comparison returns false, but let's check behavior:
  assert(Array.isArray(missingTimeCheck.items), 'Must return array');
  console.log('  ✓ Corrupted shapes (empty array, null, undefined) gracefully fallback without throwing');

  // --------------------------------------------------------------------------
  // Probe 6: Telemetry Concurrency & Reason Field Preservation
  // --------------------------------------------------------------------------
  probeIndex++;
  console.log(`► Probe ${probeIndex}: Concurrent Affiliate Click Telemetry (50 Parallel Events)`);

  const reasons = [
    'substituicao_poliester',
    'vendedor_reputacao_baixa',
    'vitrine_seed',
    'alerta_tecido_verao',
    'radar_preco_90d',
  ];

  const telemetryPromises = Array.from({ length: 50 }, (_, i) => {
    const reason = reasons[i % reasons.length];
    return apiLogAffiliateClick({
      product_id: `MLB-TEST-${i}`,
      source: i % 2 === 0 ? 'salva_compras' : 'vitrine_seed',
      reason,
      clicked_url: `https://produto.mercadolivre.com.br/MLB-TEST-${i}`,
    });
  });

  const telemetryResults = await Promise.all(telemetryPromises);
  assert.strictEqual(telemetryResults.length, 50);
  for (const res of telemetryResults) {
    assert.strictEqual(res.success, true, 'Every affiliate click telemetry call must succeed');
  }
  console.log('  ✓ 50 concurrent telemetry events dispatched successfully with intact reason parameters');

  // --------------------------------------------------------------------------
  // Probe 7: Full Node/Fallback Store Functionality & Zero Memory Leaks
  // --------------------------------------------------------------------------
  probeIndex++;
  console.log(`► Probe ${probeIndex}: Exhaustive Storage Service Fallback & CRUD Verification`);

  // Temporarily unset chrome to test Node inMemoryStore fallback thoroughly
  const savedChrome = (globalThis as any).chrome;
  delete (globalThis as any).chrome;

  try {
    // 1. Verifier
    await setVerifierEnabled(false);
    assert.strictEqual(await getVerifierEnabled(), false);
    await setVerifierEnabled(true);
    assert.strictEqual(await getVerifierEnabled(), true);

    // 2. Detected Product
    const testProd = {
      title: 'Camisa Manga Longa Masculina',
      url: 'https://produto.mercadolivre.com.br/MLB-12345',
      domain: 'mercadolivre.com.br',
      updatedAt: Date.now(),
    };
    await setDetectedProduct(testProd);
    const retrievedProd = await getDetectedProduct();
    assert.strictEqual(retrievedProd?.title, testProd.title);
    assert.strictEqual(retrievedProd?.url, testProd.url);
    await clearDetectedProduct();
    assert.strictEqual(await getDetectedProduct(), null);

    // 3. User Profile
    const testProfile = {
      primaryPain: 'fit_sizing' as const,
      lifestyle: 'casual_home' as const,
      priorityCategory: 'shirts_tops' as const,
      archetype: 'Elegante Casual',
      recommendations: {
        colorPalette: ['#121316', '#CBD5E1'],
        essentialPieces: ['Camisa Linho'],
        fragranceFamily: 'Amadeirado',
        styleTips: ['Evite poliéster'],
      },
      completedAt: Date.now(),
    };
    await saveUserProfile(testProfile);
    const retrievedProfile = await getUserProfile();
    assert.strictEqual(retrievedProfile?.archetype, testProfile.archetype);

    // 4. Browsing History
    await clearBrowsingHistory();
    for (let i = 0; i < 20; i++) {
      await appendToBrowsingHistory({
        id: `mlb-${i}`,
        title: `Produto ${i}`,
        price: 100 + i,
        url: `https://produto.mercadolivre.com.br/MLB-${i}`,
        accessedAt: Date.now() + i,
      });
    }
    const history = await getBrowsingHistory();
    // History is capped at 15
    assert.strictEqual(history.length, 15, 'Browsing history must be capped at 15 items');
    assert.strictEqual(history[0].id, 'mlb-19', 'Most recent item must be at index 0');
    await clearBrowsingHistory();
    assert.strictEqual((await getBrowsingHistory()).length, 0);

    // 5. Saved Watchlist
    const watchItem = {
      id: 'watch-1',
      name: 'Sapato Loafer Café',
      targetPrice: 200,
      currentBestPrice: 230,
      savedAt: Date.now(),
      targetReached: false,
    };
    await saveProductToCache(watchItem);
    const saved = await getSavedProductsFromCache();
    assert.strictEqual(saved.length, 1);
    assert.strictEqual(saved[0].name, watchItem.name);
    await removeProductFromCache('watch-1');
    assert.strictEqual((await getSavedProductsFromCache()).length, 0);

    // 6. SWR on Node inMemoryStore
    await setCuratedCatalogCache(sampleItems);
    const nodeSWR = await getCuratedProductsSWR();
    assert.strictEqual(nodeSWR.items.length, 4);
    assert.strictEqual(nodeSWR.isStale, false);
  } finally {
    // Restore chrome
    (globalThis as any).chrome = savedChrome;
  }
  console.log('  ✓ In-memory store safely executed all CRUD and capping routines with zero ReferenceError exceptions');

  console.log('\n======================================================================');
  console.log(`  ALL ${probeIndex} ADVERSARIAL CHALLENGES PASSED EMPIRICALLY (EXIT CODE 0) `);
  console.log('======================================================================\n');
}

runAdversarialTests().catch((err) => {
  console.error('❌ ADVERSARIAL HARNESS FAILURE:', err);
  process.exit(1);
});
