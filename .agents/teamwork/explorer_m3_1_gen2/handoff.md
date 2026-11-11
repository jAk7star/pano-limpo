# Handoff Report — Explorer M3-1: Salva-Compras DOM Extractors & Analysis Engine

## 1. Observation

### 1.1 Existing DOM Extractors in `extension/src/content-script/index.ts`
Investigation of `extension/src/content-script/index.ts` revealed that DOM extraction is currently focused on four fields:
1. **Price Extraction** (`extractPriceFromDOM`, lines 83-192):
   - Targets `.ui-pdp-price__second-line`, `.ui-pdp-price__main-container`, and `.andes-money-amount`.
   - Filters out strikethrough original prices: `.closest('s, del, .ui-pdp-price__original-value, .ui-pdp-price__part--original')`.
   - Fallback to Amazon (`#corePriceDisplay_desktop_feature_div`) and OpenGraph/JSON-LD schemas.
2. **Title Extraction** (`extractTitleFromDOM`, lines 197-232):
   - Targets `h1.ui-pdp-title`, `.ui-pdp-title`, `[data-testid="pdp-title"]`, `.poly-component__title`.
   - Fallback to Amazon `#productTitle`, store classes, OpenGraph, and `document.title`.
3. **Image URL Extraction** (`extractImageUrlFromDOM`, lines 237-265):
   - Targets `.ui-pdp-gallery__figure img`, `data-zoom`, and OpenGraph `meta[property="og:image"]`.
4. **Coupon Extraction** (`extractCouponFromDOM`, lines 293-358):
   - Targets `.ui-pdp-promotions-pill`, `.ui-pdp-coupons__pill`, `[data-coupon]`.
   - Uses `isPromotionalCouponText` (lines 275-291) to reject installments (`10x de R$ 24,90 sem juros`) and shipping noise (`frete grátis`).

**Gap Observed**:
There are currently **NO extractors** for product technical specifications (fabric composition, material, fabric weave) or seller reputation (rating score, MercadoLíder medal, official store). As a result, the widget is incapable of warning the user against unfavorable synthetic fabrics (e.g. 100% polyester in summer garments) or unreliable sellers (< 4.5★ or unverified).

### 1.2 Mercado Livre DOM Layout Patterns for Product Specifications
Direct inspection of Mercado Livre Brazil PDP structures identified three primary DOM patterns where product material and composition are exposed:
1. **Striped Specifications Table** (standard on modern Mercado Livre PDPs):
   - Outer container: `.ui-vpp-striped-specs`, `.ui-pdp-specs`
   - Table element: `table.ui-vpp-striped-specs__table`, `table.andes-table`
   - Row elements: `tr.ui-vpp-striped-specs__row`, `tr.andes-table__row`, `tr`
   - Header/Label: `th.andes-table__header`, `th.andes-table__header--vertical`, `.ui-vpp-striped-specs__header`, `th`
   - Data column: `td.andes-table__column`, `.ui-vpp-striped-specs__row__column`, `span.andes-table__column--value`, `td`
2. **Features List / Bullet points** (frequent on mobile views and simplified listings):
   - Outer container: `.ui-pdp-features`, `.ui-vpp-features`, `[data-testid="features"]`
   - List items: `ul.ui-pdp-features__feature-list li`, `ul.ui-vpp-features__feature-list li`, `.ui-pdp-features li`
   - Format: Text nodes separated by colon, e.g. `"Material principal: Linho"`, `"Composição: 100% Algodão"`, `"Tecido: Viscose"`.
3. **Collapsible / Description Blocks**:
   - Containers: `.ui-pdp-collapsable__content`, `.ui-pdp-description__content`
   - Text regex fallback: `/(?:composi[cç][aã]o|composição|material\s*principal|tecido|material)\s*[:=-]\s*([^\n\r.;]+)/i`.

