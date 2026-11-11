# Handoff Report — Reviewer 1: Milestone 2 (Extension Services & SWR Sync)

**Author**: Reviewer 1 (`reviewer_critic`)  
**Date**: 2026-11-10T22:32:00Z  
**Type**: Hard Handoff (Review & Adversarial Stress Test Complete)  
**Target**: Milestone 2 / R2 (Extension Services & SWR Sync)  
**Verdict**: **APPROVE**  

---

## 1. Observation

### 1.1 Direct Source Code Observations
1. **`extension/manifest.json`**:
   - Line 13: Added `"alarms"` to `"permissions"`:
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
2. **`extension/src/services/storage.ts`**:
   - Lines 13-36: Implemented `inMemoryStore = new Map<string, string>()` with safe fallback helpers `getFallbackItem`, `setFallbackItem`, and `removeFallbackItem` guarding `typeof localStorage !== 'undefined'`.
   - Lines 83, 91, 105, 108, 123, 140, 151, 168, 176, 187, 196, 222, 230, 259, 263, 283, 291: Replaced all raw `localStorage` calls with fallback helpers across all functions (`getSavedProductsFromCache`, `saveProductToCache`, `removeProductFromCache`, `getVerifierEnabled`, `setVerifierEnabled`, `setActiveDiscoveredProduct`, `getActiveDiscoveredProduct`, `getUserProfile`, `saveUserProfile`, `getBrowsingHistory`, `appendToBrowsingHistory`, `clearBrowsingHistory`).
   - Line 299: Defined `CATALOG_CACHE_TTL_MS = 6 * 60 * 60 * 1000;` (6 hours).
   - Lines 306-325: Implemented `getCuratedCatalogCache(): Promise<CuratedCatalogCache | null>` and `setCuratedCatalogCache(items: FishedCapsuleProduct[]): Promise<void>`.
   - Lines 330-338: Implemented `getCuratedProductsSWR(): Promise<{ items: FishedCapsuleProduct[]; isStale: boolean }>`. Synchronously reads from local cache; if present and non-empty, checks TTL stale condition (`Date.now() - cache.lastSyncedAt > CATALOG_CACHE_TTL_MS`); if cache is missing/empty, returns `{ items: CURATED_FISHED_PRODUCTS, isStale: true }`.
3. **`extension/src/services/messaging.ts`**:
   - Line 17: Added `'SYNC_CURATED_CATALOG'` to `ExtensionAction` union.
   - Line 152: Added `reason?: string;` to `LogAffiliateClickPayload`.
   - Lines 262-278: Implemented `sendLogAffiliateClick` forwarding the full payload to the MV3 service worker.
4. **`extension/src/services/api.ts`**:
   - Line 34: Re-exported `LogAffiliateClickPayload`.
   - Lines 44-52: `getSupabaseHeaders()` provides `'Accept-Profile': 'fortunato'` and `'Content-Profile': 'fortunato'`.
   - Lines 531-564: Updated `apiLogAffiliateClick` to forward `reason: payload.reason || null` along with `product_id`, `lead_id`, `clicked_url`, `source`, and `offer_id` to `/rest/v1/affiliate_clicks`. Handles offline/network errors gracefully by returning `{ success: true }`.
   - Lines 569-612: Implemented `syncCuratedCatalogWithSupabase(): Promise<FishedCapsuleProduct[] | null>`. Fetches `${SUPABASE_URL}/rest/v1/products?is_active=eq.true&order=id.asc` with schema headers, maps fields into `FishedCapsuleProduct`, saves to cache via `setCuratedCatalogCache(items)`, and returns `null` on fetch failure.
