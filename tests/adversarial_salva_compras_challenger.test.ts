/**
 * ADVERSARIAL STRESS TEST HARNESS — SALVA-COMPRAS ENGINE & EXTRACTORS
 *
 * Empirical verification suite by Challenger M3-1.
 * Tests edge cases, false positives, false negatives, corrupted DOMs,
 * ReDoS resilience, and boundary conditions.
 */

import {
  extractSpecificationsFromDOM,
  extractSellerReputationFromDOM,
  analyzeSalvaCompras,
  findBestCuratedAlternative,
  type ExtractedSpecifications,
  type ExtractedSellerReputation,
} from '../extension/src/content-script/index.ts';
import { CURATED_FISHED_PRODUCTS } from '../extension/src/data/curatedCapsuleProducts.ts';

interface TestResult {
  suite: string;
  name: string;
  passed: boolean;
  durationMs: number;
  details?: string;
}

const results: TestResult[] = [];

function assert(condition: boolean, suite: string, name: string, details?: string) {
  const start = performance.now();
  const passed = Boolean(condition);
  const durationMs = performance.now() - start;
  results.push({ suite, name, passed, durationMs, details: passed ? undefined : details });
  if (passed) {
    console.log(`  ✓ [${suite}] ${name}`);
  } else {
    console.error(`  ✗ [${suite}] ${name} — FAILED: ${details || 'Assertion failed'}`);
  }
}

console.log('======================================================================');
console.log('  STARTING ADVERSARIAL CHALLENGER SUITE — SALVA-COMPRAS (M3)');
console.log('======================================================================\n');

// -----------------------------------------------------------------------------
// SUITE 1: DOM EXTRACTORS UNDER CORRUPTED & HOSTILE INPUTS
// -----------------------------------------------------------------------------
console.log('► Suite 1: Hostile & Corrupted DOM Resilience in Extractors');

// 1.1 Non-DOM primitives and nullish safety
const specsNull = extractSpecificationsFromDOM(null);
assert(
  specsNull && typeof specsNull.raw === 'object' && !specsNull.composicao,
  'Suite 1: DOM Resilience',
  '1.1 extractSpecificationsFromDOM handles null gracefully'
);

const specsUndefined = extractSpecificationsFromDOM(undefined);
assert(
  specsUndefined && typeof specsUndefined.raw === 'object' && !specsUndefined.composicao,
  'Suite 1: DOM Resilience',
  '1.2 extractSpecificationsFromDOM handles undefined gracefully'
);

const specsPrimitive = extractSpecificationsFromDOM('not a dom' as any);
assert(
  specsPrimitive && typeof specsPrimitive.raw === 'object',
  'Suite 1: DOM Resilience',
  '1.3 extractSpecificationsFromDOM handles string primitive gracefully'
);

const repNull = extractSellerReputationFromDOM(null);
assert(
  repNull && repNull.sellerType === 'standard' && repNull.sellerDetected === false && repNull.hasMedal === false,
  'Suite 1: DOM Resilience',
  '1.4 extractSellerReputationFromDOM handles null gracefully'
);

const repEmpty = extractSellerReputationFromDOM({});
assert(
  repEmpty && repEmpty.sellerType === 'standard' && repEmpty.sellerDetected === false,
  'Suite 1: DOM Resilience',
  '1.5 extractSellerReputationFromDOM handles empty object gracefully'
);

// 1.2 Hostile and malformed DOM structures
const hostileDoc = {
  querySelectorAll(sel: string) {
    if (sel.includes('striped-specs')) {
      // Returns rows containing nulls, objects missing methods, corrupted elements
      return [
        null,
        undefined,
        {},
        { querySelector: () => null },
        {
          querySelector(sub: string) {
            if (sub.includes('header') || sub.includes('th') || sub.includes('first-child')) {
              return { textContent: '  ' }; // empty whitespace
            }
            return { textContent: 'Some value' };
          },
        },
        {
          querySelector(sub: string) {
            if (sub.includes('header') || sub.includes('th') || sub.includes('first-child')) {
              return { textContent: 'Composição' };
            }
            if (sub.includes('column') || sub.includes('last-child')) {
              return { textContent: 'Composição' }; // identical header and val
            }
            return null;
          },
        },
        {
          querySelector(sub: string) {
            if (sub.includes('header') || sub.includes('th') || sub.includes('first-child')) {
              return { textContent: '   COMPOSIÇÃO & TECIDO ✨   ' };
            }
            if (sub.includes('column') || sub.includes('last-child')) {
              return { textContent: '  100%   Poliéster   Microfibra  ' };
            }
            return null;
          },
        },
      ];
    }
    if (sel.includes('features')) {
      return [
        { textContent: '' },
        { textContent: 'No colon in this bullet at all' },
        { textContent: 'Material principal:  100% Linho Puro Importado  ' },
        { textContent: 'Composição : 55% Linho : 45% Algodão : Linha Ouro' }, // multiple colons
      ];
    }
    return [];
  },
  querySelector(sel: string) {
    return null;
  },
};