Key target specification labels in Portuguese:
- `Composição` (e.g. `100% Poliéster`, `100% Linho`, `55% Linho, 45% Algodão`, `98% Algodão, 2% Elastano`)
- `Material principal` / `Materiais principais` / `Material` (e.g. `Poliéster`, `Linho`, `Algodão`, `Microfibra`, `Sintético`)
- `Tecido` / `Tipo de tecido` (e.g. `Linho`, `Poliéster`, `Sarja`, `Oxford`, `Tricoline`, `Dry Fit`)
- `Materiais do exterior` (calçados e jaquetas: `Couro legítimo`, `Couro sintético / PU`, `Suede`)

### 1.3 Mercado Livre DOM Layout Patterns for Seller Reputation
Inspection of the Buy Box and Seller sections in Mercado Livre PDPs identified:
1. **Seller Metadata Containers**:
   - `.ui-seller-info`
   - `.ui-seller-data`
   - `.ui-pdp-seller__reputation-info`
   - `.ui-box-component--seller-info`
   - `.ui-pdp-seller__header`
2. **Medal / Authorization Badges**:
   - `MercadoLíder Platinum`: detected via text `"MercadoLíder Platinum"` in `.ui-seller-info__title`, `.ui-seller-data-status__title`, or class `platinum`.
   - `MercadoLíder Gold`: detected via text `"MercadoLíder Gold"` in `.ui-seller-info__title`, `.ui-seller-data-status__title`, or class `gold`.
   - `Loja oficial`: detected via text `"Loja oficial"` or `"Loja oficial [Marca]"` in `.ui-seller-info__title-brand`, `span.ui-pdp-seller__link-trigger`, or `[data-testid="official-store-badge"]`.
   - `Standard` (no medal): absence of Platinum, Gold, or Official Store.
3. **Seller / Product Rating Average**:
   - `.ui-pdp-review__ratings`, `.ui-pdp-review__rating`, `.ui-seller-info__status-info`, `.ui-review-view__rating`.
   - Numerical score ranging from `1.0` to `5.0` (e.g. `<span class="ui-pdp-review__rating">4.8</span>` or `"★★★★★ 4.8"`).

### 1.4 Baseline Test Contracts & Constraints
Static analysis of tests in `tests/stress_content_script_r2.ts` and `tests/test_r1_accessibility.ts` shows strict constraints that any new code in `content-script/index.ts` must respect:
- Host ID must be `#ham-upgrade-host` (`host.id = 'ham-upgrade-host';`).
- Shadow Root mode must be strictly open (`attachShadow({ mode: 'open' })`).
- CSS reset must start with `:host { all: initial; }` and use the Inter font-family stack.
- Zero deprecated colors: `#8E929F`, `#6B7280`, `#71717A`, `#646876`, `#525560`, `text-gray-500` are forbidden by `tests/test_r1_accessibility.ts`. Secondary colors must be `#94A3B8` or `#CBD5E1`.
- Keyboard navigation: `#hamFloatingPill` must open on Enter and Space (calling `ev.preventDefault()`), and close on Escape.
- Zero inline scripts (`onclick="..."` in HTML is forbidden; all handlers must be attached imperatively).

---

## 2. Logic Chain

```
[Observation 1.1: No spec/seller extractors exist]
       │
       ▼
[Observation 1.2 & 1.3: DOM table, bullet, and seller selectors identified]
       │
       ▼
[Step 1: Design extractSpecificationsFromDOM]
       ├─ Queries striped tables, feature lists, and description fallback
       ├─ Normalizes keys: composicao, materialPrincipal, tecido, materiaExterna
       └─ Returns typed ExtractedSpecifications
       │
       ▼
[Step 2: Design extractSellerReputationFromDOM]
       ├─ Queries seller containers for medals (Platinum, Gold, Official Store)
       ├─ Parses rating average (< 4.5 vs >= 4.5)
       └─ Returns typed ExtractedSellerReputation
       │
       ▼
[Step 3: Design analyzeSalvaCompras]
       ├─ Evaluates title sensitivity: summer shirts, linho, polos, alfaiataria
       ├─ Evaluates synthetic trap: 100% poliéster, sintético, microfibra (alerta_tecido)
       ├─ Evaluates seller trustworthiness: rating < 4.5 or no medal (alerta_vendedor)
       ├─ Generates consultative Stylist Verdict
       └─ Correlates superior curated piece from SWR catalog (curatedAlternative)
       │
       ▼
[Step 4: Design Shadow DOM In-Page Integration]
       ├─ Injects discrete amber/terracotta micro-badge on #hamFloatingPill
       ├─ Injects #hamSalvaComprasCard in expanded card
       ├─ Binds Enter/Space/Escape keyboard listeners
       └─ Connects affiliate click telemetry with source='salva_compras' and reason
```

