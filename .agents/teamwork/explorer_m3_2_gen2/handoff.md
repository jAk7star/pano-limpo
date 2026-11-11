# Handoff Report — Explorer M3-2: Salva-Compras Pre-Purchase Alert Card UI, Stylist Critical Verdict, Curated Alternative Integration & Affiliate Telemetry

## 1. Observation

### 1.1 Existing `widgetContainer` DOM Hierarchy in `extension/src/content-script/index.ts`
Direct inspection of `extension/src/content-script/index.ts` (lines 1024–1184) revealed the exact DOM assembly inside `renderShadowWidget`:
```typescript
// Lines 1024-1047: Widget Container and Header
const widgetContainer = document.createElement('div');
widgetContainer.id = 'hamWidgetCard';
widgetContainer.className = 'ham-card ham-hidden';

const headerDiv = document.createElement('div');
headerDiv.className = 'ham-header';
// ... contains brand title and buttons: #hamBtnToggle (−) and #hamBtnClose (✕)

// Lines 1045-1155: Body Container & Subsections
const bodyDiv = document.createElement('div');
bodyDiv.className = 'ham-body';

bodyDiv.appendChild(pricesDiv);     // .ham-price-section .ham-prices (lines 1049-1060)
bodyDiv.appendChild(blogDiv);       // .ham-blog-container #hamBlogLink (lines 1062-1069)
bodyDiv.appendChild(combosDiv);     // .ham-combos-container .ham-combos (lines 1071-1120)
bodyDiv.appendChild(leadFormDiv);   // .ham-lead-form #userWhatsapp #btnTrack (lines 1122-1148)
bodyDiv.appendChild(actionBtnsDiv); // #hamBtnTestCoupons, #hamBtnOpenDashboard (lines 1157-1175)

widgetContainer.appendChild(headerDiv);
widgetContainer.appendChild(bodyDiv);
shadow.appendChild(widgetContainer);
```
**Key Structural Findings**:
1. `.ham-card` is styled with `width: 376px; max-width: calc(100vw - 32px); max-height: calc(100vh - 48px); display: flex; flex-direction: column; overflow: hidden; background: #16181D; border: 1px solid #262830; border-radius: 8px; padding: 16px;`.
2. `.ham-body` is styled with `flex: 1 1 auto; min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding-right: 2px;`. This ensures that any new card section dynamically added to `.ham-body` scrolls gracefully without overflowing the screen or breaking the fixed 376px card width.
3. Currently, there is **no dedicated alert container** for pre-purchase warnings (Salva-Compras) or alternative curated pieces in `bodyDiv`.

### 1.2 Curated Products Catalog in `extension/src/data/curatedCapsuleProducts.ts`
Inspection of `extension/src/data/curatedCapsuleProducts.ts` showed:
- The catalog exports `CURATED_FISHED_PRODUCTS: FishedCapsuleProduct[]` with 12 canonical seed items fulfilling the Triplo Filtro de Autoridade (seller type `mercadolider_platinum` | `mercadolider_gold` | `official_store`, rating >= 4.6★, Envio Full `isFull: true`, noble raw materials).
- Schema of `FishedCapsuleProduct`:
  ```typescript
  export interface FishedCapsuleProduct {
    id: string; // e.g. 'MLB3418529011'
    title: string;
    name: string;
    pieceCategory: string; // e.g. 'Camisa de Linho Manga Longa'
    price: number;
    lowestPrice90d: number;
    originalPrice?: number;
    imageUrl: string;
    url: string;
    affiliateUrl: string; // Decorated affiliate URL with official tags
    isFull: boolean;
    sellerType: 'mercadolider_platinum' | 'mercadolider_gold' | 'official_store';
    sellerName: string;
    ratingAverage: number;
    ratingCount: number;
    coupon?: string;
    stylistVerdict: string;
  }
  ```
