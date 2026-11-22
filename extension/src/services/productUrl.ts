/**
 * Utilitários puros e isentos de efeitos colaterais para normalização de URL,
 * extração de identificadores (MLB / MLBU / ASIN), validação de PDP, escopo curatorial e parsing de preços.
 *
 * Mantido separado do content-script para que Popup/SidePanel e Background importem sem acoplar
 * MutationObserver ou listeners de página dentro de chrome-extension://index.html.
 */

import type { ActiveProductContext } from './storage.ts';

const SUPPORTED_STORE_DOMAINS = [
  'mercadolivre.com.br',
  'amazon.com.br',
  'oboticario.com.br',
  'natura.com.br',
  'belezanaweb.com.br',
  'lojasrenner.com.br',
  'cea.com.br',
  'hering.com.br',
  'dafiti.com.br',
  'netshoes.com.br',
  'democrata.com.br',
  'ferracini.com.br',
];

export function isSupportedStoreUrl(url?: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    return SUPPORTED_STORE_DOMAINS.some((d) => host === d || host.endsWith(`.${d}`));
  } catch {
    return false;
  }
}

export function getStoreNameFromUrl(url?: string): string {
  if (!url) return 'Loja Parceira';
  try {
    const host = new URL(url).hostname.toLowerCase();
    if (host.includes('mercadolivre')) return 'Mercado Livre';
    if (host.includes('amazon')) return 'Amazon Brasil';
    if (host.includes('boticario')) return 'O Boticário';
    if (host.includes('natura')) return 'Natura';
    if (host.includes('belezanaweb')) return 'Beleza na Web';
    if (host.includes('lojasrenner')) return 'Lojas Renner';
    if (host.includes('cea.com')) return 'C&A';
    if (host.includes('hering')) return 'Hering';
    if (host.includes('dafiti')) return 'Dafiti';
    if (host.includes('netshoes')) return 'Netshoes';
    if (host.includes('democrata')) return 'Democrata';
    if (host.includes('ferracini')) return 'Ferracini';
    return host.replace(/^www\./, '');
  } catch {
    return 'Loja Parceira';
  }
}

/**
 * Normaliza URLs removendo parâmetros de rastreamento (UTM, gclid, matt_tool, etc.) e hash (#polycard_client)
 */
export function normalizeUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    const trackingParams = [
      'utm_source',
      'utm_medium',
      'utm_campaign',
      'utm_term',
      'utm_content',
      'gclid',
      'fbclid',
      'ref',
      'affiliate_id',
      'tag',
      'matt_tool',
      'matt_word',
      'matt_campaign',
    ];
    trackingParams.forEach((param) => parsed.searchParams.delete(param));
    const cleanSearch = parsed.searchParams.toString();
    return `${parsed.origin}${parsed.pathname}${cleanSearch ? `?${cleanSearch}` : ''}`;
  } catch {
    return rawUrl;
  }
}

/**
 * Converte strings de preço em formato brasileiro (ex: "R$ 1.250,50", "224,91", "224.91", "-50")
 * para número float de ponto flutuante em JavaScript, preservando centavos, separadores de milhar e sinal negativo.
 */
export function parseBrazilianPrice(val: string | number | undefined | null): number {
  if (val === undefined || val === null) return 0;
  if (typeof val === 'number') return isNaN(val) ? 0 : val;
  const str = val.toString().trim();
  if (!str) return 0;
  const isNegative = str.startsWith('-') || str.includes(' -');

  // Isola o primeiro bloco contíguo de valor numérico para evitar concatenar "399,00" e "249,90"
  // em banners como "De R$ 399,00 por R$ 249,90"
  const tokenMatch = str.match(/[-]?\d+(?:[.,]\d+)*/);
  const token = tokenMatch ? tokenMatch[0] : str;
  const cleaned = token.replace(/[^\d.,]/g, '');
  if (!cleaned) return 0;

  let num = 0;
  if (cleaned.includes('.') && cleaned.includes(',')) {
    const lastDot = cleaned.lastIndexOf('.');
    const lastComma = cleaned.lastIndexOf(',');
    if (lastComma > lastDot) {
      // Formato Brasileiro: 1.250,50 -> remove separador de milhar (.) e substitui decimal (,) por (.)
      num = parseFloat(cleaned.replace(/\./g, '').replace(',', '.'));
    } else {
      // Formato Internacional: 1,250.50 -> remove separador de milhar (,)
      num = parseFloat(cleaned.replace(/,/g, ''));
    }
  } else if (cleaned.includes(',')) {
    // Apenas vírgula decimal: "219,90" -> 219.90
    num = parseFloat(cleaned.replace(',', '.'));
  } else {
    // Apenas ponto ou inteiro: "219.90" -> 219.90
    num = parseFloat(cleaned);
  }

  if (isNaN(num)) return 0;
  return isNegative ? -Math.abs(num) : num;
}