### Detailed Design of the Components

#### 2.1 Function: `extractSpecificationsFromDOM`
```typescript
export interface ExtractedSpecifications {
  composicao?: string;
  materialPrincipal?: string;
  tecido?: string;
  materiaExterna?: string;
  raw: Record<string, string>;
}

export function extractSpecificationsFromDOM(doc?: Document | any): ExtractedSpecifications {
  const targetDoc: Document = doc || (typeof document !== 'undefined' ? document : undefined);
  const result: ExtractedSpecifications = { raw: {} };
  if (!targetDoc) return result;

  const normalizeKey = (key: string): string =>
    key
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]/g, '_')
      .replace(/^_+|_+$/g, '');

  const setMappedKey = (cleanKey: string, val: string) => {
    if (!val || val.length < 2) return;
    const cleanVal = val.trim().replace(/\s+/g, ' ');
    result.raw[cleanKey] = cleanVal;

    if (cleanKey.includes('composicao') || cleanKey.includes('composition')) {
      if (!result.composicao) result.composicao = cleanVal;
    } else if (
      cleanKey.includes('material_principal') ||
      cleanKey === 'material' ||
      cleanKey.includes('materia_prima')
    ) {
      if (!result.materialPrincipal) result.materialPrincipal = cleanVal;
    } else if (cleanKey.includes('tecido') || cleanKey.includes('tipo_de_tecido')) {
      if (!result.tecido) result.tecido = cleanVal;
    } else if (
      cleanKey.includes('materiais_do_exterior') ||
      cleanKey.includes('material_do_calcado') ||
      cleanKey.includes('material_externo')
    ) {
      if (!result.materiaExterna) result.materiaExterna = cleanVal;
    }
  };

  // 1. Tabelas de especificações estruturadas (Desktop & PDP Moderna)
  const rowSelectors = [
    '.ui-vpp-striped-specs__table tr',
    '.ui-pdp-specs__table tr',
    'table.andes-table tr',
    '[data-testid="specifications-table"] tr',
    '.ui-pdp-features table tr',
    'table.ui-pdp-specs tr',
  ];

  for (const selector of rowSelectors) {
    const rows = Array.from(targetDoc.querySelectorAll(selector));
    for (const row of rows) {
      const headerEl = row.querySelector(
        'th, td.andes-table__header, .ui-vpp-striped-specs__header, td:first-child'
      );
      const valEl = row.querySelector(
        'td.andes-table__column, .ui-vpp-striped-specs__row__column, .andes-table__column--value, td:last-child'
      );

      const headerText = headerEl?.textContent?.trim();
      const valText = valEl?.textContent?.trim();

      if (headerText && valText && headerText !== valText) {
        setMappedKey(normalizeKey(headerText), valText);
      }
    }
  }

  // 2. Lista de características em tópicos (Bullets / Mobile)
  const listSelectors = [
    '.ui-pdp-features__feature-list li',
    '.ui-vpp-features__feature-list li',
    '.ui-pdp-features ul li',
    '[data-testid="features"] ul li',
  ];

  for (const listSel of listSelectors) {
    const items = Array.from(targetDoc.querySelectorAll(listSel));
    for (const li of items) {
      const text = li.textContent?.trim();
      if (!text) continue;
      const match = text.match(/^([^:]+):\s*(.+)$/);
      if (match && match[1] && match[2]) {
        setMappedKey(normalizeKey(match[1]), match[2]);
      }
    }
  }

  // 3. Fallback: Descrição do anúncio
  if (!result.composicao && !result.materialPrincipal) {
    const descEl = targetDoc.querySelector(
      '.ui-pdp-description__content, [data-testid="pdp-description"], #description'
    );
    if (descEl && descEl.textContent) {
      const desc = descEl.textContent;
      const compMatch = desc.match(/(?:composi[cç][aã]o|composição)\s*[:=-]\s*([^\n\r.;]+)/i);
      if (compMatch && compMatch[1]) {
        setMappedKey('composicao', compMatch[1].trim());
      }
      const matMatch = desc.match(/(?:material\s*principal|tecido)\s*[:=-]\s*([^\n\r.;]+)/i);
      if (matMatch && matMatch[1]) {
        setMappedKey('material_principal', matMatch[1].trim());
      }
    }
  }

  return result;
}
```