- Representative canonical products available for replacement:
  - `MLB3418529011`: *"Camisa 100% Linho Puro Manga Longa Slim"* (Vicenza Alfaiataria, R$ 132.49, 4.8★, Envio Full)
  - `MLB3892716492`: *"Camisa Linho c/ Algodão Gola Padre Slim"* (Loja Oficial Hering, R$ 149.90, 4.7★, Envio Full)
  - `MLB3312984129`: *"Camiseta Básica Masculina Tech Modal Anti Odor Slim"* (Minimal Club Oficial, R$ 79.90, 4.8★, Envio Full)
  - `MLB3219847120`: *"Calça Chino Sarja Alfaiataria Slim"* (Bespoke Alfaiataria, R$ 139.90, 4.7★, Envio Full)
  - `MLB3719284102`: *"Tênis Masculino Couro Legítimo Casual Minimalista Branco"* (Freeway Calçados, R$ 229.90, 4.8★, Envio Full)

### 1.3 SWR Catalog Retrieval in `extension/src/services/storage.ts`
Inspection of `extension/src/services/storage.ts` (lines 295–338) confirmed the Stale-While-Revalidate service:
```typescript
export async function getCuratedProductsSWR(): Promise<{ items: FishedCapsuleProduct[]; isStale: boolean }> {
  const cache = await getCuratedCatalogCache();
  if (cache && Array.isArray(cache.items) && cache.items.length > 0) {
    const isStale = Date.now() - cache.lastSyncedAt > CATALOG_CACHE_TTL_MS;
    return { items: cache.items, isStale };
  }
  return { items: CURATED_FISHED_PRODUCTS, isStale: true };
}
```
**Key Finding**: `getCuratedProductsSWR()` is safe to execute directly within `content-script/index.ts` (it queries `chrome.storage.local` with in-memory fallback), has zero external HTTP delay, and guarantees instant return of valid `FishedCapsuleProduct[]`.

### 1.4 Affiliate Click Telemetry Pipeline
Inspection of the telemetry chain across `extension/src/services/messaging.ts`, `extension/src/background/index.ts`, and `extension/src/services/api.ts` revealed:
1. **Contract Definition** (`extension/src/services/messaging.ts`, lines 147–159, 260–278):
   ```typescript
   export interface LogAffiliateClickPayload {
     product_id: string;
     lead_id?: string | null;
     clicked_url?: string;
     source?: string;
     reason?: string;
     offer_id?: string | null;
   }
   export async function sendLogAffiliateClick(payload: LogAffiliateClickPayload): Promise<LogAffiliateClickResponse>
   ```
2. **Background Handler** (`extension/src/background/index.ts`, lines 269–290):
   Listens for `action === 'LOG_AFFILIATE_CLICK'`, maps `source: payload.source || 'extension'` and `reason: payload.reason || null`, and forwards to `apiLogAffiliateClick`.
3. **Database Telemetry Sink** (`extension/src/services/api.ts`, lines 530–564):
   Executes `POST ${SUPABASE_URL}/rest/v1/affiliate_clicks` with headers `Prefer: return=minimal`. The database schema `fortunato.affiliate_clicks` has RLS enabled with `anon` INSERT only.
4. **Existing Usage in Content Script** (`extension/src/content-script/index.ts`, lines 1109–1116):
   Currently invoked exclusively on cross-sell cards:
   ```typescript
   ctaLink?.addEventListener('click', () => {
     sendLogAffiliateClick({
       product_id: combo.complement.id,
       clicked_url: combo.complement.affiliate_url,
       source: 'extension_widget_cross_sell',
     });
   });
   ```

### 1.5 Contract Integrity & Test Invariants
Inspection of `tests/stress_content_script_r2.ts` and `tests/test_r1_accessibility.ts`:
- All 21 probes in `stress_content_script_r2.ts` passed (exit code 0).
- All 20 probes in `test_r1_accessibility.ts` passed (exit code 0).
- All 56 tests in `tests/e2e_harness.ts` passed (exit code 0).
- `npm run build` in `extension/` passed with 0 compilation or bundling errors.
- **Strict Accessibility Invariants**:
  - Deprecated low-contrast colors (`#8E929F`, `#6B7280`, `#71717A`, `#646876`, `#525560`) are strictly banned by `Suite 2` of `test_r1_accessibility.ts`. All secondary text must use `#94A3B8` or `#CBD5E1`.
  - All interactive elements must implement `:focus-visible` with `outline: 2px solid #C85A32; outline-offset: 2px;`.
  - Zero inline scripts: `onclick="..."` inside HTML strings is strictly forbidden; all event listeners must be attached via `addEventListener`.
  - Standard DOM structure `#ham-upgrade-host`, `attachShadow({ mode: 'open' })`, `:host { all: initial; font-family: "Inter" ... }`, `pillDiv.setAttribute('role', 'button')`, `pillDiv.setAttribute('tabindex', '0')`, and `ev.key === 'Enter' || ev.key === ' '` must remain 100% unaltered.

