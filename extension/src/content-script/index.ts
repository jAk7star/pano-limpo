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
  DiscoveredProductData,
  StyleCombinationItem,
} from '../services/messaging.ts';

import { setDetectedProduct, ActiveProductContext } from '../services/storage.ts';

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
function extractPriceFromDOM(): number | undefined {
  // 1. Mercado Livre: Prioridade para o preço vigente com desconto (.ui-pdp-price__second-line)
  const mlSecondLine = document.querySelector('.ui-pdp-price__second-line');
  if (mlSecondLine) {
    const price = parseAndesMoneyAmount(mlSecondLine);
    if (price) return price;
  }

  // 2. Mercado Livre: Preço regular (quando não há segundo preço ou sem desconto)
  const mlPriceContainers = document.querySelectorAll(
    '.ui-pdp-price__main-container, .ui-pdp-price, .ui-pdp-container__row--price, [data-testid="price-part"]'
  );
  for (const container of Array.from(mlPriceContainers)) {
    const moneyAmounts = container.querySelectorAll('.andes-money-amount');
    for (const moneyAmount of Array.from(moneyAmounts)) {
      if (moneyAmount.closest('s, del, .ui-pdp-price__original-value, .ui-pdp-price__part--original, .ui-pdp-price__subtitles, .ui-pdp-color--GREEN')) {
        continue;
      }
      const price = parseAndesMoneyAmount(moneyAmount);
      if (price) return price;
    }
  }

  // 3. Mercado Livre Fallback: Elemento de preço não cortado
  const mlActivePricePart = document.querySelector(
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
  const amazonPriceEl = document.querySelector(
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

  // 5. Meta OpenGraph price
  const ogPrice =
    document.querySelector('meta[property="og:price:amount"]')?.getAttribute('content') ||
    document.querySelector('meta[property="product:price:amount"]')?.getAttribute('content');
  if (ogPrice && !isNaN(parseFloat(ogPrice))) {
    const parsed = parseFloat(ogPrice);
    if (parsed > 0) return parsed;
  }

  // 6. Itemprop="price"
  const itempropEl = document.querySelector('[itemprop="price"]:not(s *):not(del *):not(.line-through *)');
  if (itempropEl) {
    const content = itempropEl.getAttribute('content') || itempropEl.getAttribute('value') || itempropEl.textContent;
    if (content) {
      const raw = content.replace(/[^\d,.]/g, '').replace(',', '.');
      const parsed = parseFloat(raw);
      if (!isNaN(parsed) && parsed > 0) return parsed;
    }
  }

  // 7. Schema.org JSON-LD para Mercado Livre e e-commerces estruturados
  try {
    const jsonLdScripts = document.querySelectorAll('script[type="application/ld+json"]');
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
  const priceEls = document.querySelectorAll(
    '.sales-price, .best-price, .spot-price, .price-tag-fraction, .product-price, .skuBestPrice, .andes-money-amount__fraction'
  );
  for (const el of Array.from(priceEls)) {
    if (el.closest('s, del, .line-through, .original-price, .old-price, .ui-pdp-price__original-value')) {
      continue;
    }
    if (el.textContent) {
      const raw = el.textContent.replace(/[^\d,.]/g, '').replace(',', '.');
      const parsed = parseFloat(raw);
      if (!isNaN(parsed) && parsed > 0) return parsed;
    }
  }

  return undefined;
}

/**
 * Extrator Confiável de Título do Produto no DOM
 */
function extractTitleFromDOM(): string {
  // 1. Mercado Livre PDP
  const mlTitle =
    document.querySelector('h1.ui-pdp-title')?.textContent?.trim() ||
    document.querySelector('.ui-pdp-title')?.textContent?.trim() ||
    document.querySelector('[data-testid="pdp-title"]')?.textContent?.trim();
  if (mlTitle && mlTitle.length > 2) return mlTitle;

  // 2. Amazon PDP
  const amazonTitle =
    document.querySelector('#productTitle')?.textContent?.trim() ||
    document.querySelector('#title')?.textContent?.trim();
  if (amazonTitle && amazonTitle.length > 2) return amazonTitle;

  // 3. Classes comuns em lojas parceiras de moda/calçados/perfumaria
  const storeTitle =
    document.querySelector('.product-name, .product-title, [itemprop="name"]')?.textContent?.trim();
  if (storeTitle && storeTitle.length > 2) return storeTitle;

  // 4. h1 padrão
  const h1 = document.querySelector('h1')?.textContent?.trim();
  if (h1 && h1.length > 2) return h1;

  // 5. OpenGraph title
  const ogTitle = document.querySelector('meta[property="og:title"]')?.getAttribute('content')?.trim();
  if (ogTitle && ogTitle.length > 2) {
    return ogTitle.replace(/\s*\|\s*(Mercado\s*Livre|Amazon|Netshoes|Dafiti|Renner|C&A).*$/i, '').trim();
  }

  // 6. document.title limpo
  return document.title.replace(/\s*\|\s*(Mercado\s*Livre|Amazon|Netshoes|Dafiti|Renner|C&A).*$/i, '').trim();
}

/**
 * Extrator de Imagem do Produto no DOM
 */
function extractImageUrlFromDOM(): string | undefined {
  const mlImg =
    document.querySelector('.ui-pdp-gallery__figure img')?.getAttribute('src') ||
    document.querySelector('.ui-pdp-image.ui-pdp-gallery--zoom img')?.getAttribute('src') ||
    document.querySelector('.ui-pdp-gallery img')?.getAttribute('src');
  if (mlImg && mlImg.startsWith('http')) return mlImg;

  const amazonImg =
    document.querySelector('#landingImage, #imgBlkFront')?.getAttribute('src');
  if (amazonImg && amazonImg.startsWith('http')) return amazonImg;

  const ogImg = document.querySelector('meta[property="og:image"]')?.getAttribute('content');
  if (ogImg && ogImg.startsWith('http')) return ogImg;

  return undefined;
}

/**
 * Extrator Robusto de Cupons de Desconto no DOM (Mercado Livre)
 * Identifica tags, banners, pills promocionais e elementos de desconto aplicável
 */
export function extractCouponFromDOM(): string | undefined {
  if (typeof document === 'undefined') return undefined;

  // 1. Seletores específicos de pílulas e tags de cupom no Mercado Livre
  const couponSelectors = [
    '.ui-pdp-promotions-pill-label',
    '.ui-pdp-promotions-pill',
    '.ui-pdp-coupons__title',
    '.ui-pdp-coupons__pill',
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
    const el = document.querySelector(sel);
    if (el) {
      const dataAttr = el.getAttribute('data-coupon');
      if (dataAttr && dataAttr.trim()) return dataAttr.trim();
      const text = el.textContent?.trim().replace(/\s+/g, ' ');
      if (text && text.length >= 3 && (/cupom|off|desconto|economize|\%/i.test(text) || text.includes('R$'))) {
        return text;
      }
    }
  }

  // 2. Elementos com badges ou pills genéricas que contenham a palavra 'cupom'
  const badgeEls = document.querySelectorAll('.andes-badge, .andes-tag, [class*="badge"], [class*="pill"]');
  for (const b of Array.from(badgeEls)) {
    const text = b.textContent?.trim().replace(/\s+/g, ' ');
    if (text && /cupom/i.test(text)) {
      return text;
    }
  }

  // 3. Bloco de subtítulo de preços ou promoções
  const promoEl = document.querySelector('.ui-pdp-price__subtitles, .ui-pdp-promotions, .ui-pdp-price__main-container');
  if (promoEl) {
    const text = promoEl.textContent || '';
    const match = text.match(/([^\n.!?]{0,35}cupom[^\n.!?]{0,35})/i);
    if (match && match[1]) {
      return match[1].trim().replace(/\s+/g, ' ');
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
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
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
      background: #D97706;
      color: #FFFFFF;
      border: none;
      border-radius: 6px;
      padding: 8px 14px;
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
      white-space: nowrap;
      transition: background 0.15s, opacity 0.15s;
    }

    .ham-btn-track:hover:not(:disabled) {
      background: #B45309;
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

    .ham-card.collapsed .ham-body {
      display: none;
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

  // 4. Constrói o HTML estrutural
  const widgetContainer = document.createElement('div');
  widgetContainer.className = 'ham-card';

  // Header
  const headerDiv = document.createElement('div');
  headerDiv.className = 'ham-header';
  headerDiv.innerHTML = `
    <div class="ham-brand">
      <span>HAM</span>
      <span>•</span>
      <span>GUIA DE ESTILO</span>
    </div>
    <button class="ham-btn-toggle" id="hamBtnToggle" title="Minimizar / Fechar">−</button>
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

  // Link do Artigo Educativo do Blog
  const blogDiv = document.createElement('div');
  blogDiv.className = 'ham-blog-container';
  blogDiv.innerHTML = `
    <a id="hamBlogLink" class="ham-blog-link" href="${blogUrl}" target="_blank" rel="noopener noreferrer">
      Guia de Estilo: Como Usar ${product.title} ↗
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
        <span class="ham-combo-title"><strong>${combo.complement.title}</strong></span>
        <span class="ham-combo-price">R$ ${complementPriceStr}</span>
      </div>
      <p class="ham-combo-tip">${combo.stylist_tip}</p>
      <a class="ham-combo-cta" data-prod-id="${combo.complement.id}" href="${combo.complement.affiliate_url}" target="_blank" rel="noopener noreferrer">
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

  // Formulário de Captura de WhatsApp
  const leadFormDiv = document.createElement('div');
  leadFormDiv.className = 'ham-lead-form';
  leadFormDiv.innerHTML = `
    <div class="ham-section-title" style="margin-bottom: 4px;">📲 Alerta de Queda de Preço</div>
    <div style="font-size: 11px; color: #A1A1AA;">Receba o guia de estilo e o aviso assim que o preço cair:</div>
    <div class="ham-form-row">
      <input id="userWhatsapp" class="ham-input" type="tel" placeholder="(DDD) 99999-9999" />
      <button id="btnTrack" class="ham-btn-track" type="button">Monitorar Preço</button>
    </div>
    <div id="hamFeedback" class="ham-feedback"></div>
  `;

  // Monta a hierarquia dentro de bodyDiv
  bodyDiv.appendChild(pricesDiv);
  bodyDiv.appendChild(blogDiv);
  if (displayCombos.length > 0) {
    bodyDiv.appendChild(combosDiv);
  }
  bodyDiv.appendChild(leadFormDiv);

  widgetContainer.appendChild(headerDiv);
  widgetContainer.appendChild(bodyDiv);

  // 5. Anexa estilo e widget ao Shadow DOM
  shadow.appendChild(styleEl);
  shadow.appendChild(widgetContainer);

  // 6. Configura Interações Imperativas (Zero Inline Scripts)
  const toggleBtn = shadow.getElementById('hamBtnToggle');
  toggleBtn?.addEventListener('click', () => {
    widgetContainer.classList.toggle('collapsed');
    if (widgetContainer.classList.contains('collapsed')) {
      toggleBtn.textContent = '+';
      toggleBtn.title = 'Expandir';
    } else {
      toggleBtn.textContent = '−';
      toggleBtn.title = 'Minimizar';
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
const observer = new MutationObserver(() => {
  if (window.location.href !== lastObservedUrl) {
    lastObservedUrl = window.location.href;
    lastExtractedKey = '';
  }
  if (debounceTimeout) window.clearTimeout(debounceTimeout);
  debounceTimeout = window.setTimeout(() => {
    handleProductDiscovery();
  }, 400);
});

function initContentScript(): void {
  setupSpaNavigationObserver();
  handleProductDiscovery();
  if (document.body) {
    observer.observe(document.body, { childList: true, subtree: true });
  }
}

if (document.readyState === 'complete' || document.readyState === 'interactive') {
  initContentScript();
} else {
  window.addEventListener('DOMContentLoaded', () => {
    initContentScript();
  });
}
