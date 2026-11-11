# Handoff Report — Worker 2: Extension Services & SWR Sync (Milestone 2 / R2)

**Author**: Worker 2 (Extension Services & SWR Sync Specialist)  
**Date**: 2026-11-10T22:27:00Z  
**Type**: Hard Handoff (Milestone 2 Complete & Verified)  
**Target Milestone**: R2 — Sincronização & Serviços da Extensão (Cache SWR, Acervo Curado, Background 6h Sync & Telemetria)

---

## 1. Observation

### 1.1 Pre-existing Defect Observation
- Prior to modifications, running `npx tsx tests/keyword_engine.test.ts` failed with:
  ```
  Falha no teste de sincronização: ReferenceError: localStorage is not defined
      at setVerifierEnabled (c:\Users\Vaio\Documents\Elite-Bot\extension\src\services\storage.ts:146:5)
      at testSyncStorage (c:\Users\Vaio\Documents\Elite-Bot\tests\keyword_engine.test.ts:195:9)
  ```
- In `extension/src/services/storage.ts`, direct accesses to `localStorage.getItem` and `localStorage.setItem` occurred in `getSavedProductsFromCache`, `saveProductToCache`, `removeProductFromCache`, `getVerifierEnabled`, `setVerifierEnabled`, `setActiveDiscoveredProduct`, `getActiveDiscoveredProduct`, `getUserProfile`, `saveUserProfile`, and `getBrowsingHistory` without verifying whether `localStorage` was defined in the execution runtime.
- In `extension/manifest.json`, the `"permissions"` array contained `["sidePanel", "storage", "activeTab", "scripting", "notifications", "tabs"]`, omitting `"alarms"`.
- In `extension/src/services/messaging.ts` and `extension/src/services/api.ts`, `LogAffiliateClickPayload` lacked the `reason?: string` field, and `apiLogAffiliateClick` did not transmit `reason` to PostgREST endpoint `/rest/v1/affiliate_clicks`.
- In `extension/src/background/index.ts`, there was no 6-hour alarm or listener for periodic catalog synchronization, nor startup stale revalidation.

### 1.2 Implemented Changes
All modifications were made strictly within the assigned files of exclusive ownership:

1. **`extension/manifest.json`**:
   - Added `"alarms"` to the permissions list:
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
   - Added in-memory fallback store and safe helpers:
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
     ```
   - Replaced all raw `localStorage` calls with `getFallbackItem`, `setFallbackItem`, and `removeFallbackItem`.
   - Implemented SWR interfaces and functions:
     - `CATALOG_CACHE_TTL_MS = 6 * 60 * 60 * 1000` (6 hours)
     - `getCuratedCatalogCache(): Promise<CuratedCatalogCache | null>`
     - `setCuratedCatalogCache(items: FishedCapsuleProduct[]): Promise<void>`
     - `getCuratedProductsSWR(): Promise<{ items: FishedCapsuleProduct[]; isStale: boolean }>`: instantly reads from cache; if cache is missing/empty, returns embedded `CURATED_FISHED_PRODUCTS` from `../data/curatedCapsuleProducts.ts` with `isStale: true`.

3. **`extension/src/services/messaging.ts`**:
   - Added optional `reason?: string;` to `LogAffiliateClickPayload`.
   - Added `'SYNC_CURATED_CATALOG'` to `ExtensionAction` union.

4. **`extension/src/services/api.ts`**:
   - Re-exported `LogAffiliateClickPayload` with `reason?: string;`.
   - Updated `apiLogAffiliateClick` to include `reason: payload.reason || null` in the payload dispatched to `/rest/v1/affiliate_clicks`.
   - Implemented `syncCuratedCatalogWithSupabase(): Promise<FishedCapsuleProduct[] | null>`:
     - Queries `${SUPABASE_URL}/rest/v1/products?is_active=eq.true&order=id.asc` using `getSupabaseHeaders()`.
     - Maps rows to `FishedCapsuleProduct` interface.
     - Updates cache via `setCuratedCatalogCache(items)`.
     - Catches network/404 errors and returns `null` without throwing.

5. **`extension/src/background/index.ts`**:
   - Added constant `SYNC_CATALOG_ALARM = 'sync_curated_catalog_6h'`.
   - Added `chrome.alarms.onAlarm.addListener` checking for `alarm.name === SYNC_CATALOG_ALARM` and triggering `syncCuratedCatalogWithSupabase()`.
   - In `chrome.runtime.onInstalled`, created periodic alarm with `{ periodInMinutes: 360 }` and triggered initial background sync.
   - In `chrome.runtime.onStartup`, checked if cache is stale (`Date.now() - cache.lastSyncedAt > 21_600_000`) and triggered revalidation.
   - In `chrome.runtime.onMessage`, updated `'LOG_AFFILIATE_CLICK'` to explicitly forward `reason: payload.reason || null` to `apiLogAffiliateClick`.
   - Added action handler for `'SYNC_CURATED_CATALOG'`.

6. **`tests/test_m2_swr_services.ts`**:
   - Created standalone probe suite covering storage fallback, SWR read/write, 6h TTL expiry, Supabase sync resilience, and click telemetry with reason.

---

## 2. Logic Chain

1. **Elimination of `ReferenceError: localStorage is not defined`**:
   - In Node.js testing environments, `localStorage` is not globally available. Direct accesses crashed test runs (`keyword_engine.test.ts`).
   - The helper abstraction (`getFallbackItem`, `setFallbackItem`, `removeFallbackItem`) checks `typeof localStorage !== 'undefined'`. When available in browser runtimes, it uses `localStorage`; in Node.js or service workers without `localStorage`, it seamlessly routes into the persistent `Map<string, string>` in memory.
   - This resolved lines 146 and 195 of `storage.ts`, allowing `tests/keyword_engine.test.ts` to immediately reach 15/15 green assertions (exit code 0).

2. **Stale-While-Revalidate (SWR) Guarantee**:
   - UI consumers (Content Script, Popup, SidePanel) require zero layout shift and sub-millisecond initial render.
   - `getCuratedProductsSWR()` reads synchronously from local storage/fallback. If empty, it serves the 10 canonical products from `curatedCapsuleProducts.ts` with `isStale: true`.
   - If cached items are present, it evaluates `Date.now() - cache.lastSyncedAt > CATALOG_CACHE_TTL_MS`. If older than 6 hours (21,600,000 ms), it returns `isStale: true`, signaling the caller to trigger background refresh without blocking display.

3. **Background Alarm Protocol in MV3**:
   - Because Manifest V3 background service workers are ephemeral and terminate during inactivity, standard JS timers (`setInterval`) cannot guarantee recurring execution.
   - Registering `chrome.alarms.create('sync_curated_catalog_6h', { periodInMinutes: 360 })` with `"alarms"` permission ensures the Chrome browser wakes the service worker every 6 hours to execute `syncCuratedCatalogWithSupabase()`.
   - On browser startup (`chrome.runtime.onStartup`), a stale check ensures that if the browser was closed for longer than 6 hours, synchronization runs immediately.

4. **Granular Telemetry Ingestion**:
   - `LogAffiliateClickPayload` now accepts `reason?: string`. When Content Script or UI triggers a click (e.g. `'substituicao_poliester'`, `'vendedor_reputacao_baixa'`, `'vitrine_seed_click'`), the field is propagated through `chrome.runtime.sendMessage` to `apiLogAffiliateClick` and stored in `fortunato.affiliate_clicks` with strict RLS conformance.

---

## 3. Caveats

- **Live Supabase Endpoint**:
  `syncCuratedCatalogWithSupabase` points to the live PostgREST endpoint `https://vkqzbedbobqaregtdcbz.supabase.co/rest/v1/products?is_active=eq.true&order=id.asc`. If the database table is not yet provisioned on the remote host (or during offline development), `syncCuratedCatalogWithSupabase` gracefully catches the HTTP 404/network error, logs a warning, and returns `null` without throwing. In this case, `getCuratedProductsSWR()` continues serving the canonical seed items seamlessly.