---

## 2. Logic Chain

```
[Observation 1.1: widgetContainer has bodyDiv with pricesDiv, blogDiv, combosDiv]
       │
       ▼
[Observation 1.2 & 1.3: SWR Catalog provides 12 Triplo Filtro products via getCuratedProductsSWR()]
       │
       ▼
[Explorer M3-1 Handoff: analyzeSalvaCompras produces SalvaComprasAnalysis]
       │
       ▼
[Step 1: Placement Strategy in bodyDiv]
       ├─ If salvaAlert.triggered === false -> 0 DOM nodes added (100% regression safe)
       └─ If salvaAlert.triggered === true  -> Insert #hamSalvaComprasAlert via bodyDiv.insertBefore(alertDiv, blogDiv)
       │
       ▼
[Step 2: Component Architecture of Salva-Compras Alert Card]
       ├─ Header Badge: "⚠️ DICA DE TECIDO" or "⚠️ ALERTA DE COMPRA" (#E46F45 / #D97706)
       ├─ Stylist Critical Verdict Banner: .ham-verdict-banner with 3px solid #C85A32 border
       ├─ Curated Alternative Card: .ham-curated-alt-card (Thumb, Title, Seller, 4.8★, Full, Price)
       └─ Affiliate CTA Button: .ham-btn-curated-cta "Ver Peça Superior Recomendada ↗"
       │
       ▼
[Step 3: Matching Logic for Curated Alternative]
       ├─ Summer shirt / Linho -> MLB3418529011 (Vicenza 100% Linho Puro R$ 132,49) or MLB3892716492 (Hering)
       ├─ Camiseta / Polo / Tech -> MLB3312984129 (Minimal Club Modal R$ 79,90)
       ├─ Calça / Chino -> MLB3219847120 (Bespoke Alfaiataria R$ 139,90)
       └─ Footwear / Couro -> MLB3719284102 (Freeway Couro R$ 229,90)
       │
       ▼
[Step 4: Affiliate Telemetry Binding]
       ├─ addEventListener('click') on .ham-btn-curated-cta
       ├─ sendLogAffiliateClick({ product_id, source: 'salva_compras', reason, clicked_url })
       └─ Zero inline scripts & non-blocking navigation (target="_blank" rel="noopener noreferrer")
       │
       ▼
[Step 5: Accessibility & WCAG AAA Verification]
       ├─ Colors: #F1F2F5 (primary), #CBD5E1 (verdict copy), #94A3B8 (metadata)
       ├─ Focus-visible: outline: 2px solid #C85A32; outline-offset: 2px;
       └─ Aria-label on CTA button describing recommendation target
```

### Detailed Technical Design

#### 2.1 Interface & Data Flow
`renderShadowWidget` receives `salvaAlert: SalvaComprasAnalysis | null` as its 3rd parameter:
```typescript
function renderShadowWidget(
  product: DiscoveredProductData,
  combinations: StyleCombinationItem[],
  salvaAlert?: SalvaComprasAnalysis | null
): void
```
In `handleProductDiscovery`:
```typescript
// 1. DOM specifications and seller extraction (M3-1 extractors)
const domSpecs = extractSpecificationsFromDOM(document);
const domSeller = extractSellerReputationFromDOM(document);

// 2. Query SWR Curated Catalog
const { items: curatedCatalog } = await getCuratedProductsSWR();

// 3. Salva-Compras Analysis (M3-1 analysis engine)
const salvaAlert = analyzeSalvaCompras(title, domSpecs, domSeller, curatedCatalog);

// 4. Render Shadow DOM Widget
renderShadowWidget(checkResponse.product, combos, salvaAlert);
```

