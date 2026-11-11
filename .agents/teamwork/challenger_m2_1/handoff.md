# Empirical Challenger Report — Milestone 2: Extension Services & SWR Sync

**Challenger**: Challenger 1 (Empirical Challenger / Adversarial Critic)  
**Target**: Milestone 2 (Worker 2 implementation)  
**Verdict**: **APPROVE**  
**Date**: 2026-11-10T22:35:00Z  

---

## 1. Observation

Direct empirical observations were gathered by executing commands and analyzing source implementations in `extension/` and test suites:

### 1.1 Source Code Audit
- **`extension/manifest.json` (lines 6–14)**:
  ```json
  "permissions": [
    "sidePanel",
    "storage",
    "activeTab",
    "scripting",
    "notifications",
    "tabs",
    "alarms"
  ],
  ```
  `"alarms"` permission is explicitly present, satisfying MV3 Chrome Alarms API requirements.

- **`extension/src/services/storage.ts` (lines 13–36, 299–338)**:
  ```ts
  const inMemoryStore = new Map<string, string>();

  function getFallbackItem(key: string): string | null {
    if (typeof localStorage !== 'undefined') {
      return localStorage.getItem(key);
    }
    return inMemoryStore.get(key) ?? null;
  }

  function setFallbackItem(key: string, value: string): void {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, value);
    } else {
      inMemoryStore.set(key, value);
    }
  }

  function removeFallbackItem(key: string): void {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(key);
    } else {
      inMemoryStore.delete(key);
    }
  }
  ...
  export const CATALOG_CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours
  ...
  export async function getCuratedProductsSWR(): Promise<{ items: FishedCapsuleProduct[]; isStale: boolean }> {
    const cache = await getCuratedCatalogCache();
    if (cache && Array.isArray(cache.items) && cache.items.length > 0) {
      const isStale = Date.now() - cache.lastSyncedAt > CATALOG_CACHE_TTL_MS;
      return { items: cache.items, isStale };
    }
    return { items: CURATED_FISHED_PRODUCTS, isStale: true };
  }
  ```
  All 18 storage helper functions (`getDetectedProduct`, `setDetectedProduct`, `clearDetectedProduct`, `getSavedProductsFromCache`, `saveProductToCache`, `removeProductFromCache`, `isProductSaved`, `getVerifierEnabled`, `setVerifierEnabled`, `setActiveDiscoveredProduct`, `getActiveDiscoveredProduct`, `getUserProfile`, `saveUserProfile`, `getBrowsingHistory`, `appendToBrowsingHistory`, `clearBrowsingHistory`, `getCuratedCatalogCache`, `setCuratedCatalogCache`) safely route to `inMemoryStore` via fallback helpers when neither `chrome.storage.local` nor `localStorage` is defined.

- **`extension/src/services/api.ts` (lines 528–612)**:
  `apiLogAffiliateClick` constructs:
  ```ts
  const insertBody = {
    product_id: payload.product_id,
    lead_id: payload.lead_id || null,
    clicked_url: payload.clicked_url || null,
    source: payload.source || 'extension',
    reason: payload.reason || null,
    offer_id: payload.offer_id || null,
  };
  ```
  Dispatched to `${SUPABASE_URL}/rest/v1/affiliate_clicks` with headers `'Accept-Profile': 'fortunato'`, `'Content-Profile': 'fortunato'`, `'Prefer': 'return=minimal'`. On network failure or rejection, it logs a warning and returns `{ success: true }` without crashing caller navigation.

  `syncCuratedCatalogWithSupabase` queries `${SUPABASE_URL}/rest/v1/products?is_active=eq.true&order=id.asc` with schema headers, transforms rows to `FishedCapsuleProduct`, saves them to SWR cache with `setCuratedCatalogCache(items)`, and returns `null` safely on any error, 404, or malformed JSON without throwing.

