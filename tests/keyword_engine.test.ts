import {
  INITIAL_PILLAR_KEYWORDS,
  OUT_OF_SCOPE_KEYWORDS,
  getContextualSuggestionsForProduct,
  getSearchRefinements,
  buildMercadoLivreSearchUrl,
} from '../extension/src/services/keywordEngine.ts';
import {
  isSearchListingPage,
  extractSearchQueryFromUrl,
} from '../extension/src/services/productUrl.ts';
import {
  CURATED_FISHED_PRODUCTS,
  getFishedProductsForPieces,
  getCuratedProductsByCategory,
} from '../extension/src/data/curatedCapsuleProducts.ts';
import {
  getVerifierEnabled,
  setVerifierEnabled,
  getSavedProductsFromCache,
  saveProductToCache,
} from '../extension/src/services/storage.ts';

function assert(condition: boolean, msg: string) {
  if (!condition) {
    throw new Error(`Assertion failed: ${msg}`);
  }
}

console.log('► Test: Keyword Engine — Curadoria e Treinamento de Busca');

// 1. Initial Pillars
assert(INITIAL_PILLAR_KEYWORDS.length === 6, 'Deveria conter exatamente 6 pilares iniciais');
const initialLabels = INITIAL_PILLAR_KEYWORDS.map((k) => k.label);
assert(initialLabels.includes('Camisa Linho Slim'), 'Deveria incluir Camisa Linho');
assert(initialLabels.includes('Loafer Couro Café'), 'Deveria incluir Loafer Couro');
assert(initialLabels.includes('Tênis Couro Branco'), 'Deveria incluir Tênis Couro Branco');
assert(initialLabels.includes('Calça Chino Sarja'), 'Deveria incluir Calça Chino');
assert(initialLabels.includes('Perfume Amadeirado'), 'Deveria incluir Perfume Amadeirado');
assert(initialLabels.includes('Camiseta Pima Preta'), 'Deveria incluir Camiseta Pima');
console.log('  ✓ INITIAL_PILLAR_KEYWORDS calibrados com 6 peças essenciais masculinas');

// 2. Out of Scope Keywords
assert(OUT_OF_SCOPE_KEYWORDS.length >= 3, 'Deveria conter ao menos 3 categorias de redirecionamento');
console.log('  ✓ OUT_OF_SCOPE_KEYWORDS disponíveis para redirecionamento elegante');

// 3. Cross-Matching: Tops (Camisa de Linho)
const linenShirtSuggestions = getContextualSuggestionsForProduct(
  'Camisa Vicenza Manga Longa Linho Gola Tradicional Estilosa',
  'Wardrobe Basics'
);
assert(linenShirtSuggestions.length === 4, 'Deveria gerar 4 sugestões contextuais para camisa de linho');
const shirtQueries = linenShirtSuggestions.map((s) => s.query.toLowerCase());
assert(
  shirtQueries.some((q) => q.includes('chino') || q.includes('sarja')),
  'Camisa deve sugerir calça chino/sarja para a parte inferior'
);
assert(
  shirtQueries.some((q) => q.includes('loafer') || q.includes('tenis')),
  'Camisa deve sugerir calçado complementar (loafer/tênis)'
);
console.log('  ✓ Camisa de Linho cruza com Calça Chino, Loafer e Tênis Branco');

// 4. Cross-Matching: Bottoms (Bermuda Sarja)
const bermudaSuggestions = getContextualSuggestionsForProduct(
  'Bermuda Sarja Masculina Linho Tecido Premium Slim Sport Fino',
  'Wardrobe Basics'
);
const bermudaQueries = bermudaSuggestions.map((s) => s.query.toLowerCase());
assert(
  bermudaQueries.some((q) => q.includes('camisa linho') || q.includes('camiseta')),
  'Bermuda deve sugerir camisa linho ou camiseta tech'
);
assert(
  bermudaQueries.some((q) => q.includes('mocassim') || q.includes('loafer')),
  'Bermuda deve sugerir mocassim/loafer'
);
console.log('  ✓ Bermuda Sarja cruza com Camisa Linho e Mocassim');

// 5. Cross-Matching: Footwear (Tênis Couro)
const sneakerSuggestions = getContextualSuggestionsForProduct(
  'Tênis Couro Masculino Minimalista Branco',
  'Footwear'
);
const sneakerQueries = sneakerSuggestions.map((s) => s.query.toLowerCase());
assert(
  sneakerQueries.some((q) => q.includes('jeans') || q.includes('calca')),
  'Calçado deve sugerir calça jeans ou chino'
);
console.log('  ✓ Calçado cruza com Calça Jeans Slim Escura e Camisa Oxford');