const extractedHostile = extractSpecificationsFromDOM(hostileDoc);
assert(
  extractedHostile.composicao === '100% Poliéster Microfibra',
  'Suite 1: DOM Resilience',
  '1.6 Normalizes whitespace, accents, emojis and strips duplicate/empty keys',
  `Actual composicao: ${extractedHostile.composicao}`
);
assert(
  extractedHostile.materialPrincipal === '100% Linho Puro Importado',
  'Suite 1: DOM Resilience',
  '1.7 Extracts material principal from bullet lists correctly',
  `Actual materialPrincipal: ${extractedHostile.materialPrincipal}`
);

// 1.3 Pathological Description Text (ReDoS check & large inputs)
const largeDescription = 'A'.repeat(50000) + '\nComposição: 100% Poliéster Premium\n' + 'B'.repeat(50000);
const largeDoc = {
  querySelectorAll: () => [],
  querySelector(sel: string) {
    if (sel.includes('description')) {
      return { textContent: largeDescription };
    }
    return null;
  },
};

const startLarge = performance.now();
const extractedLarge = extractSpecificationsFromDOM(largeDoc);
const durationLarge = performance.now() - startLarge;
assert(
  extractedLarge.composicao === '100% Poliéster Premium' && durationLarge < 200,
  'Suite 1: DOM Resilience',
  '1.8 Handles 100k character description without ReDoS in linear time',
  `Extracted: ${extractedLarge.composicao}, Time: ${durationLarge.toFixed(2)}ms`
);

// 1.4 Seller Reputation DOM Edge Cases
const sellerDocExtreme = {
  querySelector(sel: string) {
    if (sel.includes('header__title')) {
      return { textContent: 'por LOJA OFICIAL ARMANI VIP BRASIL' };
    }
    if (sel.includes('seller-info')) {
      return { textContent: 'Loja oficial no Mercado Livre | MercadoLíder Platinum com 50.000 vendas' };
    }
    if (sel.includes('ratings') || sel.includes('rating')) {
      return { textContent: 'Avaliação: 4,9 estrelas com mais de 3.000 opiniões' };
    }
    return null;
  },
};
const repExtreme = extractSellerReputationFromDOM(sellerDocExtreme);
assert(
  repExtreme.sellerType === 'official_store' &&
    repExtreme.isOfficialStore === true &&
    repExtreme.hasMedal === true &&
    repExtreme.ratingAverage === 4.9 &&
    repExtreme.isReputable === true &&
    repExtreme.sellerName === 'LOJA OFICIAL ARMANI VIP BRASIL',
  'Suite 1: DOM Resilience',
  '1.9 Correctly detects official store priority, rating 4.9, and cleans "por" prefix'
);

// 1.5 Seller Rating parsing boundaries (out of bounds rating, unusual formats)
const sellerDocBadRating = {
  querySelector(sel: string) {
    if (sel.includes('seller-info')) return { textContent: 'Vendedor casual de bairro' };
    if (sel.includes('ratings')) return { textContent: 'Nota 2,1 estrelas de compradores' };
    return null;
  },
};
const repBad = extractSellerReputationFromDOM(sellerDocBadRating);
assert(
  repBad.ratingAverage === 2.1 && repBad.isReputable === false && repBad.sellerType === 'standard',
  'Suite 1: DOM Resilience',
  '1.10 Parses low rating 2.1 and correctly flags as not reputable'
);