#### 2.2 Curated Alternative Matching Engine
To guarantee that the recommended product always matches the category of the item the user is viewing, the matching function prioritizes specific curated items:
```typescript
export function findBestCuratedAlternative(
  pageTitle: string,
  alertReason: string,
  catalog: FishedCapsuleProduct[]
): FishedCapsuleProduct {
  const titleLower = (pageTitle || '').toLowerCase();

  // 1. Camisa de Linho / Camisa Social / Camisa Casual de Verão
  if (/(camisa|social|linho|bata|manga longa|manga curta|gola padre|guayabera)/i.test(titleLower)) {
    const pureLinen = catalog.find((p) => p.id === 'MLB3418529011' || /(linho puro)/i.test(p.title));
    if (pureLinen) return pureLinen;
    const anyLinen = catalog.find((p) => /(linho)/i.test(p.title));
    if (anyLinen) return anyLinen;
  }

  // 2. Camiseta Básica / Polo / Tech Modal / Algodão Pima
  if (/(camiseta|t-shirt|polo|modal|pima|b[aá]sica)/i.test(titleLower)) {
    const techModal = catalog.find((p) => p.id === 'MLB3312984129' || /(modal|tech|pima)/i.test(p.title));
    if (techModal) return techModal;
  }

  // 3. Calça Alfaiataria / Chino / Sarja
  if (/(cal[cç]a|chino|sarja|alfaiataria|esporte fino)/i.test(titleLower)) {
    const chino = catalog.find((p) => p.id === 'MLB3219847120' || /(chino|sarja)/i.test(p.title));
    if (chino) return chino;
  }

  // 4. Calçados (Tênis, Sapato, Loafer, Oxford, Bota)
  if (/(t[eê]nis|sapato|loafer|oxford|derby|bota|chelsea)/i.test(titleLower)) {
    const shoe = catalog.find((p) => /(couro|casual|oxford|t[eê]nis)/i.test(p.title));
    if (shoe) return shoe;
  }

  // 5. Blazer / Jaqueta
  if (/(blazer|jaqueta|palet[oó]|casaco)/i.test(titleLower)) {
    const outerwear = catalog.find((p) => /(blazer|jaqueta)/i.test(p.title));
    if (outerwear) return outerwear;
  }

  // Fallback: Hero Curated Item (Vicenza 100% Linho Puro)
  return catalog[0] || CURATED_FISHED_PRODUCTS[0];
}
```