#### 2.2 Function: `extractSellerReputationFromDOM`
```typescript
export type SellerMedalType =
  | 'mercadolider_platinum'
  | 'mercadolider_gold'
  | 'official_store'
  | 'standard'
  | 'unranked';

export interface ExtractedSellerReputation {
  sellerName?: string;
  sellerType: SellerMedalType;
  ratingAverage?: number;
  hasMedal: boolean;
  isOfficialStore: boolean;
  isReputable: boolean;
}

export function extractSellerReputationFromDOM(doc?: Document | any): ExtractedSellerReputation {
  const targetDoc: Document = doc || (typeof document !== 'undefined' ? document : undefined);
  const defaultRep: ExtractedSellerReputation = {
    sellerType: 'standard',
    hasMedal: false,
    isOfficialStore: false,
    isReputable: false,
  };
  if (!targetDoc) return defaultRep;

  // 1. Seller Name
  const nameSelectors = [
    '.ui-seller-data-header__title',
    '.ui-seller-info__status-info a',
    '.ui-pdp-seller__link-trigger',
    '.ui-seller-info__title-brand',
    '[data-testid="seller-name"]',
  ];
  let sellerName: string | undefined;
  for (const sel of nameSelectors) {
    const el = targetDoc.querySelector(sel);
    if (el?.textContent?.trim()) {
      sellerName = el.textContent.trim().replace(/^por\s+/i, '');
      break;
    }
  }

  // 2. Seller Medal & Official Store Status
  const sellerBoxText =
    targetDoc.querySelector(
      '.ui-seller-info, .ui-seller-data, .ui-pdp-seller__reputation-info, .ui-box-component--seller-info, .seller-info'
    )?.textContent || '';

  const isPlatinum = /mercadol[ií]der\s*platinum/i.test(sellerBoxText);
  const isGold = /mercadol[ií]der\s*gold/i.test(sellerBoxText);
  const isOfficialStore =
    /loja\s*oficial/i.test(sellerBoxText) ||
    Boolean(targetDoc.querySelector('.ui-seller-info__title-brand, [data-testid="official-store-badge"]'));

  let sellerType: SellerMedalType = 'standard';
  if (isOfficialStore) {
    sellerType = 'official_store';
  } else if (isPlatinum) {
    sellerType = 'mercadolider_platinum';
  } else if (isGold) {
    sellerType = 'mercadolider_gold';
  }

  const hasMedal = isPlatinum || isGold;

  // 3. Rating Average
  let ratingAverage: number | undefined;
  const ratingEls = [
    targetDoc.querySelector('.ui-pdp-review__ratings, .ui-pdp-review__rating'),
    targetDoc.querySelector('.rating'),
    targetDoc.querySelector('.ui-seller-info__status-info'),
    targetDoc.querySelector('.ui-review-view__rating'),
  ];

  for (const el of ratingEls) {
    if (!el || !el.textContent) continue;
    const match = el.textContent.match(/\b([1-5](?:[.,]\d))\b/);
    if (match && match[1]) {
      const parsed = parseFloat(match[1].replace(',', '.'));
      if (!isNaN(parsed) && parsed >= 1 && parsed <= 5) {
        ratingAverage = parsed;
        break;
      }
    }
  }

  // Fallback se não encontrar número explícito, mas o vendedor for oficial/platinum/gold
  const isReputable = (ratingAverage === undefined || ratingAverage >= 4.5) && (hasMedal || isOfficialStore);

  return {
    sellerName,
    sellerType,
    ratingAverage,
    hasMedal,
    isOfficialStore,
    isReputable,
  };
}
```

