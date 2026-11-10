/**
 * Keyword Engine — Inteligência Curatorial de Palavras-Chave para o Mercado Livre
 *
 * Responsável por:
 * 1. Treinar e calibrar termos de busca de alta conversão no nicho masculino (Alfaiataria, Calçados, Perfumes, Básicos).
 * 2. Gerar sugestões contextuais inteligentes para combinar com o produto que o usuário está visualizando.
 * 3. Gerar chips de busca rápida para a tela inicial e para redirecionamento quando a página estiver fora de escopo.
 * 4. Montar URLs limpas de busca no Mercado Livre com parâmetros de afiliação.
 */

import { decorateAffiliateUrl } from './affiliates.ts';

export interface KeywordSuggestion {
  id: string;
  label: string;
  query: string;
  pillar: 'wardrobe_basics' | 'footwear' | 'fragrance' | 'grooming' | 'accessories';
  categoryLabel: string;
  hint?: string;
}

/**
 * 5 Pilares Essenciais para a Tela Inicial (Chips Rápidos de Descoberta)
 */
export const INITIAL_PILLAR_KEYWORDS: KeywordSuggestion[] = [
  {
    id: 'init-linho',
    label: 'Camisa Linho Slim',
    query: 'camisa linho masculina manga longa slim',
    pillar: 'wardrobe_basics',
    categoryLabel: 'Alfaiataria',
    hint: 'Elegância fresca para trabalho e lazer',
  },
  {
    id: 'init-loafer',
    label: 'Loafer Couro Café',
    query: 'sapato loafer masculino couro legítimo cafe',
    pillar: 'footwear',
    categoryLabel: 'Calçados',
    hint: 'Versátil com jeans escuro ou calça de sarja',
  },
  {
    id: 'init-tenis',
    label: 'Tênis Couro Branco',
    query: 'tenis couro branco masculino casual minimalista',
    pillar: 'footwear',
    categoryLabel: 'Calçados',
    hint: 'O clássico curinga que combina com tudo',
  },
  {
    id: 'init-calca-chino',
    label: 'Calça Chino Sarja',
    query: 'calca sarja masculina slim alfaiataria chino',
    pillar: 'wardrobe_basics',
    categoryLabel: 'Alfaiataria',
    hint: 'Substituto moderno e polido para o jeans',
  },
  {
    id: 'init-perfume-ambar',
    label: 'Perfume Amadeirado',
    query: 'perfume masculino amadeirado especiado eau de parfum',
    pillar: 'fragrance',
    categoryLabel: 'Perfumaria',
    hint: 'Assinatura marcante de alta fixação',
  },
  {
    id: 'init-camiseta-pima',
    label: 'Camiseta Pima Preta',
    query: 'camiseta preta algodao pima gola redonda masculina',
    pillar: 'wardrobe_basics',
    categoryLabel: 'Básicos',
    hint: 'Tecido nobre com caimento estruturado',
  },
];

/**
 * Sugestões Curadas para quando o usuário cair em páginas Fora de Escopo (ex: Hardware, Cozinha)
 */
export const OUT_OF_SCOPE_KEYWORDS: KeywordSuggestion[] = [
  {
    id: 'oos-camisa',
    label: 'Camisas de Linho & Oxford',
    query: 'camisa linho manga longa masculina',
    pillar: 'wardrobe_basics',
    categoryLabel: 'Alfaiataria',
  },
  {
    id: 'oos-tenis',
    label: 'Tênis de Couro Minimalista',
    query: 'tenis couro branco masculino sola reta',
    pillar: 'footwear',
    categoryLabel: 'Calçados',
  },
  {
    id: 'oos-calca',
    label: 'Calças Alfaiataria & Chino',
    query: 'calca sarja alfaiataria masculina slim',
    pillar: 'wardrobe_basics',
    categoryLabel: 'Alfaiataria',
  },
  {
    id: 'oos-perfume',
    label: 'Perfumaria de Assinatura',
    query: 'perfume amadeirado masculino club de nuit ou malbec',
    pillar: 'fragrance',
    categoryLabel: 'Perfumaria',
  },
];