/**
 * Identifica o marketplace e o external_id (ex: MLB, MLBU ou ASIN)
 */
export function extractMarketplaceAndExternalId(
  rawUrl?: string,
  doc?: Document | any
): { marketplace: string; externalId: string } {
  const url = rawUrl ?? (typeof window !== 'undefined' ? window.location.href : '');
  const targetDoc: any =
    doc !== undefined ? doc : typeof document !== 'undefined' ? document : undefined;
  let host = '';
  try {
    host = url ? new URL(url).hostname.toLowerCase() : '';
  } catch {
    host = typeof window !== 'undefined' ? window.location.hostname.toLowerCase() : '';
  }

  let marketplace = 'mercadolivre';
  let externalId = '';

  if (host.includes('amazon.com.br')) {
    marketplace = 'amazon';
    const asinMatch =
      url.match(/\/dp\/([A-Z0-9]{10})/i) || url.match(/\/gp\/product\/([A-Z0-9]{10})/i);
    if (asinMatch && asinMatch[1]) {
      externalId = asinMatch[1].toUpperCase();
    } else if (targetDoc?.querySelector) {
      const asinInput = targetDoc.querySelector(
        'input[name="ASIN"], input#ASIN'
      ) as HTMLInputElement | null;
      if (asinInput && asinInput.value) {
        externalId = asinInput.value.trim().toUpperCase();
      }
    }
  } else {
    // Mercado Livre e parceiros
    marketplace = 'mercadolivre';
    try {
      const parsedUrl = new URL(url);
      const mockId =
        parsedUrl.searchParams.get('mock_id') ||
        parsedUrl.searchParams.get('wid') ||
        parsedUrl.searchParams.get('item_id');
      if (mockId) {
        externalId = mockId.trim().replace('-', '').toUpperCase();
      }

      // Prioriza item_id dentro de pdp_filters (ex: /up/MLBU3748533135?pdp_filters=item_id:MLB6196444574)
      const pdpFilters = parsedUrl.searchParams.get('pdp_filters');
      if (pdpFilters && !externalId) {
        const filterMatch = pdpFilters.match(/item_id[=:]\s*(MLBU?-?\d+)/i);
        if (filterMatch && filterMatch[1]) {
          externalId = filterMatch[1].replace('-', '').toUpperCase();
        }
      }
    } catch {
      // Ignora erro de parsing
    }

    if (!externalId) {
      // Captura item_id na URL bruta caso codificado, senão MLB ou MLBU no pathname
      const rawItemMatch = url.match(/item_id(?:%3A|:|=)(MLBU?-?\d+)/i);
      if (rawItemMatch && rawItemMatch[1]) {
        externalId = rawItemMatch[1].replace('-', '').toUpperCase();
      } else {
        const mlbMatch = url.match(/(MLBU?-?\d+)/i);
        if (mlbMatch && mlbMatch[1]) {
          externalId = mlbMatch[1].replace('-', '').toUpperCase();
        }
      }
    }

    if (!externalId && targetDoc?.querySelector) {
      const mlbInput = targetDoc.querySelector('input[name="item_id"]') as HTMLInputElement | null;
      if (mlbInput && mlbInput.value) {
        externalId = mlbInput.value.trim().replace('-', '').toUpperCase();
      }
    }
  }

  return { marketplace, externalId };
}

/**
 * Valida se a URL/DOM atual corresponde a uma Página de Detalhe de Produto (PDP) real,
 * bloqueando páginas internas da extensão (chrome-extension://), buscas (lista.mercadolivre),
 * home, carrinho e hubs de navegação.
 */