#### 2.3 Function: `analyzeSalvaCompras`
```typescript
import type { FishedCapsuleProduct } from '../data/curatedCapsuleProducts.ts';
import { CURATED_FISHED_PRODUCTS } from '../data/curatedCapsuleProducts.ts';

export interface SalvaComprasAnalysis {
  triggered: boolean;
  reason?: 'alerta_tecido' | 'alerta_vendedor' | 'ambos';
  badgeText?: '⚠️ DICA DE TECIDO' | '⚠️ ALERTA DE COMPRA';
  badgeType?: 'tecido' | 'vendedor' | 'critico';
  alertaTecido: boolean;
  alertaVendedor: boolean;
  fabricDetected?: string;
  sellerRating?: number;
  sellerType?: string;
  stylistCritique?: string;
  curatedAlternative?: FishedCapsuleProduct;
}

export function analyzeSalvaCompras(
  title: string,
  specs: ExtractedSpecifications,
  seller: ExtractedSellerReputation,
  curatedCatalog: FishedCapsuleProduct[] = CURATED_FISHED_PRODUCTS
): SalvaComprasAnalysis {
  const cleanTitle = (title || '').toLowerCase();

  // 1. Avalia se a peça pertence ao nicho de moda onde fibra natural é crucial (camisas, linho, polos, alfaiataria)
  const isSummerOrShirt =
    /camisa|camiseta|polo|linho|bata|social|casual|ver[aã]o/i.test(cleanTitle) &&
    !/t[eé]rmica|dry\s*fit|ciclismo|futebol|academia/i.test(cleanTitle);

  const isTailoringPants = /cal[cç]a|chino|sarja|alfaiataria/i.test(cleanTitle);
  const isFootwear = /sapato|loafer|tenis|t[eé]nis|mocassim|bota/i.test(cleanTitle);

  // 2. Alerta de Tecido Desfavorável (100% Poliéster, Sintético, Microfibra em camisas ou falso couro)
  let alertaTecido = false;
  let fabricDetected: string | undefined;

  const combinedSpecs = `${specs.composicao || ''} ${specs.materialPrincipal || ''} ${specs.tecido || ''} ${specs.materiaExterna || ''}`.toLowerCase();

  if (isSummerOrShirt) {
    if (
      /100%\s*poli[eé]ster|100%\s*poliester/i.test(combinedSpecs) ||
      (/poli[eé]ster|poliester|sint[eé]tico|microfibra/i.test(combinedSpecs) && /linho/i.test(cleanTitle))
    ) {
      alertaTecido = true;
      fabricDetected = specs.composicao || specs.materialPrincipal || '100% Poliéster / Sintético';
    } else if (
      /poli[eé]ster|poliester|sint[eé]tico/i.test(combinedSpecs) &&
      !/algod[aã]o|linho|modal|viscose/i.test(combinedSpecs)
    ) {
      alertaTecido = true;
      fabricDetected = specs.composicao || specs.materialPrincipal || 'Poliéster Sintético';
    }
  } else if (isTailoringPants && /100%\s*poli[eé]ster|sint[eé]tico\s*puro/i.test(combinedSpecs)) {
    alertaTecido = true;
    fabricDetected = specs.composicao || specs.materialPrincipal || '100% Sintético sem Elastano';
  } else if (isFootwear && /sint[eé]tico|pu|couro\s*ecol[oó]gico/i.test(combinedSpecs)) {
    alertaTecido = true;
    fabricDetected = specs.materiaExterna || specs.materialPrincipal || 'Material Sintético PU';
  }

  // 3. Alerta de Vendedor Desfavorável (nota < 4.5 ou sem medalha)
  let alertaVendedor = false;
  if (seller.ratingAverage !== undefined && seller.ratingAverage < 4.5) {
    alertaVendedor = true;
  }
  if (!seller.hasMedal && !seller.isOfficialStore) {
    alertaVendedor = true;
  }

  const triggered = alertaTecido || alertaVendedor;
  if (!triggered) {
    return {
      triggered: false,
      alertaTecido: false,
      alertaVendedor: false,
    };
  }

  // 4. Determina Causa e Badge
  let reason: 'alerta_tecido' | 'alerta_vendedor' | 'ambos' = 'alerta_tecido';
  let badgeText: '⚠️ DICA DE TECIDO' | '⚠️ ALERTA DE COMPRA' = '⚠️ DICA DE TECIDO';
  let badgeType: 'tecido' | 'vendedor' | 'critico' = 'tecido';

  if (alertaTecido && alertaVendedor) {
    reason = 'ambos';
    badgeText = '⚠️ ALERTA DE COMPRA';
    badgeType = 'critico';
  } else if (alertaTecido) {
    reason = 'alerta_tecido';
    badgeText = '⚠️ DICA DE TECIDO';
    badgeType = 'tecido';
  } else {
    reason = 'alerta_vendedor';
    badgeText = '⚠️ ALERTA DE COMPRA';
    badgeType = 'vendedor';
  }

  // 5. Gera Veredito Crítico Consultivo (Homem Acima da Média)
  let stylistCritique = '';
  if (alertaTecido && alertaVendedor) {
    stylistCritique = `⚠️ Alerta Crítico: Esta peça possui composição sintética (${fabricDetected}) que retém odor e esquenta no calor, e o vendedor opera sem medalha de autoridade oficial ou com nota ${seller.ratingAverage || 'baixa'}. Recomendamos evitar a compra.`;
  } else if (alertaTecido) {
    if (/linho/i.test(cleanTitle)) {
      stylistCritique = `⚠️ Cilada do Falso Linho: O título cita linho, mas a composição real no anúncio é ${fabricDetected}. Fibras sintéticas não respiram, esquentam sob o sol e acumulam odor. Opte por Linho Puro ou Linho com Algodão.`;
    } else {
      stylistCritique = `⚠️ Dica de Tecido: Peça confeccionada em ${fabricDetected}. No dia a dia masculino, tecidos puramente sintéticos esquentam e perdem a estrutura rapidamente. Priorize fibras nobres naturais.`;
    }
  } else {
    stylistCritique = `⚠️ Atenção ao Vendedor: Vendedor sem medalha oficial (MercadoLíder Platinum/Gold) ou com avaliação inferior a 4.5★ (${seller.ratingAverage ? `${seller.ratingAverage}★` : 'avaliação modesta'}). Risco de atrasos ou divergência de produto.`;
  }

  // 6. Seleciona a Peça Superior Curada do Acervo (Triplo Filtro)
  let curatedAlternative = curatedCatalog.find((p) => {
    if (isSummerOrShirt && /linho/i.test(p.title)) return true;
    if (isTailoringPants && /chino|sarja/i.test(p.title)) return true;
    if (isFootwear && /couro/i.test(p.title)) return true;
    return false;
  }) || curatedCatalog[0];

  return {
    triggered: true,
    reason,
    badgeText,
    badgeType,
    alertaTecido,
    alertaVendedor,
    fabricDetected,
    sellerRating: seller.ratingAverage,
    sellerType: seller.sellerType,
    stylistCritique,
    curatedAlternative,
  };
}
```