/**
 * Matriz de Cruzamento Inteligente:
 * Analisa o título e categoria do produto ativo e infere o que o homem precisa
 * pesquisar no Mercado Livre para montar o visual completo (cross-matching sartorial).
 */
export function getContextualSuggestionsForProduct(
  productTitle?: string,
  categoryName?: string
): KeywordSuggestion[] {
  const text = `${productTitle || ''} ${categoryName || ''}`.toLowerCase();

  // 1. Caso o item ativo seja Camisa, Camiseta ou Top de Linho/Algodão
  if (/(camisa|camiseta|polo|linho|oxford|sarja|blazer|sueter|suéter|jaqueta)/i.test(text)) {
    // Se for bermuda ou calça, trata como parte de baixo
    if (!/(cal[cç]a|bermuda|shorts)/i.test(text)) {
      return [
        {
          id: 'ctx-calca-chino',
          label: 'Calça Chino Alfaiataria',
          query: 'calca sarja masculina slim chino alfaiataria',
          pillar: 'wardrobe_basics',
          categoryLabel: 'Para Combinar Embaixo',
          hint: 'Equilibra o caimento da camisa com silhueta alinhada',
        },
        {
          id: 'ctx-loafer-couro',
          label: 'Sapato Loafer ou Derby',
          query: 'sapato loafer couro legitimo masculino marrom',
          pillar: 'footwear',
          categoryLabel: 'Calçado Sugerido',
          hint: 'Toque sartorial refinado sem parecer formal demais',
        },
        {
          id: 'ctx-tenis-branco',
          label: 'Tênis Couro Branco',
          query: 'tenis couro branco masculino minimalista sola caixa',
          pillar: 'footwear',
          categoryLabel: 'Opção Casual',
          hint: 'Proposta smart-casual contemporânea e confortável',
        },
        {
          id: 'ctx-perfume-fresco',
          label: 'Perfume Cítrico / Amadeirado',
          query: 'perfume masculino amadeirado fresco versatil',
          pillar: 'fragrance',
          categoryLabel: 'Assinatura Olfativa',
          hint: 'Fragrância leve para complementar o frescor da peça',
        },
      ];
    }
  }

  // 2. Caso o item ativo seja Calça ou Bermuda (Bermuda Sarja, Calça Jeans, etc.)
  if (/(cal[cç]a|bermuda|jeans|sarja|chino|alfaiataria)/i.test(text)) {
    return [
      {
        id: 'ctx-camisa-linho',
        label: 'Camisa Linho Manga Longa',
        query: 'camisa linho masculina manga longa slim branca',
        pillar: 'wardrobe_basics',
        categoryLabel: 'Para Combinar em Cima',
        hint: 'Clássico com mangas dobradas para postura impecável',
      },
      {
        id: 'ctx-camiseta-modal',
        label: 'Camiseta Tech Modal Preta',
        query: 'camiseta tech modal preta gola redonda masculina',
        pillar: 'wardrobe_basics',
        categoryLabel: 'Básico Premium',
        hint: 'Alta respirabilidade e caimento rente ao corpo',
      },
      {
        id: 'ctx-loafer-cafe',
        label: 'Mocassim / Loafer Café',
        query: 'mocassim couro legitimo masculino cafe dockside',
        pillar: 'footwear',
        categoryLabel: 'Calçado',
        hint: 'Excelente para usar sem meias aparentes',
      },
      {
        id: 'ctx-cinto-couro',
        label: 'Cinto Couro Fivela Prata',
        query: 'cinto masculino couro legitimo fivela quadrada marrom',
        pillar: 'accessories',
        categoryLabel: 'Acessório',
        hint: 'Alinha com o tom do sapato para coesão visual',
      },
    ];
  }

  // 3. Caso o item ativo seja Calçado (Tênis, Sapato, Bota, Loafer)
  if (/(sapato|t[eê]nis|loafer|derby|mocassim|bota|chelsea|sapat[eê]nis)/i.test(text)) {
    return [
      {
        id: 'ctx-calca-jeans-escura',
        label: 'Calça Jeans Slim Escura',
        query: 'calca jeans masculina slim lavagem escura sem puidos',
        pillar: 'wardrobe_basics',
        categoryLabel: 'Calça Curinga',
        hint: 'Destaca o calçado e alonga a percepção de altura',
      },
      {
        id: 'ctx-camisa-oxford',
        label: 'Camisa Oxford Branca ou Azul',
        query: 'camisa oxford masculina slim gola americana',
        pillar: 'wardrobe_basics',
        categoryLabel: 'Camisa Estruturada',
        hint: 'Estrutura o tronco e transmite autoridade',
      },
      {
        id: 'ctx-meias-invisiveis',
        label: 'Meias Invisíveis Algodão',
        query: 'kit meia invisivel masculina algodao silicone antiderrapante',
        pillar: 'accessories',
        categoryLabel: 'Conforto',
        hint: 'Mantém a linha do tornozelo limpa e sem atrito',
      },
      {
        id: 'ctx-perfume-versatil',
        label: 'Perfume Aromático Fougère',
        query: 'perfume masculino fougere aromatico dia a dia',
        pillar: 'fragrance',
        categoryLabel: 'Fragrância',
        hint: 'Fixação diurna que projeta elegância limpa',
      },
    ];
  }

  // 4. Caso o item ativo seja Perfume ou Cosmético (Malbec, Asad, Amadeirado, etc.)
  if (/(perfume|col[oô]nia|eau de|fragrance|parfum|malbec|asad|empire|sauvage)/i.test(text)) {
    return [
      {
        id: 'ctx-camisa-preta',
        label: 'Camisa Social Preta Slim',
        query: 'camisa social masculina preta manga longa slim fit',
        pillar: 'wardrobe_basics',
        categoryLabel: 'Visual Noturno',
        hint: 'Harmoniza com fragrâncias amadeiradas e encorpadas',
      },
      {
        id: 'ctx-bota-chelsea',
        label: 'Bota Chelsea Couro Café',
        query: 'bota chelsea couro masculino cafe bico redondo',
        pillar: 'footwear',
        categoryLabel: 'Presença Visual',
        hint: 'Impacto estético de alta postura para saídas noturnas',
      },
      {
        id: 'ctx-jaqueta-couro',
        label: 'Jaqueta Suede ou Couro',
        query: 'jaqueta masculina couro ou suede slim marrom escura',
        pillar: 'wardrobe_basics',
        categoryLabel: 'Camada de Destaque',
        hint: 'Textura nobre que fixa e projeta o perfume',
      },
      {
        id: 'ctx-perfume-decant',
        label: 'Decants de Nicho no ML',
        query: 'decant perfume masculino importado 5ml 10ml original',
        pillar: 'fragrance',
        categoryLabel: 'Experimentação',
        hint: 'Teste fragrâncias caras gastando menos antes de comprar o frasco',
      },
    ];
  }

  // 5. Fallback para itens gerais da moda masculina
  return INITIAL_PILLAR_KEYWORDS.slice(0, 4);
}