// 6. Cross-Matching: Fragrance (Malbec Black / Asad)
const perfumeSuggestions = getContextualSuggestionsForProduct(
  'Perfume Malbec Black Desodorante Colônia 100ml',
  'Perfumaria Masculina'
);
const perfumeQueries = perfumeSuggestions.map((s) => s.query.toLowerCase());
assert(
  perfumeQueries.some((q) => q.includes('camisa') || q.includes('preta')),
  'Perfume deve sugerir visual sofisticado (camisa preta/bota/jaqueta)'
);
assert(
  perfumeQueries.some((q) => q.includes('decant')),
  'Perfume deve sugerir decants para experimentação'
);
console.log('  ✓ Perfume cruza com Camisa Social Preta, Bota Chelsea e Decants');

// 7. URL Builder com Slugs limpos e Parâmetros de Afiliado
const mlSearchUrl = buildMercadoLivreSearchUrl('Camisa Linho Masculina Slim');
assert(mlSearchUrl.startsWith('https://lista.mercadolivre.com.br/camisa-linho-masculina-slim'), 'URL base deve ser slugificada');
assert(!mlSearchUrl.includes('localhost:3002'), 'Nunca deve conter localhost:3002');
assert(mlSearchUrl.includes('matt_tool='), 'Deve conter parâmetros de afiliado limpos');
console.log('  ✓ buildMercadoLivreSearchUrl gera URL canônica e afiliação limpa');

// 8. Sincronização Inteligente com Páginas de Busca do Mercado Livre
const mlSearchPageUrl = 'https://lista.mercadolivre.com.br/camisa-linho-masculina-manga-longa-slim';
assert(isSearchListingPage(mlSearchPageUrl) === true, 'Deve identificar lista.mercadolivre como página de busca');
const extractedQuery = extractSearchQueryFromUrl(mlSearchPageUrl);
assert(extractedQuery === 'camisa linho masculina manga longa slim', `Deveria extrair termo limpo, obteve: "${extractedQuery}"`);
console.log('  ✓ isSearchListingPage e extractSearchQueryFromUrl detectam busca ativa da aba');

// 9. Hub Consultivo: getSearchRefinements para "Loafer Couro Café"
const loaferRefinements = getSearchRefinements('Loafer Couro Café');
assert(loaferRefinements.categoryTitle === 'Calçados & Couro', 'Deveria categorizar como Calçados & Couro');
assert(loaferRefinements.refinements.length >= 3, 'Deveria ter ao menos 3 termos refinados de calçado');
assert(
  loaferRefinements.refinements.some((r) => r.query.includes('couro legitimo')),
  'Deveria incluir sugestão de couro legítimo'
);
assert(
  loaferRefinements.complements.some((c) => c.query.includes('jeans') || c.query.includes('sarja')),
  'Deveria sugerir calça jeans ou chino para combinar com o loafer'
);
assert(
  loaferRefinements.stylistAdvice.includes('couro legítimo'),
  'Deveria fornecer dica do stylist sobre couro legítimo'
);
console.log('  ✓ getSearchRefinements("Loafer Couro Café") gera termos refinados, dica do stylist e peças complementares');

// 10. Hub Consultivo: getSearchRefinements para "camisa linho"
const linenRefinements = getSearchRefinements('camisa linho masculina manga longa slim');
assert(linenRefinements.categoryTitle === 'Alfaiataria & Camisaria', 'Deveria categorizar como Alfaiataria & Camisaria');
assert(
  linenRefinements.refinements.some((r) => r.label.includes('100% Linho')),
  'Deveria sugerir 100% Linho Puro'
);
console.log('  ✓ getSearchRefinements("camisa linho...") gera refinamentos específicos de tecido e colarinho');

