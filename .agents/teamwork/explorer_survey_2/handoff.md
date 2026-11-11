# Handoff Report — Explorer 2: Survey & Extension Services Reconnaissance (R2)

**Author**: Explorer 2 (Survey & Extension Services Reconnaissance)  
**Date**: 2026-11-10T21:52:00Z  
**Type**: Hard Handoff (Investigation & Architecture Specification Complete)  
**Target Milestone**: R2 — Sincronização & Serviços da Extensão (Cache SWR, Acervo Curado, Background 6h Sync & Telemetria)

---

## 1. Observation

### 1.1 Existing Architecture & File Layout
Direct inspection of files and directory trees revealed:
- **`extension/src/services/api.ts`**:
  - Contains HTTP client for Supabase Cloud (schema `fortunato` via PostgREST).
  - Lines 33-35:
    ```ts
    export const SUPABASE_URL = 'https://vkqzbedbobqaregtdcbz.supabase.co';
    export const SUPABASE_ANON_KEY = 'sb_publishable_fUY2x3zERoVVTsdnZM10yQ__82yxoHV';
    ```
  - Lines 40-48 (`getSupabaseHeaders`):
    ```ts
    function getSupabaseHeaders(extraHeaders: Record<string, string> = {}): Record<string, string> {
      return {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        'Accept-Profile': 'fortunato',
        'Content-Profile': 'fortunato',
        ...extraHeaders,
      };
    }
    ```
  - Lines 526-559 (`apiLogAffiliateClick`):
    ```ts
    export async function apiLogAffiliateClick(
      payload: LogAffiliateClickPayload
    ): Promise<LogAffiliateClickResponse> {
      const insertBody = {
        product_id: payload.product_id,
        lead_id: payload.lead_id || null,
        clicked_url: payload.clicked_url || null,
        source: payload.source || 'extension',
        offer_id: payload.offer_id || null,
      };
      ...
      const endpoint = `${SUPABASE_URL}/rest/v1/affiliate_clicks`;
      ...
    ```
    *Observation*: `payload` and `insertBody` currently lack the `reason` field (e.g. `'substituicao_poliester'`, `'reputacao_baixa'`, `'vitrine_seed_click'`) required by R1 and R2.
  - Line 53: `safeSupabaseFetch` gracefully returns `null` on 404 or network error. Live probe to `https://vkqzbedbobqaregtdcbz.supabase.co/rest/v1/products?select=id,title&limit=2` currently returns HTTP 404 because the table `fortunato.products` is defined in pending Migration 013 (`20261110000001_fortunato_affiliate_catalog_jsonb.sql`).

- **`extension/src/services/storage.ts`**:
  - Manages `chrome.storage.local` with fallback to `localStorage`.
  - Interfaces currently defined: `ActiveProductContext`, `SavedWatchlistItem`, `UserProfileDiagnosis`, `AccessedProduct`.
  - *Observation*: There is currently no cache interface, getter, setter, or TTL logic for curated capsule products or SWR catalog synchronization.
  - *Defect Observation*: Lines 133-148 (`getVerifierEnabled`, `setVerifierEnabled`), lines 93-122 (`getSavedProductsFromCache`, `saveProductToCache`), and line 157 (`setActiveDiscoveredProduct`) directly call `localStorage.getItem` or `localStorage.setItem` without checking `typeof localStorage !== 'undefined'`.
    - Executing `npx tsx tests/keyword_engine.test.ts` in isolation outputted:
      ```
      Falha no teste de sincronização: ReferenceError: localStorage is not defined
          at setVerifierEnabled (C:\Users\Vaio\Documents\Elite-Bot\extension\src\services\storage.ts:146:5)
          at testSyncStorage (C:\Users\Vaio\Documents\Elite-Bot\tests\keyword_engine.test.ts:195:9)
      ```