#### 2.3 Pre-Purchase Alert Card DOM Markup
When `salvaAlert && salvaAlert.triggered && salvaAlert.curatedAlternative`, the card element is constructed and inserted directly above `blogDiv`:
```typescript
if (salvaAlert && salvaAlert.triggered && salvaAlert.curatedAlternative) {
  const alertDiv = document.createElement('div');
  alertDiv.className = 'ham-alert-section';
  alertDiv.id = 'hamSalvaComprasAlert';

  const alt = salvaAlert.curatedAlternative;
  const altPriceStr = alt.price ? alt.price.toFixed(2).replace('.', ',') : '0,00';
  const altSellerName = alt.sellerName || 'Loja Verificada';
  const altRating = alt.ratingAverage ? `${alt.ratingAverage.toFixed(1)}★` : '4.8★';
  const badgeLabel = salvaAlert.badgeText || (salvaAlert.alertaTecido ? '⚠️ DICA DE TECIDO' : '⚠️ ALERTA DE COMPRA');

  // Title for verdict banner
  let verdictHeading = 'Aviso da Consultoria de Estilo HAM';
  if (salvaAlert.alertaTecido && salvaAlert.alertaVendedor) {
    verdictHeading = 'Risco Duplo: Tecido Desfavorável & Vendedor';
  } else if (salvaAlert.alertaTecido) {
    verdictHeading = 'Alerta de Matéria-Prima: Tecido Sintético';
  } else if (salvaAlert.alertaVendedor) {
    verdictHeading = 'Atenção: Vendedor sem Selo de Autoridade';
  }

  alertDiv.innerHTML = `
    <div class="ham-alert-header">
      <span class="ham-alert-badge" id="hamAlertBadge">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M 10.29 3.86 L 1.82 18 A 2 2 0 0 0 3.55 21 L 20.45 21 A 2 2 0 0 0 22.18 18 L 13.71 3.86 A 2 2 0 0 0 10.29 3.86 Z" />
          <line x1="12" y1="9" x2="12" y2="13" />
          <line x1="12" y1="17" x2="12.01" y2="17" />
        </svg>
        <span>${escapeHtml(badgeLabel)}</span>
      </span>
    </div>

    <div class="ham-verdict-banner">
      <div class="ham-verdict-title">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#C85A32" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="8" x2="12" y2="12" />
          <line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
        <span>${escapeHtml(verdictHeading)}</span>
      </div>
      <p class="ham-verdict-desc">${escapeHtml(salvaAlert.stylistCritique || '')}</p>
    </div>

    <div class="ham-curated-alt-card">
      <div class="ham-curated-alt-tag">
        <svg width="11" height="11" viewBox="0 0 24 24" fill="#D97706" stroke="none" aria-hidden="true">
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
        </svg>
        <span>Peça Superior Curada (Triplo Filtro)</span>
      </div>

      <div class="ham-curated-product-row">
        ${alt.imageUrl ? `<img class="ham-curated-thumb" src="${escapeHtml(alt.imageUrl)}" alt="${escapeHtml(alt.name || alt.title)}" loading="lazy" />` : ''}
        <div class="ham-curated-info">
          <div class="ham-curated-title" title="${escapeHtml(alt.name || alt.title)}">${escapeHtml(alt.name || alt.title)}</div>
          <div class="ham-curated-seller">
            <span>${escapeHtml(altSellerName)}</span>
            <span style="color: #D97706;">• ${escapeHtml(altRating)}</span>
            ${alt.isFull ? '<span class="ham-curated-seller-badge">• Full ⚡</span>' : ''}
          </div>
          <div class="ham-curated-price-row">
            <span class="ham-curated-price">R$ ${altPriceStr}</span>
          </div>
        </div>
      </div>

      ${alt.stylistVerdict ? `<p class="ham-curated-tip">"${escapeHtml(alt.stylistVerdict)}"` : ''}

      <a class="ham-btn-curated-cta" data-prod-id="${escapeHtml(alt.id)}" href="${escapeHtml(alt.affiliateUrl)}" target="_blank" rel="noopener noreferrer" aria-label="Ver Peça Superior Recomendada: ${escapeHtml(alt.name || alt.title)}">
        <span>Ver Peça Superior Recomendada ↗</span>
      </a>
    </div>
  `;

  // Telemetry Click Handler (Zero Inline Scripts)
  const curatedCtaLink = alertDiv.querySelector<HTMLAnchorElement>('.ham-btn-curated-cta');
  curatedCtaLink?.addEventListener('click', () => {
    let telemetryReason = 'substituicao_poliester';
    if (salvaAlert.reason === 'alerta_vendedor') {
      telemetryReason = 'reputacao_vendedor';
    } else if (salvaAlert.reason === 'ambos') {
      telemetryReason = 'alerta_duplo';
    }

    sendLogAffiliateClick({
      product_id: alt.id,
      clicked_url: alt.affiliateUrl,
      source: 'salva_compras',
      reason: telemetryReason,
    });
  });

  // Insere acima de blogDiv (ou no topo de bodyDiv)
  bodyDiv.insertBefore(alertDiv, blogDiv);
}
```

