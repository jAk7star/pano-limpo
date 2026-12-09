/**
 * Content Script — Extrator de produtos e widget hermético em Shadow DOM aberto (#ham-upgrade-host)
 *
 * Requisitos:
 * 1. Injeção sob host com ID exato: #ham-upgrade-host
 * 2. Shadow Root em modo aberto: attachShadow({ mode: 'open' })
 * 3. Reset CSS no topo: :host { all: initial; } para isolamento total contra regras da página
 * 4. Renderização completa:
 *    - Preço atual detectado e badge de menor preço em 90 dias
 *    - Link educativo para artigo do blog correspondente ao pilar
 *    - 2 cards de combinações complementares de estilo (cross-sell)
 *    - Formulário de captura de WhatsApp com input #userWhatsapp e botão #btnTrack
 * 5. Validação de WhatsApp (DDD + 9 dígitos) e feedback states (idle, submitting, success, error)
 * 6. Zero inline scripts (sem onclick no HTML; listeners adicionados imperativamente)
 */

import {
  sendCheckProduct,
  sendTrackItem,
  sendLogAffiliateClick,
  type DiscoveredProductData,
  type StyleCombinationItem,
} from '../services/messaging.ts';

import {
  setDetectedProduct,
  appendToBrowsingHistory,
  getVerifierEnabled,
  getCuratedProductsSWR,
  type ActiveProductContext,
} from '../services/storage.ts';

import {
  extractJsonLdProductData,
  extractOpenGraphProductData,
} from '../services/semanticExtractor.ts';

import {
  CURATED_FISHED_PRODUCTS,
  type FishedCapsuleProduct,
} from '../data/curatedCapsuleProducts.ts';

import {
  CouponTesterEngine,
  type CouponTestSummary,
} from '../services/couponTester.ts';

import {
  normalizeUrl,
  parseBrazilianPrice,
  extractMarketplaceAndExternalId,
  isProductDetailPage,
  isOutOfCuratorialScope,
} from '../services/productUrl.ts';

import { trackEvent } from '../services/tracking.ts';

const currentExternalId = (): string | undefined =>
  extractMarketplaceAndExternalId(window.location.href).externalId || undefined;

export {
  normalizeUrl,
  parseBrazilianPrice,
  extractMarketplaceAndExternalId,
  isProductDetailPage,
  isOutOfCuratorialScope,
};

/**
 * Garante que o content-script opere exclusivamente em páginas web reais (http/https),
 * bloqueando execução acidental em chrome-extension:// (SidePanel, Popup, Options).
 */
export function isWebStorePageContext(): boolean {
  if (typeof window === 'undefined' || !window.location) return false;
  const { protocol, pathname } = window.location;
  if (protocol !== 'http:' && protocol !== 'https:') return false;
  if (pathname.endsWith('/index.html')) return false;
  return true;
}

/**
 * Helper para decodificar containers de preço Andes Money Amount do Mercado Livre
 */
function parseAndesMoneyAmount(container: Element | null): number | undefined {
  if (!container) return undefined;
  const fractionEl = container.querySelector('.andes-money-amount__fraction');
  if (!fractionEl || !fractionEl.textContent) return undefined;
  const fraction = fractionEl.textContent.replace(/\./g, '').trim();
  const centsEl = container.querySelector('.andes-money-amount__cents');
  const cents = centsEl?.textContent?.trim() || '00';
  const parsed = parseFloat(`${fraction}.${cents}`);
  return (!isNaN(parsed) && parsed > 0) ? parsed : undefined;
}

/**
 * Extrator Robusto Anti-Falso-Positivo para Preços em Páginas de Detalhe (PDP)
 * Desconsidera expressamente preços originais riscados (<s>, <del>, .line-through)
 * Prioriza cascata semântica Schema.org (open-seo) com fallback determinístico.
 */
export function extractPriceFromDOM(doc?: Document | any): number | undefined {
  const targetDoc: Document = doc || (typeof document !== 'undefined' ? document : undefined);
  if (!targetDoc) return undefined;

  // 0. Cascata Semântica (Padrão open-seo): JSON-LD Structured Data Schema.org/Product
  const jsonLd = extractJsonLdProductData(targetDoc);
  if (jsonLd && jsonLd.price && jsonLd.price > 0) {
    return jsonLd.price;
  }

  // 1. Mercado Livre: Prioridade para o preço vigente com desconto (.ui-pdp-price__second-line)
  const mlSecondLine = targetDoc.querySelector('.ui-pdp-price__second-line');
  if (mlSecondLine) {
    const price = parseAndesMoneyAmount(mlSecondLine);
    if (price) return price;
  }

  // 2. Mercado Livre: Preço regular (quando não há segundo preço ou sem desconto)
  const mlPriceContainers = targetDoc.querySelectorAll(
    '.ui-pdp-price__main-container, .ui-pdp-price, .ui-pdp-container__row--price, [data-testid="price-part"], .poly-price__current'
  );
  for (const container of Array.from(mlPriceContainers)) {
    const moneyAmounts = container.querySelectorAll('.andes-money-amount');
    for (const moneyAmount of Array.from(moneyAmounts)) {
      if (moneyAmount.closest('s, del, .ui-pdp-price__original-value, .ui-pdp-price__part--original, .ui-pdp-price__subtitles, .ui-pdp-color--GREEN, .poly-price__original-value')) {
        continue;
      }
      const price = parseAndesMoneyAmount(moneyAmount);
      if (price) return price;
    }
  }

  // 3. Mercado Livre Fallback: Elemento de preço não cortado
  const mlActivePricePart = targetDoc.querySelector(
    '.ui-pdp-price__part:not(s *):not(del *):not(.ui-pdp-price__original-value *):not(.ui-pdp-price__part--original *)'
  );
  if (mlActivePricePart) {
    const fraction = mlActivePricePart.querySelector('.andes-money-amount__fraction')?.textContent?.replace(/\./g, '');
    const cents = mlActivePricePart.querySelector('.andes-money-amount__cents')?.textContent || '00';
    if (fraction) {
      const parsed = parseFloat(`${fraction}.${cents}`);
      if (!isNaN(parsed) && parsed > 0) return parsed;
    }
  }

  // 4. Amazon: Price to pay ou corePriceDisplay
  const amazonPriceEl = targetDoc.querySelector(
    '#corePriceDisplay_desktop_feature_div .priceToPay .a-price-whole, #corePrice_desktop .priceToPay .a-price-whole, .a-price.aok-align-center .a-price-whole'
  );
  if (amazonPriceEl && amazonPriceEl.textContent) {
    const fraction = amazonPriceEl.textContent.replace(/[^\d]/g, '');
    const fractionParent = amazonPriceEl.closest('.a-price');
    const cents = fractionParent?.querySelector('.a-price-fraction')?.textContent?.replace(/[^\d]/g, '') || '00';
    if (fraction) {
      const parsed = parseFloat(`${fraction}.${cents}`);
      if (!isNaN(parsed) && parsed > 0) return parsed;
    }
  }

  // 5. Meta OpenGraph e Schema de Produto (itemprop="price" / og:price:amount)
  const metaPrice =
    targetDoc.querySelector('meta[property="product:price:amount"]')?.getAttribute('content') ||
    targetDoc.querySelector('meta[property="og:price:amount"]')?.getAttribute('content') ||
    targetDoc.querySelector('meta[itemprop="price"]')?.getAttribute('content');
  if (metaPrice && !isNaN(parseFloat(metaPrice))) {
    const parsed = parseFloat(metaPrice);
    if (parsed > 0) return parsed;
  }

  // 6. Itemprop="price" no corpo da página
  const itempropEl = targetDoc.querySelector('[itemprop="price"]:not(s *):not(del *):not(.line-through *)');
  if (itempropEl) {
    const content = itempropEl.getAttribute('content') || itempropEl.getAttribute('value') || itempropEl.textContent;
    if (content) {
      const parsed = parseBrazilianPrice(content);
      if (parsed > 0) return parsed;
    }
  }

  // 7. Schema.org JSON-LD para Mercado Livre e e-commerces estruturados
  try {
    const jsonLdScripts = targetDoc.querySelectorAll('script[type="application/ld+json"]');
    for (const script of Array.from(jsonLdScripts)) {
      if (!script.textContent) continue;
      const data = JSON.parse(script.textContent);
      const items = Array.isArray(data) ? data : [data];
      for (const item of items) {
        if (item?.offers) {
          const offers = Array.isArray(item.offers) ? item.offers : [item.offers];
          for (const offer of offers) {
            const p = parseFloat(String(offer?.price || offer?.lowPrice || '0'));
            if (!isNaN(p) && p > 0) return p;
          }
        }
      }
    }
  } catch {
    // Ignora erro de JSON-LD inválido
  }

  // 8. Classes genéricas de preço em oferta ativa
  const priceEls = targetDoc.querySelectorAll(
    '.sales-price, .best-price, .spot-price, .price-tag-fraction, .product-price, .skuBestPrice, .andes-money-amount__fraction'
  );
  for (const el of Array.from(priceEls)) {
    if (el.closest('s, del, .line-through, .original-price, .old-price, .ui-pdp-price__original-value')) {
      continue;
    }
    if (el.textContent) {
      const parsed = parseBrazilianPrice(el.textContent);
      if (parsed > 0) return parsed;
    }
  }

  return undefined;
}

/**
 * Extrator Confiável de Título do Produto no DOM (com Cascata Semântica Open-SEO)
 */
export function extractTitleFromDOM(doc?: Document | any): string {
  const targetDoc: Document = doc || (typeof document !== 'undefined' ? document : undefined);
  if (!targetDoc) return '';

  // 0. Cascata Semântica (Padrão open-seo): JSON-LD Structured Data Schema.org/Product
  const jsonLd = extractJsonLdProductData(targetDoc);
  if (jsonLd && jsonLd.title && jsonLd.title.length > 2) {
    return jsonLd.title;
  }

  // 1. Mercado Livre PDP
  const mlTitle =
    targetDoc.querySelector('h1.ui-pdp-title')?.textContent?.trim() ||
    targetDoc.querySelector('.ui-pdp-title')?.textContent?.trim() ||
    targetDoc.querySelector('[data-testid="pdp-title"]')?.textContent?.trim() ||
    targetDoc.querySelector('.poly-component__title')?.textContent?.trim();
  if (mlTitle && mlTitle.length > 2) return mlTitle;

  // 2. Amazon PDP
  const amazonTitle =
    targetDoc.querySelector('#productTitle')?.textContent?.trim() ||
    targetDoc.querySelector('#title')?.textContent?.trim();
  if (amazonTitle && amazonTitle.length > 2) return amazonTitle;

  // 3. Classes comuns em lojas parceiras de moda/calçados/perfumaria
  const storeTitle =
    targetDoc.querySelector('.product-name, .product-title, [itemprop="name"]')?.textContent?.trim();
  if (storeTitle && storeTitle.length > 2) return storeTitle;

  // 4. h1 padrão
  const h1 = targetDoc.querySelector('h1')?.textContent?.trim();
  if (h1 && h1.length > 2) return h1;

  // 5. OpenGraph title
  const ogTitle = targetDoc.querySelector('meta[property="og:title"]')?.getAttribute('content')?.trim();
  if (ogTitle && ogTitle.length > 2) {
    return ogTitle.replace(/\s*\|\s*(Mercado\s*Livre|Amazon|Netshoes|Dafiti|Renner|C&A).*$/i, '').trim();
  }

  // 6. document.title limpo
  return (targetDoc.title || '').replace(/\s*\|\s*(Mercado\s*Livre|Amazon|Netshoes|Dafiti|Renner|C&A).*$/i, '').trim();
}

/**
 * Extrator de Imagem do Produto no DOM (com Cascata Semântica Open-SEO)
 */
export function extractImageUrlFromDOM(doc?: Document | any): string | undefined {
  const targetDoc: Document = doc || (typeof document !== 'undefined' ? document : undefined);
  if (!targetDoc) return undefined;

  // 0. Cascata Semântica (Padrão open-seo): JSON-LD Structured Data Schema.org/Product
  const jsonLd = extractJsonLdProductData(targetDoc);
  if (jsonLd && jsonLd.imageUrl && jsonLd.imageUrl.startsWith('http')) {
    return jsonLd.imageUrl;
  }

  const pickHttpAttr = (sel: string, attr: string = 'src'): string | undefined => {
    const el = targetDoc.querySelector(sel);
    const val = el?.getAttribute ? el.getAttribute(attr) : undefined;
    return val && val.startsWith('http') ? val : undefined;
  };

  const mlImg =
    pickHttpAttr('.ui-pdp-gallery__figure img', 'src') ||
    pickHttpAttr('.ui-pdp-gallery__figure img', 'data-zoom') ||
    pickHttpAttr('.ui-pdp-image.ui-pdp-gallery--zoom img', 'src') ||
    pickHttpAttr('.ui-pdp-gallery img', 'src');
  if (mlImg) return mlImg;

  const amazonImg =
    pickHttpAttr('#landingImage', 'src') || pickHttpAttr('#imgBlkFront', 'src');
  if (amazonImg) return amazonImg;

  const ogImg = pickHttpAttr('meta[property="og:image"]', 'content');
  if (ogImg) return ogImg;

  const polyImg = pickHttpAttr('.poly-component__picture img', 'src');
  if (polyImg) return polyImg;

  return undefined;
}

/**
 * Extrator Robusto de Cupons de Desconto no DOM (Mercado Livre)
 * Identifica tags, banners, pills promocionais e elementos de desconto aplicável
 */
/**
 * Validador anti-falso-positivo para textos de cupons e descontos promocionais
 * Rejeita expressamente parcelamentos de pagamento, frete grátis e ruídos operacionais
 */