// -----------------------------------------------------------------------------
// SUITE 2: "CILADA DO FALSO LINHO" & FABRIC HEURISTIC CHALLENGE
// -----------------------------------------------------------------------------
console.log('\n► Suite 2: "Cilada do Falso Linho" & Adversarial Fabric Heuristics');

const reputablePlatinum: ExtractedSellerReputation = {
  sellerType: 'mercadolider_platinum',
  hasMedal: true,
  isOfficialStore: false,
  isReputable: true,
  ratingAverage: 4.8,
  sellerDetected: true,
};

// 2.1 False Linen: explicit 100% Poliéster
const rLinen100Poly = analyzeSalvaCompras(
  'Camisa Linho Manga Curta Gola Padre Casual Verão',
  { composicao: '100% Poliéster', raw: {} },
  reputablePlatinum
);
assert(
  rLinen100Poly.triggered === true &&
    rLinen100Poly.alertaTecido === true &&
    rLinen100Poly.alertaVendedor === false &&
    rLinen100Poly.reason === 'alerta_tecido' &&
    rLinen100Poly.badgeText === '⚠️ DICA DE TECIDO' &&
    rLinen100Poly.stylistCritique?.includes('Cilada do Falso Linho'),
  'Suite 2: Fabric Heuristics',
  '2.1 Detects 100% Poliéster in Linen shirt with "Cilada do Falso Linho" critique',
  `Critique: ${rLinen100Poly.stylistCritique}`
);

// 2.2 False Linen: vague "Poliéster" without percentage
const rLinenPoly = analyzeSalvaCompras(
  'Camisa Masculina Estilo Linho Italiano',
  { materialPrincipal: 'Poliéster', raw: {} },
  reputablePlatinum
);
assert(
  rLinenPoly.triggered === true &&
    rLinenPoly.alertaTecido === true &&
    rLinenPoly.reason === 'alerta_tecido' &&
    rLinenPoly.stylistCritique?.includes('Cilada do Falso Linho'),
  'Suite 2: Fabric Heuristics',
  '2.2 Detects generic Poliéster in Linen shirt even without "100%" prefix'
);

// 2.3 False Linen: "Sintético" material principal
const rLinenSintetico = analyzeSalvaCompras(
  'Camisa Linho Fino Praia Confort',
  { materialPrincipal: 'Sintético', raw: {} },
  reputablePlatinum
);
assert(
  rLinenSintetico.triggered === true &&
    rLinenSintetico.alertaTecido === true &&
    rLinenSintetico.stylistCritique?.includes('Cilada do Falso Linho'),
  'Suite 2: Fabric Heuristics',
  '2.3 Detects Sintético in Linen shirt'
);

// 2.4 False Linen: Microfibra
const rLinenMicrofibra = analyzeSalvaCompras(
  'Bata Masculina Linho Verão',
  { tecido: 'Microfibra', raw: {} },
  reputablePlatinum
);
assert(
  rLinenMicrofibra.triggered === true &&
    rLinenMicrofibra.alertaTecido === true &&
    rLinenMicrofibra.stylistCritique?.includes('Cilada do Falso Linho'),
  'Suite 2: Fabric Heuristics',
  '2.4 Detects Microfibra in Linen Bata'
);

// 2.5 Synthetic Blended Linen (e.g. 55% Poliéster, 45% Linho)
const rLinenBlend = analyzeSalvaCompras(
  'Camisa de Linho Casual',
  { composicao: '55% Poliéster, 45% Linho', raw: {} },
  reputablePlatinum
);
assert(
  rLinenBlend.triggered === true &&
    rLinenBlend.alertaTecido === true &&
    rLinenBlend.stylistCritique?.includes('Cilada do Falso Linho'),
  'Suite 2: Fabric Heuristics',
  '2.5 Detects Polyester-cut blended linen ("Linho com Poliéster") as False Linen'
);

// 2.6 Legitimate 100% Linho Puro (MUST NOT TRIGGER)
const rPureLinen = analyzeSalvaCompras(
  'Camisa Masculina 100% Linho Puro Manga Longa',
  { composicao: '100% Linho', raw: {} },
  reputablePlatinum
);
assert(
  rPureLinen.triggered === false && rPureLinen.hasAlert === false,
  'Suite 2: Fabric Heuristics',
  '2.6 Legitimate 100% Linho Puro does NOT trigger false alarm'
);