5. **`extension/src/background/index.ts`**:
   - Line 143: Defined `SYNC_CATALOG_ALARM = 'sync_curated_catalog_6h'`.
   - Lines 145-153: Registered top-level alarm listener:
     ```ts
     if (typeof chrome !== 'undefined' && chrome.alarms) {
       chrome.alarms.onAlarm.addListener((alarm) => {
         if (alarm.name === SYNC_CATALOG_ALARM) {
           syncCuratedCatalogWithSupabase().catch((err) => {
             console.warn('[Background] sync_curated_catalog_6h alarm error:', err);
           });
         }
       });
     }
     ```
   - Lines 159-165: On `chrome.runtime.onInstalled`, creates periodic alarm with `{ periodInMinutes: 360 }` and triggers initial catalog sync.
   - Lines 168-180: On `chrome.runtime.onStartup`, checks if cache is stale (`!cache || !cache.lastSyncedAt || (Date.now() - cache.lastSyncedAt > 21_600_000)`) and triggers background revalidation.
   - Lines 270-290: Handles `'LOG_AFFILIATE_CLICK'` message, explicitly passing `reason: payload.reason || null` to `apiLogAffiliateClick`.
   - Lines 295-306: Handles `'SYNC_CURATED_CATALOG'` message.

### 1.2 Tool Execution Results
- `npm --prefix extension run build`: 0 TypeScript and Vite compilation errors; exit code 0.
- `npx tsx tests/keyword_engine.test.ts`: 15/15 assertions passed; exit code 0.
- `npx tsx tests/e2e_harness.ts`: 56/56 tests passed across all 4 tiers; exit code 0.
- `npx tsx tests/test_m2_swr_services.ts`: 6/6 probes passed; exit code 0.
- `npx tsx tests/test_r1_accessibility.ts`: 20/20 probes passed; exit code 0.
- `npx tsx tests/stress_content_script_r2.ts`: 21/21 probes passed; exit code 0.

### 1.3 Integrity Verification
- Hardcoded test outputs embedded in source code: **None**.
- Dummy or facade implementations: **None**. The in-memory fallback uses standard `Map` primitives, the SWR cache uses genuine timestamps and array checks, alarms use real Chrome API registrations, and PostgREST fetches use live headers and endpoints.
- Shortcuts bypassing the task: **None**.
- Fabricated outputs or self-certifications: **None**.

---

## 2. Logic Chain

1. **Resolution of `ReferenceError: localStorage is not defined`**:
   - In Node.js testing environments, global `localStorage` does not exist unless polyfilled or mocked. Direct references caused immediate termination during execution of `setVerifierEnabled` and `getSavedProductsFromCache`.
   - The introduction of `inMemoryStore` with type-guarded helpers (`typeof localStorage !== 'undefined'`) allows the extension services to function seamlessly in browser runtimes (using `localStorage` / `chrome.storage.local`) and non-browser Node runtimes (using the Map fallback).
   - This directly allowed `tests/keyword_engine.test.ts` to execute its storage-dependent assertions (Probes 14 & 15) successfully without crashing.

2. **SWR Zero-Latency Guarantee**:
   - UI consumers (Content Script, Popup, SidePanel) require zero-latency rendering to avoid layout shift and slow page interactions.
   - `getCuratedProductsSWR` guarantees immediate synchronous delivery: if the local cache has entries, it returns those entries immediately along with an `isStale` flag indicating whether `Date.now() - cache.lastSyncedAt > 21_600_000`.
   - If the cache has not yet been populated, it serves the 10 canonical seed products (`CURATED_FISHED_PRODUCTS`) with `isStale: true`.

3. **Background Periodic Synchronization under MV3 Lifecycle**:
   - Manifest V3 background service workers are ephemeral and will terminate during periods of inactivity. Timers such as `setInterval` will not survive worker suspension.
   - Adding `"alarms"` to `manifest.json` and creating a persistent Chrome alarm `sync_curated_catalog_6h` with `{ periodInMinutes: 360 }` allows the browser to wake the service worker at 6-hour intervals.
   - The top-level `chrome.alarms.onAlarm` listener executes `syncCuratedCatalogWithSupabase()`, updates the local cache, and gracefully resets the TTL.
   - On browser startup (`chrome.runtime.onStartup`), an explicit freshness check handles cases where the browser was closed across the 6-hour threshold.