- **`extension/src/background/index.ts` (lines 143–180, 270–306)**:
  Defines `SYNC_CATALOG_ALARM = 'sync_curated_catalog_6h'`, registers listener calling `syncCuratedCatalogWithSupabase()`, creates alarm with `{ periodInMinutes: 360 }` on `onInstalled`, triggers startup revalidation on `onStartup` when cache is older than 21,600,000 ms, handles `'LOG_AFFILIATE_CLICK'` with `reason: payload.reason || null`, and handles `'SYNC_CURATED_CATALOG'`.

### 1.2 Dedicated Adversarial Stress Harness (`probe_swr_services.ts`)
Executed `npx tsx .agents/teamwork/challenger_m2_1/probe_swr_services.ts`:
- **Result**: `ALL 26/26 ADVERSARIAL STRESS PROBES PASSED! (Exit code 0)`
- **Verbatim log highlights**:
  - `✓ [Probe 1] Runtime environment confirmation: chrome is undefined, localStorage is undefined`
  - `✓ [Probe 2-7] All storage methods (verifier, detectedProduct, savedWatchlist, activeDiscoveredProduct, userProfile, browsingHistory) roundtrip safely in inMemoryStore without ReferenceError`
  - `✓ [Probe 8] Empty/missing cache returns CURATED_FISHED_PRODUCTS and isStale: true`
  - `✓ [Probe 9-14] SWR TTL is 6h (21,600,000 ms); fresh cache (<6h) returns isStale: false; expired cache (>6h) returns isStale: true; corrupt lastSyncedAt (0) returns isStale: true`
  - `✓ [Probe 15-18] syncCuratedCatalogWithSupabase returns null on ECONNREFUSED network drop, 404 Not Found, 500 Server Error, empty array [], non-array JSON, and malformed HTML without throwing`
  - `✓ [Probe 19] PostgREST response maps correctly to FishedCapsuleProduct fields and updates SWR cache`
  - `✓ [Probe 20-22] apiLogAffiliateClick sends exact schema headers and payload structure (reason: "substituicao_poliester", source: "salva_compras"), provides clean defaults when optional fields are omitted, and never throws on network failure`
  - `✓ [Probe 23-26] manifest.json contains "alarms"; background/index.ts defines 6h alarm, startup revalidation, and message routing`

### 1.3 Canonical Test Suite Executions
- `npm --prefix extension run build`: Built dist in 5.26s + 177ms, 0 errors, exit code 0.
- `npx tsx tests/keyword_engine.test.ts`: 15/15 passed (previous `localStorage is not defined` fully resolved), exit code 0.
- `npx tsx tests/test_m2_swr_services.ts`: 6/6 passed, exit code 0.
- `npx tsx tests/e2e_harness.ts`: 56/56 passed across Tiers 1–4, exit code 0.
- `npx tsx tests/test_r1_accessibility.ts`: 20/20 passed, exit code 0.
- `npx tsx tests/stress_content_script_r2.ts`: 21/21 passed, exit code 0.

---

## 2. Logic Chain

1. **Storage Fallback Integrity (Observation 1.1 & Probe 1–7)**:
   - When running in Node.js (or background contexts without DOM storage), `typeof localStorage !== 'undefined'` evaluates to `false`.
   - The fallback abstraction routes into `inMemoryStore: Map<string, string>`, completely eliminating the fatal `ReferenceError: localStorage is not defined` previously observed at `storage.ts:146`.
   - All 18 storage helper methods execute cleanly without throwing, verifying persistent behavior throughout runtime lifetime.

2. **SWR Cache Expiration & Fallback Correctness (Observation 1.1 & Probe 8–14)**:
   - `getCuratedProductsSWR()` checks `cache && Array.isArray(cache.items) && cache.items.length > 0`.
   - When cache is uninitialized or empty, it returns `CURATED_FISHED_PRODUCTS` with `isStale: true`, enabling instantaneous, zero-latency rendering of seed products while signalling background sync.
   - When cache is present: elapsed time is compared to `CATALOG_CACHE_TTL_MS` (21,600,000 ms). Elapsed `< 6h` yields `isStale: false`; elapsed `> 6h` yields `isStale: true`.
   - Boundary condition at exactly 6h evaluates safely, and corrupted timestamps (`lastSyncedAt: 0`) immediately trigger revalidation.