export function isProductDetailPage(rawUrl?: string, doc?: Document | any): boolean {
  const url = rawUrl ?? (typeof window !== 'undefined' ? window.location.href : '');
  const targetDoc: any =
    doc !== undefined ? doc : typeof document !== 'undefined' ? document : undefined;
  if (!url) return false;

  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }

    const host = parsed.hostname.toLowerCase();
    const path = parsed.pathname.toLowerCase();
    const { externalId } = extractMarketplaceAndExternalId(url, targetDoc);

    if (host.includes('mercadolivre.com.br')) {
      // Subdomínio de listagem de busca nunca é página de produto único
      if (host.startsWith('lista.')) return false;
      // Fluxos de carrinho, login, ofertas gerais e checkout não são PDP
      if (
        path === '/' ||
        path.startsWith('/gz/') ||
        path.startsWith('/jms/') ||
        path.startsWith('/ofertas') ||
        path.startsWith('/cupons') ||
        path.startsWith('/categorias') ||
        path.startsWith('/historico')
      ) {
        return false;
      }

      if (externalId) return true;
      if (
        path.includes('/p/') ||
        path.includes('/up/') ||
        path.includes('/produto/') ||
        path.includes('/item/')
      ) {
        return true;
      }

      // Verifica se o DOM possui explicitamente o título de PDP do Mercado Livre
      if (targetDoc?.querySelector) {
        const hasPdpTitle = Boolean(
          targetDoc.querySelector('h1.ui-pdp-title, [data-testid="pdp-title"]')
        );
        if (hasPdpTitle) return true;
      }

      return false;
    }

    if (host.includes('amazon.com.br')) {
      if (externalId || path.includes('/dp/') || path.includes('/gp/product/')) return true;
      if (targetDoc?.querySelector && targetDoc.querySelector('#productTitle')) return true;
      return false;
    }

    if (host === 'localhost' || host === '127.0.0.1') {
      if (path.startsWith('/pdp') || parsed.searchParams.has('mock_id')) return true;
      if (
        targetDoc?.querySelector &&
        targetDoc.querySelector('h1.ui-pdp-title, [data-testid="pdp-title"], #productTitle')
      ) {
        return true;
      }
      return false;
    }

    if (!isSupportedStoreUrl(url)) {
      return false;
    }

    // Lojas parceiras: rejeita home raiz e páginas de busca/carrinho
    if (
      path === '/' ||
      path.startsWith('/busca') ||
      path.startsWith('/search') ||
      path.startsWith('/cart') ||
      path.startsWith('/carrinho') ||
      path.startsWith('/checkout')
    ) {
      return false;
    }

    return true;
  } catch {
    return false;
  }
}

/**
 * Detecta se a URL corresponde a uma página de listagem de busca (ex: lista.mercadolivre.com.br/...)
 */
export function isSearchListingPage(rawUrl?: string): boolean {
  if (!rawUrl) return false;
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase();
    const path = parsed.pathname.toLowerCase();

    if (host.includes('mercadolivre.com.br')) {
      return (
        host.startsWith('lista.') ||
        path.startsWith('/busca') ||
        path.startsWith('/jm/search') ||
        Boolean(parsed.searchParams.get('as_word'))
      );
    }

    if (host.includes('amazon.com.br')) {
      return path.startsWith('/s') || Boolean(parsed.searchParams.get('k'));
    }

    return false;
  } catch {
    return false;
  }
}

/**
 * Extrai a consulta de busca da URL de uma página de listagem (ex: "camisa linho masculina manga longa slim")
 */
export function extractSearchQueryFromUrl(rawUrl?: string): string | null {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase();

    if (host.includes('mercadolivre.com.br')) {
      // 1. Tenta parâmetros comuns de query: as_word, q
      const asWord = parsed.searchParams.get('as_word') || parsed.searchParams.get('q');
      if (asWord && asWord.trim()) {
        return asWord.trim();
      }

      // 2. Extrai do pathname do lista.mercadolivre.com.br/camisa-linho-masculina-slim
      if (host.startsWith('lista.')) {
        const segments = parsed.pathname.split('/').filter(Boolean);
        if (segments.length > 0) {
          const rawSlug = decodeURIComponent(segments[0])
            .replace(/_NoIndex_True/gi, '')
            .replace(/_OrderId_[a-zA-Z0-9]+/gi, '')
            .replace(/-+/g, ' ')
            .replace(/_+/g, ' ')
            .trim();
          if (rawSlug.length >= 2) {
            return rawSlug;
          }
        }
      }
    }

    if (host.includes('amazon.com.br')) {
      const k = parsed.searchParams.get('k');
      if (k && k.trim()) return k.trim();
    }

    return null;
  } catch {
    return null;
  }
}