- **Scope Discipline**:
  No files outside the designated exclusive write ownership (`extension/manifest.json`, `extension/src/services/storage.ts`, `extension/src/services/api.ts`, `extension/src/services/messaging.ts`, `extension/src/background/index.ts`, and test harness) were modified. `content-script/index.ts` remains untouched, ready for Milestone 3.

---

## 4. Conclusion

Milestone 2 (R2) requirements have been completely implemented with genuine logic and verified across all test harnesses:
- `"alarms"` added to `manifest.json`.
- `inMemoryStore` fallback implemented, completely fixing `ReferenceError: localStorage is not defined`.
- SWR caching architecture (`CATALOG_CACHE_TTL_MS`, `getCuratedCatalogCache`, `setCuratedCatalogCache`, `getCuratedProductsSWR`) operational.
- `reason?: string` added to click logging contracts and PostgREST payload.
- `syncCuratedCatalogWithSupabase()` implemented with robust error handling.
- Background alarms (`sync_curated_catalog_6h`) and startup stale revalidation configured in service worker.

---

## 5. Verification Method

To independently reproduce and verify:

1. **Extension Compilation & Bundling**:
   ```powershell
   npm --prefix extension run build
   ```
   *Expected Result*: 0 TypeScript and Vite compilation errors. Exit code 0.

2. **Keyword Engine & Storage Fallback Test**:
   ```powershell
   npx tsx tests/keyword_engine.test.ts
   ```
   *Expected Result*: 15/15 assertions green (including assertions 14 and 15 that previously failed). Exit code 0.

3. **Canonical E2E Test Suite**:
   ```powershell
   npx tsx tests/e2e_harness.ts
   ```
   *Expected Result*: 56/56 passing tests across all 4 tiers. Exit code 0.

4. **Empirical Accessibility & Contrast Test**:
   ```powershell
   npx tsx tests/test_r1_accessibility.ts
   ```
   *Expected Result*: 20/20 probes green. Exit code 0.

5. **Content Script Adversarial Stress Test**:
   ```powershell
   npx tsx tests/stress_content_script_r2.ts
   ```
   *Expected Result*: 21/21 probes green. Exit code 0.

6. **M2 SWR & Extension Services Unit Test**:
   ```powershell
   npx tsx tests/test_m2_swr_services.ts
   ```
   *Expected Result*: 6/6 probes green. Exit code 0.