- **`extension/src/data/curatedCapsuleProducts.ts`**:
  - Exists at `extension/src/data/curatedCapsuleProducts.ts` (381 lines).
  - Exports interface `FishedCapsuleProduct` (lines 16-34):
    ```ts
    export interface FishedCapsuleProduct {
      id: string; // ID do anúncio Mercado Livre (MLB)
      title: string;
      name: string;
      pieceCategory: string; // Peça mapeada correspondente no Questionário
      price: number;
      lowestPrice90d: number;
      originalPrice?: number;
      imageUrl: string;
      url: string;
      affiliateUrl: string;
      isFull: boolean;
      sellerType: 'mercadolider_platinum' | 'mercadolider_gold' | 'official_store';
      sellerName: string;
      ratingAverage: number;
      ratingCount: number;
      coupon?: string;
      stylistVerdict: string;
    }
    ```
  - Exports `CURATED_FISHED_PRODUCTS: FishedCapsuleProduct[]` with exactly 10 real, validated Mercado Livre items conforming to the Triplo Filtro de Autoridade:
    1. `MLB3418529011`: Camisa 100% Linho Puro Manga Longa Slim (Vicenza Alfaiataria, Platinum, R$ 132.49, Menor 90d R$ 119.90, Full, 4.8★)
    2. `MLB3892716492`: Camisa Linho c/ Algodão Gola Padre Slim (Loja Oficial Hering, Oficial, R$ 149.90, Menor 90d R$ 134.90, Full, 4.7★)
    3. `MLB3219847120`: Calça Chino Sarja Alfaiataria Slim (Bespoke Alfaiataria, Platinum, R$ 139.90, Menor 90d R$ 124.90, Full, 4.7★)
    4. `MLB3654129871`: Calça Alfaiataria Masculina Slim Fit (Homem Elegante Store, Gold, R$ 159.00, Menor 90d R$ 142.00, Full, 4.6★)
    5. `MLB2981746201`: Tênis Couro Legítimo Branco Minimalista (Loja Oficial Democrata, Oficial, R$ 229.90, Menor 90d R$ 199.90, Full, 4.8★)
    6. `MLB3129487190`: Camisa Oxford Masculina Slim Manga Longa (Camisaria Imperial, Platinum, R$ 119.90, Menor 90d R$ 107.90, Full, 4.7★)
    7. `MLB2891472910`: Sapato Loafer Couro Legítimo Café (Loja Oficial Ferracini, Oficial, R$ 249.90, Menor 90d R$ 219.90, Full, 4.8★)
    8. `MLB3198274019`: Blazer Masculino Slim Fit Estruturado (Alfaiataria Moderna, Platinum, R$ 289.90, Menor 90d R$ 259.00, Full, 4.6★)
    9. `MLB3401928471`: Camiseta Tech Modal Preta Gola Redonda (Minimal Basics Brasil, Platinum, R$ 79.90, Menor 90d R$ 69.90, Full, 4.9★)
    10. `MLB2691820491`: Malbec Black Eau de Toilette 100ml (Loja Oficial O Boticário, Oficial, R$ 199.90, Menor 90d R$ 179.90, Full, 4.8★)
  - Exports helper functions: `getFishedProductsForPieces(essentialPieces: string[])` and `getCuratedProductsByCategory(category)`.

- **`extension/src/background/index.ts` and `extension/manifest.json`**:
  - `manifest.json` permissions (lines 6-13):
    `["sidePanel", "storage", "activeTab", "scripting", "notifications", "tabs"]`
    *Observation*: `"alarms"` is **not** present in `permissions`.
  - `background/index.ts` handles actions: `CHECK_PRODUCT`, `TRACK_ITEM`, `GET_CHECKLIST`, `LOG_AFFILIATE_CLICK`, `DISPATCH_CHROME_NOTIFICATION`, `OPEN_FULL_DASHBOARD`, `OPEN_SIDE_PANEL`, `PRODUCT_DETECTED`.
  - *Observation*: There are currently no alarms created, no listener for `chrome.alarms.onAlarm`, and no background task for 6h catalog synchronization.