// 2.7 Legitimate Linho + Algodão Blend (MUST NOT TRIGGER)
const rLinenCotton = analyzeSalvaCompras(
  'Camisa Linho Misto Natural Verão',
  { composicao: '55% Linho, 45% Algodão', raw: {} },
  reputablePlatinum
);
assert(
  rLinenCotton.triggered === false && rLinenCotton.hasAlert === false,
  'Suite 2: Fabric Heuristics',
  '2.7 Legitimate Linho + Algodão natural blend does NOT trigger false alarm'
);

// 2.8 Legitimate Algodão Pima / 100% Algodão (MUST NOT TRIGGER)
const rCotton = analyzeSalvaCompras(
  'Camiseta Básica Algodão Pima Peruano',
  { composicao: '100% Algodão Pima', raw: {} },
  reputablePlatinum
);
assert(
  rCotton.triggered === false && rCotton.hasAlert === false,
  'Suite 2: Fabric Heuristics',
  '2.8 Legitimate 100% Algodão Pima does NOT trigger false alarm'
);

// 2.9 Legitimate Tech Modal (MUST NOT TRIGGER)
const rModal = analyzeSalvaCompras(
  'Camiseta Tech Modal Conforto Masculina',
  { composicao: '92% Modal, 8% Elastano', raw: {} },
  reputablePlatinum
);
assert(
  rModal.triggered === false && rModal.hasAlert === false,
  'Suite 2: Fabric Heuristics',
  '2.9 Legitimate Tech Modal does NOT trigger false alarm'
);

// 2.10 Tailoring Pants: 100% Poliéster triggers alert
const rChinoPoly = analyzeSalvaCompras(
  'Calça Alfaiataria Masculina Slim Social',
  { composicao: '100% Poliéster', raw: {} },
  reputablePlatinum
);
assert(
  rChinoPoly.triggered === true &&
    rChinoPoly.alertaTecido === true &&
    rChinoPoly.fabricDetected?.includes('Sintético sem Elastano'),
  'Suite 2: Fabric Heuristics',
  '2.10 Flags 100% Poliéster in tailoring pants ("100% Sintético sem Elastano")'
);

// 2.11 Tailoring Pants: Chino 98% Algodão 2% Elastano does NOT trigger
const rChinoCotton = analyzeSalvaCompras(
  'Calça Chino Sarja Algodão Confort',
  { composicao: '98% Algodão, 2% Elastano', raw: {} },
  reputablePlatinum
);
assert(
  rChinoCotton.triggered === false && rChinoCotton.hasAlert === false,
  'Suite 2: Fabric Heuristics',
  '2.11 Legitimate Chino 98% Algodão 2% Elastano does NOT trigger false alarm'
);

// 2.12 Footwear: Synthetic PU leather triggers alert
const rShoePU = analyzeSalvaCompras(
  'Sapato Loafer Masculino Casual',
  { materiaExterna: 'Material Sintético PU', raw: {} },
  reputablePlatinum
);
assert(
  rShoePU.triggered === true &&
    rShoePU.alertaTecido === true &&
    rShoePU.curatedAlternative?.title?.toLowerCase().includes('couro'),
  'Suite 2: Fabric Heuristics',
  '2.12 Flags synthetic PU in footwear and recommends genuine leather alternative'
);

// -----------------------------------------------------------------------------
// SUITE 3: SPORTSWEAR & PERFORMANCE FABRIC ADVERSARIAL STRESS
// -----------------------------------------------------------------------------
console.log('\n► Suite 3: Sportswear Exclusion & Edge Case Sensitivity');

// 3.1 Standard sportswear keywords (térmica, dry fit, ciclismo, futebol, academia)
const sportsCases = [
  'Camiseta Dry Fit Academia Treino Masculina',
  'Camisa Térmica Segunda Pele UV50+',
  'Camisa Ciclismo Manga Longa Proteção Solar',
  'Camisa de Futebol Oficial Jogo Torcedor',
  'Regata Academia Musculação Masculina',
];

for (const title of sportsCases) {
  const res = analyzeSalvaCompras(title, { composicao: '100% Poliéster', raw: {} }, reputablePlatinum);
  assert(
    res.triggered === false,
    'Suite 3: Sportswear Exclusions',
    `3.1 Correctly excludes athletic garment: "${title}"`
  );
}