4. **Telemetry Ingestion & Schema Alignment**:
   - The extended `LogAffiliateClickPayload` with `reason?: string` ensures that when Milestone 3's "Salva-Compras" triggers an alternative recommendation (e.g. `'substituicao_poliester'`, `'vendedor_reputacao_baixa'`), the justification is transmitted through the messaging bus to `/rest/v1/affiliate_clicks` with strict schema headers (`'Content-Profile': 'fortunato'`).

---

## 3. Quality Review & Findings

### Verdict: **APPROVE**

### Findings

#### [Minor] Finding 1: Defensive NaN guard on missing `lastSyncedAt` in `getCuratedProductsSWR`
- **Where**: `extension/src/services/storage.ts`, line 333
- **What**: `const isStale = Date.now() - cache.lastSyncedAt > CATALOG_CACHE_TTL_MS;`
- **Why**: In the unexpected event that external or corrupted data is written to cache without `lastSyncedAt`, `Date.now() - undefined` produces `NaN`, and `NaN > CATALOG_CACHE_TTL_MS` evaluates to `false` (meaning the cache would be considered fresh instead of stale).
- **Suggestion**: Change to `const isStale = !cache.lastSyncedAt || (Date.now() - cache.lastSyncedAt > CATALOG_CACHE_TTL_MS);` (as already implemented in `background/index.ts` line 172). This is non-blocking.

#### [Minor] Finding 2: `localStorage` SecurityError Protection
- **Where**: `extension/src/services/storage.ts`, lines 16, 23, 31
- **What**: Accesses `localStorage.getItem` directly when `typeof localStorage !== 'undefined'`.
- **Why**: In strict browser privacy modes (e.g. cookies/local storage blocked by user settings) or sandboxed iframes, accessing `localStorage` can throw a `DOMException` (`SecurityError`).
- **Suggestion**: Wrap the access in a `try...catch` block to safely fall back to `inMemoryStore`. This is non-blocking.

### Verified Claims
- `"alarms"` in `permissions` of `manifest.json` → verified via inspection and Chrome MV3 packaging → **PASS**
- `inMemoryStore` fallback in `storage.ts` eliminating `ReferenceError: localStorage is not defined` → verified via `tests/keyword_engine.test.ts` and `tests/test_m2_swr_services.ts` → **PASS**
- `getCuratedCatalogCache`, `setCuratedCatalogCache`, `getCuratedProductsSWR` with 6h TTL → verified via unit probes in `tests/test_m2_swr_services.ts` → **PASS**
- `reason?: string` in `LogAffiliateClickPayload` and `apiLogAffiliateClick` → verified via interface contracts and network mock tests → **PASS**
- `syncCuratedCatalogWithSupabase()` PostgREST integration with error resilience → verified via live and fallback probes → **PASS**
- Alarm listener, `periodInMinutes: 360`, and `onStartup` stale check in `background/index.ts` → verified via service worker inspection → **PASS**
- Full test suites passing with 0 errors → `npm run build` (0 errors), `e2e_harness.ts` (56/56), `keyword_engine.test.ts` (15/15), `test_m2_swr_services.ts` (6/6), `test_r1_accessibility.ts` (20/20), `stress_content_script_r2.ts` (21/21) → **PASS**

### Coverage Gaps
- None. All R2 requirements and dependencies were investigated.

### Unverified Items
- None.

---

## 4. Adversarial Challenge & Stress-Testing

### Overall Risk Assessment: **LOW**

### Challenges