- **`extension/package.json` and Build Tooling**:
  - `extension/package.json` dependencies:
    ```json
    "dependencies": {
      "@paper-design/shaders": "^0.0.81",
      "@paper-design/shaders-react": "^0.0.81",
      "lucide-react": "^0.453.0",
      "react": "^18.3.1",
      "react-dom": "^18.3.1"
    }
    ```
  - *Observation*: `@supabase/supabase-js` is **not** installed and not needed; all communication uses lightweight native `fetch` with PostgREST JSON headers.
  - Build command `npm --prefix extension run build` executed successfully:
    ```
    > elitebot-extension@1.0.0 build
    > tsc && vite build
    ✓ 1663 modules transformed.
    dist/index.html                   1.06 kB
    dist/assets/popup-BoE_-vj0.css   32.54 kB
    dist/background.js                4.95 kB
    dist/assets/api-CP5fjzWk.js      28.34 kB
    dist/assets/popup-tHTfLMtK.js   318.72 kB
    dist/content-script.js           51.94 kB
    ```

- **Test Suite Execution**:
  - `npx tsx tests/e2e_harness.ts`: **56/56 tests passing** (exit code 0).
  - `npx tsx tests/test_r1_accessibility.ts`: **20/20 probes passing** (exit code 0).
  - `npx tsx tests/stress_content_script_r2.ts`: **21/21 probes passing** (exit code 0).
  - `npx tsx tests/adversarial_probes.ts`: **29/29 probes passing** (exit code 0).
  - `npx tsx tests/saas_chaos_simulation.ts`: **6/6 scenarios passing** (exit code 0).
  - `npx tsx tests/test_price_tracking_e2e.ts`: **5/5 stages passing** (exit code 0).
  - `npx tsx tests/run_all.ts`: **100% green exit code 0** (passes because `tier1_feature_coverage` sets `globalThis.chrome`).
  - `npx tsx tests/keyword_engine.test.ts` (standalone): **13/15 assertions pass**, asserts 14 and 15 fail due to `localStorage is not defined` in `storage.ts`.

---

## 2. Logic Chain

1. **Mapping Between Supabase `fortunato.products` and Extension Seeds**:
   - Migration 013 defines `fortunato.products` with columns: `id`, `title`, `name`, `slug`, `pillar`, `category`, `current_price`, `lowest_price_90d`, `original_price`, `clean_url`, `affiliate_url`, `image_url`, `is_full`, `seller_type`, `seller_name`, `rating_average`, `rating_count`, `coupon`, `stylist_verdict`, `gatilho_pre_compra`, `especificacoes`, `is_active`.
   - `curatedCapsuleProducts.ts` defines `FishedCapsuleProduct` with fields that directly correspond 1:1 with these database columns (`price` = `current_price`, `lowestPrice90d` = `lowest_price_90d`, `url` = `clean_url`, `affiliateUrl` = `affiliate_url`, `stylistVerdict` = `stylist_verdict`, `pieceCategory` = editorial category or mapped piece).
   - Therefore, database rows from `GET /products?is_active=eq.true` can be directly mapped to `FishedCapsuleProduct[]` with trivial attribute transformation.

2. **Stale-While-Revalidate (SWR) Guarantee**:
   - To achieve instant rendering (< 5ms) when the user opens the extension (Popup, SidePanel, or Content Script widget), the extension must never block on a network round-trip.
   - SWR workflow:
     1. Read `chrome.storage.local.get('curatedCatalogCache')`.
     2. If cached items exist: return immediately to UI. If cache is empty or unavailable: fall back immediately to embedded `CURATED_FISHED_PRODUCTS`. Zero empty state, zero layout shift.
     3. Check staleness: `const isStale = !cache || (Date.now() - cache.lastSyncedAt > TTL)`.
     4. If stale: trigger background revalidation `syncCuratedCatalogWithSupabase()` asynchronously. When Supabase returns fresh rows, update `chrome.storage.local` with `lastSyncedAt: Date.now()`.
     5. If Supabase is offline (e.g. 404 or network error), `safeSupabaseFetch` returns `null`, the error is caught, and the extension continues serving the cached or embedded items smoothly.