/**
 * Constrói URL direta de busca no Mercado Livre com parâmetros de afiliado e ordenação limpa
 */
export function buildMercadoLivreSearchUrl(query: string): string {
  const clean = query.trim();
  if (!clean) return 'https://www.mercadolivre.com.br';

  const slug = clean
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\w\s-]/g, '')
    .replace(/\s+/g, '-');

  const rawUrl = `https://lista.mercadolivre.com.br/${encodeURIComponent(slug)}`;
  return decorateAffiliateUrl(rawUrl);
}

export interface SearchRefinementResult {
  query: string;
  categoryTitle: string;
  stylistAdvice: string;
  refinements: KeywordSuggestion[];
  complements: KeywordSuggestion[];
}

/**
 * Motor de Refinamento de Termos:
 * Converte qualquer pesquisa bruta ou termo da aba ativa em um conjunto de palavras-chave
 * altamente qualificadas para o Mercado Livre + peças complementares para o homem pesquisar a seguir.
 */
export function getSearchRefinements(rawQuery?: string): SearchRefinementResult {
  const query = (rawQuery || '').trim();
  const text = query.toLowerCase();

  // 1. Calçados (Loafers, Mocassins, Sapatos, Tênis, Botas)
  if (/(loafer|sapato|mocassim|t[eê]nis|derby|bota|chelsea|sapat[eê]nis|cal[cç]ado)/i.test(text)) {
    return {
      query,
      categoryTitle: 'Calçados & Couro',
      stylistAdvice:
        "No Mercado Livre, adicione sempre 'couro legítimo' e 'sola costurada' para filtrar sapatos sintéticos de PU que descascam rapidamente.",
      refinements: [
        {
          id: 'ref-loafer-cafe',
          label: 'Loafer Couro Legítimo Café',
          query: 'sapato loafer masculino couro legitimo cafe',
          pillar: 'footwear',
          categoryLabel: 'Couro Premium',
          hint: 'Acabamento fosco nobre para usar com ou sem meias aparentes',
        },
        {
          id: 'ref-loafer-costurado',
          label: 'Loafer Sola Blaqueada / Costurada',
          query: 'loafer masculino couro sola blaqueada costurada',
          pillar: 'footwear',
          categoryLabel: 'Durabilidade',
          hint: 'Construção clássica com sola costurada que não descola',
        },
        {
          id: 'ref-penny-loafer',
          label: 'Penny Loafer Masculino Café',
          query: 'penny loafer masculino couro legítimo marrom',
          pillar: 'footwear',
          categoryLabel: 'Atemporal',
          hint: 'Corte tradicional que transita perfeitamente entre jeans e alfaiataria',
        },
        {
          id: 'ref-tenis-branco',
          label: 'Tênis Couro Branco Minimalista',
          query: 'tenis couro branco masculino sola reta casual',
          pillar: 'footwear',
          categoryLabel: 'Casual Limpo',
          hint: 'Sola reta monobloco sem logos exagerados',
        },
      ],
      complements: [
        {
          id: 'comp-jeans-escuro',
          label: 'Calça Jeans Slim Escura',
          query: 'calca jeans masculina slim escura sem puidos',
          pillar: 'wardrobe_basics',
          categoryLabel: 'Para Combinar',
          hint: 'Lavagem escura clássica que destaca o calçado de couro',
        },
        {
          id: 'comp-calca-chino',
          label: 'Calça Chino Sarja Alfaiataria',
          query: 'calca sarja masculina slim alfaiataria chino',
          pillar: 'wardrobe_basics',
          categoryLabel: 'Para Combinar',
          hint: 'Substituto elegante e polido para o jeans tradicional',
        },
        {
          id: 'comp-meias-invisiveis',
          label: 'Meias Invisíveis com Silicone',
          query: 'kit meia invisivel masculina algodao antiderrapante',
          pillar: 'accessories',
          categoryLabel: 'Conforto',
          hint: 'Mantém a linha do tornozelo limpa e protege o couro interno',
        },
      ],
    };
  }

  // 2. Camisas de Linho / Oxford / Alfaiataria
  if (/(camisa|linho|oxford|gola padre|blazer|camisa social)/i.test(text)) {
    return {
      query,
      categoryTitle: 'Alfaiataria & Camisaria',
      stylistAdvice:
        "Ao buscar camisas, use termos como '100% linho puro' ou 'algodão pima'. Evite composições com mais de 30% poliéster para garantir conforto térmico.",
      refinements: [
        {
          id: 'ref-linho-puro',
          label: 'Camisa 100% Linho Puro Manga Longa',
          query: 'camisa 100 linho puro masculina manga longa',
          pillar: 'wardrobe_basics',
          categoryLabel: 'Fibra Natural',
          hint: 'Toque rústico sofisticado e alta respirabilidade para dias quentes',
        },
        {
          id: 'ref-linho-padre',
          label: 'Camisa Linho Gola Padre Slim',
          query: 'camisa linho masculina gola padre slim fit',
          pillar: 'wardrobe_basics',
          categoryLabel: 'Design Moderno',
          hint: 'Colarinho mandarim sem abas para um visual relaxado e elegante',
        },
        {
          id: 'ref-linho-algodao',
          label: 'Camisa Linho com Algodão Slim',
          query: 'camisa linho e algodao masculina manga longa',
          pillar: 'wardrobe_basics',
          categoryLabel: 'Praticidade',
          hint: 'Mistura nobre que preserva o frescor do linho amassando bem menos',
        },
        {
          id: 'ref-camisa-oxford',
          label: 'Camisa Oxford Masculina Slim',
          query: 'camisa oxford masculina manga longa slim fit',
          pillar: 'wardrobe_basics',
          categoryLabel: 'Estruturada',
          hint: 'Gola americana abotoada e tecido encorpado para trabalho',
        },
      ],
      complements: [
        {
          id: 'comp-chino-bege',
          label: 'Calça Chino Sarja Bege / Khaki',
          query: 'calca sarja masculina slim chino bege alfaiataria',
          pillar: 'wardrobe_basics',
          categoryLabel: 'Para Combinar',
          hint: 'Equilíbrio tonal ideal com camisas de linho claras',
        },
        {
          id: 'comp-loafer-cafe',
          label: 'Sapato Loafer Couro Café',
          query: 'sapato loafer couro legitimo masculino cafe',
          pillar: 'footwear',
          categoryLabel: 'Calçado Sugerido',
          hint: 'Sartorial leve que eleva a postura instantaneamente',
        },
        {
          id: 'comp-tenis-branco',
          label: 'Tênis Couro Branco Minimalista',
          query: 'tenis couro branco masculino casual minimalista',
          pillar: 'footwear',
          categoryLabel: 'Casual Alinhado',
          hint: 'Combinação contemporânea smart casual',
        },
      ],
    };
  }

  // 3. Calças, Bermudas e Jeans
  if (/(cal[cç]a|bermuda|jeans|sarja|chino|shorts)/i.test(text)) {
    return {
      query,
      categoryTitle: 'Calças & Bermudas de Alta Performance',
      stylistAdvice:
        "Priorize 'sarja com 2% elastano' para mobilidade e corte slim reto. Em bermudas, busque modelos acima do joelho para alongar a silhueta.",
      refinements: [
        {
          id: 'ref-chino-sarja',
          label: 'Calça Chino Sarja Alfaiataria Slim',
          query: 'calca sarja masculina slim alfaiataria chino',
          pillar: 'wardrobe_basics',
          categoryLabel: 'Versatilidade',
          hint: 'Bolsos faca e caimento sob medida para trabalho e jantar',
        },
        {
          id: 'ref-jeans-escuro',
          label: 'Calça Jeans Slim Escura sem Puídos',
          query: 'calca jeans masculina slim lavagem escura sem puidos',
          pillar: 'wardrobe_basics',
          categoryLabel: 'Clássico Limpo',
          hint: 'Sem puídos, rasgos ou desgastes falsos para manter a elegância',
        },
        {
          id: 'ref-bermuda-linho',
          label: 'Bermuda Sarja Masculina com Linho',
          query: 'bermuda sarja linho masculina slim sport fino',
          pillar: 'wardrobe_basics',
          categoryLabel: 'Verão Alinhado',
          hint: 'Comprimento 2 dedos acima do joelho para proporções limpas',
        },
      ],
      complements: [
        {
          id: 'comp-camisa-linho',
          label: 'Camisa Linho Manga Longa Slim',
          query: 'camisa linho masculina manga longa slim branca',
          pillar: 'wardrobe_basics',
          categoryLabel: 'Para Combinar',
          hint: 'Dobre as mangas até o antebraço para postura confiante',
        },
        {
          id: 'comp-camiseta-tech',
          label: 'Camiseta Preta Modal Premium',
          query: 'camiseta tech modal preta gola redonda masculina',
          pillar: 'wardrobe_basics',
          categoryLabel: 'Básico Nobre',
          hint: 'Tecido fluido que não amassa e valoriza o peitoral',
        },
        {
          id: 'comp-cinto-couro',
          label: 'Cinto Couro Legítimo Fivela Quadrada',
          query: 'cinto masculino couro legitimo fivela quadrada marrom',
          pillar: 'accessories',
          categoryLabel: 'Acessório',
          hint: 'Alinhe a tonalidade do couro com o sapato',
        },
      ],
    };
  }

  // 4. Perfumes & Fragrâncias
  if (/(perfume|col[oô]nia|fragr[aâ]ncia|parfum|malbec|asad|eau de)/i.test(text)) {
    return {
      query,
      categoryTitle: 'Perfumaria de Assinatura',
      stylistAdvice:
        "No Mercado Livre, busque 'Eau de Parfum' (EDP) para maior concentração aromática, ou compre 'Decants' para testar a evolução das notas na sua pele antes de investir.",
      refinements: [
        {
          id: 'ref-perfume-ambar',
          label: 'Perfume Masculino Amadeirado EDP',
          query: 'perfume masculino amadeirado especiado eau de parfum',
          pillar: 'fragrance',
          categoryLabel: 'Fixação 8h+',
          hint: 'Notas amadeiradas e âmbar para presença marcante',
        },
        {
          id: 'ref-perfume-decant',
          label: 'Decants de Perfumes de Nicho 5ml / 10ml',
          query: 'decant perfume masculino importado 5ml 10ml original',
          pillar: 'fragrance',
          categoryLabel: 'Custo-Benefício',
          hint: 'Frascos fracionados autênticos para testar fragrâncias de luxo',
        },
        {
          id: 'ref-perfume-fresco',
          label: 'Perfume Cítrico Aromático Versátil',
          query: 'perfume masculino fougere aromatico dia a dia',
          pillar: 'fragrance',
          categoryLabel: 'Diurno & Escritório',
          hint: 'Frescor revigorante que projeta limpeza e sofisticação',
        },
      ],
      complements: [
        {
          id: 'comp-camisa-preta',
          label: 'Camisa Social Masculina Preta Slim',
          query: 'camisa social masculina preta slim fit manga longa',
          pillar: 'wardrobe_basics',
          categoryLabel: 'Presença Noturna',
          hint: 'Harmoniza com perfumes quentes e amadeirados',
        },
        {
          id: 'comp-jaqueta-suede',
          label: 'Jaqueta Masculina Suede Marrom Café',
          query: 'jaqueta masculina suede slim marrom escura',
          pillar: 'wardrobe_basics',
          categoryLabel: 'Camada de Destaque',
          hint: 'Fragrâncias amadeiradas aderem com excelência à camurça e couro',
        },
      ],
    };
  }

  // 5. Camisetas & Básicos
  if (/(camiseta|t-shirt|pima|modal|b[aá]sico)/i.test(text)) {
    return {
      query,
      categoryTitle: 'Básicos Estruturados & Malharia',
      stylistAdvice:
        "Adicione 'Algodão Pima Peruano' ou 'Modal' na pesquisa. Camisetas de algodão comum desbotam e deformam a gola na primeira lavagem.",
      refinements: [
        {
          id: 'ref-camiseta-pima',
          label: 'Camiseta Algodão Pima Peruano Gola Redonda',
          query: 'camiseta preta algodao pima gola redonda masculina',
          pillar: 'wardrobe_basics',
          categoryLabel: 'Toque Sedoso',
          hint: 'Fibra extra-longa que não desbota nem forma bolinhas',
        },
        {
          id: 'ref-camiseta-modal',
          label: 'Camiseta Tech Modal Preta Masculina',
          query: 'camiseta tech modal preta gola redonda masculina',
          pillar: 'wardrobe_basics',
          categoryLabel: 'Tecnológica',
          hint: 'Regulação térmica, alta elasticidade e nunca precisa passar',
        },
        {
          id: 'ref-camiseta-pesada',
          label: 'Camiseta Heavyweight Algodão Pesado',
          query: 'camiseta masculina gola redonda encorpada algodao pesado',
          pillar: 'wardrobe_basics',
          categoryLabel: 'Estruturada',
          hint: 'Gramatura 220g+ que desenha os ombros sem marcar o abdômen',
        },
      ],
      complements: [
        {
          id: 'comp-jeans-escuro-basic',
          label: 'Calça Jeans Slim Escura',
          query: 'calca jeans masculina slim lavagem escura sem puidos',
          pillar: 'wardrobe_basics',
          categoryLabel: 'Para Combinar',
          hint: 'Cria a base neutra mais sólida do guarda-roupa cápsula',
        },
        {
          id: 'comp-tenis-branco-basic',
          label: 'Tênis Couro Branco Minimalista',
          query: 'tenis couro branco masculino casual minimalista',
          pillar: 'footwear',
          categoryLabel: 'Calçado',
          hint: 'O tênis curinga que funciona de domingo a domingo',
        },
      ],
    };
  }

  // 6. Curadoria Geral / Fallback Inteligente baseado nos 5 Pilares
  return {
    query,
    categoryTitle: 'Pilares Essenciais do Estilo Masculino',
    stylistAdvice:
      'Pesquise sempre especificando a matéria-prima (linho, couro legítimo, algodão pima) para encontrar os anúncios de alta durabilidade com o melhor custo-benefício.',
    refinements: INITIAL_PILLAR_KEYWORDS,
    complements: [
      {
        id: 'comp-kit-meias',
        label: 'Meias Invisíveis Algodão',
        query: 'kit meia invisivel masculina algodao silicone antiderrapante',
        pillar: 'accessories',
        categoryLabel: 'Essencial Oculto',
        hint: 'Elimina o atrito do sapato sem quebrar a linha da perna',
      },
      {
        id: 'comp-cinto-marrom',
        label: 'Cinto Couro Café Fivela Quadrada',
        query: 'cinto masculino couro legitimo fivela quadrada marrom',
        pillar: 'accessories',
        categoryLabel: 'Alinhamento',
        hint: 'Garante coesão visual e sofisticação imediata',
      },
    ],
  };
}

/**
 * Atualiza a aba ativa do navegador para a URL de busca especificada,
 * evitando abrir múltiplas abas desnecessárias no Chrome.
 */
export async function navigateActiveTabToSearch(query: string): Promise<boolean> {
  const targetUrl = buildMercadoLivreSearchUrl(query);
  if (typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.update) {
    try {
      let tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tabs || tabs.length === 0) {
        tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
      }
      if (tabs && tabs[0]?.id) {
        await chrome.tabs.update(tabs[0].id, { url: targetUrl });
        return true;
      }
    } catch (e) {
      console.warn('[navigateActiveTabToSearch] Falha ao atualizar aba ativa:', e);
    }
  }

  // Fallback para ambientes sem chrome.tabs ativo
  if (typeof window !== 'undefined') {
    window.open(targetUrl, '_blank');
    return true;
  }

  return false;
}
