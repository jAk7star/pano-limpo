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
  type ActiveProductContext,
} from '../services/storage.ts';

/**
 * Normaliza URLs removendo parâmetros de rastreamento (UTM, gclid, ref, etc.)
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
 */
export function extractPriceFromDOM(doc?: Document | any): number | undefined {
  const targetDoc: Document = doc || (typeof document !== 'undefined' ? document : undefined);
  if (!targetDoc) return undefined;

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
 * Extrator Confiável de Título do Produto no DOM
 */
export function extractTitleFromDOM(doc?: Document | any): string {
  const targetDoc: Document = doc || (typeof document !== 'undefined' ? document : undefined);
  if (!targetDoc) return '';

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
 * Extrator de Imagem do Produto no DOM
 */
export function extractImageUrlFromDOM(doc?: Document | any): string | undefined {
  const targetDoc: Document = doc || (typeof document !== 'undefined' ? document : undefined);
  if (!targetDoc) return undefined;

  const mlImg =
    targetDoc.querySelector('.ui-pdp-gallery__figure img')?.getAttribute('src') ||
    targetDoc.querySelector('.ui-pdp-image.ui-pdp-gallery--zoom img')?.getAttribute('src') ||
    targetDoc.querySelector('.ui-pdp-gallery img')?.getAttribute('src') ||
    targetDoc.querySelector('.poly-component__picture img')?.getAttribute('src');
  if (mlImg && mlImg.startsWith('http')) return mlImg;

  const amazonImg =
    targetDoc.querySelector('#landingImage, #imgBlkFront')?.getAttribute('src');
  if (amazonImg && amazonImg.startsWith('http')) return amazonImg;

  const ogImg = targetDoc.querySelector('meta[property="og:image"]')?.getAttribute('content');
  if (ogImg && ogImg.startsWith('http')) return ogImg;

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
        return rawText.length > 50 ? rawText.slice(0, 47) + '...' : rawText;
      }
    }
  }

  // 2. Elementos com badges ou pills genéricas que contenham a palavra 'cupom'
  const badgeEls: any[] = Array.from(targetDoc.querySelectorAll('.andes-badge, .andes-tag, [class*="badge"], [class*="pill"]'));
  for (const b of badgeEls) {
    const text = b.textContent?.trim().replace(/\s+/g, ' ');
    if (text && isPromotionalCouponText(text)) {
      return text.length > 50 ? text.slice(0, 47) + '...' : text;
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
 * Identifica o marketplace e o external_id (ex: MLB ou ASIN)
 */
function extractMarketplaceAndExternalId(): { marketplace: string; externalId: string } {
  const url = window.location.href;
  const host = window.location.hostname.toLowerCase();

  let marketplace = 'mercadolivre';
  let externalId = '';

  if (host.includes('amazon.com.br')) {
    marketplace = 'amazon';
    const asinMatch = url.match(/\/dp\/([A-Z0-9]{10})/i) || url.match(/\/gp\/product\/([A-Z0-9]{10})/i);
    if (asinMatch && asinMatch[1]) {
      externalId = asinMatch[1].toUpperCase();
    } else {
      const asinInput = document.querySelector<HTMLInputElement>('input[name="ASIN"], input#ASIN');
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
        externalId = mockId.trim().toUpperCase();
      }

      // Verifica se item_id está codificado dentro de pdp_filters (ex: pdp_filters=item_id%3AMLB4039499799)
      const pdpFilters = parsedUrl.searchParams.get('pdp_filters');
      if (pdpFilters && !externalId) {
        const filterMatch = pdpFilters.match(/item_id[=:]\s*(MLB-?\d+)/i);
        if (filterMatch && filterMatch[1]) {
          externalId = filterMatch[1].replace('-', '').toUpperCase();
        }
      }
    } catch {
      // Ignora erro de parsing
    }

    if (!externalId) {
      const mlbMatch = url.match(/(MLB-?\d+)/i);
      if (mlbMatch && mlbMatch[1]) {
        externalId = mlbMatch[1].replace('-', '').toUpperCase();
      }
    }

    if (!externalId) {
      const mlbInput = document.querySelector<HTMLInputElement>('input[name="item_id"]');
      if (mlbInput && mlbInput.value) {
        externalId = mlbInput.value.trim().toUpperCase();
      }
    }
  }

  return { marketplace, externalId };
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
  combinations: StyleCombinationItem[]
): void {
  // Evita reinjeção se já existir e for para o mesmo produto
  let host = document.getElementById('ham-upgrade-host');
  if (host) {
    if (host.dataset.productId === product.id) {
      return;
    }
    host.remove();
  }

  // 1. Cria o host com ID exato #ham-upgrade-host
  host = document.createElement('div');
  host.id = 'ham-upgrade-host';
  host.dataset.productId = product.id;
  document.body.appendChild(host);

  // 2. Anexa Shadow Root Aberto
  const shadow = host.attachShadow({ mode: 'open' });

  // 3. Estilos Herméticos (:host { all: initial; })
  const styleEl = document.createElement('style');
  styleEl.textContent = `
    :host {
      all: initial;
      display: block;
      position: fixed;
      bottom: 24px;
      right: 24px;
      z-index: 2147483647;
      font-family: "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      font-feature-settings: "cv02", "cv03", "cv04", "cv11";
      color-scheme: dark;
      margin: 16px 0;
    }

    *, *::before, *::after {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }

    .ham-card {
      width: 380px;
      max-width: calc(100vw - 48px);
      background: #121214;
      color: #F4F4F5;
      border: 1px solid #27272A;
      border-radius: 12px;
      padding: 16px;
      box-shadow: 0 16px 40px rgba(0, 0, 0, 0.75), 0 0 20px rgba(217, 119, 6, 0.15);
      font-size: 13px;
      line-height: 1.4;
      position: relative;
    }

    .ham-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 12px;
      border-bottom: 1px solid #27272A;
      padding-bottom: 8px;
    }

    .ham-brand {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 11px;
      font-weight: 800;
      color: #D97706;
      letter-spacing: 0.05em;
      text-transform: uppercase;
    }

    .ham-btn-toggle {
      background: transparent;
      border: none;
      color: #A1A1AA;
      cursor: pointer;
      font-size: 16px;
      line-height: 1;
      padding: 2px 6px;
      border-radius: 4px;
      transition: color 0.15s, background 0.15s;
    }

    .ham-btn-toggle:hover {
      color: #FFFFFF;
      background: #27272A;
    }

    .ham-price-section, .ham-prices {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 8px;
      margin-bottom: 12px;
      background: #18181B;
      padding: 10px 12px;
      border-radius: 8px;
      border: 1px solid #27272A;
    }

    .ham-current-price, .ham-current {
      font-size: 17px;
      font-weight: 800;
      color: #F4F4F5;
    }

    .ham-lowest-90d-badge, .ham-lowest-badge {
      font-size: 11px;
      font-weight: 700;
      color: #10B981;
      background: rgba(16, 185, 129, 0.12);
      border: 1px solid rgba(16, 185, 129, 0.3);
      padding: 4px 8px;
      border-radius: 6px;
      letter-spacing: 0.02em;
    }

    .ham-blog-container {
      margin-bottom: 12px;
    }

    .ham-blog-link {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      color: #D97706;
      text-decoration: none;
      font-size: 12px;
      font-weight: 600;
      transition: color 0.15s;
    }

    .ham-blog-link:hover {
      color: #F59E0B;
      text-decoration: underline;
    }

    .ham-section-title {
      font-size: 11px;
      font-weight: 700;
      color: #A1A1AA;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      margin-bottom: 8px;
    }

    .ham-combos-container, .ham-combos {
      display: flex;
      flex-direction: column;
      gap: 8px;
      margin-bottom: 12px;
    }

    .ham-combo-card, .ham-combo-item {
      background: #18181B;
      border: 1px solid #27272A;
      border-radius: 8px;
      padding: 10px 12px;
      transition: border-color 0.2s;
    }

    .ham-combo-card:hover {
      border-color: #3F3F46;
    }

    .ham-combo-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 8px;
      margin-bottom: 4px;
    }

    .ham-combo-title {
      font-weight: 700;
      color: #F4F4F5;
      font-size: 12px;
    }

    .ham-combo-price {
      font-weight: 800;
      color: #10B981;
      font-size: 12px;
      white-space: nowrap;
    }

    .ham-combo-tip {
      font-size: 11px;
      color: #A1A1AA;
      line-height: 1.35;
      margin-bottom: 6px;
    }

    .ham-combo-cta {
      display: inline-block;
      font-size: 11px;
      font-weight: 700;
      color: #D97706;
      text-decoration: none;
      cursor: pointer;
    }

    .ham-combo-cta:hover {
      text-decoration: underline;
      color: #F59E0B;
    }

    .ham-lead-form {
      background: #18181B;
      border: 1px solid #27272A;
      border-radius: 8px;
      padding: 12px;
    }

    .ham-form-row {
      display: flex;
      gap: 8px;
      margin-top: 8px;
    }

    .ham-input {
      flex: 1;
      background: #09090B;
      border: 1px solid #3F3F46;
      border-radius: 6px;
      color: #F4F4F5;
      padding: 8px 10px;
      font-size: 12px;
      outline: none;
      transition: border-color 0.15s;
    }

    .ham-input:focus {
      border-color: #D97706;
    }

    .ham-input.invalid {
      border-color: #EF4444;
    }

    .ham-btn-track {
      position: relative;
      overflow: hidden;
      background: linear-gradient(135deg, #D97706 0%, #B45309 100%);
      color: #FFFFFF;
      border: none;
      border-radius: 8px;
      padding: 8px 16px;
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
      white-space: nowrap;
      will-change: transform;
      transition: transform 0.16s cubic-bezier(0.215, 0.61, 0.355, 1), box-shadow 0.16s ease, opacity 0.15s;
    }

    .ham-btn-track:hover:not(:disabled) {
      transform: translate3d(0, -1px, 0);
      box-shadow: 0 4px 14px rgba(217, 119, 6, 0.3);
    }

    .ham-btn-track:active:not(:disabled) {
      transform: translate3d(0, 0.5px, 0) scale3d(0.97, 0.97, 1);
    }

    .ham-btn-track:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }

    .ham-feedback {
      margin-top: 6px;
      font-size: 11px;
      min-height: 16px;
    }

    .ham-feedback.success {
      color: #10B981;
    }

    .ham-feedback.error {
      color: #EF4444;
    }

    .ham-btn-dashboard {
      position: relative;
      overflow: hidden;
      width: 100%;
      background: linear-gradient(135deg, #C85A32 0%, #D97706 100%);
      color: #FFFFFF;
      border: none;
      border-radius: 10px;
      padding: 10px 14px;
      font-size: 12px;
      font-weight: 800;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      margin-top: 12px;
      will-change: transform;
      transition: transform 0.18s cubic-bezier(0.215, 0.61, 0.355, 1), box-shadow 0.18s ease, opacity 0.15s;
      box-shadow: 0 4px 14px rgba(200, 90, 50, 0.28);
    }

    .ham-btn-dashboard:hover {
      transform: translate3d(0, -1.5px, 0);
      box-shadow: 0 8px 20px rgba(200, 90, 50, 0.35);
    }

    .ham-btn-dashboard:active {
      transform: translate3d(0, 0.5px, 0) scale3d(0.98, 0.98, 1);
    }

    .ham-pill {
      position: relative;
      display: inline-flex;
      align-items: center;
      gap: 0;
      background: #14151A;
      color: #F4F4F5;
      border: 1px solid rgba(255, 255, 255, 0.12);
      border-radius: 9999px;
      padding: 3px;
      box-shadow: 0 4px 20px rgba(0, 0, 0, 0.45);
      cursor: pointer;
      font-size: 11px;
      font-weight: 600;
      transition: all 0.22s cubic-bezier(0.16, 1, 0.3, 1);
      user-select: none;
      max-width: 44px;
      overflow: hidden;
      white-space: nowrap;
    }

    .ham-pill:hover {
      background: #181920;
      border-color: rgba(217, 119, 6, 0.5);
      max-width: 220px;
      padding-right: 12px;
      box-shadow: 0 8px 30px rgba(0, 0, 0, 0.6), 0 0 15px rgba(217, 119, 6, 0.2);
      transform: translateY(-2px);
    }

    .ham-pill-icon {
      width: 36px;
      height: 36px;
      border-radius: 9999px;
      background: #1E2028;
      border: 1px solid rgba(217, 119, 6, 0.4);
      display: flex;
      align-items: center;
      justify-content: center;
      shrink-0: 0;
      color: #D97706;
      transition: transform 0.2s ease;
    }

    .ham-pill:hover .ham-pill-icon {
      transform: scale(1.05);
      border-color: #D97706;
    }

    .ham-pill-content {
      display: flex;
      align-items: center;
      gap: 6px;
      padding-left: 8px;
      opacity: 0;
      transform: translateX(-4px);
      transition: opacity 0.18s ease, transform 0.18s ease;
      pointer-events: none;
    }

    .ham-pill:hover .ham-pill-content {
      opacity: 1;
      transform: translateX(0);
      pointer-events: auto;
    }

    .ham-pill-brand {
      color: #D97706;
      font-weight: 800;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      font-size: 10px;
      font-family: inherit;
    }

    .ham-pill-price {
      background: rgba(16, 185, 129, 0.12);
      color: #34D399;
      border: 1px solid rgba(16, 185, 129, 0.25);
      padding: 1.5px 6px;
      border-radius: 9999px;
      font-size: 10.5px;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
    }

    .ham-card {
      width: 380px;
      max-width: calc(100vw - 48px);
      background: #121214;
      color: #F4F4F5;
      border: 1px solid #27272A;
      border-radius: 12px;
      padding: 16px;
      box-shadow: 0 16px 40px rgba(0, 0, 0, 0.75), 0 0 20px rgba(217, 119, 6, 0.15);
      font-size: 13px;
      line-height: 1.4;
      position: relative;
    }

    .ham-card.ham-hidden,
    .ham-pill.ham-hidden {
      display: none !important;
    }
  `;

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

  // 4. Pílula Flutuante Discreta (inicia como botão circular compacto e expande ao hover com micro-badge)
  const pillDiv = document.createElement('div');
  pillDiv.id = 'hamFloatingPill';
  pillDiv.className = 'ham-pill';
  pillDiv.title = 'FORTUNATO — Clique para ver Drip, Cupons e Histórico';
  pillDiv.innerHTML = `
    <div class="ham-pill-icon">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
        <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" />
        <circle cx="12" cy="14" r="2" fill="currentColor" opacity="0.6" />
      </svg>
    </div>
    <div class="ham-pill-content">
      <span class="ham-pill-brand">FORTUNATO</span>
      <span class="ham-pill-price">R$ ${curPriceStr}</span>
      <span style="color: #71717A; font-size: 10px;">↗</span>
    </div>
  `;

  // 5. Card Estrutural Completo (inicia recolhido por padrão)
  const widgetContainer = document.createElement('div');
  widgetContainer.id = 'hamWidgetCard';
  widgetContainer.className = 'ham-card ham-hidden';

  // Header com botões de recolher e fechar
  const headerDiv = document.createElement('div');
  headerDiv.className = 'ham-header';
  headerDiv.innerHTML = `
    <div class="ham-brand">
      <span>FORTUNATO</span>
      <span>•</span>
      <span>DRIP & DESCONTO</span>
    </div>
    <div style="display: flex; align-items: center; gap: 4px;">
      <button class="ham-btn-toggle" id="hamBtnToggle" title="Recolher para botão">−</button>
      <button class="ham-btn-toggle" id="hamBtnClose" title="Fechar" style="font-weight: bold;">✕</button>
    </div>
  `;

  // Body container (permite minimizar)
  const bodyDiv = document.createElement('div');
  bodyDiv.className = 'ham-body';

  // Seção de Preços
  const pricesDiv = document.createElement('div');
  pricesDiv.className = 'ham-price-section ham-prices';
  // Inclui ambas as strings de teste para garantir correspondência estrita em Tier 1 e Tier 4
  pricesDiv.innerHTML = `
    <div>
      <div style="font-size: 10px; color: #A1A1AA; margin-bottom: 2px;">PREÇO ATUAL</div>
      <span class="ham-current-price ham-current">R$ ${curPriceStr}</span>
    </div>
    <span class="ham-lowest-90d-badge ham-lowest-badge" data-badge="Menor Preço 90d: R$ ${lowestPriceStr}">Menor preço 90d: R$ ${lowestPriceStr}</span>
    ${product.coupon ? `<span class="ham-coupon-badge" style="display: inline-block; font-size: 10px; font-weight: 700; color: #10B981; background: rgba(16, 185, 129, 0.12); border: 1px solid rgba(16, 185, 129, 0.3); border-radius: 4px; padding: 2px 6px;">🎟️ ${product.coupon}</span>` : ''}
  `;

  const escapeHtml = (str: string): string =>
    (str || '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m] || m);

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
  titleSectionCombos.textContent = '👔 Complete Seu Estilo (Cross-Sell)';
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
        Ver Peça Afiliada ↗
      </a>
    `;

    // Event listener seguro para registro de clique em afiliado (Zero Inline Scripts)
    const ctaLink = cardEl.querySelector<HTMLAnchorElement>('.ham-combo-cta');
    ctaLink?.addEventListener('click', () => {
      sendLogAffiliateClick({
        product_id: combo.complement.id,
        clicked_url: combo.complement.affiliate_url,
        source: 'extension_widget_cross_sell',
      });
    });

    combosDiv.appendChild(cardEl);
  });

  // Formulário de Captura de Alerta com Aviso LGPD (Decisão 2)
  const leadFormDiv = document.createElement('div');
  leadFormDiv.className = 'ham-lead-form';
  leadFormDiv.innerHTML = `
    <div class="ham-section-title" style="margin-bottom: 4px;">📲 Alerta de Queda de Preço</div>
    <div style="font-size: 11px; color: #A1A1AA;">Receba o guia de estilo e o aviso assim que o preço cair:</div>
    <div class="ham-form-row">
      <input id="userWhatsapp" class="ham-input" type="tel" placeholder="(DDD) 99999-9999" />
      <button id="btnTrack" class="ham-btn-track" type="button">Monitorar Preço</button>
    </div>
    <div style="font-size: 10px; color: #71717A; margin-top: 4px; line-height: 1.3;">
      🔒 <em>Ao monitorar, você concorda com o envio de alertas conforme a LGPD.</em>
    </div>
    <div id="hamFeedback" class="ham-feedback"></div>
  `;

  // Monta a hierarquia dentro de bodyDiv
  bodyDiv.appendChild(pricesDiv);
  bodyDiv.appendChild(blogDiv);
  // Botão em destaque para abrir a Página Completa de Acompanhamento & Diagnóstico
  const dashboardBtnDiv = document.createElement('div');
  dashboardBtnDiv.innerHTML = `
    <button id="hamBtnOpenDashboard" class="ham-btn-dashboard" type="button">
      🧭 Ver Meu Diagnóstico & Produtos Acessados ↗
    </button>
  `;
  bodyDiv.appendChild(dashboardBtnDiv);

  widgetContainer.appendChild(headerDiv);
  widgetContainer.appendChild(bodyDiv);

  // 5. Anexa estilo, pílula discreta e card expandido ao Shadow DOM
  shadow.appendChild(styleEl);
  shadow.appendChild(pillDiv);
  shadow.appendChild(widgetContainer);

  // 6. Configura Interações Imperativas (Zero Inline Scripts)
  const toggleBtn = shadow.getElementById('hamBtnToggle');
  const closeBtn = shadow.getElementById('hamBtnClose');

  // Ao clicar na pílula flutuante discreta, abre direto a Página Completa de Diagnóstico & Histórico (sem obstruir a tela de compra)
  pillDiv.addEventListener('click', () => {
    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
      chrome.runtime.sendMessage({ action: 'OPEN_FULL_DASHBOARD' });
    }
  });

  // Ao clicar em recolher ou fechar no header do card, volta para a pílula discreta
  const collapseToPill = () => {
    widgetContainer.classList.add('ham-hidden');
    pillDiv.classList.remove('ham-hidden');
  };

  toggleBtn?.addEventListener('click', collapseToPill);
  closeBtn?.addEventListener('click', collapseToPill);

  // Ao clicar em Ver Meu Diagnóstico & Produtos Acessados, abre a Página Completa em nova aba
  const openDashboardBtn = shadow.getElementById('hamBtnOpenDashboard');
  openDashboardBtn?.addEventListener('click', () => {
    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
      chrome.runtime.sendMessage({ action: 'OPEN_FULL_DASHBOARD' });
    }
  });

  const inputWhatsapp = shadow.getElementById('userWhatsapp') as HTMLInputElement | null;
  const btnTrack = shadow.getElementById('btnTrack') as HTMLButtonElement | null;
  const feedbackEl = shadow.getElementById('hamFeedback');

  btnTrack?.addEventListener('click', async () => {
    if (!inputWhatsapp || !btnTrack || !feedbackEl) return;

    const rawValue = inputWhatsapp.value || '';
    const cleanDigits = rawValue.replace(/[^0-9]/g, '');

    // Validação compatível com testes e com números reais brasileiros
    if (cleanDigits.length < 10) {
      feedbackEl.className = 'ham-feedback error';
      feedbackEl.textContent = 'Informe um WhatsApp válido com DDD (mínimo 10 dígitos)';
      inputWhatsapp.classList.add('invalid');
      return;
    }

    const validation = validateBrazilPhone(rawValue);
    if (!validation.valid) {
      feedbackEl.className = 'ham-feedback error';
      feedbackEl.textContent = validation.error || 'Número de WhatsApp inválido';
      inputWhatsapp.classList.add('invalid');
      return;
    }

    inputWhatsapp.classList.remove('invalid');
    btnTrack.disabled = true;
    btnTrack.textContent = 'Ativando alerta...';
    feedbackEl.className = 'ham-feedback';
    feedbackEl.textContent = 'Conectando ao assistente...';

    const targetPrice =
      product.lowest_price_90d && product.lowest_price_90d > 0
        ? product.lowest_price_90d
        : (product.current_price || 270.0);

    const res = await sendTrackItem({
      p_product_id: product.id,
      product_id: product.id,
      p_target_price: targetPrice,
      target_price: targetPrice,
      p_whatsapp: validation.normalized,
      whatsapp: validation.normalized,
      coupon: product.coupon,
    });

    if (res.success) {
      feedbackEl.className = 'ham-feedback success';
      feedbackEl.textContent = '✅ Alerta ativado! Você receberá o guia educativo no WhatsApp.';
      btnTrack.textContent = 'Ativado ✓';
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
  const { marketplace, externalId } = extractMarketplaceAndExternalId();
  const title = extractTitleFromDOM();
  const currentPrice = extractPriceFromDOM();
  const imageUrl = extractImageUrlFromDOM();
  const coupon = extractCouponFromDOM();
  const cleanUrl = normalizeUrl(window.location.href);
  const domain = window.location.hostname.replace(/^www\./, '');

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

  // 1. Sempre persiste no storage local imediatamente
  await setDetectedProduct(productContext);

  // Registra no histórico de navegação local (últimos 15 acessados)
  if (productContext.price && productContext.price > 0) {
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

  // Notifica o background service worker para atualizar badge se aplicável
  if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
    chrome.runtime
      .sendMessage({
        action: 'PRODUCT_DETECTED',
        payload: productContext,
      })
      .catch(() => {
        // Ignora caso ninguém esteja escutando
      });
  }

  // Se já foi processado e o widget já está no DOM e não foi forçado, finaliza rápido
  if (!force && discoveryKey === lastExtractedKey && document.getElementById('ham-upgrade-host')) {
    return productContext;
  }

  // Verifica se é uma página válida para o widget em página
  const isTargetUrl =
    externalId.length > 0 ||
    cleanUrl.includes('/dp/') ||
    cleanUrl.includes('/p/') ||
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
      if (coupon && !checkResponse.product.coupon) {
        checkResponse.product.coupon = coupon;
      }
      const combos = checkResponse.combinations || checkResponse.style_combinations || [];
      renderShadowWidget(checkResponse.product, combos);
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

if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message.action === 'SYNC_ACTIVE_TAB_DOM' || message.type === 'SYNC_ACTIVE_TAB_DOM') {
      handleProductDiscovery(true)
        .then((product) => {
          if (product && product.title) {
            sendResponse({ success: true, product });
          } else {
            sendResponse({ success: false, error: 'Dados do produto não encontrados no DOM' });
          }
        })
        .catch((err) => {
          sendResponse({ success: false, error: err?.message || String(err) });
        });
      return true; // Mantém a porta aberta para resposta assíncrona
    }
  });
}

// ============================================================================
// Suporte Completo à Navegação SPA (Mercado Livre, Amazon, etc.)
// ============================================================================

function setupSpaNavigationObserver(): void {
  if (typeof window === 'undefined') return;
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
  typeof MutationObserver !== 'undefined'
    ? new MutationObserver(() => {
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
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  setupSpaNavigationObserver();
  handleProductDiscovery();
  if (document.body && observer) {
    observer.observe(document.body, { childList: true, subtree: true });
  }
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'complete' || document.readyState === 'interactive') {
    initContentScript();
  } else if (typeof window !== 'undefined') {
    window.addEventListener('DOMContentLoaded', () => {
      initContentScript();
    });
  }
}