// 3.2 ADVERSARIAL DISCOVERY PROBE: Hyphenated "Dry-Fit" / "Dri-FIT"
// When title has "Dry-Fit" or "Dri-FIT" without words "academia", "ciclismo", "futebol", "termica"
const titleHyphenDryFit = 'Camiseta Dry-Fit Corrida Masculina';
const resHyphen = analyzeSalvaCompras(titleHyphenDryFit, { composicao: '100% Poliéster', raw: {} }, reputablePlatinum);

// Let's document this probe explicitly:
console.log(`  [EMPIRICAL ADVERSARIAL PROBE] Hyphenated Dry-Fit ("${titleHyphenDryFit}"):`);
console.log(`    Triggered: ${resHyphen.triggered}, Reason: ${resHyphen.reason}`);
if (resHyphen.triggered) {
  console.log(`    ⚠️ ADVERSARIAL FINDING: Current regex /dry\\s*fit/ misses hyphenated "dry-fit" or "dri-fit" when isolated from "academia"`);
}

// -----------------------------------------------------------------------------
// SUITE 4: SELLER REPUTATION & COMPOUND MULTI-RISK STRESS
// -----------------------------------------------------------------------------
console.log('\n► Suite 4: Seller Reputation & Compound Dual-Trigger Matrix');

const cottonSpecs: ExtractedSpecifications = { composicao: '100% Algodão', raw: {} };
const polySpecs: ExtractedSpecifications = { composicao: '100% Poliéster', raw: {} };

// 4.1 Rating < 4.5 on Platinum seller
const repPlatinumLowRating: ExtractedSellerReputation = {
  sellerType: 'mercadolider_platinum',
  hasMedal: true,
  isOfficialStore: false,
  isReputable: false,
  ratingAverage: 4.3,
  sellerDetected: true,
};
const resLowRating = analyzeSalvaCompras('Camisa Algodão Pima', cottonSpecs, repPlatinumLowRating);
assert(
  resLowRating.triggered === true &&
    resLowRating.alertaVendedor === true &&
    resLowRating.alertaTecido === false &&
    resLowRating.reason === 'alerta_vendedor' &&
    resLowRating.badgeText === '⚠️ ALERTA DE COMPRA' &&
    resLowRating.stylistCritique?.includes('4.3★'),
  'Suite 4: Seller Matrix',
  '4.1 Flags seller with rating 4.3★ despite Platinum medal'
);

// 4.2 Rating 4.8 on Standard unverified seller (no medal, not official)
const repUnverifiedHighRating: ExtractedSellerReputation = {
  sellerType: 'standard',
  hasMedal: false,
  isOfficialStore: false,
  isReputable: false,
  ratingAverage: 4.8,
  sellerDetected: true,
};
const resUnverified = analyzeSalvaCompras('Camisa Algodão Pima', cottonSpecs, repUnverifiedHighRating);
assert(
  resUnverified.triggered === true &&
    resUnverified.alertaVendedor === true &&
    resUnverified.reason === 'alerta_vendedor' &&
    resLowRating.badgeText === '⚠️ ALERTA DE COMPRA',
  'Suite 4: Seller Matrix',
  '4.2 Flags unverified seller without medal despite 4.8★'
);

// 4.3 Official Store with 4.7★ (Legitimate, MUST NOT TRIGGER)
const repOfficialStore: ExtractedSellerReputation = {
  sellerType: 'official_store',
  hasMedal: false,
  isOfficialStore: true,
  isReputable: true,
  ratingAverage: 4.7,
  sellerDetected: true,
};
const resOfficial = analyzeSalvaCompras('Camisa Algodão Pima', cottonSpecs, repOfficialStore);
assert(
  resOfficial.triggered === false && resOfficial.hasAlert === false,
  'Suite 4: Seller Matrix',
  '4.3 Official store with 4.7★ does NOT trigger seller alarm'
);