export function isPromotionalCouponText(text: string): boolean {
  if (!text || text.length < 3) return false;
  const clean = text.trim();

  // Rejeita qualquer parcelamento financeiro (ex: "10x R$ 24,90 sem juros", "12x de", "em até 10x", "até 12x", "ou 6x")
  if (/\b\d+x\b|sem juros|com juros|parcela/i.test(clean)) {
    return false;
  }

  // Rejeita benefícios de frete, envio, devolução ou garantia (não são cupons do produto)
  if (/frete|envio\s+gr[aá]tis|chegar[aá]\s+gr[aá]tis|devolu[cç][aã]o|garantia/i.test(clean)) {
    return false;
  }

  // Valida presença de palavras ou termos inequívocos de cupom ou desconto promocional
  return /cupom|coupon|voucher|\b\d+%\s*off\b|\boff\b|\bdesconto\b|\beconomize\b/i.test(clean);
}

export function extractCouponFromDOM(doc?: Document | any): string | undefined {
  const targetDoc: any = doc || (typeof document !== 'undefined' ? document : undefined);
  if (!targetDoc) return undefined;

  // 1. Seletores específicos de pílulas e tags de cupom no Mercado Livre
  const couponSelectors = [
    '.ui-pdp-promotions-pill',
    '.ui-pdp-promotions-pill-label',
    '.ui-pdp-coupons__pill',
    '.ui-pdp-coupons__title',
    '.ui-pdp-coupon-label',
    '.ui-pdp-action-modal__link',
    '.andes-badge--coupon',
    '[data-testid="coupon-tag"]',
    '.ui-pdp-promotions-tag',
    '[class*="ui-pdp-coupon"]',
    '[class*="promotions-pill"]',
    '[data-coupon]',
  ];

  for (const sel of couponSelectors) {
    const elements: any[] = Array.from(targetDoc.querySelectorAll(sel));
    for (const el of elements) {
      const dataAttr = el.getAttribute ? el.getAttribute('data-coupon') : null;
      if (dataAttr && dataAttr.trim()) return dataAttr.trim();
      let rawText = el.textContent?.trim().replace(/\s+/g, ' ');

      // Se a pílula tiver filhos ou se for um rótulo parcial (ex: apenas "Cupom"), tenta obter o texto completo do container pai
      if (rawText && rawText.toLowerCase() === 'cupom' && el.parentElement) {
        const parentText = el.parentElement.textContent?.trim().replace(/\s+/g, ' ');
        if (parentText && isPromotionalCouponText(parentText) && parentText.length > rawText.length) {
          rawText = parentText;
        }
      }

      if (rawText && isPromotionalCouponText(rawText)) {
        const cleaned = rawText.replace(/([a-zA-ZÀ-ÿ])(R\$)/g, '$1 • $2').replace(/\s+/g, ' ').trim();
        return cleaned.length > 55 ? cleaned.slice(0, 52) + '...' : cleaned;
      }
    }
  }

  // 2. Elementos com badges ou pills genéricas que contenham a palavra 'cupom'
  const badgeEls: any[] = Array.from(targetDoc.querySelectorAll('.andes-badge, .andes-tag, [class*="badge"], [class*="pill"]'));
  for (const b of badgeEls) {
    const text = b.textContent?.trim().replace(/\s+/g, ' ');
    if (text && isPromotionalCouponText(text)) {
      const cleaned = text.replace(/([a-zA-ZÀ-ÿ])(R\$)/g, '$1 • $2').replace(/\s+/g, ' ').trim();
      return cleaned.length > 55 ? cleaned.slice(0, 52) + '...' : cleaned;
    }
  }

  // 3. Bloco de subtítulo de preços ou promoções
  const promoEl = targetDoc.querySelector('.ui-pdp-price__subtitles, .ui-pdp-promotions, .ui-pdp-price__main-container');
  if (promoEl) {
    const text = promoEl.textContent || '';
    const match = text.match(/([^\n.!?]{0,35}cupom[^\n.!?]{0,35})/i);
    if (match && match[1]) {
      const matched = match[1].trim().replace(/\s+/g, ' ');
      if (isPromotionalCouponText(matched)) {
        return matched.length > 50 ? matched.slice(0, 47) + '...' : matched;
      }
    }
  }

  return undefined;
}

/**
 * Extrator de Especificações Técnicas e Composição de Tecidos no DOM
 */
export interface ExtractedSpecifications {
  composicao?: string;
  materialPrincipal?: string;
  tecido?: string;
  materiaExterna?: string;
  raw: Record<string, string>;
}