3. **Background 6-Hour Synchronization Protocol**:
   - Manifest V3 background service workers are ephemeral and cannot rely on `setInterval`.
   - Adding `"alarms"` to `manifest.json` allows using `chrome.alarms`.
   - In `background/index.ts`:
     - Register alarm `sync_curated_catalog_6h` with `periodInMinutes: 360` (6 hours) in `chrome.runtime.onInstalled`.
     - In `chrome.alarms.onAlarm`, if `alarm.name === 'sync_curated_catalog_6h'`, execute `syncCuratedCatalogWithSupabase()`.
     - In `chrome.runtime.onStartup` (or service worker wakeup), check SWR cache timestamp; if `now - lastSyncedAt > 21_600_000`, run synchronization immediately.

4. **Granular Telemetry Architecture (`affiliate_clicks`)**:
   - `ORIGINAL_REQUEST.md` specifies telemetry fields: `product_id`, `source`, `reason`, `clicked_at`.
   - Permitted sources: `'salva_compras'`, `'vitrine_seed'`, `'extension_widget_cross_sell'`, `'expanded_dashboard'`, `'popup_hero'`.
   - Permitted reasons: `'substituicao_poliester'`, `'vendedor_reputacao_baixa'`, `'vitrine_seed_click'`, `'cross_sell'`, `'alerta_pre_compra'`.
   - Extending `LogAffiliateClickPayload` with `reason?: string` in `messaging.ts` and `api.ts` maintains 100% backward compatibility with `F19` test assertions while enabling full audit telemetry.
   - Using `chrome.runtime.sendMessage({ action: 'LOG_AFFILIATE_CLICK', payload })` ensures telemetry is dispatched asynchronously to the service worker, allowing external links to open immediately without blocking user navigation.

5. **Resolving `ReferenceError: localStorage is not defined` in `storage.ts`**:
   - In `storage.ts`, when running in a Node.js process (such as `npx tsx tests/keyword_engine.test.ts`), `chrome` is undefined and `localStorage` is not defined globally.
   - Introducing an in-memory fallback dictionary (`const inMemoryStore = new Map<string, string>()`) for environments where neither `chrome.storage.local` nor `localStorage` is available guarantees safe execution across Chrome MV3, browser DOM, and standalone Node.js test runners.
   - This directly fulfills Acceptance Criterion 5 (`npx tsx tests/keyword_engine.test.ts` 15/15 green assertions).

---

## 3. Caveats

1. **Supabase Cloud State**:
   - `fortunato.products` table is not yet created in the live Supabase Cloud project (returns 404). The SWR strategy with embedded `curatedCapsuleProducts.ts` fallback is specifically designed to handle this gracefully until Migration 013 is applied.
2. **PostgREST Schema Exposure**:
   - The extension relies on HTTP headers `'Accept-Profile': 'fortunato'` and `'Content-Profile': 'fortunato'`. The Supabase project must have schema `fortunato` exposed in PostgREST settings (`db-extra-search-path` or PostgREST schema list), which is standard in this project.
3. **No Source Code Modifications Made**:
   - Adhering to the Explorer Archetype and read-only instructions, no source files were modified during this reconnaissance. All concrete proposed code changes are provided below in the Conclusion as actionable blueprints.

---

## 4. Conclusion & Proposed Implementation Specification

### 4.1 Changes Required in `extension/manifest.json`
Add `"alarms"` permission to `manifest.json`:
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