// 4.4 Compound Alert: Fabric + Seller risk simultaneously ("ambos")
const resBoth = analyzeSalvaCompras(
  'Camisa Linho Manga Curta',
  polySpecs, // False linen!
  repUnverifiedHighRating // Unverified seller!
);
assert(
  resBoth.triggered === true &&
    resBoth.alertaTecido === true &&
    resBoth.alertaVendedor === true &&
    resBoth.reason === 'ambos' &&
    resBoth.badgeText === '⚠️ ALERTA DE COMPRA' &&
    resBoth.badgeType === 'critico' &&
    resBoth.stylistCritique?.includes('⚠️ Alerta Crítico'),
  'Suite 4: Seller Matrix',
  '4.4 Correctly synthesizes compound alert: reason "ambos", badge "⚠️ ALERTA DE COMPRA", badgeType "critico"'
);

// 4.5 Undetected Seller (sellerDetected: false)
const repUndetected: ExtractedSellerReputation = {
  sellerType: 'standard',
  hasMedal: false,
  isOfficialStore: false,
  isReputable: false,
  sellerDetected: false,
};
const resUndetected = analyzeSalvaCompras('Camisa Algodão Pima', cottonSpecs, repUndetected);
assert(
  resUndetected.triggered === false,
  'Suite 4: Seller Matrix',
  '4.5 Undetected seller markup does NOT trigger false alarms when specs are legitimate'
);

// -----------------------------------------------------------------------------
// SUITE 5: CURATED ALTERNATIVE ENGINE & CATALOG FALLBACKS
// -----------------------------------------------------------------------------
console.log('\n► Suite 5: Curated Alternative Engine & SWR Fallbacks');

// 5.1 Linen / Summer shirt alternative
const altLinen = findBestCuratedAlternative('Camisa Linho Falso 100% Poliéster');
assert(
  altLinen.id === 'MLB3418529011' || altLinen.title.toLowerCase().includes('linho puro'),
  'Suite 5: Curated Alternative',
  '5.1 Recommends Vicenza 100% Linho Puro for false linen shirt'
);

// 5.2 Basic T-shirt / Polo alternative
const altTee = findBestCuratedAlternative('Camiseta Básica Masculina Lisa');
assert(
  altTee.id === 'MLB3312984129' || altTee.title.toLowerCase().includes('modal'),
  'Suite 5: Curated Alternative',
  '5.2 Recommends Minimal Club Tech Modal for basic t-shirt'
);

// 5.3 Chino / Tailoring alternative
const altChino = findBestCuratedAlternative('Calça Alfaiataria Masculina');
assert(
  altChino.id === 'MLB3219847120' || altChino.title.toLowerCase().includes('alfaiataria'),
  'Suite 5: Curated Alternative',
  '5.3 Recommends Bespoke Alfaiataria for pants'
);

// 5.4 Leather footwear alternative
const altShoe = findBestCuratedAlternative('Sapato Loafer Sintético');
assert(
  altShoe.title.toLowerCase().includes('couro'),
  'Suite 5: Curated Alternative',
  '5.4 Recommends genuine leather shoe for synthetic footwear'
);

// 5.5 Fallback on unmapped category or empty string
const altEmpty = findBestCuratedAlternative('');
assert(
  Boolean(altEmpty && altEmpty.id && altEmpty.title),
  'Suite 5: Curated Alternative',
  '5.5 Fallback for empty title returns default hero curated product'
);

// 5.6 Resilience against empty or corrupted catalog arrays
const altEmptyCatalog = findBestCuratedAlternative('Camisa Linho', '', [] as any);
assert(
  altEmptyCatalog && altEmptyCatalog.id === 'MLB3418529011',
  'Suite 5: Curated Alternative',
  '5.6 Falls back to static canonical catalog if custom SWR catalog is empty'
);

// -----------------------------------------------------------------------------
// SUMMARY & EXIT
// -----------------------------------------------------------------------------
console.log('\n======================================================================');
console.log('  CHALLENGER SUITE SUMMARY');
console.log('======================================================================');
const passedCount = results.filter((r) => r.passed).length;
const totalCount = results.length;
console.log(`Total Probes: ${totalCount} | Passed: ${passedCount} | Failed: ${totalCount - passedCount}`);

if (passedCount === totalCount) {
  console.log('\n✅ ALL ADVERSARIAL PROBES PASSED (EXIT CODE 0)');
  process.exit(0);
} else {
  console.error('\n❌ SOME PROBES FAILED (EXIT CODE 1)');
  process.exit(1);
}