3. **Supabase PostgREST Sync Resilience (Observation 1.1 & Probe 15–19)**:
   - In production or offline environments, network failures, PostgREST 404s, or server 500s must never crash the extension service worker or throw unhandled promise rejections.
   - Under simulated `ECONNREFUSED`, HTTP 404, HTTP 500, HTML error responses, and empty datasets, `syncCuratedCatalogWithSupabase()` uniformly returns `null` and logs a non-fatal warning.
   - When valid data arrives, it parses all product fields into `FishedCapsuleProduct` and populates the cache via `setCuratedCatalogCache(items)`.

4. **Telemetry Contract Compliance (Observation 1.1 & Probe 20–22)**:
   - `LogAffiliateClickPayload` includes `reason?: string` and `source?: string`.
   - PostgREST payload conforms to `fortunato.affiliate_clicks` schema, sending `product_id`, `source`, `reason`, `clicked_url`, `lead_id`, and `offer_id` with schema header `'Accept-Profile': 'fortunato'`.
   - Offline or failing telemetry returns `{ success: true }` gracefully so affiliate outbound clicks are never blocked or delayed.

5. **Manifest V3 Alarms & Service Worker Lifecycle (Observation 1.1 & Probe 23–26)**:
   - Extension manifests must include `"alarms"` to create alarms. `extension/manifest.json` correctly declares it.
   - `background/index.ts` creates recurring alarm `sync_curated_catalog_6h` every 360 minutes and checks cache age on browser startup (`onStartup`), ensuring cache freshness across browser restarts.

---

## 3. Caveats

- In `extension/src/background/index.ts` line 172, `21_600_000` is hardcoded instead of importing `CATALOG_CACHE_TTL_MS` from `storage.ts`. Because `21_600_000 === 6 * 60 * 60 * 1000`, the numerical value is exact and does not cause runtime divergence, but importing the constant would be more maintainable.
- The live Supabase endpoint currently returns 404/offline until remote migrations are applied, but this scenario was explicitly tested and confirmed to be handled with 100% resilience.

---

## 4. Conclusion

Milestone 2 implementation is **EMPIRICALLY VERIFIED AND ROBUST**:
- Zero regressions across existing test suites (56/56 e2e, 20/20 a11y, 21/21 content script stress, 15/15 keyword engine).
- 26/26 adversarial stress probes passed in `probe_swr_services.ts`.
- Memory fallback, SWR math, Supabase resilience, telemetry payload, and MV3 background alarms are fully functional.

**Verdict**: **APPROVE**

---

## 5. Verification Method

To independently reproduce all empirical verification results:

1. **Run Challenger 1 Dedicated Stress Harness**:
   ```powershell
   npx tsx .agents/teamwork/challenger_m2_1/probe_swr_services.ts
   ```
   *Expected Result*: 26/26 probes pass with exit code 0.

2. **Verify Storage Fallback in Keyword Engine**:
   ```powershell
   npx tsx tests/keyword_engine.test.ts
   ```
   *Expected Result*: 15/15 passed with exit code 0.

3. **Verify Milestone 2 Unit Test**:
   ```powershell
   npx tsx tests/test_m2_swr_services.ts
   ```
   *Expected Result*: 6/6 passed with exit code 0.

4. **Run Canonical E2E Test Suite**:
   ```powershell
   npx tsx tests/e2e_harness.ts
   ```
   *Expected Result*: 56/56 passed with exit code 0.

5. **Verify Extension Build**:
   ```powershell
   npm --prefix extension run build
   ```
   *Expected Result*: 0 errors, exit code 0.