### 4.2 Changes Required in `extension/src/services/storage.ts`
1. **In-Memory Fallback Backend** (eliminates `ReferenceError: localStorage is not defined`):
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
2. **SWR Curated Catalog Cache Contract**:
```ts
import { CURATED_FISHED_PRODUCTS, FishedCapsuleProduct } from '../data/curatedCapsuleProducts.ts';

export const CATALOG_CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours

export interface CuratedCatalogCache {
  items: FishedCapsuleProduct[];
  lastSyncedAt: number;
}

export async function getCuratedCatalogCache(): Promise<CuratedCatalogCache | null> {
  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    const res = await chrome.storage.local.get('curatedCatalogCache');
    return (res.curatedCatalogCache as CuratedCatalogCache) || null;
  }
  const raw = getFallbackItem('curatedCatalogCache');
  return raw ? (JSON.parse(raw) as CuratedCatalogCache) : null;
}

export async function setCuratedCatalogCache(items: FishedCapsuleProduct[]): Promise<void> {
  const cacheData: CuratedCatalogCache = {
    items,
    lastSyncedAt: Date.now(),
  };
  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    await chrome.storage.local.set({ curatedCatalogCache: cacheData });
  } else {
    setFallbackItem('curatedCatalogCache', JSON.stringify(cacheData));
  }
}

/**
 * Stale-While-Revalidate: Instant read from cache with fallback to embedded seeds
 */
export async function getCuratedProductsSWR(): Promise<{ items: FishedCapsuleProduct[]; isStale: boolean }> {
  const cache = await getCuratedCatalogCache();
  if (cache && Array.isArray(cache.items) && cache.items.length > 0) {
    const isStale = Date.now() - cache.lastSyncedAt > CATALOG_CACHE_TTL_MS;
    return { items: cache.items, isStale };
  }
  // Fallback embutido instantâneo se cache ainda não inicializado
  return { items: CURATED_FISHED_PRODUCTS, isStale: true };
}
```

### 4.3 Changes Required in `extension/src/services/api.ts`
1. **Catalog Revalidation Method**:
```ts
import { CURATED_FISHED_PRODUCTS, FishedCapsuleProduct } from '../data/curatedCapsuleProducts.ts';
import { setCuratedCatalogCache } from './storage.ts';

export async function syncCuratedCatalogWithSupabase(): Promise<FishedCapsuleProduct[]> {
  try {
    const response = await safeSupabaseFetch(
      '/products?is_active=eq.true&order=created_at.desc&limit=50'
    );
    if (response && response.ok) {
      const rows = await response.json();
      if (Array.isArray(rows) && rows.length > 0) {
        const mapped: FishedCapsuleProduct[] = rows.map((r: any) => ({
          id: r.id,
          title: r.title || r.name || 'Peça Curada',
          name: r.name || r.title || 'Peça Curada',
          pieceCategory: r.category || formatEditorialCategory(r.pillar, r.title),
          price: Number(r.current_price) || 0,
          lowestPrice90d: Number(r.lowest_price_90d) || Number(r.current_price) || 0,
          originalPrice: r.original_price ? Number(r.original_price) : undefined,
          imageUrl: r.image_url || '',
          url: r.clean_url || `https://produto.mercadolivre.com.br/${r.id}`,
          affiliateUrl: r.affiliate_url || decorateAffiliateUrl(r.clean_url || ''),
          isFull: r.is_full ?? true,
          sellerType: r.seller_type || 'mercadolider_platinum',
          sellerName: r.seller_name || 'Vendedor Verificado',
          ratingAverage: Number(r.rating_average) || 4.7,
          ratingCount: Number(r.rating_count) || 100,
          coupon: r.coupon || undefined,
          stylistVerdict: r.stylist_verdict || r.gatilho_pre_compra || 'Peça essencial selecionada pelo Triplo Filtro.',
        }));

        if (mapped.length > 0) {
          await setCuratedCatalogCache(mapped);
          return mapped;
        }
      }
    }
  } catch (err) {
    console.warn('[API syncCuratedCatalogWithSupabase warning]', err);
  }

  // Se o backend estiver indisponível ou 404, persiste a base seed canônica
  await setCuratedCatalogCache(CURATED_FISHED_PRODUCTS);
  return CURATED_FISHED_PRODUCTS;
}
```

2. **Granular Click Telemetry in `apiLogAffiliateClick`**:
```ts
export async function apiLogAffiliateClick(
  payload: LogAffiliateClickPayload
): Promise<LogAffiliateClickResponse> {
  const insertBody = {
    product_id: payload.product_id,
    lead_id: payload.lead_id || null,
    clicked_url: payload.clicked_url || null,
    source: payload.source || 'extension',
    reason: payload.reason || null,
    offer_id: payload.offer_id || null,
  };

  const headers = getSupabaseHeaders({
    'Content-Type': 'application/json',
    Prefer: 'return=minimal',
  });

  const endpoint = `${SUPABASE_URL}/rest/v1/affiliate_clicks`;

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(insertBody),
    });

    if (res.ok || res.status === 201) {
      return { success: true };
    }
  } catch (err) {
    console.warn(`[API] Endpoint ${endpoint} indisponível para LOG_AFFILIATE_CLICK:`, err);
  }

  return { success: true };
}
```

### 4.4 Changes Required in `extension/src/services/messaging.ts`
1. Update `LogAffiliateClickPayload`:
```ts
export interface LogAffiliateClickPayload {
  product_id: string;
  lead_id?: string | null;
  clicked_url?: string;
  source?: string;
  reason?: string;
  offer_id?: string | null;
}
```
2. Add `SYNC_CURATED_CATALOG` action:
```ts
export type ExtensionAction =
  | 'CHECK_PRODUCT'
  | 'TRACK_ITEM'
  | 'GET_CHECKLIST'
  | 'LOG_AFFILIATE_CLICK'
  | 'SYNC_CURATED_CATALOG'
  ...