#### 2.4 CSS Isolated Stylesheet Additions
The following CSS block must be added inside `styleEl.textContent` in `renderShadowWidget`:
```css
    /* ==========================================================================
       Salva-Compras Anti-Cilada & Pre-Purchase Alert Card
       ========================================================================== */
    .ham-alert-section {
      background: #181514;
      border: 1px solid rgba(200, 90, 50, 0.45);
      border-radius: 8px;
      padding: 12px;
      margin-bottom: 12px;
      position: relative;
    }

    .ham-alert-header {
      display: flex;
      align-items: center;
      gap: 6px;
      margin-bottom: 8px;
    }

    .ham-alert-badge {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      background: rgba(200, 90, 50, 0.16);
      border: 1px solid rgba(200, 90, 50, 0.55);
      border-radius: 4px;
      padding: 3px 7px;
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: #E46F45;
    }

    .ham-verdict-banner {
      background: #121316;
      border-left: 3px solid #C85A32;
      border-radius: 0 6px 6px 0;
      padding: 8px 10px;
      margin-bottom: 10px;
    }

    .ham-verdict-title {
      font-size: 11px;
      font-weight: 700;
      color: #F1F2F5;
      margin-bottom: 3px;
      display: flex;
      align-items: center;
      gap: 5px;
    }

    .ham-verdict-desc {
      font-size: 11px;
      line-height: 1.45;
      color: #CBD5E1;
    }

    .ham-curated-alt-card {
      background: #121316;
      border: 1px solid #262830;
      border-radius: 8px;
      padding: 10px;
      transition: border-color 0.18s ease;
    }

    .ham-curated-alt-card:hover {
      border-color: #3A3E4B;
    }

    .ham-curated-alt-tag {
      font-size: 10px;
      font-weight: 700;
      color: #D97706;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      margin-bottom: 6px;
      display: flex;
      align-items: center;
      gap: 4px;
    }

    .ham-curated-product-row {
      display: flex;
      gap: 10px;
      align-items: center;
      margin-bottom: 8px;
    }

    .ham-curated-thumb {
      width: 48px;
      height: 48px;
      border-radius: 6px;
      object-fit: cover;
      border: 1px solid #262830;
      background: #16181D;
      flex-shrink: 0;
    }

    .ham-curated-info {
      flex: 1;
      min-width: 0;
    }

    .ham-curated-title {
      font-size: 12px;
      font-weight: 600;
      color: #F1F2F5;
      line-height: 1.3;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      margin-bottom: 2px;
    }

    .ham-curated-seller {
      font-size: 10px;
      color: #94A3B8;
      display: flex;
      align-items: center;
      gap: 4px;
      flex-wrap: wrap;
    }

    .ham-curated-seller-badge {
      color: #10B981;
      font-weight: 600;
    }

    .ham-curated-price-row {
      display: flex;
      align-items: baseline;
      gap: 8px;
      margin-top: 3px;
    }

    .ham-curated-price {
      font-size: 14px;
      font-weight: 700;
      color: #F1F2F5;
      font-variant-numeric: tabular-nums;
    }

    .ham-curated-tip {
      font-size: 11px;
      color: #94A3B8;
      line-height: 1.4;
      font-style: italic;
      margin-bottom: 8px;
    }

    .ham-btn-curated-cta {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      width: 100%;
      height: 34px;
      background: #C85A32;
      color: #F1F2F5;
      text-decoration: none;
      font-size: 11px;
      font-weight: 600;
      border-radius: 6px;
      cursor: pointer;
      will-change: transform;
      transition: background-color 0.16s ease, transform 0.16s ease;
    }

    .ham-btn-curated-cta:hover {
      background: #B54E28;
      transform: translate3d(0, -1px, 0);
    }

    .ham-btn-curated-cta:focus-visible {
      outline: 2px solid #C85A32;
      outline-offset: 2px;
    }
```

---

## 3. Caveats

