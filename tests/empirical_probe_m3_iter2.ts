/**
 * Empirical Probe Harness for Challenger M3 Iteration 2
 * Tests category collision ("social"), sportswear exclusions, and alternative mappings.
 */
import { findBestCuratedAlternative, analyzeSalvaCompras } from '../extension/src/content-script/index.ts';

console.log('======================================================================');
console.log('  EMPIRICAL PROBE HARNESS — CHALLENGER M3 ITERATION 2');
console.log('======================================================================\n');

const testCases = [
  { title: 'Calça Social Masculina Slim', expectedPants: true },
  { title: 'Calça Social Masculina', expectedPants: true },
  { title: 'Calça Alfaiataria Masculina Slim Social', expectedPants: true },
  { title: 'Sapato Social Masculino Couro', expectedShoe: true },
  { title: 'Sapato Social Masculino Preto', expectedShoe: true },
  { title: 'Sapato Social Oxford', expectedShoe: true },
  { title: 'Loafer Social Masculino', expectedShoe: true },
  { title: 'Camisa Social Masculina Manga Longa', expectedShirt: true },
  { title: 'Camisa Social Slim Fit', expectedShirt: true },
  { title: 'Blusa Social Masculina', expectedShirt: true },
  { title: 'Camisa de Linho Manga Curta', expectedShirt: true },
  { title: 'Camiseta Básica Masculina Lisa', expectedTee: true },
];

console.log('► Probe Set 1: findBestCuratedAlternative Category Routing');
let allP1Passed = true;
for (const tc of testCases) {
  const alt = findBestCuratedAlternative(tc.title);
  let passed = false;
  let category = 'unknown';

  if (tc.expectedPants) {
    passed = alt.id === 'MLB3219847120' || /(chino|sarja|alfaiataria)/i.test(alt.title);
    category = 'pants';
  } else if (tc.expectedShoe) {
    passed = /(couro|casual|oxford|t[eê]nis)/i.test(alt.title);
    category = 'shoe';
  } else if (tc.expectedShirt) {
    passed = alt.id === 'MLB3418529011' || /linho/i.test(alt.title);
    category = 'shirt';
  } else if (tc.expectedTee) {
    passed = alt.id === 'MLB3312984129' || /modal/i.test(alt.title);
    category = 'tee';
  }

  if (!passed) allP1Passed = false;
  console.log(`  ${passed ? '✓' : '✗'} "${tc.title}" -> [${category}] ${alt.title} (${alt.id})`);
}

console.log('\n► Probe Set 2: analyzeSalvaCompras Fabric & Category Diagnosis');
const platinum = {
  sellerType: 'mercadolider_platinum',
  hasMedal: true,
  isOfficialStore: false,
  isReputable: true,
  ratingAverage: 4.8,
  sellerDetected: true,
};

// Test 2.1: Calça Social with 100% Poliéster
const pantsRes = analyzeSalvaCompras('Calça Social Masculina Slim', { composicao: '100% Poliéster', raw: {} }, platinum);
const p2_1 = pantsRes.triggered === true &&
  pantsRes.alertaTecido === true &&
  pantsRes.fabricDetected === '100% Sintético sem Elastano' &&
  (pantsRes.curatedAlternative?.id === 'MLB3219847120' || /chino|sarja|alfaiataria/i.test(pantsRes.curatedAlternative?.title || ''));
console.log(`  ${p2_1 ? '✓' : '✗'} Calça Social (100% Poly) -> fabricDetected: "${pantsRes.fabricDetected}", Alt: "${pantsRes.curatedAlternative?.title}"`);

// Test 2.2: Sapato Social with PU
const shoeRes = analyzeSalvaCompras('Sapato Social Masculino Preto', { materiaExterna: 'Material Sintético PU', raw: {} }, platinum);
const p2_2 = shoeRes.triggered === true &&
  shoeRes.alertaTecido === true &&
  (shoeRes.fabricDetected?.includes('PU') || shoeRes.fabricDetected?.includes('Sintético')) &&
  shoeRes.curatedAlternative?.title?.toLowerCase().includes('couro');
console.log(`  ${p2_2 ? '✓' : '✗'} Sapato Social (PU) -> fabricDetected: "${shoeRes.fabricDetected}", Alt: "${shoeRes.curatedAlternative?.title}"`);