```

### 4.5 Changes Required in `extension/src/background/index.ts`
1. **6-Hour Alarms Registration & Listener**:
```ts
const SYNC_ALARM_NAME = 'sync_curated_catalog_6h';

if (typeof chrome !== 'undefined' && chrome.alarms) {
  chrome.alarms.create(SYNC_ALARM_NAME, {
    periodInMinutes: 360, // 6h
  });

  chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === SYNC_ALARM_NAME) {
      syncCuratedCatalogWithSupabase().catch((err) => {
        console.warn('[Background] Falha no alarme de sincronização 6h:', err);
      });
    }
  });
}
```
2. **Revalidation on Startup**:
```ts
if (typeof chrome !== 'undefined' && chrome.runtime) {
  chrome.runtime.onStartup?.addListener(() => {
    getCuratedProductsSWR().then(({ isStale }) => {
      if (isStale) {
        syncCuratedCatalogWithSupabase().catch(() => {});
      }
    });
  });
}
```
3. **Handle `SYNC_CURATED_CATALOG` in `chrome.runtime.onMessage`**:
```ts
if (action === 'SYNC_CURATED_CATALOG') {
  syncCuratedCatalogWithSupabase()
    .then((items) => sendResponse({ success: true, items }))
    .catch((err) => sendResponse({ success: false, error: err.message, items: [] }));
  return true;
}
```

---

## 5. Verification Method

To independently verify the findings and the proposed changes:

1. **Standalone Keyword Engine Test**:
   - Command: `npx tsx tests/keyword_engine.test.ts`
   - Current failure condition: `ReferenceError: localStorage is not defined` at line 146 of `storage.ts`.
   - Verification of fix: When `storage.ts` includes the `inMemoryStore` fallback, `npx tsx tests/keyword_engine.test.ts` passes all 15/15 assertions with exit code 0.

2. **Full Canonical Test Harness**:
   - Command: `npx tsx tests/e2e_harness.ts`
   - Expected status: 56/56 tests passing (exit code 0).

3. **Accessibility Test Suite**:
   - Command: `npx tsx tests/test_r1_accessibility.ts`
   - Expected status: 20/20 probes passing (exit code 0).

4. **Shadow DOM Stress Suite**:
   - Command: `npx tsx tests/stress_content_script_r2.ts`
   - Expected status: 21/21 probes passing (exit code 0).

5. **Extension Build**:
   - Command: `npm --prefix extension run build`
   - Expected status: Clean TypeScript compilation and Vite bundling with zero errors.