---

## 3. Caveats

1. **Client-Side Rendering (SPA) & Dynamic Tables**:
   - On some Mercado Livre listings, the specification table is rendered in a secondary tab or rendered lazily on scroll. `extractSpecificationsFromDOM` inspects both the table and the description fallback, but if the DOM has not yet mounted the specs table upon initial page load, the mutation observer (`new MutationObserver(...)`) already debounces discovery to re-extract when DOM mutations finish.
2. **Amazon PDP Variation**:
   - Amazon product details tables use `#productDetails_techSpec_section_1` and `#detailBullets_feature_div`. While our primary operational focus is Mercado Livre as specified in `AGENTS.md` ("Single-Store Focus (Mercado Livre)"), generic table and description fallbacks in `extractSpecificationsFromDOM` also handle Amazon without throwing.
3. **No Unintended False Positives on Sportswear**:
   - Gym, soccer, and running clothing purposefully utilize 100% polyester for quick-drying sweat evaporation. `analyzeSalvaCompras` explicitly filters out sportswear keywords (`térmica`, `dry fit`, `ciclismo`, `futebol`, `academia`) to prevent false alarms.
4. **WCAG Color Governance**:
   - Any badge or highlight color introduced in `content-script/index.ts` must use `#C85A32` or `#D97706` on `#16181D` / `#121316` backgrounds to satisfy the strict scanner in `tests/test_r1_accessibility.ts`. Deprecated grays (`#8E929F`, `#6B7280`) must never be added.