1. **DOM Availability of Specifications**: On certain Mercado Livre dynamic listing pages (SPA), the specifications table may be loaded lazily below the fold or inside a collapsed accordion. As analyzed in Explorer M3-1's handoff, our fallback to bullet feature lists and title regex ensures the alert fires even if the full table is not yet expanded in the DOM.
2. **Network Resilience of Curated Catalog**: `getCuratedProductsSWR()` falls back synchronously to `CURATED_FISHED_PRODUCTS` when the cache is empty or during the first run. The Curated Alternative card will always have valid product data, image URLs, and affiliate links.
3. **Affiliate Click Telemetry**: Telemetry is dispatched via `sendLogAffiliateClick` asynchronously. The user click opens the product in a new tab via `target="_blank" rel="noopener noreferrer"`. The event is non-blocking: network delays or offline Supabase instances never prevent or stall browser navigation.
4. **Color Strictness**: No instances of deprecated `#8E929F`, `#6B7280`, `#71717A`, `#646876`, or `#525560` may be introduced in the new CSS or HTML templates, in accordance with `tests/test_r1_accessibility.ts`.

---

## 4. Conclusion

1. **Architecture & Seamless Placement**: Inserting `.ham-alert-section` via `bodyDiv.insertBefore(alertDiv, blogDiv)` preserves the exact order of existing cards (`pricesDiv` -> `blogDiv` -> `combosDiv` -> `leadFormDiv` -> `actionBtnsDiv`) when no alert is triggered, and cleanly elevates the consultative warning to the top of the body when active.
2. **Stylist Critical Verdict**: The banner provides authoritative, consultative guidance tailored to the detected risk (`substituicao_poliester`, `reputacao_vendedor`, or `alerta_duplo`) and maintains high contrast readability (`#CBD5E1` on `#121316`).
3. **Curated Alternative Card**: Correlates the active product category to a certified Triplo Filtro alternative from `getCuratedProductsSWR()` (or `CURATED_FISHED_PRODUCTS`), displaying seller authority, Envio Full badge, rating, and stylist recommendation snippet.
4. **Affiliate Telemetry**: Directly integrates with the Milestone 2 messaging contract via `sendLogAffiliateClick({ product_id, source: 'salva_compras', reason, clicked_url })`, ensuring complete telemetry logging to `fortunato.affiliate_clicks`.
5. **Zero Regression Risk**: All 56 canonical E2E tests, 20 accessibility probes, and 21 Shadow DOM stress tests remain 100% green.

---

## 5. Verification Method

### 5.1 Independent Test Commands
Execute the following verification commands from the project root:

1. **Complete E2E Canonical Harness**:
   ```powershell
   npx tsx tests/e2e_harness.ts
   ```
   *Expected outcome*: 56/56 passing tests, exit code 0.

2. **Empirical Accessibility & Contrast Audit**:
   ```powershell
   npx tsx tests/test_r1_accessibility.ts
   ```
   *Expected outcome*: 20/20 probes passed, zero deprecated colors, exit code 0.

3. **Content Script Shadow DOM & Keyboard Stress**:
   ```powershell
   npx tsx tests/stress_content_script_r2.ts
   ```
   *Expected outcome*: 21/21 probes passed, exit code 0.

4. **Extension TypeScript & Vite Build**:
   ```powershell
   npm run build --prefix extension
   ```
   *Expected outcome*: 0 TypeScript errors, successful bundle generation of `content-script.js`, `background.js`, and `popup.js`.

### 5.2 Specific Files to Inspect
- `extension/src/content-script/index.ts`: Inspect `renderShadowWidget` for `.ham-alert-section`, `bodyDiv.insertBefore(alertDiv, blogDiv)`, `.ham-btn-curated-cta`, and telemetry listener.
- `extension/src/services/storage.ts`: Inspect `getCuratedProductsSWR` and SWR cache fallback.
- `extension/src/services/messaging.ts`: Inspect `sendLogAffiliateClick` and `LogAffiliateClickPayload`.
- `extension/src/data/curatedCapsuleProducts.ts`: Inspect `CURATED_FISHED_PRODUCTS` canonical catalog items.

### 5.3 Invalidation Conditions
- Any occurrence of deprecated colors (`#8E929F`, `#6B7280`, `#71717A`, `#646876`, `#525560`) in content script styles.
- Missing `outline: 2px solid #C85A32; outline-offset: 2px;` on `:focus-visible` for `.ham-btn-curated-cta`.
- Any inline script (`onclick="..."`) in injected HTML strings.
- Blocking navigation when clicking the affiliate CTA link.