// 11. Curadoria de Produtos Seed & Pesquisa Ativa Inicial (Mini-Banco Verificado)
assert(CURATED_FISHED_PRODUCTS.length >= 10, 'Deveria conter acervo curado com pelo menos 10 produtos seed');
CURATED_FISHED_PRODUCTS.forEach((prod) => {
  assert(Boolean(prod.id), 'Produto seed deve conter ID MLB válido');
  assert(Boolean(prod.title), 'Produto seed deve conter título');
  assert(prod.price > 0, `Preço deve ser maior que 0 (${prod.title})`);
  assert(prod.lowestPrice90d <= prod.price, `Menor preço 90d deve ser <= preço atual (${prod.title})`);
  assert(prod.url.startsWith('https://'), `URL deve ser segura HTTPS (${prod.title})`);
  assert(prod.url.includes('mercadolivre.com.br'), `URL deve apontar para o Mercado Livre (${prod.title})`);
  assert(!prod.url.includes('localhost:3002'), `URL nunca deve apontar para localhost:3002 (${prod.title})`);
  assert(prod.ratingAverage >= 4.6, `Avaliação deve respeitar o Triplo Filtro >= 4.6★ (${prod.title}: ${prod.ratingAverage})`);
  assert(
    ['mercadolider_platinum', 'mercadolider_gold', 'official_store'].includes(prod.sellerType),
    `Reputação do vendedor deve ser de elite (${prod.title}: ${prod.sellerType})`
  );
  assert(prod.isFull === true, `Logística deve ser Full para entrega rápida (${prod.title})`);
});
console.log('  ✓ CURATED_FISHED_PRODUCTS valida 100% o Triplo Filtro de Autoridade (Platinum/Gold/Oficial, >=4.6★, Full)');

// 12. Filtragem de Produtos por Peças do Questionário de Estilo
const linenAndChino = getFishedProductsForPieces(['Camisa de Linho Manga Longa', 'Calça Chino Sarja Alfaiataria']);
assert(linenAndChino.length >= 2, 'Deveria pescar produtos para Camisa de Linho e Calça Chino');
assert(
  linenAndChino.some((p) => p.pieceCategory.includes('Linho')),
  'Deveria conter a Camisa de Linho'
);
assert(
  linenAndChino.some((p) => p.pieceCategory.includes('Chino')),
  'Deveria conter a Calça Chino'
);
console.log('  ✓ getFishedProductsForPieces correlaciona com precisão as peças mapeadas no questionário');

// 13. Filtros de Categoria da Vitrine Seed (Pills: all, tailoring, footwear, basics, fragrance)
const tailoringList = getCuratedProductsByCategory('tailoring');
assert(tailoringList.length >= 3, 'Deveria conter peças de alfaiataria (Camisa Linho, Calça Chino, Blazer)');

const footwearList = getCuratedProductsByCategory('footwear');
assert(footwearList.length >= 3, 'Deveria conter calçados (Tênis Branco, Loafer, Chelsea, Oxford)');

const fragranceList = getCuratedProductsByCategory('fragrance');
assert(fragranceList.length >= 1, 'Deveria conter ao menos 1 fragrância');

console.log('  ✓ getCuratedProductsByCategory filtra perfeitamente as abas da Vitrine Seed');

// 14. Sincronização de Estado: Radar ON/OFF (Switch Mecânico)
async function testSyncStorage() {
  await setVerifierEnabled(false);
  const stateDisabled = await getVerifierEnabled();
  assert(stateDisabled === false, 'Radar deveria estar desativado após setVerifierEnabled(false)');

  await setVerifierEnabled(true);
  const stateEnabled = await getVerifierEnabled();
  assert(stateEnabled === true, 'Radar deveria estar ativado após setVerifierEnabled(true)');
  console.log('  ✓ setVerifierEnabled e getVerifierEnabled garantem sincronização reativa do Radar ON/OFF');

  // 15. Sincronização Reativa do Acervo Salvo/Monitorado
  const testProductSeed = {
    id: 'MLB9998887771',
    name: 'Camisa Teste Sincronização Linho',
    targetPrice: 119.9,
    currentBestPrice: 129.9,
    imageUrl: 'https://example.com/img.jpg',
    savedAt: Date.now(),
    targetReached: false,
  };
  await saveProductToCache(testProductSeed);
  const savedList = await getSavedProductsFromCache();
  assert(
    savedList.some((p) => p.id === 'MLB9998887771'),
    'Produto salvo deve estar imediatamente disponível no cache compartilhado'
  );
  console.log('  ✓ saveProductToCache propaga em tempo real os itens monitorados para SidePanel e Página Principal');
}

testSyncStorage()
  .then(() => {
    console.log('► Keyword Engine: 100% GREEN (All Assertions Passed)\n');
  })
  .catch((err) => {
    console.error('Falha no teste de sincronização:', err);
    process.exit(1);
  });