const FASHION_OR_GROOMING_KEYWORDS =
  /\b(camisa|camiseta|t-shirt|polo|cal[cç]a|jeans|sarja|chino|linho|alfaiataria|blazer|terno|costume|jaqueta|casaco|moletom|su[eé]ter|tric[oô]|cardigan|bermuda|shorts?|cueca|meia|sapato|t[eê]nis|sapat[eê]nis|bota|coturno|chelsea|mocassim|loafer|derby|oxford|sand[aá]lia|chinelo|cinto|carteira|rel[oó]gio|pulseira|colar|anel|[oó]culos|bon[eé]|chap[eé]u|mochila|pasta|bolsa|mala|gravata|perfume|col[oô]nia|fragr[aâ]ncia|eau\s+de|edp|edt|parfum|malbec|asad|sauvage|hinode|empire|desodorante|antitranspirante|hidratante|protetor\s+solar|s[eé]rum|limpeza\s+facial|sabonete|shampoo|condicionador|pomada|cera|barba|balm|minoxidil|barbeador|lo[cç][aã]o|p[oó]s-barba|skincare|grooming|couro|camur[cç]a|modal|algod[aã]o|masculin[oa])\b/i;

const NON_CURATED_CATEGORY_KEYWORDS =
  /\b(mem[oó]ria\s*ram|ddr[345]|sodimm|udimm|\d+\s*mhz|kingston\s*fury|corsair\s*vengeance|placa[\s-]*(?:de\s*v[ií]deo|m[aã]e)|rtx\s*\d+|gtx\s*\d+|radeon\s*rx|processador|ryzen|intel\s*core|ssd|nvme|hd\s*(?:interno|externo|\d+\s*tb)|fonte\s*atx|gabinete\s*gamer|placa\s*de\s*rede|roteador|modem|switch\s*gigabit|impressora|cartucho|toner|teclado\s*mec[aâ]nico|mouse\s*gamer|monitor\s*(?:gamer|led|ips|\d+\s*hz)|desktop\s*pc|notebook|laptop|smartphone|iphone|galaxy\s*[asmz]\d+|redmi|poco\s*[xfm]\d+|smart\s*tv|geladeira|refrigerador|micro-ondas|lavadora\s*de\s*roupas|ar[\s-]*condicionado|air\s*fryer|fritadeira|liquidificador|aspirador\s*de\s*p[oó]|furadeira|parafusadeira|serra\s*(?:circular|m[aá]rmore|tico)|esmerilhadeira|pneu\s*\d+|pastilha\s*de\s*freio|amortecedor|[oó]leo\s*motor|bateria\s*automotiva|cimento|argamassa|ra[cç][aã]o\s*(?:c[aã]es|gatos|golden|premier)|fralda\s*descart[aá]vel|papel\s*higi[eê]nico|detergente|sab[aã]o\s*em\s*p[oó])\b/i;

/**
 * Verifica se o título do produto está fora do escopo curatorial masculino
 * (Moda, Alfaiataria, Calçados, Acessórios, Perfumaria e Cuidado Pessoal),
 * como peças de hardware (Memória RAM DDR4, SSD, Placa de Vídeo), eletrodomésticos ou autopeças.
 */
export function isOutOfCuratorialScope(title?: string): boolean {
  if (!title) return false;
  const clean = title.trim();
  if (!clean) return false;
  if (/FORTUNATO\s*[—-]\s*O\s*Parceiro/i.test(clean)) return true;

  const hasFashionOrGrooming = FASHION_OR_GROOMING_KEYWORDS.test(clean);
  if (hasFashionOrGrooming) return false;

  return NON_CURATED_CATEGORY_KEYWORDS.test(clean);
}