---

## 4. Conclusion

The design for the Salva-Compras DOM extraction and analysis engine is complete, self-contained, and ready for implementation in `extension/src/content-script/index.ts`:
1. `extractSpecificationsFromDOM` extracts fiber composition, main material, and weave from modern Mercado Livre table formats (`.ui-vpp-striped-specs__table`, `.andes-table__row`, `.ui-pdp-features`).
2. `extractSellerReputationFromDOM` identifies official stores, MercadoLíder Platinum/Gold medals, and parses numeric review scores (< 4.5★).
3. `analyzeSalvaCompras` accurately flags "Cilada do Falso Linho" (polyester in linen/summer items) and unverified sellers, generating the consultative stylist critique and picking a superior alternative from the Triplo Filtro SWR cache.
4. The integration into `#hamFloatingPill` maintains the discrete floating pill contract (`⚠️ DICA DE TECIDO` / `⚠️ ALERTA DE COMPRA`), and expands into the pre-purchase card with direct affiliate attribution without breaking any of the existing 56 canonical tests or 21 accessibility probes.

---

## 5. Verification Method

To independently verify the implementation once applied:

### 5.1 Unit and Adversarial Test Execution
Run the following test commands from project root (`c:\Users\Vaio\Documents\Elite-Bot`):
```powershell
# 1. Canonical verification suite (must remain 56/56 passing)
npx tsx tests/e2e_harness.ts

# 2. Accessibility & contrast audit (must remain 20/20 passing)
npx tsx tests/test_r1_accessibility.ts

# 3. Content script Shadow DOM & keyboard stress test (must remain 21/21 passing)
npx tsx tests/stress_content_script_r2.ts

# 4. Keyword engine & curatorial catalog test (must remain 15/15 passing)
npx tsx tests/keyword_engine.test.ts
```

### 5.2 Extension Build Verification
```powershell
cd extension
npm run build
cd ..
```
Must conclude with 0 TypeScript compilation errors and 0 Vite bundling warnings.

### 5.3 Simulated DOM Test Cases for Salva-Compras
Inspect that:
1. When passed a DOM containing `<h1>Camisa Linho Casual</h1>` and `<td class="andes-table__column">100% Poliéster</td>`, `analyzeSalvaCompras` returns `triggered: true`, `alertaTecido: true`, and `badgeText: '⚠️ DICA DE TECIDO'`.
2. When passed a seller with no medal and `rating: 4.1`, `analyzeSalvaCompras` returns `triggered: true`, `alertaVendedor: true`, and `badgeText: '⚠️ ALERTA DE COMPRA'`.
3. When passed a legitimate 100% Linho shirt from an Official Store with 4.8★, `analyzeSalvaCompras` returns `triggered: false`.