// Test 2.3: Camiseta Dry-Fit Corrida
const dryFitCorrida = analyzeSalvaCompras('Camiseta Dry-Fit Corrida Masculina', { composicao: '100% Poliéster', raw: {} }, platinum);
const p2_3 = dryFitCorrida.triggered === false && dryFitCorrida.hasAlert === false;
console.log(`  ${p2_3 ? '✓' : '✗'} Camiseta Dry-Fit Corrida -> triggered: ${dryFitCorrida.triggered} (Reason: ${dryFitCorrida.reason})`);

// Test 2.4: Camiseta Dri-FIT Treino
const driFitTreino = analyzeSalvaCompras('Camiseta Dri-FIT Treino Esportivo', { composicao: '100% Poliéster', raw: {} }, platinum);
const p2_4 = driFitTreino.triggered === false && driFitTreino.hasAlert === false;
console.log(`  ${p2_4 ? '✓' : '✗'} Camiseta Dri-FIT Treino -> triggered: ${driFitTreino.triggered} (Reason: ${driFitTreino.reason})`);

// Test 2.5: Camiseta Dryfit Academia
const dryfitAcademia = analyzeSalvaCompras('Camiseta Dryfit Academia Musculação', { composicao: '100% Poliéster', raw: {} }, platinum);
const p2_5 = dryfitAcademia.triggered === false && dryfitAcademia.hasAlert === false;
console.log(`  ${p2_5 ? '✓' : '✗'} Camiseta Dryfit Academia -> triggered: ${dryfitAcademia.triggered} (Reason: ${dryfitAcademia.reason})`);

// Test 2.6: Camisa Térmica UV50+
const termica = analyzeSalvaCompras('Camisa Térmica Segunda Pele UV50+', { composicao: '100% Poliéster', raw: {} }, platinum);
const p2_6 = termica.triggered === false && termica.hasAlert === false;
console.log(`  ${p2_6 ? '✓' : '✗'} Camisa Térmica UV50+ -> triggered: ${termica.triggered} (Reason: ${termica.reason})`);

// Test 2.7: Camisa Social Manga Longa (100% Poly) -> MUST trigger fabric alert & recommend linen shirt
const shirtSocialPoly = analyzeSalvaCompras('Camisa Social Masculina Manga Longa', { composicao: '100% Poliéster', raw: {} }, platinum);
const p2_7 = shirtSocialPoly.triggered === true &&
  shirtSocialPoly.alertaTecido === true &&
  shirtSocialPoly.curatedAlternative?.id === 'MLB3418529011';
console.log(`  ${p2_7 ? '✓' : '✗'} Camisa Social 100% Poly -> triggered: ${shirtSocialPoly.triggered}, Alt ID: ${shirtSocialPoly.curatedAlternative?.id}`);

// Additional Adversarial Challenge: Sportswear with bad seller
const badSeller = {
  sellerType: 'standard',
  hasMedal: false,
  isOfficialStore: false,
  isReputable: false,
  ratingAverage: 4.1,
  sellerDetected: true,
};
const dryFitBadSeller = analyzeSalvaCompras('Camiseta Dry-Fit Corrida Masculina', { composicao: '100% Poliéster', raw: {} }, badSeller);
const p2_8 = dryFitBadSeller.triggered && dryFitBadSeller.reason === 'alerta_vendedor' && !dryFitBadSeller.alertaTecido;
console.log(`  ${p2_8 ? '✓' : '✗'} Sportswear with Bad Seller -> triggered: ${dryFitBadSeller.triggered}, reason: ${dryFitBadSeller.reason}, alertaTecido: ${dryFitBadSeller.alertaTecido}, alertaVendedor: ${dryFitBadSeller.alertaVendedor}`);

const allP2Passed = p2_1 && p2_2 && p2_3 && p2_4 && p2_5 && p2_6 && p2_7 && p2_8;

console.log('\n======================================================================');
console.log(`SUMMARY: Probe Set 1: ${allP1Passed ? 'ALL PASSED' : 'FAILED'} | Probe Set 2: ${allP2Passed ? 'ALL PASSED' : 'FAILED'}`);
console.log('======================================================================');

if (allP1Passed && allP2Passed) {
  process.exit(0);
} else {
  process.exit(1);
}