/**
 * Extrai contexto limpo de produto diretamente a partir da URL da aba ativa,
 * bloqueando páginas de busca, home ou protocolos internos da extensão.
 */
export function extractProductFromTabUrl(url?: string): ActiveProductContext | null {
  if (!url || !isSupportedStoreUrl(url) || !isProductDetailPage(url)) {
    return null;
  }

  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    const path = parsed.pathname;
    const { marketplace, externalId } = extractMarketplaceAndExternalId(url, null);
    const cleanUrl = normalizeUrl(url);

    if (host.includes('mercadolivre')) {
      // Formato 1: /slug-do-produto/p/MLB123 ou /slug-do-produto/up/MLBU123
      const catalogMatch = path.match(/\/([a-z0-9-]+)\/(?:p|up)(?:\/|$)/i);
      // Formato 2: /MLB-2070063236-calca-jeans-masculina-_JM
      const itemSlugMatch = path.match(/\/MLBU?-?\d+-([a-z0-9-]+?)(?:-?_JM)?(?:\/|$)/i);
      // Formato 3: /produto/slug ou segmento descritivo longo com externalId
      const fallbackSlugMatch = externalId ? path.match(/^\/([a-z0-9-]{5,})(?:\/|$)/i) : null;

      const rawSlug =
        catalogMatch?.[1] ||
        itemSlugMatch?.[1] ||
        (fallbackSlugMatch?.[1] && !/^MLBU?-?\d+$/i.test(fallbackSlugMatch[1])
          ? fallbackSlugMatch[1]
          : '');

      if (
        rawSlug &&
        rawSlug.length > 3 &&
        !rawSlug.startsWith('gz') &&
        !rawSlug.startsWith('jms')
      ) {
        const cleanedSlug = rawSlug.replace(/^MLBU?-?\d+-/i, '').replace(/-?_JM$/i, '');
        const title = cleanedSlug
          .split('-')
          .filter(Boolean)
          .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
          .join(' ');

        if (title.length >= 3) {
          return {
            title,
            url: cleanUrl,
            domain: host.replace(/^www\./, ''),
            marketplace: 'mercadolivre',
            externalId: externalId || undefined,
            updatedAt: Date.now(),
          };
        }
      }

      if (externalId) {
        return {
          title: `Produto Mercado Livre (${externalId})`,
          url: cleanUrl,
          domain: host.replace(/^www\./, ''),
          marketplace: 'mercadolivre',
          externalId,
          updatedAt: Date.now(),
        };
      }
    } else if (host.includes('amazon')) {
      const titleMatch = path.match(/\/([a-z0-9-]+)\/(?:dp|gp\/product)\//i);
      if (externalId) {
        const title =
          titleMatch && titleMatch[1]
            ? titleMatch[1]
                .split('-')
                .filter(Boolean)
                .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
                .join(' ')
            : `Produto Amazon (${externalId})`;
        return {
          title,
          url: cleanUrl,
          domain: host.replace(/^www\./, ''),
          marketplace,
          externalId,
          updatedAt: Date.now(),
        };
      }
    }
  } catch {
    // ignore
  }

  return null;
}

/**
 * Converte qualquer URL de loja parceira (Mercado Livre, Amazon) no formato de link de afiliado oficial.
 * Garante que 100% dos monitoramentos salvem a URL convertida com tracking tags.
 */
export function buildAffiliateUrl(rawUrl?: string): string {
  const fallback = 'https://www.mercadolivre.com.br';
  if (!rawUrl || !rawUrl.startsWith('http')) return fallback;

  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase();

    if (host.includes('mercadolivre.com') || host.includes('mercadolibre.com')) {
      if (!parsed.searchParams.has('matt_tool')) {
        parsed.searchParams.set('matt_tool', 'elitebot');
      }
      if (!parsed.searchParams.has('matt_word')) {
        parsed.searchParams.set('matt_word', 'homem_barato');
      }
      return parsed.toString();
    }

    if (host.includes('amazon.com')) {
      if (!parsed.searchParams.has('tag')) {
        parsed.searchParams.set('tag', 'homemacimadamedia-20');
      }
      return parsed.toString();
    }

    return rawUrl;
  } catch {
    return rawUrl || fallback;
  }
}