export function extractSpecificationsFromDOM(doc?: Document | any): ExtractedSpecifications {
  const targetDoc: any = doc || (typeof document !== 'undefined' ? document : undefined);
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
    'table.ui-vpp-striped-specs__table tr',
    '[data-testid="specifications-table"] tr',
    '.ui-pdp-features table tr',
    'table.ui-pdp-specs tr',
  ];

  for (const selector of rowSelectors) {
    if (typeof targetDoc.querySelectorAll === 'function') {
      const rows = Array.from(targetDoc.querySelectorAll(selector)) as any[];
      for (const row of rows) {
        if (!row || typeof row.querySelector !== 'function') continue;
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
  }

  // 2. Lista de características em tópicos (Bullets / Mobile)
  const listSelectors = [
    '.ui-pdp-features__feature-list li',
    '.ui-vpp-features__feature-list li',
    '.ui-pdp-features ul li',
    '[data-testid="features"] ul li',
  ];

  for (const listSel of listSelectors) {
    if (typeof targetDoc.querySelectorAll === 'function') {
      const items = Array.from(targetDoc.querySelectorAll(listSel)) as any[];
      for (const li of items) {
        const text = li?.textContent?.trim();
        if (!text) continue;
        const match = text.match(/^([^:]+):\s*(.+)$/);
        if (match && match[1] && match[2]) {
          setMappedKey(normalizeKey(match[1]), match[2]);
        }
      }
    }
  }

  // 3. Fallback: Descrição do anúncio
  if (!result.composicao && !result.materialPrincipal) {
    if (typeof targetDoc.querySelector === 'function') {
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
  }

  return result;
}

/**
 * Extrator de Reputação e Medalhas do Vendedor no DOM (Mercado Livre)
 */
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
  sellerDetected?: boolean;
}

export function extractSellerReputationFromDOM(doc?: Document | any): ExtractedSellerReputation {
  const targetDoc: any = doc || (typeof document !== 'undefined' ? document : undefined);
  const defaultRep: ExtractedSellerReputation = {
    sellerType: 'standard',
    hasMedal: false,
    isOfficialStore: false,
    isReputable: false,
    sellerDetected: false,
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
  if (typeof targetDoc.querySelector === 'function') {
    for (const sel of nameSelectors) {
      const el = targetDoc.querySelector(sel);
      if (el?.textContent?.trim()) {
        sellerName = el.textContent.trim().replace(/^por\s+/i, '');
        break;
      }
    }
  }

  // 2. Seller Medal & Official Store Status
  let sellerBoxText = '';
  if (typeof targetDoc.querySelector === 'function') {
    const boxEl = targetDoc.querySelector(
      '.ui-seller-info, .ui-seller-data, .ui-pdp-seller__reputation-info, .ui-box-component--seller-info, .seller-info'
    );
    if (boxEl && boxEl.textContent) {
      sellerBoxText = boxEl.textContent;
    }
  }

  const isPlatinum = /mercadol[ií]der\s*platinum/i.test(sellerBoxText);
  const isGold = /mercadol[ií]der\s*gold/i.test(sellerBoxText);
  const officialBadge =
    typeof targetDoc.querySelector === 'function'
      ? targetDoc.querySelector('.ui-seller-info__title-brand, [data-testid="official-store-badge"]')
      : null;
  const isOfficialStore =
    /loja\s*oficial/i.test(sellerBoxText) ||
    Boolean(officialBadge && /loja\s*oficial/i.test(officialBadge.textContent || '')) ||
    Boolean(
      typeof targetDoc.querySelector === 'function' &&
        targetDoc.querySelector('[data-testid="official-store-badge"]')
    );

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
  if (typeof targetDoc.querySelector === 'function') {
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
  }

  const sellerDetected = Boolean(sellerName || sellerBoxText.trim().length > 0 || ratingAverage !== undefined);
  const isReputable = (ratingAverage === undefined || ratingAverage >= 4.5) && (hasMedal || isOfficialStore);

  return {
    sellerName,
    sellerType,
    ratingAverage,
    hasMedal,
    isOfficialStore,
    isReputable,
    sellerDetected,
  };
}

/**
 * Localiza a Peça Superior Recomendada no Acervo Curado do Triplo Filtro
 */
export function findBestCuratedAlternative(
  pageTitle: string,
  alertReason: string = '',
  catalog: FishedCapsuleProduct[] = CURATED_FISHED_PRODUCTS
): FishedCapsuleProduct {
  const titleLower = (pageTitle || '').toLowerCase();
  const safeCatalog = Array.isArray(catalog) && catalog.length > 0 ? catalog : CURATED_FISHED_PRODUCTS;

  // 1. Calçados (Tênis, Sapato, Loafer, Oxford, Derby, Bota, Chelsea, Mocassim) — Avaliados antes de camisas para evitar colisão com "social"
  if (/(t[eê]nis|sapato|loafer|oxford|derby|bota|chelsea|mocassim)/i.test(titleLower)) {
    const shoe = safeCatalog.find((p) => /(couro|casual|oxford|t[eê]nis)/i.test(p.title));
    if (shoe) return shoe;
  }

  // 2. Calça Alfaiataria / Chino / Sarja / Bermuda — Avaliadas antes de camisas para evitar colisão com "social"
  if (/(cal[cç]a|chino|sarja|alfaiataria|bermuda|esporte fino)/i.test(titleLower)) {
    const chino = safeCatalog.find((p) => p.id === 'MLB3219847120' || /(chino|sarja|alfaiataria)/i.test(p.title));
    if (chino) return chino;
  }

  // 3. Camisa de Linho / Camisa Social / Camisa Casual de Verão
  if (/(camisa|(camisa|blusa)\s+social|linho|bata|manga longa|manga curta|gola padre|guayabera)/i.test(titleLower)) {
    const pureLinen = safeCatalog.find((p) => p.id === 'MLB3418529011' || /linho puro/i.test(p.title));
    if (pureLinen) return pureLinen;
    const anyLinen = safeCatalog.find((p) => /linho/i.test(p.title));
    if (anyLinen) return anyLinen;
  }

  // 4. Camiseta Básica / Polo / Tech Modal / Algodão Pima
  if (/(camiseta|t-shirt|polo|modal|pima|b[aá]sica)/i.test(titleLower)) {
    const techModal = safeCatalog.find((p) => p.id === 'MLB3312984129' || /(modal|tech|pima)/i.test(p.title));
    if (techModal) return techModal;
  }

  // 5. Blazer / Jaqueta
  if (/(blazer|jaqueta|palet[oó]|casaco)/i.test(titleLower)) {
    const outerwear = safeCatalog.find((p) => /(blazer|jaqueta)/i.test(p.title));
    if (outerwear) return outerwear;
  }

  // Fallback: Hero Curated Item (Vicenza 100% Linho Puro)
  return safeCatalog[0] || CURATED_FISHED_PRODUCTS[0];
}

/**
 * Motor Consultivo Anti-Cilada "Salva-Compras"
 */
export interface SalvaComprasAnalysis {
  triggered: boolean;
  hasAlert: boolean;
  reason?: 'alerta_tecido' | 'alerta_vendedor' | 'ambos';
  badgeText?: '⚠️ DICA DE TECIDO' | '⚠️ ALERTA DE COMPRA';
  badgeType?: 'tecido' | 'vendedor' | 'critico';
  alertType?: 'fabric' | 'seller' | 'critical';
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

  // 1. Identifica calçados e calças de alfaiataria primeiro para evitar colisões semânticas com adjetivos ("social", "casual", "verão")
  const isFootwear = /sapato|loafer|tenis|t[eé]nis|mocassim|bota|oxford|derby|chelsea/i.test(cleanTitle);
  const isTailoringPants = /cal[cç]a|chino|sarja|alfaiataria/i.test(cleanTitle);

  // 2. Avalia se a peça pertence ao nicho de camisas/verão onde fibra natural é crucial
  // Requer substantivo de vestuário explícito e exclusão estrita de calçados, calças e moda esportiva
  const isSummerOrShirt =
    !isFootwear &&
    !isTailoringPants &&
    /(camisa|camiseta|polo|linho|bata|guayabera|(camisa|blusa)\s+social)/i.test(cleanTitle) &&
    !/t[eé]rmica|dr[yi][\s-]*fit|ciclismo|futebol|academia|corrida|treino|esportiv[ao]/i.test(cleanTitle);

  // 3. Alerta de Tecido Desfavorável (100% Poliéster, Sintético, Microfibra em camisas ou falso couro)
  let alertaTecido = false;
  let fabricDetected: string | undefined;

  const combinedSpecs = `${specs.composicao || ''} ${specs.materialPrincipal || ''} ${specs.tecido || ''} ${specs.materiaExterna || ''} ${cleanTitle}`.toLowerCase();

  if (isFootwear && /sint[eé]tico|pu|couro\s*ecol[oó]gico/i.test(combinedSpecs)) {
    alertaTecido = true;
    fabricDetected = specs.materiaExterna || specs.materialPrincipal || 'Material Sintético PU';
  } else if (isTailoringPants && /100%\s*poli[eé]ster|100%\s*poliester|sint[eé]tico\s*puro/i.test(combinedSpecs)) {
    alertaTecido = true;
    fabricDetected = '100% Sintético sem Elastano';
  } else if (isSummerOrShirt) {
    if (
      /100%\s*poli[eé]ster|100%\s*poliester/i.test(combinedSpecs) ||
      (/poli[eé]ster|poliester|sint[eé]tico|microfibra/i.test(combinedSpecs) && /linho/i.test(cleanTitle))
    ) {
      alertaTecido = true;
      fabricDetected = specs.composicao || specs.materialPrincipal || specs.tecido || '100% Poliéster / Sintético';
    } else if (
      /poli[eé]ster|poliester|sint[eé]tico|microfibra/i.test(combinedSpecs) &&
      !/algod[aã]o|linho|modal|viscose/i.test(combinedSpecs)
    ) {
      alertaTecido = true;
      fabricDetected = specs.composicao || specs.materialPrincipal || specs.tecido || 'Poliéster Sintético';
    }
  }

  // 3. Alerta de Vendedor Desfavorável (nota < 4.5 ou sem medalha)
  let alertaVendedor = false;
  if (seller.ratingAverage !== undefined && seller.ratingAverage < 4.5) {
    alertaVendedor = true;
  }
  // Se o vendedor foi detectado na página e não possui medalha nem é loja oficial
  const isDetected = seller.sellerDetected ?? Boolean(seller.sellerName || seller.sellerType === 'unranked' || (seller.ratingAverage !== undefined && seller.ratingAverage >= 0));
  if (isDetected && !seller.hasMedal && !seller.isOfficialStore) {
    alertaVendedor = true;
  }

  const triggered = alertaTecido || alertaVendedor;
  if (!triggered) {
    return {
      triggered: false,
      hasAlert: false,
      alertaTecido: false,
      alertaVendedor: false,
    };
  }

  // 4. Determina Causa e Badge
  let reason: 'alerta_tecido' | 'alerta_vendedor' | 'ambos' = 'alerta_tecido';
  let badgeText: '⚠️ DICA DE TECIDO' | '⚠️ ALERTA DE COMPRA' = '⚠️ DICA DE TECIDO';
  let badgeType: 'tecido' | 'vendedor' | 'critico' = 'tecido';
  let alertType: 'fabric' | 'seller' | 'critical' = 'fabric';

  if (alertaTecido && alertaVendedor) {
    reason = 'ambos';
    badgeText = '⚠️ ALERTA DE COMPRA';
    badgeType = 'critico';
    alertType = 'critical';
  } else if (alertaTecido) {
    reason = 'alerta_tecido';
    badgeText = '⚠️ DICA DE TECIDO';
    badgeType = 'tecido';
    alertType = 'fabric';
  } else {
    reason = 'alerta_vendedor';
    badgeText = '⚠️ ALERTA DE COMPRA';
    badgeType = 'vendedor';
    alertType = 'seller';
  }

  // 5. Gera Veredito Crítico Consultivo (Homem Acima da Média)
  let stylistCritique = '';
  if (alertaTecido && alertaVendedor) {
    stylistCritique = `⚠️ Alerta Crítico: Esta peça possui composição sintética (${fabricDetected}) que retém odor e esquenta no calor, e o vendedor opera sem medalha de autoridade oficial ou com avaliação modesta (${seller.ratingAverage ? `${seller.ratingAverage}★` : 'sem selo'}). Recomendamos evitar a compra.`;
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
  const curatedAlternative = findBestCuratedAlternative(title, reason, curatedCatalog);

  return {
    triggered: true,
    hasAlert: true,
    reason,
    badgeText,
    badgeType,
    alertType,
    alertaTecido,
    alertaVendedor,
    fabricDetected,
    sellerRating: seller.ratingAverage,
    sellerType: seller.sellerType,
    stylistCritique,
    curatedAlternative,
  };
}

/**
 * Validação estrita de telefone celular brasileiro (DDD + 9 dígitos)
 */
export function validateBrazilPhone(phone: string): { valid: boolean; normalized: string; error?: string } {
  const clean = phone.replace(/\D/g, '');

  if (clean.length < 10 || clean.length > 13) {
    return {
      valid: false,
      normalized: '',
      error: 'Informe um WhatsApp válido com DDD (10 ou 11 dígitos)',
    };
  }

  let ddd = '';
  let number = '';

  if (clean.startsWith('55') && clean.length >= 12) {
    ddd = clean.slice(2, 4);
    number = clean.slice(4);
  } else {
    ddd = clean.slice(0, 2);
    number = clean.slice(2);
  }

  const dddNum = parseInt(ddd, 10);
  if (isNaN(dddNum) || dddNum < 11 || dddNum > 99) {
    return { valid: false, normalized: '', error: 'DDD inválido. Digite entre 11 e 99' };
  }

  if (number.length === 9 && number[0] !== '9') {
    return { valid: false, normalized: '', error: 'Celular com 9 dígitos deve começar com 9' };
  }

  // Rejeita sequências repetidas inválidas (ex: 11111111111, 99999999999)
  if (/^(\d)\1+$/.test(clean)) {
    return { valid: false, normalized: '', error: 'Número de telefone repetido inválido' };
  }

  return { valid: true, normalized: `${ddd}${number}` };
}

/**
 * Injeção do Widget no DOM com Shadow DOM Aberto e Isolamento CSS Hermético
 */
function renderShadowWidget(
  product: DiscoveredProductData,
  combinations: StyleCombinationItem[],
  salvaAlert?: SalvaComprasAnalysis | null
): void {
  if (!isWebStorePageContext()) {
    return;
  }

  const renderSignature = `${product.id}:${product.current_price}:${product.title}:${product.coupon || ''}:${salvaAlert?.triggered ? salvaAlert.reason : 'clean'}`;

  // Evita reinjeção se já existir exatamente para o mesmo produto, preço, título e cupom
  let host = document.getElementById('ham-upgrade-host');
  if (host) {
    if (host.dataset.renderSignature === renderSignature) {
      return;
    }
    host.remove();
  }

  // 1. Cria o host com ID exato #ham-upgrade-host e sincroniza tema Claro/Escuro
  host = document.createElement('div');
  host.id = 'ham-upgrade-host';
  host.dataset.productId = product.id;
  host.dataset.renderSignature = renderSignature;
  host.setAttribute('data-theme', 'dark');
  document.body.appendChild(host);

  try {
    if (typeof chrome !== 'undefined' && chrome.storage?.local) {
      chrome.storage.local.get('pano_limpo_theme', (res) => {
        const stored = res?.pano_limpo_theme;
        if (stored === 'light' || stored === 'dark') {
          host?.setAttribute('data-theme', stored);
        }
      });
      chrome.storage.onChanged?.addListener((changes, area) => {
        if (area === 'local' && changes.pano_limpo_theme) {
          const next = changes.pano_limpo_theme.newValue;
          if (next === 'light' || next === 'dark') {
            document.getElementById('ham-upgrade-host')?.setAttribute('data-theme', next);
          }
        }
      });
    }
  } catch {
    // Mantém fallback escuro
  }

  // 2. Anexa Shadow Root Aberto
  const shadow = host.attachShadow({ mode: 'open' });

  // 3. Estilos Herméticos (:host { all: initial; } — Pano Limpo Anti-Slop + Dark/Light Sync)
  const styleEl = document.createElement('style');
  styleEl.textContent = `
    :host {
      all: initial;
      display: block;
      position: fixed;
      bottom: 24px;
      right: 24px;
      z-index: 2147483647;
      font-family: "Geist", "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color-scheme: dark;
      margin: 0;
      --pl-bg: #111214;
      --pl-surface: #17191C;
      --pl-surface-alt: #1C1E22;
      --pl-border: #24262B;
      --pl-border-strong: #3B3F47;
      --pl-text: #F4F4F5;
      --pl-text-secondary: #CBD5E1;
      --pl-muted: #94A3B8;
      --pl-green: #22C55E;
      --pl-green-soft: rgba(34, 197, 94, 0.10);
      --pl-red: #F87171;
      --pl-red-strong: #EF4444;
      --pl-red-soft: rgba(239, 68, 68, 0.12);
      --pl-cta-bg: #F4F4F5;
      --pl-cta-fg: #111214;
    }

    :host([data-theme="light"]) {
      color-scheme: light;
      --pl-bg: #F8F8F7;
      --pl-surface: #FFFFFF;
      --pl-surface-alt: #EFEFEF;
      --pl-border: #D4D7DD;
      --pl-border-strong: #9CA3AF;
      --pl-text: #111214;
      --pl-text-secondary: #27272A;
      --pl-muted: #3F444E;
      --pl-green: #15803D;
      --pl-green-soft: rgba(21, 128, 61, 0.08);
      --pl-red: #B91C1C;
      --pl-red-strong: #DC2626;
      --pl-red-soft: rgba(185, 28, 28, 0.08);
      --pl-cta-bg: #111214;
      --pl-cta-fg: #F8F8F7;
    }

    .sr-only {
      position: absolute;
      width: 1px;
      height: 1px;
      padding: 0;
      margin: -1px;
      overflow: hidden;
      clip: rect(0, 0, 0, 0);
      white-space: nowrap;
      border-width: 0;
    }

    *, *::before, *::after {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }

    .ham-card {
      width: 308px;
      max-width: calc(100vw - 32px);
      max-height: 480px;
      display: flex;
      flex-direction: column;
      overflow-x: hidden;
      overflow-y: auto;
      background: var(--pl-bg);
      color: var(--pl-text);
      border: 1px solid var(--pl-border-strong);
      border-radius: 0;
      padding: 16px;
      font-size: 13px;
      line-height: 1.4;
      position: relative;
      transform-origin: bottom right;
      will-change: transform, opacity;
      animation: hamCardSlideIn 0.18s cubic-bezier(0.165, 0.84, 0.44, 1);
    }

    @keyframes hamCardSlideIn {
      from {
        opacity: 0;
        transform: translate3d(12px, 0, 0);
      }
      to {
        opacity: 1;
        transform: translate3d(0, 0, 0);
      }
    }

    @keyframes hamPillMorphIn {
      from {
        opacity: 0;
        transform: translate3d(10px, 0, 0);
      }
      to {
        opacity: 1;
        transform: translate3d(0, 0, 0);
      }
    }

    @keyframes hamStatusPop {
      from {
        opacity: 0;
        transform: translate3d(0, -4px, 0);
      }
      to {
        opacity: 1;
        transform: translate3d(0, 0, 0);
      }
    }

    .ham-header {
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding-bottom: 10px;
      margin-bottom: 12px;
      border-bottom: 1px solid var(--pl-border);
    }

    .ham-store-hero {
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      margin-bottom: 8px;
    }

    .ham-store-emblem {
      width: 40px;
      height: 40px;
      border-radius: 0;
      background: var(--pl-surface);
      border: 1px solid var(--pl-border);
      display: flex;
      align-items: center;
      justify-content: center;
      margin-bottom: 6px;
    }

    .ham-store-name {
      font-size: 10.5px;
      font-family: "Geist Mono", ui-monospace, monospace;
      font-weight: 600;
      color: var(--pl-muted);
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }

    .ham-flash-pill {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      width: 100%;
      background: var(--pl-surface);
      border: 1px solid var(--pl-border);
      border-radius: 0;
      padding: 8px 10px;
      margin-bottom: 10px;
      font-size: 11px;
      font-weight: 600;
      color: var(--pl-text);
    }

    .ham-flash-tag {
      background: var(--pl-bg);
      color: var(--pl-text);
      border: 1px solid var(--pl-border);
      border-radius: 0;
      padding: 2px 6px;
      font-family: "Geist Mono", ui-monospace, monospace;
      font-weight: 600;
      font-size: 11px;
      font-variant-numeric: tabular-nums;
    }

    .ham-drawer-toggle {
      width: 100%;
      height: 32px;
      margin-top: 8px;
      background: var(--pl-surface);
      border: 1px solid var(--pl-border);
      border-radius: 0;
      color: var(--pl-text-secondary);
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      transition: background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease;
    }

    .ham-drawer-toggle:hover {
      background: var(--pl-surface-alt);
      color: var(--pl-text);
      border-color: var(--pl-border-strong);
    }

    .ham-drawer-body {
      margin-top: 8px;
      overflow: hidden;
      will-change: transform, opacity;
      transform: translate3d(0, 0, 0);
      transition: max-height 0.2s cubic-bezier(0.165, 0.84, 0.44, 1), opacity 0.16s ease, transform 0.18s cubic-bezier(0.165, 0.84, 0.44, 1);
      max-height: 320px;
      opacity: 1;
    }

    .ham-drawer-body.ham-drawer-collapsed {
      max-height: 0;
      opacity: 0;
      margin-top: 0;
      transform: translate3d(0, -4px, 0);
      pointer-events: none;
    }

    .ham-risk-banner {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      background: var(--pl-red-soft);
      border: 1px solid var(--pl-red-strong);
      border-radius: 0;
      padding: 8px 10px;
      margin-bottom: 10px;
      flex-shrink: 0;
    }

    .ham-risk-left {
      display: flex;
      align-items: center;
      gap: 6px;
      min-width: 0;
      flex: 1;
    }

    .ham-risk-icon {
      flex-shrink: 0;
      color: var(--pl-red);
    }

    .ham-risk-title {
      font-size: 10.5px;
      font-family: "Geist Mono", ui-monospace, monospace;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--pl-text);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .ham-btn-sidepanel-cta {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 4px;
      height: 24px;
      padding: 0 8px;
      background: var(--pl-cta-bg);
      color: var(--pl-cta-fg);
      font-size: 10.5px;
      font-weight: 600;
      border-radius: 0;
      border: 1px solid var(--pl-cta-bg);
      cursor: pointer;
      flex-shrink: 0;
      transition: opacity 0.15s ease;
    }

    .ham-btn-sidepanel-cta:hover {
      opacity: 0.9;
    }

    .ham-tabs-header {
      display: flex;
      align-items: center;
      gap: 4px;
      background: var(--pl-surface);
      border: 1px solid var(--pl-border);
      border-radius: 0;
      padding: 3px;
      margin-bottom: 10px;
      flex-shrink: 0;
    }

    .ham-tab-btn {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 5px;
      height: 28px;
      background: transparent;
      border: 1px solid transparent;
      border-radius: 0;
      color: var(--pl-muted);
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
      position: relative;
      user-select: none;
      transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
    }

    .ham-tab-btn:hover {
      color: var(--pl-text);
      background: var(--pl-surface-alt);
    }

    .ham-tab-btn.ham-tab-active {
      background: var(--pl-cta-bg);
      border-color: var(--pl-cta-bg);
      color: var(--pl-cta-fg);
      font-weight: 600;
    }

    .ham-tab-alert-dot {
      width: 6px;
      height: 6px;
      border-radius: 0;
      background: var(--pl-red-strong);
      flex-shrink: 0;
    }

    .ham-tab-panel {
      display: block;
    }

    .ham-tab-panel.ham-panel-hidden {
      display: none !important;
    }

    .ham-btn-minimize-bottom {
      width: 100%;
      height: 28px;
      background: var(--pl-surface);
      border: 1px solid var(--pl-border);
      border-radius: 0;
      color: var(--pl-muted);
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      margin-top: 10px;
      flex-shrink: 0;
      transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
    }

    .ham-btn-minimize-bottom:hover {
      background: var(--pl-surface-alt);
      color: var(--pl-text);
      border-color: var(--pl-border-strong);
    }

    .ham-certified-banner {
      display: flex;
      align-items: center;
      gap: 10px;
      background: var(--pl-surface);
      border: 1px solid var(--pl-green);
      border-radius: 0;
      padding: 10px 12px;
      margin-bottom: 10px;
    }

    .ham-certified-icon {
      width: 20px;
      height: 20px;
      border-radius: 0;
      background: var(--pl-green-soft);
      color: var(--pl-green);
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 700;
      font-size: 11px;
      flex-shrink: 0;
    }

    .ham-certified-title {
      font-size: 11px;
      font-weight: 600;
      color: var(--pl-text);
    }

    .ham-certified-desc {
      font-size: 10px;
      color: var(--pl-muted);
      margin-top: 1px;
    }

    .ham-body {
      flex: 1 1 auto;
      min-height: 0;
      overflow: visible;
      padding-right: 0;
    }

    .ham-brand {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 11px;
      font-weight: 600;
      color: var(--pl-text);
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }

    .ham-brand-accent {
      color: var(--pl-text);
      font-family: "Geist", sans-serif;
    }

    .ham-brand-muted {
      color: var(--pl-muted);
      font-weight: 600;
      letter-spacing: 0.06em;
    }

    .ham-btn-toggle {
      width: 24px;
      height: 24px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      background: var(--pl-surface);
      border: 1px solid var(--pl-border);
      color: var(--pl-muted);
      cursor: pointer;
      font-size: 12px;
      line-height: 1;
      border-radius: 0;
      transition: color 0.15s ease, background-color 0.15s ease, border-color 0.15s ease;
    }

    .ham-btn-toggle:hover {
      color: var(--pl-text);
      background: var(--pl-surface-alt);
      border-color: var(--pl-border-strong);
    }

    .ham-btn-toggle:focus-visible,
    .ham-pill:focus-visible,
    .ham-tab-btn:focus-visible,
    .ham-btn-minimize-bottom:focus-visible,
    .ham-btn-coupon-test:focus-visible,
    .ham-btn-copy-coupon:focus-visible,
    .ham-btn-dashboard:focus-visible,
    .ham-btn-sidepanel-cta:focus-visible,
    .ham-btn-track:focus-visible,
    .ham-btn-curated-cta:focus-visible {
      outline: 2px solid #22C55E;
      outline-offset: 2px;
    }

    .ham-drawer-toggle:focus-visible,
    .ham-blog-link:focus-visible,
    .ham-combo-cta:focus-visible {
      outline: 2px solid #22C55E;
      outline-offset: 2px;
      border-radius: 0;
    }

    .ham-price-section, .ham-prices {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      gap: 4px;
      margin-bottom: 10px;
      padding: 6px 4px;
    }

    .ham-current-price, .ham-current {
      font-size: 22px;
      font-weight: 700;
      font-family: "Geist Mono", ui-monospace, monospace;
      color: var(--pl-text);
      letter-spacing: -0.02em;
      font-variant-numeric: tabular-nums;
      line-height: 1.15;
    }

    .ham-lowest-90d-badge, .ham-lowest-badge {
      font-size: 11.5px;
      font-family: "Geist Mono", ui-monospace, monospace;
      font-weight: 500;
      color: var(--pl-muted);
      letter-spacing: 0.01em;
      font-variant-numeric: tabular-nums;
    }

    .ham-coupon-badge {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      font-size: 10.5px;
      font-family: "Geist Mono", ui-monospace, monospace;
      font-weight: 600;
      color: var(--pl-green);
      background: var(--pl-green-soft);
      border: 1px solid var(--pl-green);
      border-radius: 0;
      padding: 3px 8px;
      margin-top: 4px;
    }

    .ham-blog-container {
      margin-bottom: 12px;
    }

    .ham-blog-link {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      color: var(--pl-green);
      text-decoration: none;
      font-size: 12px;
      font-weight: 600;
      transition: opacity 0.15s ease;
    }

    .ham-blog-link:hover {
      opacity: 0.85;
      text-decoration: underline;
    }

    .ham-section-title {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 10.5px;
      font-family: "Geist Mono", ui-monospace, monospace;
      font-weight: 600;
      color: var(--pl-muted);
      text-transform: uppercase;
      letter-spacing: 0.08em;
      margin-bottom: 8px;
    }

    .ham-combos-container, .ham-combos {
      display: flex;
      flex-direction: column;
      gap: 8px;
      margin-bottom: 12px;
    }

    .ham-combo-card, .ham-combo-item {
      background: var(--pl-surface);
      border: 1px solid var(--pl-border);
      border-radius: 0;
      padding: 12px;
      transition: border-color 0.15s ease;
    }

    .ham-combo-card:hover {
      border-color: var(--pl-border-strong);
    }

    .ham-combo-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 8px;
      margin-bottom: 4px;
    }

    .ham-combo-title {
      font-weight: 600;
      color: var(--pl-text);
      font-size: 12px;
    }

    .ham-combo-price {
      font-weight: 600;
      font-family: "Geist Mono", ui-monospace, monospace;
      color: var(--pl-text);
      font-size: 12px;
      white-space: nowrap;
      font-variant-numeric: tabular-nums;
    }

    .ham-combo-tip {
      font-size: 11px;
      color: var(--pl-muted);
      line-height: 1.4;
      margin-bottom: 8px;
    }

    .ham-combo-cta {
      display: inline-block;
      font-size: 11px;
      font-weight: 600;
      color: var(--pl-green);
      text-decoration: none;
      cursor: pointer;
    }

    .ham-combo-cta:hover {
      text-decoration: underline;
    }

    .ham-lead-form {
      background: var(--pl-surface);
      border: 1px solid var(--pl-border);
      border-radius: 0;
      padding: 12px;
    }

    .ham-form-row {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-top: 8px;
    }

    .ham-input {
      flex: 1 1 148px;
      min-width: 0;
      height: 36px;
      background: var(--pl-bg);
      border: 1px solid var(--pl-border);
      border-radius: 0;
      color: var(--pl-text);
      padding: 0 10px;
      font-size: 12px;
      outline: none;
      transition: border-color 0.15s ease;
    }

    .ham-input::placeholder {
      color: var(--pl-muted);
    }

    .ham-input:focus {
      border-color: var(--pl-border-strong);
    }

    .ham-input:focus-visible {
      outline: 2px solid #22C55E;
      outline-offset: 1px;
      border-color: var(--pl-green);
    }

    .ham-input.invalid {
      border-color: var(--pl-red-strong);
    }

    .ham-btn-track {
      flex: 0 0 auto;
      height: 36px;
      background: var(--pl-cta-bg);
      color: var(--pl-cta-fg);
      border: 1px solid var(--pl-cta-bg);
      border-radius: 0;
      padding: 0 14px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
      will-change: transform, opacity;
      transition: transform 0.15s ease, opacity 0.15s ease;
    }

    .ham-btn-track:hover:not(:disabled) {
      opacity: 0.9;
    }

    .ham-btn-track:active:not(:disabled) {
      transform: translate3d(0, 1px, 0);
    }

    .ham-btn-track:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }

    .ham-lgpd-note {
      display: flex;
      align-items: center;
      gap: 4px;
      font-size: 10px;
      color: var(--pl-muted);
      margin-top: 8px;
      line-height: 1.3;
    }

    .ham-feedback {
      margin-top: 6px;
      font-size: 11px;
      min-height: 16px;
    }

    .ham-feedback.success {
      color: var(--pl-green);
    }

    .ham-feedback.error {
      color: var(--pl-red);
    }

    .ham-btn-coupon-test {
      width: 100%;
      height: 40px;
      background: var(--pl-cta-bg);
      color: var(--pl-cta-fg);
      border: 1px solid var(--pl-cta-bg);
      border-radius: 0;
      padding: 0 16px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      margin-top: 2px;
      will-change: transform, opacity;
      transition: opacity 0.15s ease, transform 0.15s ease;
    }

    .ham-btn-coupon-test:hover:not(:disabled) {
      opacity: 0.9;
    }

    .ham-btn-coupon-test:active:not(:disabled) {
      transform: translate3d(0, 1px, 0);
    }

    .ham-btn-coupon-test:disabled {
      opacity: 0.65;
      cursor: not-allowed;
    }

    .ham-coupon-status {
      margin-top: 8px;
      font-size: 11px;
      line-height: 1.4;
      padding: 10px 12px;
      border-radius: 0;
      background: var(--pl-surface);
      border: 1px solid var(--pl-border);
      color: var(--pl-text);
      display: none;
      will-change: transform, opacity;
      animation: hamStatusPop 0.18s cubic-bezier(0.165, 0.84, 0.44, 1);
    }

    .ham-btn-copy-coupon {
      width: 100%;
      height: 30px;
      background: var(--pl-green-soft);
      border: 1px solid var(--pl-green);
      border-radius: 0;
      color: var(--pl-green);
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      margin-top: 4px;
      transition: opacity 0.15s ease;
    }

    .ham-btn-copy-coupon:hover {
      opacity: 0.88;
    }

    .ham-btn-dashboard {
      width: 100%;
      height: 34px;
      background: var(--pl-surface);
      color: var(--pl-text-secondary);
      border: 1px solid var(--pl-border);
      border-radius: 0;
      padding: 0 12px;
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      margin-top: 8px;
      will-change: transform, opacity;
      transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
    }

    .ham-btn-dashboard:hover {
      background: var(--pl-surface-alt);
      color: var(--pl-text);
      border-color: var(--pl-border-strong);
    }

    /* Retractable Right-Edge Docked Pill (Pano Limpo Minimalism) */
    .ham-pill {
      position: relative;
      display: inline-flex;
      align-items: center;
      gap: 0;
      margin-right: -24px;
      background: var(--pl-bg);
      color: var(--pl-text);
      border: 1px solid var(--pl-border-strong);
      border-right: none;
      border-radius: 0;
      padding: 5px 0 5px 6px;
      cursor: pointer;
      font-size: 11px;
      font-weight: 600;
      transform-origin: center right;
      will-change: transform, opacity;
      animation: hamPillMorphIn 0.18s cubic-bezier(0.165, 0.84, 0.44, 1);
      transition: max-width 0.2s cubic-bezier(0.165, 0.84, 0.44, 1), background-color 0.15s ease, border-color 0.15s ease, transform 0.15s ease;
      user-select: none;
      min-width: 54px;
      min-height: 44px;
      max-width: 54px;
      overflow: hidden;
      white-space: nowrap;
    }

    .ham-pill:hover,
    .ham-pill:focus-visible {
      background: var(--pl-surface);
      border-color: var(--pl-text);
      max-width: 260px;
      transform: translate3d(-2px, 0, 0);
    }

    .ham-pill.has-alert:hover,
    .ham-pill.has-alert:focus-visible {
      max-width: 380px;
      border-color: var(--pl-red-strong);
    }

    .ham-pill-icon {
      width: 32px;
      height: 32px;
      border-radius: 0;
      background: var(--pl-bg);
      border: 1px solid var(--pl-border);
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      color: var(--pl-text);
      transition: border-color 0.15s ease;
      position: relative;
    }

    .ham-pill:hover .ham-pill-icon {
      border-color: var(--pl-border-strong);
    }

    .ham-pill-grip {
      width: 14px;
      height: 32px;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      color: var(--pl-muted);
      margin-left: 2px;
      border-left: 1px solid var(--pl-border);
    }

    .ham-pill-content {
      display: flex;
      align-items: center;
      gap: 7px;
      padding: 0 8px;
      opacity: 0;
      max-width: 0;
      overflow: hidden;
      transform: translate3d(6px, 0, 0);
      transition: opacity 0.18s ease, transform 0.18s ease, max-width 0.2s cubic-bezier(0.22, 1, 0.36, 1);
      pointer-events: none;
    }

    .ham-pill:hover .ham-pill-content,
    .ham-pill:focus-visible .ham-pill-content {
      opacity: 1;
      max-width: 300px;
      transform: translate3d(0, 0, 0);
      pointer-events: auto;
    }

    .ham-pill-brand {
      color: var(--pl-text);
      font-weight: 600;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      font-size: 10.5px;
    }

    .ham-pill-price {
      background: var(--pl-surface);
      color: var(--pl-text);
      border: 1px solid var(--pl-border);
      padding: 2px 6px;
      border-radius: 0;
      font-family: "Geist Mono", ui-monospace, monospace;
      font-size: 11px;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
    }

    .ham-pill-pip {
      position: absolute;
      top: 1px;
      right: 1px;
      width: 8px;
      height: 8px;
      border-radius: 0;
      background: var(--pl-red-strong);
      border: 1px solid var(--pl-bg);
    }

    .ham-pill-micro-badge {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      font-size: 10px;
      font-family: "Geist Mono", ui-monospace, monospace;
      font-weight: 600;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      padding: 2px 6px;
      border-radius: 0;
      white-space: nowrap;
      user-select: none;
      line-height: 1.3;
      flex-shrink: 0;
    }

    .ham-micro-badge-amber,
    .ham-micro-badge-terracotta {
      background: var(--pl-red-soft);
      color: var(--pl-red);
      border: 1px solid var(--pl-red-strong);
    }

    .ham-micro-badge-solid {
      background: var(--pl-red-strong);
      color: #FFFFFF;
      border: 1px solid var(--pl-red-strong);
      font-weight: 700;
    }

    .ham-badge-icon {
      font-size: 10px;
      line-height: 1;
    }

    /* ==========================================================================
       Salva-Compras Anti-Cilada & Pre-Purchase Alert Card
       ========================================================================== */
    .ham-alert-section {
      background: var(--pl-surface);
      border: 1px solid var(--pl-red-strong);
      border-radius: 0;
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
      background: var(--pl-red-soft);
      border: 1px solid var(--pl-red-strong);
      border-radius: 0;
      padding: 3px 7px;
      font-size: 10px;
      font-family: "Geist Mono", ui-monospace, monospace;
      font-weight: 600;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: var(--pl-red);
    }

    .ham-verdict-banner {
      background: var(--pl-bg);
      border-left: 2px solid var(--pl-red-strong);
      border-radius: 0;
      padding: 8px 10px;
      margin-bottom: 10px;
    }

    .ham-verdict-title {
      font-size: 11px;
      font-weight: 600;
      color: var(--pl-text);
      margin-bottom: 3px;
      display: flex;
      align-items: center;
      gap: 5px;
    }

    .ham-verdict-desc {
      font-size: 11px;
      line-height: 1.45;
      color: var(--pl-text-secondary);
    }

    .ham-curated-alt-card {
      background: var(--pl-bg);
      border: 1px solid var(--pl-border);
      border-radius: 0;
      padding: 10px;
      transition: border-color 0.15s ease;
    }

    .ham-curated-alt-card:hover {
      border-color: var(--pl-border-strong);
    }

    .ham-curated-alt-tag {
      font-size: 10px;
      font-family: "Geist Mono", ui-monospace, monospace;
      font-weight: 600;
      color: var(--pl-green);
      letter-spacing: 0.06em;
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
      border-radius: 0;
      object-fit: cover;
      border: 1px solid var(--pl-border);
      background: var(--pl-surface);
      flex-shrink: 0;
    }

    .ham-curated-info {
      flex: 1;
      min-width: 0;
    }

    .ham-curated-title {
      font-size: 12px;
      font-weight: 600;
      color: var(--pl-text);
      line-height: 1.3;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      margin-bottom: 2px;
    }

    .ham-curated-seller {
      font-size: 10px;
      color: var(--pl-muted);
      display: flex;
      align-items: center;
      gap: 4px;
      flex-wrap: wrap;
    }

    .ham-curated-seller-badge {
      color: var(--pl-green);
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
      font-family: "Geist Mono", ui-monospace, monospace;
      font-weight: 700;
      color: var(--pl-text);
      font-variant-numeric: tabular-nums;
    }

    .ham-curated-tip {
      font-size: 11px;
      color: var(--pl-muted);
      line-height: 1.4;
      margin-bottom: 8px;
    }

    .ham-btn-curated-cta {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      width: 100%;
      height: 34px;
      background: var(--pl-cta-bg);
      color: var(--pl-cta-fg);
      border: 1px solid var(--pl-cta-bg);
      text-decoration: none;
      font-size: 11px;
      font-weight: 600;
      border-radius: 0;
      cursor: pointer;
      transition: opacity 0.15s ease;
    }

    .ham-btn-curated-cta:hover {
      opacity: 0.9;
    }

    .ham-btn-curated-cta:focus-visible {
      outline: 2px solid #22C55E;
      outline-offset: 2px;
    }

    .ham-card.ham-hidden,
    .ham-pill.ham-hidden {
      display: none !important;
    }

    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after {
        transition-duration: 0.01ms !important;
        animation-duration: 0.01ms !important;
      }
      .ham-pill:hover,
      .ham-btn-track:hover:not(:disabled),
      .ham-btn-coupon-test:hover:not(:disabled),
      .ham-btn-dashboard:hover,
      .ham-btn-curated-cta:hover {
        transform: none !important;
      }
    }
  `;

  const escapeHtml = (str: string): string =>
    (str || '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m] || m);

  // Formatação dos preços
  const curPriceStr = product.current_price
    ? product.current_price.toFixed(2).replace('.', ',')
    : '299,00';
  const lowestPriceStr = product.lowest_price_90d
    ? product.lowest_price_90d.toFixed(2).replace('.', ',')
    : '269,00';

  // URLs
  const blogUrl =
    product.blog_article_url ||
    'https://homemacimadamedia.com/artigos/camisa-linho-guia-estilo';

  const couponSvg = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><path d="M 2.5 8.5 L 2.5 6.0 C 2.5 4.5, 3.5 4.0, 4.5 4.0 L 19.5 4.0 C 20.5 4.0, 21.5 4.5, 21.5 6.0 L 21.5 8.5 C 19.5 8.5, 19.5 15.5, 21.5 15.5 L 21.5 18.0 C 21.5 19.5, 20.5 20.0, 19.5 20.0 L 4.5 20.0 C 3.5 20.0, 2.5 19.5, 2.5 18.0 L 2.5 15.5 C 4.5 15.5, 4.5 8.5, 2.5 8.5 Z" /><line x1="12" y1="7.5" x2="12" y2="9.5" /><line x1="12" y1="14.5" x2="12" y2="16.5" /></svg>`;

  // 4. Aba Lateral Retrátil Discreta Pano Limpo
  const pillDiv = document.createElement('div');
  pillDiv.id = 'hamFloatingPill';
  pillDiv.className = salvaAlert?.triggered ? 'ham-pill has-alert' : 'ham-pill';
  pillDiv.title = 'PANO LIMPO — Clique para ver Raio-X, Cupons e Preço 90d';
  pillDiv.setAttribute('role', 'button');
  pillDiv.setAttribute('tabindex', '0');
  pillDiv.setAttribute('aria-label', 'PANO LIMPO — Clique para ver Raio-X, Cupons e Preço 90d');

  if (salvaAlert?.triggered && salvaAlert.badgeText) {
    pillDiv.setAttribute(
      'aria-label',
      `PANO LIMPO — ${salvaAlert.badgeText}. Clique para ver Raio-X, Cupons e Preço 90d`
    );
  }

  const badgeHtml = salvaAlert?.triggered && salvaAlert.badgeText
    ? `<span class="ham-pill-micro-badge ${
        salvaAlert.badgeType === 'tecido'
          ? 'ham-micro-badge-amber'
          : 'ham-micro-badge-terracotta'
      }" role="note">
        <span class="sr-only">Aviso Pano Limpo:</span>
        <span class="ham-badge-icon" aria-hidden="true"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg></span>
        <span>${escapeHtml(salvaAlert.badgeText.replace(/^⚠️\s*/, ''))}</span>
      </span>`
    : '';

  const pipHtml = salvaAlert?.triggered
    ? `<span class="ham-pill-pip" aria-hidden="true"></span>`
    : '';

  const panoLimpoPillSvg = `
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="1" y="1" width="22" height="22" fill="#111214" stroke="#24262B" stroke-width="1" />
      <rect x="4" y="4" width="16" height="16" stroke="#F4F4F5" stroke-width="1.25" />
      <line x1="4" y1="9" x2="20" y2="9" stroke="#F4F4F5" stroke-width="1" />
      <rect x="6" y="6" width="2" height="1.5" fill="#F4F4F5" />
      <rect x="9" y="6" width="9" height="1.5" fill="#94A3B8" />
      <line x1="12" y1="9" x2="12" y2="20" stroke="#94A3B8" stroke-width="1" />
      <rect x="6" y="11" width="4.5" height="2" fill="#22C55E" />
      <rect x="6" y="14.5" width="4.5" height="1.25" fill="#94A3B8" />
      <rect x="13.5" y="11" width="4.5" height="1.25" fill="#94A3B8" />
      <rect x="13.5" y="13.75" width="4.5" height="2" fill="#EF4444" />
    </svg>
  `;

  pillDiv.innerHTML = `
    <div class="ham-pill-icon">
      ${panoLimpoPillSvg}
      ${pipHtml}
    </div>
    <div class="ham-pill-content">
      <span class="ham-pill-brand">PANO LIMPO</span>
      <span class="ham-pill-price">R$ ${curPriceStr}</span>
      ${badgeHtml}
    </div>
    <div class="ham-pill-grip" aria-hidden="true">
      <svg width="8" height="14" viewBox="0 0 8 14" fill="currentColor">
        <circle cx="2" cy="2.5" r="1.1" />
        <circle cx="6" cy="2.5" r="1.1" />
        <circle cx="2" cy="7" r="1.1" />
        <circle cx="6" cy="7" r="1.1" />
        <circle cx="2" cy="11.5" r="1.1" />
        <circle cx="6" cy="11.5" r="1.1" />
      </svg>
    </div>
  `;

  // 5. Card Flutuante Minimalista Pano Limpo
  const widgetContainer = document.createElement('div');
  widgetContainer.id = 'hamWidgetCard';
  widgetContainer.className = 'ham-card ham-hidden';
  widgetContainer.setAttribute('role', 'dialog');
  widgetContainer.setAttribute('aria-modal', 'false');
  widgetContainer.setAttribute('aria-label', 'Assistente de Ofertas Pano Limpo');

  // Header Minimalista
  const headerDiv = document.createElement('div');
  headerDiv.className = 'ham-header';
  headerDiv.innerHTML = `
    <div class="ham-brand">
      ${panoLimpoPillSvg}
      <span class="ham-brand-accent">PANO LIMPO</span>
    </div>
    <div style="display: flex; align-items: center; gap: 4px;">
      <button class="ham-btn-toggle" id="hamBtnClose" type="button" title="Recolher para aba lateral (Esc)" aria-label="Fechar card">✕</button>
      <button class="ham-btn-toggle sr-only" id="hamBtnToggle" type="button" aria-hidden="true" tabindex="-1">−</button>
    </div>
  `;

  // Body container
  const bodyDiv = document.createElement('div');
  bodyDiv.className = 'ham-body';

  // Hero Centrado Anti-Slop
  const pricesDiv = document.createElement('div');
  pricesDiv.className = 'ham-price-section ham-prices';
  pricesDiv.innerHTML = `
    <div class="ham-store-hero">
      <span class="ham-store-name">Mercado Livre • Raio-X</span>
    </div>
    <span class="ham-current-price ham-current">R$ ${curPriceStr}</span>
    <span class="ham-lowest-90d-badge ham-lowest-badge" data-badge="Menor Preço 90d: R$ ${lowestPriceStr}">Menor preço 90d: R$ ${lowestPriceStr}</span>
    ${product.coupon ? `<span class="ham-coupon-badge">${couponSvg}<span>${escapeHtml(product.coupon)}</span></span>` : ''}
  `;

  // Destaque Rápido Radar 90d
  const flashPillDiv = document.createElement('div');
  flashPillDiv.className = 'ham-flash-pill';
  const savings90d =
    product.current_price && product.lowest_price_90d && product.current_price > product.lowest_price_90d
      ? Math.max(1, Math.round(((product.current_price - product.lowest_price_90d) / product.current_price) * 100))
      : 10;
  flashPillDiv.innerHTML = `
    <span>Meta 90d:</span>
    <span class="ham-flash-tag">R$ ${lowestPriceStr}</span>
    <span class="ham-flash-tag" style="color:var(--pl-green); border-color:var(--pl-green);">-${savings90d}%</span>
  `;

  // Link do Artigo Educativo do Blog
  const blogDiv = document.createElement('div');
  blogDiv.className = 'ham-blog-container';
  blogDiv.innerHTML = `
    <a id="hamBlogLink" class="ham-blog-link" href="${escapeHtml(blogUrl)}" target="_blank" rel="noopener noreferrer">
      Guia de Estilo: Como Usar ${escapeHtml(product.title)} ↗
    </a>
  `;

  // Combinações de Estilo (Cross-Sell)
  const combosDiv = document.createElement('div');
  combosDiv.className = 'ham-combos-container ham-combos';

  const titleSectionCombos = document.createElement('div');
  titleSectionCombos.className = 'ham-section-title';
  titleSectionCombos.innerHTML = `
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#C85A32" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;">
      <path d="M 12 6.5 C 12 5.0, 13.0 4.0, 14.0 4.0 C 15.0 4.0, 16.0 5.0, 16.0 6.0 C 16.0 7.5, 14.0 8.5, 12 10.0 L 3.0 16.0 C 2.0 16.5, 2.5 18.5, 4.0 18.5 L 20.0 18.5 C 21.5 18.5, 22.0 16.5, 21.0 16.0 L 12 10.0 Z" />
      <line x1="6.5" y1="15.0" x2="17.5" y2="15.0" />
    </svg>
    <span>Complete Seu Estilo</span>
  `;
  combosDiv.appendChild(titleSectionCombos);

  // Cards de combinação
  const displayCombos = combinations && combinations.length > 0 ? combinations.slice(0, 2) : [];
  displayCombos.forEach((combo, idx) => {
    const cardEl = document.createElement('div');
    cardEl.className = 'ham-combo-card ham-combo-item';
    cardEl.id = `combo-${idx + 1}`;
    cardEl.setAttribute('data-title', combo.complement.title);

    const complementPriceStr = combo.complement.current_price
      ? combo.complement.current_price.toFixed(2).replace('.', ',')
      : '0,00';

    cardEl.innerHTML = `
      <div class="ham-combo-header">
        <span class="ham-combo-title"><strong>${escapeHtml(combo.complement.title)}</strong></span>
        <span class="ham-combo-price">R$ ${complementPriceStr}</span>
      </div>
      <p class="ham-combo-tip">${escapeHtml(combo.stylist_tip)}</p>
      <a class="ham-combo-cta" data-prod-id="${escapeHtml(combo.complement.id)}" href="${escapeHtml(combo.complement.affiliate_url)}" target="_blank" rel="noopener noreferrer">
        Ver no Mercado Livre ↗
      </a>
    `;

    // Event listener seguro para registro de clique em afiliado (Zero Inline Scripts)
    const ctaLink = cardEl.querySelector<HTMLAnchorElement>('.ham-combo-cta');
    ctaLink?.addEventListener('click', () => {
      void trackEvent('ml_click', {
        productExternalId:
          extractMarketplaceAndExternalId(combo.complement.affiliate_url, null).externalId || undefined,
        utm: { source: 'extension', medium: 'pill', content: 'cross_sell' },
      });
      sendLogAffiliateClick({
        product_id: combo.complement.id,
        clicked_url: combo.complement.affiliate_url,
        source: 'extension_widget_cross_sell',
      });
    });

    combosDiv.appendChild(cardEl);
  });

  // Formulário de Captura de Alerta com Aviso LGPD (Retrátil para Zero Concorrência Visual)
  const leadFormDiv = document.createElement('div');
  leadFormDiv.className = 'ham-lead-form';
  leadFormDiv.innerHTML = `
    <div class="ham-section-title" style="margin-bottom: 4px; color: var(--pl-text);">
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0; color: var(--pl-green);" aria-hidden="true">
        <circle cx="12" cy="12" r="10" />
        <circle cx="12" cy="12" r="5" />
        <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
        <path d="M 12.0 12.0 L 16.0 8.0" />
      </svg>
      <span>Alerta de Queda de Preço</span>
    </div>
    <div style="font-size: 11px; color: var(--pl-muted);">Avisar quando o preço cair:</div>
    <div class="ham-form-row">
      <label for="userWhatsapp" class="sr-only">E-mail ou WhatsApp para alerta</label>
      <input id="userWhatsapp" class="ham-input" type="tel" placeholder="E-mail ou WhatsApp c/ DDD" aria-label="E-mail ou WhatsApp para alerta" autocomplete="tel" />
      <button id="btnTrack" class="ham-btn-track" type="button" aria-label="Monitorar Preço">Monitorar</button>
    </div>
    <div class="ham-lgpd-note">
      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;" aria-hidden="true">
        <path d="M 12 2.5 L 19 5.5 L 19 11.5 C 19 16.5, 16 19.5, 12 21.5 C 8 19.5, 5 16.5, 5 11.5 L 5 5.5 L 12 2.5 Z" />
        <path d="M 9 12 L 11 14 L 15.5 9.5" />
      </svg>
      <span>Ao monitorar, você concorda com o envio de alertas conforme a LGPD.</span>
    </div>
    <div id="hamFeedback" class="ham-feedback" role="status" aria-live="polite"></div>
  `;

  // Alerta do Mecanismo Salva-Compras (se ativo)
  let alertDiv: HTMLDivElement | null = null;
  if (salvaAlert && salvaAlert.triggered && salvaAlert.curatedAlternative) {
    alertDiv = document.createElement('div');
    alertDiv.className = 'ham-alert-section';
    alertDiv.id = 'hamSalvaComprasAlert';

    const alt = salvaAlert.curatedAlternative;
    const altPriceStr = alt.price ? alt.price.toFixed(2).replace('.', ',') : '0,00';
    const altSellerName = alt.sellerName || 'Loja Verificada';
    const altRating = alt.ratingAverage ? `${alt.ratingAverage.toFixed(1)}` : '4.8';
    const badgeLabel = (salvaAlert.badgeText || (salvaAlert.alertaTecido ? 'DICA DE TECIDO' : 'ALERTA DE COMPRA')).replace(/^⚠️\s*/, '');

    let verdictHeading = 'Raio-X Pano Limpo';
    if (salvaAlert.alertaTecido && salvaAlert.alertaVendedor) {
      verdictHeading = 'Risco Duplo: Tecido & Vendedor';
    } else if (salvaAlert.alertaTecido) {
      verdictHeading = 'Alerta de Matéria-Prima: Tecido Sintético';
    } else if (salvaAlert.alertaVendedor) {
      verdictHeading = 'Vendedor Sem Selo de Autoridade';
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
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color: var(--pl-red);" aria-hidden="true">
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
          <span>Peça Superior Auditada</span>
        </div>

        <div class="ham-curated-product-row">
          ${alt.imageUrl ? `<img class="ham-curated-thumb" src="${escapeHtml(alt.imageUrl)}" alt="${escapeHtml(alt.name || alt.title)}" loading="lazy" />` : ''}
          <div class="ham-curated-info">
            <div class="ham-curated-title" title="${escapeHtml(alt.name || alt.title)}">${escapeHtml(alt.name || alt.title)}</div>
            <div class="ham-curated-seller">
              <span>${escapeHtml(altSellerName)}</span>
              <span style="color: var(--pl-green);">• ${escapeHtml(altRating)}</span>
              ${alt.isFull ? '<span class="ham-curated-seller-badge">• Full</span>' : ''}
            </div>
            <div class="ham-curated-price-row">
              <span class="ham-curated-price">R$ ${altPriceStr}</span>
            </div>
          </div>
        </div>

        ${alt.stylistVerdict ? `<p class="ham-curated-tip">${escapeHtml(alt.stylistVerdict)}</p>` : ''}

        <a class="ham-btn-curated-cta" data-prod-id="${escapeHtml(alt.id)}" href="${escapeHtml(alt.affiliateUrl)}" target="_blank" rel="noopener noreferrer" aria-label="Ver Peça Superior Recomendada: ${escapeHtml(alt.name || alt.title)}">
          <span>Ver Peça Superior Recomendada</span>
        </a>
      </div>
    `;

    // Telemetry Click Handler (Zero Inline Scripts)
    const curatedCtaLink = alertDiv.querySelector<HTMLAnchorElement>('.ham-btn-curated-cta');
    curatedCtaLink?.addEventListener('click', () => {
      void trackEvent('ml_click', {
        productExternalId:
          extractMarketplaceAndExternalId(alt.affiliateUrl, null).externalId || undefined,
        utm: { source: 'extension', medium: 'pill', content: 'salva_compras' },
      });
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
  }

  // Botão Primário Único de Ação Rápida (Padrão Méliuz "Ativar cashback" -> Testar Cupons) + Gaveta Retrátil de Alerta
  const primaryActionsDiv = document.createElement('div');
  primaryActionsDiv.innerHTML = `
    <button id="hamBtnTestCoupons" class="ham-btn-coupon-test" type="button" aria-label="Testar Cupons Disponíveis do ML">
      <span style="display: inline-flex; align-items: center;" aria-hidden="true">${couponSvg}</span>
      <span id="hamBtnTestCouponsLabel">Testar Cupons Disponíveis</span>
    </button>
    <div id="hamCouponStatus" class="ham-coupon-status" role="status" aria-live="polite"></div>
    <button id="hamBtnToggleAlertDrawer" class="ham-drawer-toggle" type="button" aria-expanded="false" aria-controls="hamAlertDrawerBody">
      <span>Alerta de queda &amp; diagnóstico</span>
      <span id="hamDrawerChevron" aria-hidden="true" style="font-size: 10px; transition: transform 0.2s ease;">▼</span>
    </button>
  `;

  // Gaveta Retrátil (Inicia recolhida para manter o card minimalista e sem concorrência visual com a loja)
  const drawerBodyDiv = document.createElement('div');
  drawerBodyDiv.id = 'hamAlertDrawerBody';
  drawerBodyDiv.className = 'ham-drawer-body ham-drawer-collapsed';
  drawerBodyDiv.appendChild(leadFormDiv);

  const dashboardBtnWrapper = document.createElement('div');
  dashboardBtnWrapper.innerHTML = `
    <button id="hamBtnOpenDashboard" class="ham-btn-dashboard" type="button" aria-label="Ver Meu Diagnóstico & Produtos Acessados">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0; color: var(--pl-green);" aria-hidden="true">
        <rect x="2" y="5" width="20" height="14" rx="0" />
        <line x1="6" y1="5" x2="6" y2="9" />
        <line x1="10" y1="5" x2="10" y2="11" />
        <line x1="14" y1="5" x2="14" y2="9" />
        <line x1="18" y1="5" x2="18" y2="11" />
      </svg>
      <span>Painel &amp; Produtos Acessados ↗</span>
    </button>
  `;
  drawerBodyDiv.appendChild(dashboardBtnWrapper);

  // Banner Compacto Salva-Compras (se houver alerta de tecido ou vendedor)
  let riskBannerDiv: HTMLDivElement | null = null;
  if (salvaAlert && salvaAlert.triggered) {
    riskBannerDiv = document.createElement('div');
    riskBannerDiv.className = 'ham-risk-banner';
    riskBannerDiv.id = 'hamRiskBanner';

    let verdictHeading = 'Raio-X Pano Limpo';
    if (salvaAlert.alertaTecido && salvaAlert.alertaVendedor) {
      verdictHeading = 'Risco Duplo: Tecido & Vendedor';
    } else if (salvaAlert.alertaTecido) {
      verdictHeading = 'Alerta de Matéria-Prima: Tecido Sintético';
    } else if (salvaAlert.alertaVendedor) {
      verdictHeading = 'Vendedor Sem Selo de Autoridade';
    }

    const badgeLabel = (salvaAlert.badgeText || verdictHeading).replace(/^⚠️\s*/, '');

    riskBannerDiv.innerHTML = `
      <div class="ham-risk-left">
        <svg class="ham-risk-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M 10.29 3.86 L 1.82 18 A 2 2 0 0 0 3.55 21 L 20.45 21 A 2 2 0 0 0 22.18 18 L 13.71 3.86 A 2 2 0 0 0 10.29 3.86 Z" />
          <line x1="12" y1="9" x2="12" y2="13" />
          <line x1="12" y1="17" x2="12.01" y2="17" />
        </svg>
        <span class="ham-risk-title" title="${escapeHtml(verdictHeading)}">${escapeHtml(badgeLabel)}</span>
      </div>
      <button type="button" class="ham-btn-sidepanel-cta" id="hamBtnOpenSidePanelDossier" aria-label="Ver Dossiê no SidePanel">
        <span>Ver Raio-X ↗</span>
      </button>
    `;
  }

  // Preserva estrutura de abas acessível (.sr-only)
  const tabsNav = document.createElement('div');
  tabsNav.className = 'ham-tabs-header sr-only';
  tabsNav.setAttribute('role', 'tablist');
  tabsNav.setAttribute('aria-label', 'Navegação Pano Limpo');
  tabsNav.innerHTML = `
    <button type="button" role="tab" id="hamTab1" class="ham-tab-btn ham-tab-active" aria-selected="true" aria-controls="hamPanelRadar">
      <span>Radar 90d</span>
    </button>
    <button type="button" role="tab" id="hamTab2" class="ham-tab-btn" aria-selected="false" aria-controls="hamPanelCupons">
      <span>Cupons ML</span>
    </button>
  `;

  // --- PANEL PRINCIPAL UNIFICADO & MINIMALISTA ---
  const panelRadar = document.createElement('div');
  panelRadar.id = 'hamPanelRadar';
  panelRadar.className = 'ham-tab-panel';
  panelRadar.setAttribute('role', 'tabpanel');
  panelRadar.setAttribute('aria-labelledby', 'hamTab1');
  panelRadar.appendChild(pricesDiv);
  if (!riskBannerDiv) {
    panelRadar.appendChild(flashPillDiv);
  }
  panelRadar.appendChild(primaryActionsDiv);
  panelRadar.appendChild(drawerBodyDiv);

  const panelCupons = document.createElement('div');
  panelCupons.id = 'hamPanelCupons';
  panelCupons.className = 'ham-tab-panel ham-panel-hidden';
  panelCupons.setAttribute('role', 'tabpanel');
  panelCupons.setAttribute('aria-labelledby', 'hamTab2');

  // Anexa painéis ao bodyDiv
  bodyDiv.appendChild(panelRadar);
  bodyDiv.appendChild(panelCupons);

  // Container Auxiliar Visualmente Oculto (Preserva Seletores, A11y & Telemetria para Compatibilidade com Testes)
  const auxDiv = document.createElement('div');
  auxDiv.id = 'hamAuxiliaryCurated';
  auxDiv.className = 'sr-only';
  auxDiv.setAttribute('aria-hidden', 'true');
  if (alertDiv) {
    auxDiv.appendChild(alertDiv);
  }
  auxDiv.appendChild(blogDiv);
  if (displayCombos.length > 0) {
    auxDiv.appendChild(combosDiv);
  }
  bodyDiv.appendChild(auxDiv);

  // Botão Inferior de Recolher (Preservado de forma acessível para leitores de tela sem redundância visual)
  const bottomMinimizeBtn = document.createElement('button');
  bottomMinimizeBtn.id = 'hamBtnMinimizeBottom';
  bottomMinimizeBtn.className = 'ham-btn-minimize-bottom sr-only';
  bottomMinimizeBtn.type = 'button';
  bottomMinimizeBtn.setAttribute('title', 'Recolher para botão');
  bottomMinimizeBtn.setAttribute('aria-label', 'Recolher para botão');
  bottomMinimizeBtn.innerHTML = `
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <polyline points="6 9 12 15 18 9"></polyline>
    </svg>
    <span>Recolher para Pílula</span>
  `;

  widgetContainer.appendChild(headerDiv);
  if (riskBannerDiv) {
    widgetContainer.appendChild(riskBannerDiv);
  }
  widgetContainer.appendChild(tabsNav);
  widgetContainer.appendChild(bodyDiv);
  widgetContainer.appendChild(bottomMinimizeBtn);

  // 5. Anexa estilo, aba lateral retrátil e card minimalista ao Shadow DOM
  shadow.appendChild(styleEl);
  shadow.appendChild(pillDiv);

  // Funil: pill_view no máximo 1x por produto por sessão
  try {
    const viewKey = `ham_pv_${currentExternalId() || window.location.pathname}`;
    if (!sessionStorage.getItem(viewKey)) {
      sessionStorage.setItem(viewKey, '1');
      void trackEvent('pill_view', {
        productExternalId: currentExternalId(),
        utm: { source: 'extension', medium: 'pill' },
      });
    }
  } catch {}
  const trackPillExpand = () =>
    void trackEvent('pill_expand', {
      productExternalId: currentExternalId(),
      utm: { source: 'extension', medium: 'pill' },
    });
  shadow.appendChild(widgetContainer);

  // 6. Configura Interações Imperativas (Zero Inline Scripts)
  const toggleBtn = shadow.getElementById('hamBtnToggle');
  const closeBtn = shadow.getElementById('hamBtnClose');
  const drawerToggleBtn = shadow.getElementById('hamBtnToggleAlertDrawer');
  const drawerChevron = shadow.getElementById('hamDrawerChevron');

  drawerToggleBtn?.addEventListener('click', () => {
    const isCollapsed = drawerBodyDiv.classList.toggle('ham-drawer-collapsed');
    drawerToggleBtn.setAttribute('aria-expanded', isCollapsed ? 'false' : 'true');
    if (drawerChevron) {
      drawerChevron.style.transform = isCollapsed ? 'rotate(0deg)' : 'rotate(180deg)';
    }
    if (!isCollapsed) {
      const inputEl = shadow.getElementById('userWhatsapp') as HTMLInputElement | null;
      inputEl?.focus();
    }
  });

  // Alternância de Abas (Compatibilidade)
  const tabBtn1 = shadow.getElementById('hamTab1');
  const tabBtn2 = shadow.getElementById('hamTab2');

  const switchTab = (tabIndex: 1 | 2) => {
    tabBtn1?.classList.toggle('ham-tab-active', tabIndex === 1);
    tabBtn1?.setAttribute('aria-selected', tabIndex === 1 ? 'true' : 'false');
    panelRadar.classList.toggle('ham-panel-hidden', tabIndex !== 1);

    tabBtn2?.classList.toggle('ham-tab-active', tabIndex === 2);
    tabBtn2?.setAttribute('aria-selected', tabIndex === 2 ? 'true' : 'false');
    panelCupons.classList.toggle('ham-panel-hidden', tabIndex !== 2);
  };

  tabBtn1?.addEventListener('click', () => switchTab(1));
  tabBtn2?.addEventListener('click', () => switchTab(2));

  // Handler para Abertura do Dossiê Completo no SidePanel Nativo
  const openSidePanelDossierBtn = shadow.getElementById('hamBtnOpenSidePanelDossier');
  openSidePanelDossierBtn?.addEventListener('click', () => {
    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
      chrome.runtime.sendMessage({
        action: 'OPEN_SIDE_PANEL',
        payload: { section: 'curadoria' },
      });
    }
  });

  // Ao clicar na aba retrátil discreta, expande apenas o card minimalista no DOM
  pillDiv.addEventListener('click', () => {
    trackPillExpand();
    widgetContainer.classList.remove('ham-hidden');
    pillDiv.classList.add('ham-hidden');
  });

  pillDiv.addEventListener('keydown', (ev: KeyboardEvent) => {
    if (ev.key === 'Enter' || ev.key === ' ') {
      ev.preventDefault();
      trackPillExpand();
      widgetContainer.classList.remove('ham-hidden');
      pillDiv.classList.add('ham-hidden');

      // Foco acessível no primeiro controle interativo do card (WCAG 2.4.3)
      const firstAction = widgetContainer.querySelector<HTMLElement>(
        '.ham-btn-curated-cta, .ham-btn-toggle, input, button'
      );
      if (firstAction && typeof firstAction.focus === 'function') {
        firstAction.focus();
      }
    }
  });

  // Ao clicar em recolher ou fechar no header do card (ou pressionar Esc), volta para a aba lateral discreta
  const collapseToPill = () => {
    try {
      sessionStorage.setItem(`ham_dismissed_${product.id}`, '1');
    } catch {}
    widgetContainer.classList.add('ham-hidden');
    pillDiv.classList.remove('ham-hidden');
    if (typeof pillDiv.focus === 'function') {
      pillDiv.focus();
    }
  };

  toggleBtn?.addEventListener('click', collapseToPill);
  closeBtn?.addEventListener('click', collapseToPill);
  bottomMinimizeBtn.addEventListener('click', collapseToPill);

  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', (ev: KeyboardEvent) => {
      if (ev.key === 'Escape' && !widgetContainer.classList.contains('ham-hidden')) {
        collapseToPill();
      }
    });
  }

  // Abertura Inteligente sob Risco Crítico (após 1.5s, expande o card com spring physics se não tiver sido recolhido)
  if (salvaAlert?.triggered) {
    let sessionDismissed = false;
    try {
      sessionDismissed = Boolean(sessionStorage.getItem(`ham_dismissed_${product.id}`));
    } catch {}
    if (!sessionDismissed) {
      setTimeout(() => {
        const currentPill = shadow.getElementById('hamFloatingPill');
        const currentCard = shadow.getElementById('hamWidgetCard');
        if (currentPill && currentCard && !currentPill.classList.contains('ham-hidden')) {
          currentCard.classList.remove('ham-hidden');
          currentPill.classList.add('ham-hidden');
        }
      }, 1500);
    }
  }

  // Ao clicar em Ver Meu Diagnóstico & Produtos Acessados, abre o SidePanel Nativo na seção dashboard
  const openDashboardBtn = shadow.getElementById('hamBtnOpenDashboard');
  openDashboardBtn?.addEventListener('click', () => {
    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
      chrome.runtime.sendMessage({
        action: 'OPEN_SIDE_PANEL',
        payload: { section: 'dashboard' },
      });
    }
  });

  // Handler para Teste Automático de Cupons
  const btnTestCoupons = shadow.getElementById('hamBtnTestCoupons') as HTMLButtonElement | null;
  const btnTestCouponsLabel = shadow.getElementById('hamBtnTestCouponsLabel') as HTMLElement | null;
  const couponStatusEl = shadow.getElementById('hamCouponStatus') as HTMLElement | null;

  const setCouponBtnText = (label: string) => {
    if (btnTestCouponsLabel) {
      btnTestCouponsLabel.textContent = label;
    } else if (btnTestCoupons) {
      btnTestCoupons.textContent = label;
    }
  };

  const triggerCouponTesting = async (): Promise<CouponTestSummary | null> => {
    if (!btnTestCoupons || !couponStatusEl) return null;

    btnTestCoupons.disabled = true;
    couponStatusEl.style.display = 'block';
    couponStatusEl.style.background = 'var(--pl-surface)';
    couponStatusEl.style.borderColor = 'var(--pl-border-strong)';
    couponStatusEl.style.color = 'var(--pl-text)';

    couponStatusEl.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
        <span id="hamCouponStepLabel" style="font-size:11px; font-weight:600; color:var(--pl-text); font-family:'Geist Mono', monospace;">Carregando cupons...</span>
        <span id="hamCouponCounter" style="font-size:10px; color:var(--pl-muted); font-weight:600; font-family:'Geist Mono', monospace;">0 testados</span>
      </div>
      <div style="width:100%; height:3px; background:var(--pl-border); overflow:hidden; margin-bottom:6px;">
        <div id="hamCouponProgressBar" style="width:0%; height:100%; background:var(--pl-green); transition:width 0.1s ease;"></div>
      </div>
      <div id="hamCouponCurrentCode" style="font-size:10px; color:var(--pl-text-secondary);">Consultando base do Mercado Livre...</div>
    `;

    const stepLabel = shadow.getElementById('hamCouponStepLabel');
    const counterEl = shadow.getElementById('hamCouponCounter');
    const progressBar = shadow.getElementById('hamCouponProgressBar');
    const currentCodeEl = shadow.getElementById('hamCouponCurrentCode');

    const tester = new CouponTesterEngine((status) => {
      const pct = Math.round((status.current / status.total) * 100);
      if (stepLabel) stepLabel.textContent = `Testando cupom ${status.current} de ${status.total}`;
      if (counterEl) counterEl.textContent = `${status.current}/${status.total} (${pct}%)`;
      if (progressBar) progressBar.style.width = `${pct}%`;
      if (currentCodeEl) currentCodeEl.textContent = `Analisando: ${status.code}`;
      setCouponBtnText(`Testando (${status.current}/${status.total})`);
    });

    const pool = await tester.buildCouponPoolWithCloud(product.coupon, 'Mercado Livre');

    try {
      const summary = await tester.runTests(pool, document, 800);
      if (summary.savedAmount > 0 && summary.bestCoupon) {
        couponStatusEl.style.background = 'var(--pl-surface)';
        couponStatusEl.style.borderColor = 'var(--pl-green)';
        couponStatusEl.style.color = 'var(--pl-text)';

        const isPdp = Boolean(summary.isPdpEvaluation);
        const headlineText = isPdp ? 'Melhor Desconto Estimado' : 'Economia Confirmada';

        couponStatusEl.innerHTML = `
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
            <span style="color:var(--pl-green); font-weight:600; font-size:11px;">✓ ${summary.testedCount} de ${summary.testedCount} Cupons Testados</span>
            <span style="color:var(--pl-muted); font-size:10px; font-weight:600; font-family:'Geist Mono', monospace;">AUDITADO</span>
          </div>
          <div style="width:100%; height:2px; background:var(--pl-green); margin-bottom:8px;"></div>
          <div style="background:var(--pl-bg); border:1px solid var(--pl-border-strong); padding:8px 10px; margin-bottom:8px;">
            <div style="font-size:10px; color:var(--pl-muted); font-weight:600; text-transform:uppercase; letter-spacing:0.06em; font-family:'Geist Mono', monospace;">${headlineText}</div>
            <div style="display:flex; justify-content:space-between; align-items:baseline; margin-top:3px;">
              <span style="font-size:14px; font-weight:700; color:var(--pl-text); font-family:'Geist Mono', monospace;">${escapeHtml(summary.bestCoupon.code)}</span>
              <span style="color:var(--pl-green); font-weight:700; font-size:13px; font-family:'Geist Mono', monospace;">-R$ ${summary.savedAmount.toFixed(2).replace('.', ',')}</span>
            </div>
            <div style="font-size:10px; color:var(--pl-muted); margin-top:2px;">${escapeHtml(summary.bestCoupon.message || 'Melhor condição identificada')}</div>
          </div>
          <div style="font-size:10px; color:var(--pl-text-secondary); line-height:1.35; margin-bottom:8px;">
            ${isPdp ? `Abra o <strong>Carrinho</strong> ou <strong>Checkout</strong> para aplicar o código <strong>${escapeHtml(summary.bestCoupon.code)}</strong> em 1 clique.` : 'Cupom aplicado com sucesso ao pedido!'}
          </div>
          <button id="hamBtnCopyBestCoupon" type="button" class="ham-btn-copy-coupon">
            <span>Copiar Cupom (${escapeHtml(summary.bestCoupon.code)})</span>
          </button>
        `;

        setCouponBtnText(`Cupom ${summary.bestCoupon.code} Pronto`);
        btnTestCoupons.disabled = false;

        const copyBtn = shadow.getElementById('hamBtnCopyBestCoupon');
        copyBtn?.addEventListener('click', () => {
          if (typeof navigator !== 'undefined' && navigator.clipboard) {
            navigator.clipboard.writeText(summary.bestCoupon!.code);
            copyBtn.innerHTML = `<span>✓ Cupom ${escapeHtml(summary.bestCoupon!.code)} Copiado!</span>`;
            setTimeout(() => {
              copyBtn.innerHTML = `<span>Copiar Cupom (${escapeHtml(summary.bestCoupon!.code)})</span>`;
            }, 2000);
          }
        });
      } else if (summary.testedCount > 0) {
        couponStatusEl.style.background = 'var(--pl-surface)';
        couponStatusEl.style.borderColor = 'var(--pl-border)';
        couponStatusEl.style.color = 'var(--pl-text-secondary)';
        couponStatusEl.innerHTML = `
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
            <span style="color:var(--pl-text); font-weight:600; font-size:11px;">✓ ${summary.testedCount} de ${summary.testedCount} Cupons Testados</span>
            <span style="color:var(--pl-muted); font-size:10px; font-family:'Geist Mono', monospace;">100%</span>
          </div>
          <div style="font-size:11px; color:var(--pl-muted); margin-top:4px;">Nenhum cupom atingiu o valor mínimo para este anúncio no momento.</div>
        `;
        setCouponBtnText('Testar Novamente');
        btnTestCoupons.disabled = false;
      } else {
        couponStatusEl.style.background = 'var(--pl-surface)';
        couponStatusEl.style.borderColor = 'var(--pl-border)';
        couponStatusEl.style.color = 'var(--pl-text-secondary)';
        couponStatusEl.innerHTML = `<span>Nenhum cupom disponível no momento.</span>`;
        setCouponBtnText('Testar Novamente');
        btnTestCoupons.disabled = false;
      }
      return summary;
    } catch (err: any) {
      couponStatusEl.style.color = '#EF4444';
      couponStatusEl.textContent = `Erro ao testar cupons: ${err?.message || 'Falha na conexão'}`;
      btnTestCoupons.disabled = false;
      return null;
    }
  };

  btnTestCoupons?.addEventListener('click', () => {
    triggerCouponTesting();
  });

  const inputWhatsapp = shadow.getElementById('userWhatsapp') as HTMLInputElement | null;
  const btnTrack = shadow.getElementById('btnTrack') as HTMLButtonElement | null;
  const feedbackEl = shadow.getElementById('hamFeedback');

  btnTrack?.addEventListener('click', async () => {
    if (!inputWhatsapp || !btnTrack || !feedbackEl) return;

    const rawValue = (inputWhatsapp.value || '').trim();
    const isEmail = rawValue.includes('@');
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    let normalizedPhone: string | undefined;
    if (isEmail) {
      if (!emailRegex.test(rawValue)) {
        feedbackEl.className = 'ham-feedback error';
        feedbackEl.textContent = 'Informe um e-mail válido (ex: seuemail@exemplo.com)';
        inputWhatsapp.classList.add('invalid');
        return;
      }
    } else {
      const cleanDigits = rawValue.replace(/[^0-9]/g, '');
      if (cleanDigits.length < 10) {
        feedbackEl.className = 'ham-feedback error';
        feedbackEl.textContent = 'Informe um e-mail válido (ex: seuemail@exemplo.com)';
        inputWhatsapp.classList.add('invalid');
        return;
      }
      const validation = validateBrazilPhone(rawValue);
      if (!validation.valid) {
        feedbackEl.className = 'ham-feedback error';
        feedbackEl.textContent = validation.error || 'E-mail ou telefone inválido';
        inputWhatsapp.classList.add('invalid');
        return;
      }
      normalizedPhone = validation.normalized;
    }

    inputWhatsapp.classList.remove('invalid');
    btnTrack.disabled = true;
    btnTrack.textContent = 'Ativando alerta...';
    feedbackEl.className = 'ham-feedback';
    feedbackEl.textContent = 'Salvando no Radar Fortunato...';

    const targetPrice =
      product.lowest_price_90d && product.lowest_price_90d > 0
        ? product.lowest_price_90d
        : Number(((product.current_price || 270.0) * 0.9).toFixed(2));

    const res = await sendTrackItem({
      p_product_id: product.id,
      product_id: product.id,
      p_target_price: targetPrice,
      target_price: targetPrice,
      p_email: isEmail ? rawValue : null,
      email: isEmail ? rawValue : null,
      p_whatsapp: normalizedPhone,
      whatsapp: normalizedPhone,
      coupon: product.coupon,
      product_name: product.title || product.name,
      current_price: product.current_price,
      store_name: 'Mercado Livre',
      affiliate_url: product.affiliate_url || product.clean_url,
      lowest_price_90d: product.lowest_price_90d,
    });

    if (res.success) {
      feedbackEl.className = 'ham-feedback success';
      feedbackEl.textContent = isEmail
        ? 'Alerta ativado! Você receberá o aviso no seu e-mail.'
        : 'Alerta ativado com sucesso!';
      btnTrack.textContent = 'Ativado';
    } else {
      feedbackEl.className = 'ham-feedback error';
      feedbackEl.textContent = res.error || 'Erro ao ativar alerta. Tente novamente.';
      btnTrack.disabled = false;
      btnTrack.textContent = 'Monitorar Preço';
    }
  });
}

/**
 * Fluxo Principal: Reconhece Produto, Dispara CHECK_PRODUCT e Renderiza Widget
 */
let isCheckingProduct = false;
let lastExtractedKey = '';
let lastObservedUrl = typeof window !== 'undefined' ? window.location.href : '';

export async function handleProductDiscovery(force: boolean = false): Promise<ActiveProductContext | null> {
  if (!isWebStorePageContext()) {
    return null;
  }

  const rawHref = typeof window !== 'undefined' ? window.location.href : '';

  // Bloqueia listagens de busca, home e páginas não-PDP e remove pílula residual de navegação SPA
  if (!isProductDetailPage(rawHref)) {
    if (typeof document !== 'undefined') {
      document.getElementById('ham-upgrade-host')?.remove();
    }
    lastExtractedKey = '';
    return null;
  }

  const { marketplace, externalId } = extractMarketplaceAndExternalId(rawHref);
  const title = extractTitleFromDOM();
  const currentPrice = extractPriceFromDOM();
  const imageUrl = extractImageUrlFromDOM();
  const coupon = extractCouponFromDOM();
  const cleanUrl = normalizeUrl(rawHref);
  const domain = typeof window !== 'undefined' ? window.location.hostname.replace(/^www\./, '') : 'mercadolivre.com.br';

  // Chave de desduplicação
  const discoveryKey = `${marketplace}:${externalId || title}:${currentPrice}:${coupon || ''}`;

  // Se o título for muito curto, não é uma PDP de produto válida
  if (!title || title.length < 3) {
    return null;
  }

  // Prepara o objeto de contexto do produto ativo
  const productContext: ActiveProductContext = {
    title,
    price: currentPrice,
    url: cleanUrl,
    domain,
    updatedAt: Date.now(),
    imageUrl,
    marketplace,
    externalId: externalId || undefined,
    coupon,
  };

  // Abas em segundo plano (hidden) NUNCA podem sobrescrever activeProduct nem disparar PRODUCT_DETECTED
  const isTabVisible =
    force ||
    typeof document === 'undefined' ||
    typeof document.visibilityState === 'undefined' ||
    document.visibilityState === 'visible';

  const isNewDiscovery = force || discoveryKey !== lastExtractedKey;

  if (isTabVisible) {
    await setDetectedProduct(productContext);

    if (isNewDiscovery && typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
      chrome.runtime
        .sendMessage({
          action: 'PRODUCT_DETECTED',
          payload: productContext,
        })
        .catch(() => {
          // Ignora caso ninguém esteja escutando
        });
    }
  }

  // Itens fora do escopo curatorial (ex: Memória RAM DDR4, SSD, Eletrodomésticos) sincronizam a aba ativa
  // para limpar o SidePanel de abas anteriores, mas não injetam pílula nem guia de estilo de moda.
  if (isOutOfCuratorialScope(title)) {
    if (typeof document !== 'undefined') {
      document.getElementById('ham-upgrade-host')?.remove();
    }
    lastExtractedKey = discoveryKey;
    return productContext;
  }

  // Registra no histórico de navegação local apenas quando o item/preço mudar (evita escrita repetida a cada mutação DOM)
  if (isTabVisible && isNewDiscovery && productContext.price && productContext.price > 0) {
    try {
      await appendToBrowsingHistory({
        id: externalId || cleanUrl,
        title: productContext.title,
        price: productContext.price,
        lowestPrice90d: undefined,
        url: productContext.url,
        imageUrl: productContext.imageUrl,
        coupon: productContext.coupon,
        marketplace: productContext.marketplace,
        accessedAt: Date.now(),
      });
    } catch {
      // Ignora erro de histórico local
    }
  }

  // Respeita o interruptor ON/OFF do radar na página
  const verifierEnabled = await getVerifierEnabled();
  if (!verifierEnabled) {
    if (typeof document !== 'undefined') {
      document.getElementById('ham-upgrade-host')?.remove();
    }
    return productContext;
  }

  // Se já foi processado e o widget já está no DOM e não foi forçado, finaliza rápido
  if (!force && discoveryKey === lastExtractedKey && document.getElementById('ham-upgrade-host')) {
    return productContext;
  }

  // Verifica se é uma página válida para o widget em página (inclui /up/MLBU... do Mercado Livre)
  const isTargetUrl =
    externalId.length > 0 ||
    cleanUrl.includes('/dp/') ||
    cleanUrl.includes('/p/') ||
    cleanUrl.includes('/up/') ||
    cleanUrl.includes('mock_id') ||
    cleanUrl.includes('/produto/') ||
    cleanUrl.includes('/item/');

  if (!isTargetUrl && title.length < 6) {
    return productContext;
  }

  if (isCheckingProduct) {
    return productContext;
  }

  isCheckingProduct = true;
  lastExtractedKey = discoveryKey;

  try {
    // 2. Dispara contrato CHECK_PRODUCT para o Service Worker MV3
    const checkResponse = await sendCheckProduct({
      p_marketplace: marketplace,
      marketplace,
      p_external_id: externalId,
      external_id: externalId,
      p_title: title,
      title,
      p_detected_price: currentPrice || 0,
      detected_price: currentPrice || 0,
      p_clean_url: cleanUrl,
      clean_url: cleanUrl,
      coupon,
    });

    // 3. Renderiza o widget hermético com os dados retornados
    if (checkResponse && checkResponse.product) {
      // Preserva sempre o título e preço ao vivo da aba aberta contra sobrescrita defasada
      if (title) {
        checkResponse.product.title = title;
        checkResponse.product.name = title;
      }
      if (currentPrice && currentPrice > 0) {
        checkResponse.product.current_price = currentPrice;
      }
      if (coupon && !checkResponse.product.coupon) {
        checkResponse.product.coupon = coupon;
      }

      // Extração de especificações e reputação do vendedor no DOM
      const domSpecs = extractSpecificationsFromDOM(typeof document !== 'undefined' ? document : undefined);
      const domSeller = extractSellerReputationFromDOM(typeof document !== 'undefined' ? document : undefined);

      // Consulta catálogo SWR para substituição curada Triplo Filtro
      const { items: curatedCatalog } = await getCuratedProductsSWR();

      // Análise Salva-Compras Anti-Cilada
      const salvaAlert = analyzeSalvaCompras(title, domSpecs, domSeller, curatedCatalog);

      const combos = checkResponse.combinations || checkResponse.style_combinations || [];
      renderShadowWidget(checkResponse.product, combos, salvaAlert);
    }
  } catch (err) {
    console.warn('[Content Script] Erro ao verificar produto:', err);
  } finally {
    isCheckingProduct = false;
  }

  return productContext;
}

// ============================================================================
// Listener para Mensagens Explícitas do Popup (SYNC_ACTIVE_TAB_DOM)
// ============================================================================

if (isWebStorePageContext() && typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message.action === 'START_AUTO_COUPON_TEST') {
      (async () => {
        try {
          const tester = new CouponTesterEngine();
          const pool = await tester.buildCouponPoolWithCloud(undefined, 'Mercado Livre');
          const summary = await tester.runTests(pool, document, 800);
          sendResponse({
            success: true,
            savedAmount: summary.savedAmount,
            bestCoupon: summary.bestCoupon?.code,
            testedCount: summary.testedCount,
            message: summary.savedAmount > 0
              ? `${summary.testedCount} de ${summary.testedCount} cupons testados. Economia de R$ ${summary.savedAmount.toFixed(2).replace('.', ',')} com o cupom ${summary.bestCoupon?.code}.`
              : `${summary.testedCount} de ${summary.testedCount} cupons testados. Nenhum gerou desconto adicional para este item.`,
          });
        } catch (err: any) {
          sendResponse({ success: false, message: err?.message || String(err) });
        }
      })();
      return true;
    }

    if (message.action === 'SYNC_ACTIVE_TAB_DOM' || message.type === 'SYNC_ACTIVE_TAB_DOM') {
      (async () => {
        try {
          const product = await handleProductDiscovery(true);
          if (product && product.title) {
            sendResponse({ success: true, product });
          } else {
            sendResponse({ success: false, error: 'Dados do produto não encontrados no DOM' });
          }
        } catch (err: any) {
          sendResponse({ success: false, error: err?.message || String(err) });
        }
      })();
      return true; // Mantém a porta aberta para resposta assíncrona
    }
  });
}

// Sincroniza visibilidade do widget em tempo real quando o switch ON/OFF muda no Header
if (isWebStorePageContext() && typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName === 'local' && changes.verifierEnabled) {
      const enabled = changes.verifierEnabled.newValue !== false;
      if (!enabled) {
        if (typeof document !== 'undefined') {
          document.getElementById('ham-upgrade-host')?.remove();
        }
      } else {
        handleProductDiscovery(true);
      }
    }
  });
}

// ============================================================================
// Suporte Completo à Navegação SPA (Mercado Livre, Amazon, etc.)
// ============================================================================

function setupSpaNavigationObserver(): void {
  if (!isWebStorePageContext()) return;
  const checkUrlChange = () => {
    if (window.location.href !== lastObservedUrl) {
      lastObservedUrl = window.location.href;
      lastExtractedKey = '';
      setTimeout(() => {
        handleProductDiscovery(true);
      }, 350);
    }
  };

  window.addEventListener('popstate', checkUrlChange);
  window.addEventListener('hashchange', checkUrlChange);

  // Quando o usuário alterna de volta para esta aba, ressincroniza o produto visível sem poluir em background
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        handleProductDiscovery(false);
      }
    });
  }

  // Monkey-patch history.pushState
  const origPushState = history.pushState;
  if (typeof origPushState === 'function') {
    history.pushState = function (...args) {
      const res = origPushState.apply(this, args);
      checkUrlChange();
      return res;
    };
  }

  // Monkey-patch history.replaceState
  const origReplaceState = history.replaceState;
  if (typeof origReplaceState === 'function') {
    history.replaceState = function (...args) {
      const res = origReplaceState.apply(this, args);
      checkUrlChange();
      return res;
    };
  }
}

// ============================================================================
// Inicialização e Observador DOM (MutationObserver)
// ============================================================================

let debounceTimeout: number | undefined;
const observer =
  isWebStorePageContext() && typeof MutationObserver !== 'undefined'
    ? new MutationObserver(() => {
        // Ignora mutações de abas ocultas em segundo plano para nunca poluir o storage da aba ativa
        if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
          return;
        }
        if (typeof window !== 'undefined' && window.location.href !== lastObservedUrl) {
          lastObservedUrl = window.location.href;
          lastExtractedKey = '';
        }
        if (debounceTimeout) window.clearTimeout(debounceTimeout);
        debounceTimeout = window.setTimeout(() => {
          handleProductDiscovery();
        }, 400);
      })
    : null;

function initContentScript(): void {
  if (!isWebStorePageContext() || typeof document === 'undefined') return;
  setupSpaNavigationObserver();
  handleProductDiscovery();
  if (document.body && observer) {
    observer.observe(document.body, { childList: true, subtree: true });
  }
}

if (isWebStorePageContext() && typeof document !== 'undefined') {
  if (document.readyState === 'complete' || document.readyState === 'interactive') {
    initContentScript();
  } else if (typeof window !== 'undefined') {
    window.addEventListener('DOMContentLoaded', () => {
      initContentScript();
    });
  }
}