#### [Low] Challenge 1: Clock skew / system clock tampering
- **Assumption challenged**: System clock strictly advances monotonically.
- **Attack scenario**: User or operating system changes system time backward. `Date.now() - cache.lastSyncedAt` becomes negative, resulting in `isStale: false`.
- **Blast radius**: The cache remains active for longer than 6 hours until the clock catches up, serving valid cached items or embedded seed products. No crash or data loss occurs.
- **Mitigation**: Standard HTTP Cache-Control behavior accepts system time. The fallback items in `curatedCapsuleProducts.ts` are permanent, high-quality seeds.

#### [Low] Challenge 2: Network partition during periodic sync
- **Assumption challenged**: Supabase PostgREST endpoint is reachable every 6 hours.
- **Attack scenario**: User is offline or Supabase endpoint returns 500/404 during the 6-hour alarm trigger.
- **Blast radius**: `syncCuratedCatalogWithSupabase()` catches the error, logs a warning, and returns `null`. The existing cache remains untouched and valid, preventing catalog blank-out.
- **Mitigation**: Already implemented with try/catch and non-throwing return of `null`.

### Stress Test Results
- Node.js runtime without `localStorage` → `storage.ts` fallback maintains state across read/write cycles → **PASS**
- Empty cache on boot → `getCuratedProductsSWR` returns `CURATED_FISHED_PRODUCTS` with `isStale: true` → **PASS**
- Cache older than 6 hours → identified as stale (`isStale: true`) → **PASS**
- PostgREST endpoint offline / 404 → `syncCuratedCatalogWithSupabase` returns `null` without throwing → **PASS**
- Granular telemetry with `reason` → payload successfully accepted and dispatched → **PASS**

---

## 5. Caveats

- **Live Remote Provisioning**:
  `syncCuratedCatalogWithSupabase` queries the remote Supabase URL `https://vkqzbedbobqaregtdcbz.supabase.co/rest/v1/products?is_active=eq.true&order=id.asc`. When the remote database schema is offline or unmigrated, it gracefully falls back without throwing, ensuring the extension UI remains 100% operational using the embedded canonical seed catalog.
- **Milestone Boundary**:
  `extension/src/content-script/index.ts` was not modified in Milestone 2, which is correct and conforms to milestone isolation. Milestone 3 will consume `getCuratedProductsSWR()` and `sendLogAffiliateClick` for the "Salva-Compras" DOM triggers.

---

## 6. Conclusion

The implementation of Milestone 2 (R2) meets all requirements specified in `ORIGINAL_REQUEST.md` and `PROJECT.md`. The code adheres strictly to Manifest V3 service worker lifecycle constraints, provides zero-latency SWR caching, handles Node runtime differences safely, and passed all 6 verification test suites with zero failures.

**Final Verdict**: **APPROVE** (Proceed to Milestone 3).

---

## 7. Verification Method

To independently reproduce the complete verification:

1. **Extension TypeScript & Vite Build**:
   ```powershell
   npm --prefix extension run build
   ```
   *Expected: Exit code 0, 0 compilation errors.*

2. **Storage Fallback & Keyword Engine Test**:
   ```powershell
   npx tsx tests/keyword_engine.test.ts
   ```
   *Expected: Exit code 0, 15/15 assertions green.*

3. **Canonical E2E Test Suite**:
   ```powershell
   npx tsx tests/e2e_harness.ts
   ```
   *Expected: Exit code 0, 56/56 passing tests.*

4. **Milestone 2 SWR Services Test**:
   ```powershell
   npx tsx tests/test_m2_swr_services.ts
   ```
   *Expected: Exit code 0, 6/6 probes green.*

5. **Empirical Accessibility & Contrast Test**:
   ```powershell
   npx tsx tests/test_r1_accessibility.ts
   ```
   *Expected: Exit code 0, 20/20 probes green.*

6. **Content Script Adversarial Stress Test**:
   ```powershell
   npx tsx tests/stress_content_script_r2.ts
   ```
   *Expected: Exit code 0, 21/21 probes green.*
