#!/usr/bin/env node
/**
 * scripts/ingest-curated-product.ts
 *
 * PO Ingestion CLI Tool for the Fortunato Curated Affiliate Catalog
 * (Milestone 4 — Elite-Bot / Guia do Homem Barato)
 *
 * Capabilities:
 * 1. CLI argument parsing with rich ergonomics (--url, --price, --category, etc.)
 * 2. File-based bulk/single ingestion (--file <path>)
 * 3. Intelligent auto-derivation:
 *    - Canonical Product ID extraction from Mercado Livre / Amazon URLs
 *    - Sanitized clean PDP URL generation (zero tracking query parameters)
 *    - Affiliate URL decoration with store-specific tracking tokens
 *    - Slugification with Portuguese diacritic stripping and kebab-casing
 *    - Category & Pillar auto-inference
 *    - Consultative, category-tailored `gatilho_pre_compra` generation
 *    - Stylist verdict generation
 *    - Default 90d lowest price and logistics flags
 * 4. Strict client-side validation against all 26 columns and PostgreSQL CHECK constraints
 * 5. Offline verification mode (--dry-run) with zero network calls and exit code 0
 * 6. PostgREST atomic upsert with resolution=merge-duplicates and custom schema headers
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

// =============================================================================
// 1. TYPES & DOMAIN INTERFACES
// =============================================================================

export type ProductCategory = 'roupa' | 'calcado' | 'perfume';
export type SellerType = 'mercadolider_platinum' | 'mercadolider_gold' | 'official_store';
export type StylePillar = 'wardrobe_basics' | 'footwear_accessories' | 'fragrance' | 'tailoring' | string;

export interface IngestionInput {
  id?: string;
  title?: string;
  name?: string;
  slug?: string;
  pillar?: string;
  category?: string;
  current_price?: number | string;
  price?: number | string;
  lowest_price_90d?: number | string;
  original_price?: number | string | null;
  url?: string;
  clean_url?: string;
  affiliate_url?: string;
  image_url?: string;
  blog_article_url?: string | null;
  blog_url?: string | null;
  is_essential_checklist?: boolean | string;
  is_full?: boolean | string;
  seller_type?: string;
  seller_name?: string;
  rating_average?: number | string;
  rating_avg?: number | string;
  rating_count?: number | string;
  coupon?: string | null;
  stylist_verdict?: string;
  gatilho_pre_compra?: string;
  especificacoes?: Record<string, any> | string;
  specs?: Record<string, any> | string;
  is_active?: boolean | string;
}

export interface FortunatoProductRecord {
  id: string;
  title: string;
  name: string;
  slug: string;
  pillar: string;
  category: ProductCategory;
  current_price: number;
  lowest_price_90d: number;
  original_price: number | null;
  clean_url: string;
  affiliate_url: string;
  image_url: string;
  blog_article_url: string | null;
  is_essential_checklist: boolean;
  is_full: boolean;
  seller_type: SellerType;
  seller_name: string;
  rating_average: number;
  rating_count: number;
  coupon: string | null;
  stylist_verdict: string;
  gatilho_pre_compra: string;
  especificacoes: Record<string, any>;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface IngestionOptions {
  dryRun?: boolean;
  serviceKey?: string;
  supabaseUrl?: string;
  file?: string;
}

// =============================================================================
// 2. HELPER FUNCTIONS: PARSING, NORMALIZATION & DERIVATION
// =============================================================================

/**
 * Parses Brazilian currency format ("R$ 132,49", "132,49", "1.250,50") or standard numbers.
 * Preserves negative values so domain constraints can validate them accurately.
 */
export function parseBrazilianPrice(val: unknown): number {
  if (typeof val === 'number') {
    return val;
  }
  if (typeof val !== 'string') {
    return NaN;
  }

  const str = val.trim();
  if (!str) return NaN;

  const isNegative = str.startsWith('-') || str.includes(' -');

  // Extract first contiguous numeric block (supports commas and dots)
  const tokenMatch = str.match(/[-]?\d+(?:[.,]\d+)*/);
  const token = tokenMatch ? tokenMatch[0] : str;
  const cleaned = token.replace(/[^\d.,]/g, '');
  if (!cleaned) return NaN;

  let num = 0;
  if (cleaned.includes('.') && cleaned.includes(',')) {
    const lastDot = cleaned.lastIndexOf('.');
    const lastComma = cleaned.lastIndexOf(',');
    if (lastComma > lastDot) {
      // Brazilian format: 1.250,50 -> strip dots, replace comma with dot
      num = parseFloat(cleaned.replace(/\./g, '').replace(',', '.'));
    } else {
      // US format: 1,250.50 -> strip commas
      num = parseFloat(cleaned.replace(/,/g, ''));
    }
  } else if (cleaned.includes(',')) {
    // Single comma decimal: "149,90" -> 149.90
    num = parseFloat(cleaned.replace(',', '.'));
  } else {
    // Dot decimal or integer: "149.90" -> 149.90
    num = parseFloat(cleaned);
  }

  if (isNaN(num)) return NaN;
  return isNegative ? -Math.abs(num) : num;
}

/**
 * Extracts canonical marketplace product ID (e.g. MLB3418529011 or ASIN) from URL.
 */
export function extractIdFromUrl(rawUrl: string): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;

  try {
    const parsed = new URL(rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`);
    const host = parsed.hostname.toLowerCase();

    // Mercado Livre
    if (host.includes('mercadolivre') || host.includes('mercadolibre')) {
      // 1. Check query parameters (pdp_filters, item_id, etc.)
      const pdpFilters = parsed.searchParams.get('pdp_filters') || '';
      const filterMatch = pdpFilters.match(/item_id(?:%3A|:|=)(MLBU?-?\d+)/i);
      if (filterMatch) {
        return filterMatch[1].replace('-', '').toUpperCase();
      }

      const itemIdParam = parsed.searchParams.get('item_id');
      if (itemIdParam) {
        const m = itemIdParam.match(/(MLBU?-?\d+)/i);
        if (m) return m[1].replace('-', '').toUpperCase();
      }

      // 2. Check path pattern /p/MLB... or /up/MLBU... or /MLB-...
      const pathMatch = parsed.pathname.match(/(MLBU?-?\d+)/i);
      if (pathMatch) {
        return pathMatch[1].replace('-', '').toUpperCase();
      }
    }

    // Amazon
    if (host.includes('amazon.')) {
      const asinMatch = parsed.pathname.match(/\/(?:dp|gp\/product)\/([A-Z0-9]{10})/i);
      if (asinMatch) {
        return asinMatch[1].toUpperCase();
      }
    }

    // Fallback regex over full URL string
    const fallbackMlb = rawUrl.match(/(MLBU?-?\d+)/i);
    if (fallbackMlb) {
      return fallbackMlb[1].replace('-', '').toUpperCase();
    }

    const fallbackAsin = rawUrl.match(/\/(?:dp|gp\/product)\/([A-Z0-9]{10})/i);
    if (fallbackAsin) {
      return fallbackAsin[1].toUpperCase();
    }
  } catch {
    // If not a parseable URL, try regex
    const m = rawUrl.match(/(MLBU?-?\d+)/i);
    if (m) return m[1].replace('-', '').toUpperCase();
  }

  return null;
}

/**
 * Derives clean product URL stripped of affiliate, tracking, and campaign parameters.
 */
export function cleanProductUrl(rawUrl: string): string {
  if (!rawUrl || typeof rawUrl !== 'string') return '';

  try {
    const parsed = new URL(rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`);
    const host = parsed.hostname.toLowerCase();

    // Mercado Livre: format clean canonical product permalink
    if (host.includes('mercadolivre') || host.includes('mercadolibre')) {
      const slugMatch = parsed.pathname.match(/\/(MLB-?\d+)-([a-z0-9-]+?)(?:-?_JM)?$/i);
      if (slugMatch) {
        const mlbId = slugMatch[1].replace('-', '').toUpperCase();
        return `https://produto.mercadolivre.com.br/MLB-${mlbId.slice(3)}-${slugMatch[2]}`;
      }
      const pMatch = parsed.pathname.match(/\/p\/(MLB\d+)/i);
      if (pMatch) {
        return `https://www.mercadolivre.com.br/p/${pMatch[1].toUpperCase()}`;
      }
    }

    // Amazon: canonical dp link
    if (host.includes('amazon.')) {
      const asinMatch = parsed.pathname.match(/\/(?:dp|gp\/product)\/([A-Z0-9]{10})/i);
      if (asinMatch) {
        return `https://www.amazon.com.br/dp/${asinMatch[1].toUpperCase()}`;
      }
    }

    // Generic tracking param removal
    const trackingKeys = [
      'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content',
      'matt_tool', 'matt_word', 'matt_campaign', 'gclid', 'fbclid', 'ref',
      'affiliate_id', 'tag', 'pf_rd_r', 'pf_rd_p', 'pd_rd_r', 'pd_rd_w', 'pd_rd_wg',
      'pdp_filters',
    ];
    for (const key of trackingKeys) {
      parsed.searchParams.delete(key);
    }
    parsed.hash = '';

    const cleanSearch = parsed.searchParams.toString();
    return `${parsed.origin}${parsed.pathname}${cleanSearch ? `?${cleanSearch}` : ''}`;
  } catch {
    return rawUrl.trim();
  }
}

/**
 * Injects affiliate tracking tags into marketplace URLs.
 */
export function decorateAffiliate(rawUrl: string): string {
  if (!rawUrl || typeof rawUrl !== 'string') return '';

  try {
    const parsed = new URL(rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`);
    const host = parsed.hostname.toLowerCase();

    if (host.includes('mercadolivre') || host.includes('mercadolibre')) {
      if (!parsed.searchParams.has('matt_tool')) {
        parsed.searchParams.set('matt_tool', 'elitebot');
      }
      if (!parsed.searchParams.has('matt_word')) {
        parsed.searchParams.set('matt_word', 'homem_barato');
      }
      return parsed.toString();
    }

    if (host.includes('amazon.')) {
      if (!parsed.searchParams.has('tag')) {
        parsed.searchParams.set('tag', 'homemacimadamedia-20');
      }
      return parsed.toString();
    }

    return parsed.toString();
  } catch {
    return rawUrl.trim();
  }
}

/**
 * Generates URL-safe, diacritic-free kebab-case slug.
 */
export function slugify(text: string, fallbackId?: string): string {
  if (!text || typeof text !== 'string') {
    return fallbackId ? `produto-${fallbackId.toLowerCase()}` : '';
  }

  const normalized = text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // Strip diacritics
    .toLowerCase()
    .replace(/&/g, ' e ')
    .replace(/[^a-z0-9]+/g, '-')     // Non-alphanumeric to hyphens
    .replace(/-+/g, '-')             // Collapse sequential hyphens
    .replace(/^-+|-+$/g, '');        // Trim leading and trailing hyphens

  return normalized || (fallbackId ? `produto-${fallbackId.toLowerCase()}` : '');
}

/**
 * Infers category and pillar from product title keywords.
 */
export function inferCategoryAndPillar(title: string): {
  category: ProductCategory;
  pillar: string;
} {
  const lower = (title || '').toLowerCase();

  // Fragrance
  if (/(perfume|col[oô]nia|fragr[aâ]ncia|eau de|parfum|edp|edt)/i.test(lower)) {
    return { category: 'perfume', pillar: 'fragrance' };
  }

  // Footwear
  if (/(t[eê]nis|sapato|loafer|derby|oxford|bota|chelsea|mocassim|cal[cç]ado|coturno)/i.test(lower)) {
    return { category: 'calcado', pillar: 'footwear_accessories' };
  }

  // Tailoring (Tops/Bottoms)
  if (/(blazer|alfaiataria|costume|terno|palet[oó])/i.test(lower)) {
    return { category: 'roupa', pillar: 'tailoring' };
  }

  // Wardrobe Basics default
  return { category: 'roupa', pillar: 'wardrobe_basics' };
}

/**
 * Consultative pre-purchase alert generator (anti-trap trigger for Salva-Compras).
 */
export function generateGatilhoPreCompra(
  category: ProductCategory,
  title: string,
  specs: Record<string, any> = {}
): string {
  const t = String(title || '').toLowerCase();
  const safeSpecs = specs && typeof specs === 'object' && !Array.isArray(specs) ? specs : {};

  const rawComp =
    (typeof safeSpecs.composicao === 'string' && safeSpecs.composicao.trim() ? safeSpecs.composicao.trim() : '') ||
    (typeof safeSpecs.materia_prima === 'string' && safeSpecs.materia_prima.trim() ? safeSpecs.materia_prima.trim() : '') ||
    (typeof safeSpecs.tecido === 'string'
      ? safeSpecs.tecido.trim()
      : typeof safeSpecs.tecido === 'object' && safeSpecs.tecido !== null
        ? (typeof safeSpecs.tecido.composicao === 'string' && safeSpecs.tecido.composicao.trim() ? safeSpecs.tecido.composicao.trim() : '') ||
          (typeof safeSpecs.tecido.materia_prima === 'string' && safeSpecs.tecido.materia_prima.trim() ? safeSpecs.tecido.materia_prima.trim() : '') ||
          (typeof safeSpecs.tecido.tipo === 'string' && safeSpecs.tecido.tipo.trim() ? safeSpecs.tecido.tipo.trim() : '') ||
          JSON.stringify(safeSpecs.tecido)
        : '') ||
    (safeSpecs.composicao && typeof safeSpecs.composicao === 'object'
      ? (typeof safeSpecs.composicao.principal === 'string' && safeSpecs.composicao.principal.trim() ? safeSpecs.composicao.principal.trim() : '') ||
        (typeof safeSpecs.composicao.composicao === 'string' && safeSpecs.composicao.composicao.trim() ? safeSpecs.composicao.composicao.trim() : '') ||
        JSON.stringify(safeSpecs.composicao)
      : safeSpecs.materia_prima && typeof safeSpecs.materia_prima === 'object'
        ? JSON.stringify(safeSpecs.materia_prima)
        : '');

  const comp = (typeof rawComp === 'string' ? rawComp : String(rawComp || '')).toLowerCase();

  if (category === 'roupa') {
    if (t.includes('linho') || comp.includes('linho')) {
      const compText =
        (typeof safeSpecs.composicao === 'string' && safeSpecs.composicao.trim()) ||
        (typeof safeSpecs.materia_prima === 'string' && safeSpecs.materia_prima.trim()) ||
        (typeof safeSpecs.tecido === 'string' && safeSpecs.tecido.trim()) ||
        (safeSpecs.tecido && typeof safeSpecs.tecido === 'object' && typeof safeSpecs.tecido.composicao === 'string' && safeSpecs.tecido.composicao.trim()) ||
        (safeSpecs.tecido && typeof safeSpecs.tecido === 'object' && typeof safeSpecs.tecido.materia_prima === 'string' && safeSpecs.tecido.materia_prima.trim()) ||
        (rawComp && !rawComp.startsWith('{') ? rawComp : '') ||
        '100% Linho Puro';
      return `Evite camisas 100% poliéster ou microfibra sintética no calor: esquentam e retêm odor. Esta peça em ${compText} garante respirabilidade térmica e caimento impecável.`;
    }
    if (t.includes('oxford')) {
      return `Evite tecidos finos sintéticos que amarrotam facilmente. O tecido Oxford 100% algodão fio nobre com colarinho estruturado transmite autoridade imediata.`;
    }
    if (t.includes('modal') || t.includes('pima') || t.includes('camiseta')) {
      return `Evite camisetas de algodão comum que desbotam e perdem a forma da gola na terceira lavagem. A fibra Tech Modal mantém a cor intensa, não esquenta e tem toque sedoso.`;
    }
    if (t.includes('chino') || t.includes('sarja')) {
      return `Evite calças de tecido sintético brilhante sem elastano. Esta Sarja Chino com elastano e bolso faca entrega o caimento da alfaiataria com conforto.`;
    }
    if (t.includes('alfaiataria') || t.includes('social')) {
      return `Substitua calças sociais largas e pesadas de poliéster puro por esta alfaiataria slim fit moderna com acabamento premium.`;
    }
    if (t.includes('blazer')) {
      return `Evite paletós desestruturados ou folgados estilo anos 90. Este blazer slim fit forrado alinha a silhueta em reuniões ou eventos sociais.`;
    }
    if (t.includes('jaqueta') || t.includes('suede')) {
      return `Evite jaquetas de couro fake resinado (PU) que descascam no primeiro ano. O suede aveludado encorpado garante durabilidade, sofisticação e toque sensorial premium.`;
    }
    return `Substitua tecidos puramente sintéticos que esquentam e retêm odor por fibras naturais respiráveis com caimento alinhado.`;
  }

  if (category === 'calcado') {
    if (t.includes('tênis') || t.includes('tenis')) {
      return `Evite sapatênis híbridos com amortecedores aparentes ou couro sintético PU que descasca. O couro legítimo com sola caixa reta monobloco é o maior curinga da elegância masculina.`;
    }
    if (t.includes('bota') || t.includes('chelsea')) {
      return `Evite botas sintéticas duras com zíperes frágeis. A Chelsea em couro legítimo café com elástico reforçado entrega conforto imediato e autoridade visual.`;
    }
    return `Evite sapatos de bico fino exagerado ou couro sintético colado que descola na chuva. Este calçado em couro legítimo blaqueado costurado é sinônimo de sofisticação sem esforço.`;
  }

  // Perfume
  return `Evite perfumes frescos ou cítricos para eventos e encontros noturnos: evaporam rápido e faltam presença. O acorde amadeirado intenso oriental projeta rastro marcante e duradouro.`;
}

/**
 * Editorial stylist verdict generator.
 */
export function generateStylistVerdict(category: ProductCategory, title: string): string {
  const t = String(title || '').toLowerCase();
  if (category === 'roupa') {
    if (t.includes('linho')) return 'Fibra pura natural com excelente caimento sem esquentar nos dias quentes.';
    if (t.includes('oxford')) return 'Trama encorpada com colarinho estruturado americano que transmite autoridade.';
    if (t.includes('chino') || t.includes('sarja')) return 'Corte slim sob medida que substitui o jeans tradicional com elegância.';
    if (t.includes('alfaiataria')) return 'Silhueta alinhada perfeita para usar com tênis branco ou sapato de couro.';
    if (t.includes('blazer')) return 'Corte moderno com ombreiras leves que valoriza a postura com naturalidade.';
    return 'Peça essencial com corte alinhado e tecido nobre, aprovada no Triplo Filtro de estilo e durabilidade.';
  }
  if (category === 'calcado') {
    if (t.includes('tênis') || t.includes('tenis')) return 'Sola reta costurada e couro macio: o maior curinga do guarda-roupa masculino.';
    if (t.includes('loafer')) return 'Construção blaqueada de alta durabilidade com tom marrom café sofisticado.';
    if (t.includes('bota') || t.includes('chelsea')) return 'Silhueta clean com cano médio ajustado que alonga as proporções masculinas.';
    return 'Calçado versátil e estruturado em couro legítimo, ideal para transitar entre o casual refinado e o esporte fino.';
  }
  return 'Fragrância marcante de excelente fixação e projeção equilibrada, perfeita para assinatura olfativa.';
}

// =============================================================================
// 3. PRODUCT BUILDER & CLIENT-SIDE VALIDATION ENGINE
// =============================================================================

/**
 * Assembles a FortunatoProductRecord from IngestionInput applying smart defaults.
 */
export function buildProductRecord(input: IngestionInput): Partial<FortunatoProductRecord> {
  const rawUrl = input.url || input.clean_url || '';
  const cleanUrl = input.clean_url || cleanProductUrl(rawUrl);
  const id = input.id || extractIdFromUrl(rawUrl) || extractIdFromUrl(cleanUrl) || '';

  // Title & Name
  let title = String(input.title || '').trim();
  if (!title && rawUrl) {
    try {
      const parsed = new URL(rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`);
      const slugMatch = parsed.pathname.match(/\/(?:MLB-?\d+-)?([a-z0-9-]+?)(?:-?_JM)?$/i);
      if (slugMatch && slugMatch[1]) {
        title = slugMatch[1]
          .split('-')
          .filter(Boolean)
          .map(w => w.charAt(0).toUpperCase() + w.slice(1))
          .join(' ');
      }
    } catch {
      // ignore
    }
  }

  const name = String(input.name || title).trim();
  const slug = input.slug ? slugify(input.slug) : slugify(name || title, id);

  // Category & Pillar
  let category = input.category as ProductCategory | undefined;
  let pillar = input.pillar;
  if (!category) {
    const inferred = inferCategoryAndPillar(title || name);
    category = inferred.category;
    if (!pillar) pillar = inferred.pillar;
  }
  if (!pillar) {
    if (category === 'calcado') pillar = 'footwear_accessories';
    else if (category === 'perfume') pillar = 'fragrance';
    else pillar = 'wardrobe_basics';
  }

  // Prices
  const rawPrice = input.current_price !== undefined ? input.current_price : input.price;
  const current_price = rawPrice !== undefined ? parseBrazilianPrice(rawPrice) : NaN;
  const rawLowest = input.lowest_price_90d !== undefined ? input.lowest_price_90d : current_price;
  const lowest_price_90d = rawLowest !== undefined ? parseBrazilianPrice(rawLowest) : NaN;
  const original_price = input.original_price != null && input.original_price !== ''
    ? parseBrazilianPrice(input.original_price)
    : null;

  // Affiliate & Image URLs
  const affiliate_url = input.affiliate_url || (cleanUrl ? decorateAffiliate(cleanUrl) : '');
  const image_url = input.image_url || '';
  const blog_article_url = input.blog_article_url || input.blog_url || null;

  // Logistics & Flags
  const is_essential_checklist = typeof input.is_essential_checklist === 'string'
    ? input.is_essential_checklist.toLowerCase() === 'true'
    : Boolean(input.is_essential_checklist ?? false);

  const is_full = typeof input.is_full === 'string'
    ? input.is_full.toLowerCase() === 'true'
    : Boolean(input.is_full ?? true);

  const is_active = typeof input.is_active === 'string'
    ? input.is_active.toLowerCase() === 'true'
    : Boolean(input.is_active ?? true);

  // Seller
  const seller_type = input.seller_type as SellerType;
  const seller_name = String(input.seller_name || '').trim();

  // Ratings
  const rawRatingAvg = input.rating_average !== undefined ? input.rating_average : input.rating_avg;
  const rating_average = rawRatingAvg !== undefined ? Number(rawRatingAvg) : NaN;
  const rating_count = input.rating_count !== undefined ? Number(input.rating_count) : NaN;

  // Coupon
  const coupon = input.coupon != null && String(input.coupon).trim() ? String(input.coupon).trim() : null;

  // Specifications
  let especificacoes: Record<string, any> = {};
  const rawSpecs = input.especificacoes !== undefined ? input.especificacoes : input.specs;
  if (typeof rawSpecs === 'string') {
    try {
      especificacoes = JSON.parse(rawSpecs);
    } catch {
      // Will be caught by validator if invalid
      especificacoes = null as any;
    }
  } else if (rawSpecs && typeof rawSpecs === 'object') {
    especificacoes = rawSpecs;
  }

  // Styling & Pre-Purchase Alert
  const gatilho_pre_compra = input.gatilho_pre_compra || (category ? generateGatilhoPreCompra(category, title || name, especificacoes || {}) : '');
  const stylist_verdict = input.stylist_verdict || (category ? generateStylistVerdict(category, title || name) : '');

  return {
    id,
    title,
    name,
    slug,
    pillar,
    category,
    current_price,
    lowest_price_90d,
    original_price,
    clean_url: cleanUrl,
    affiliate_url,
    image_url,
    blog_article_url,
    is_essential_checklist,
    is_full,
    seller_type,
    seller_name,
    rating_average,
    rating_count,
    coupon,
    stylist_verdict,
    gatilho_pre_compra,
    especificacoes,
    is_active,
  };
}

/**
 * Validates a FortunatoProductRecord against all database constraints and domain rules.
 */
export function validateProductRecord(prod: Partial<FortunatoProductRecord>): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  // Required non-empty string fields
  if (!prod.id || typeof prod.id !== 'string' || !prod.id.trim()) {
    errors.push('id is required and must be a non-empty string.');
  }
  if (!prod.title || typeof prod.title !== 'string' || !prod.title.trim()) {
    errors.push('title is required and must be a non-empty string.');
  }
  if (!prod.name || typeof prod.name !== 'string' || !prod.name.trim()) {
    errors.push('name is required and must be a non-empty string.');
  }
  if (!prod.slug || typeof prod.slug !== 'string' || !prod.slug.trim()) {
    errors.push('slug is required and must be a non-empty string.');
  }
  if (!prod.pillar || typeof prod.pillar !== 'string' || !prod.pillar.trim()) {
    errors.push('pillar is required and must be a non-empty string.');
  }

  // Category constraint: strictly 'roupa' | 'calcado' | 'perfume'
  const validCategories: ProductCategory[] = ['roupa', 'calcado', 'perfume'];
  if (!prod.category || !validCategories.includes(prod.category as ProductCategory)) {
    errors.push(`Invalid category: "${prod.category}". Allowed values: 'roupa', 'calcado', 'perfume'`);
  }

  // Prices: current_price >= 0, lowest_price_90d >= 0
  if (typeof prod.current_price !== 'number' || isNaN(prod.current_price) || prod.current_price < 0) {
    errors.push(`Price cannot be negative: current_price=${prod.current_price}`);
  }
  if (typeof prod.lowest_price_90d !== 'number' || isNaN(prod.lowest_price_90d) || prod.lowest_price_90d < 0) {
    errors.push(`lowest_price_90d cannot be negative: ${prod.lowest_price_90d}`);
  }
  if (prod.original_price != null && (typeof prod.original_price !== 'number' || isNaN(prod.original_price) || prod.original_price < 0)) {
    errors.push(`original_price cannot be negative: ${prod.original_price}`);
  }

  // URLs
  if (!prod.clean_url || typeof prod.clean_url !== 'string' || !/^https?:\/\//i.test(prod.clean_url)) {
    errors.push('clean_url is required and must be a valid HTTP(S) URL.');
  }
  if (!prod.affiliate_url || typeof prod.affiliate_url !== 'string' || !/^https?:\/\//i.test(prod.affiliate_url)) {
    errors.push('affiliate_url is required and must be a valid HTTP(S) URL.');
  }
  if (!prod.image_url || typeof prod.image_url !== 'string' || !/^https?:\/\//i.test(prod.image_url)) {
    errors.push('image_url is required and must be a valid HTTP(S) URL.');
  }
  if (prod.blog_article_url != null && (!prod.blog_article_url || !/^https?:\/\//i.test(prod.blog_article_url))) {
    errors.push('blog_article_url must be null or a valid HTTP(S) URL.');
  }

  // Seller tier: strictly 'mercadolider_platinum' | 'mercadolider_gold' | 'official_store'
  const validSellerTypes: SellerType[] = ['mercadolider_platinum', 'mercadolider_gold', 'official_store'];
  if (!prod.seller_type || !validSellerTypes.includes(prod.seller_type as SellerType)) {
    errors.push(`Invalid seller_type: "${prod.seller_type}". Allowed values: 'mercadolider_platinum', 'mercadolider_gold', 'official_store'`);
  }
  if (!prod.seller_name || typeof prod.seller_name !== 'string' || !prod.seller_name.trim()) {
    errors.push('seller_name is required and must be a non-empty string.');
  }

  // Ratings
  if (typeof prod.rating_average !== 'number' || isNaN(prod.rating_average) || prod.rating_average < 0 || prod.rating_average > 5.0) {
    errors.push(`Rating average must be between 0.0 and 5.0: ${prod.rating_average}`);
  }
  if (typeof prod.rating_count !== 'number' || isNaN(prod.rating_count) || prod.rating_count < 0 || !Number.isInteger(prod.rating_count)) {
    errors.push(`Rating count must be a non-negative integer: ${prod.rating_count}`);
  }

  // Editorial texts
  if (!prod.stylist_verdict || typeof prod.stylist_verdict !== 'string' || !prod.stylist_verdict.trim()) {
    errors.push('stylist_verdict is required and must be a non-empty string.');
  }
  if (!prod.gatilho_pre_compra || typeof prod.gatilho_pre_compra !== 'string' || !prod.gatilho_pre_compra.trim()) {
    errors.push('gatilho_pre_compra is required and must be a non-empty string.');
  }

  // Specifications
  if (!prod.especificacoes || typeof prod.especificacoes !== 'object' || Array.isArray(prod.especificacoes)) {
    errors.push('especificacoes is required and must be a valid JSON object.');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

// =============================================================================
// 4. POSTGREST ATOMIC UPSERT LAYER
// =============================================================================

export interface UpsertResult {
  success: boolean;
  data?: any;
  error?: string;
  dryRun?: boolean;
}

export async function upsertProductToSupabase(
  records: FortunatoProductRecord | FortunatoProductRecord[],
  options: IngestionOptions = {}
): Promise<UpsertResult> {
  if (options.dryRun) {
    return {
      success: true,
      data: records,
      dryRun: true,
    };
  }

  const supabaseUrl = options.supabaseUrl || process.env.SUPABASE_URL || 'https://vkqzbedbobqaregtdcbz.supabase.co';
  const serviceKey = options.serviceKey ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_KEY ||
    'sb_publishable_fUY2x3zERoVVTsdnZM10yQ__82yxoHV';

  if (serviceKey === 'sb_publishable_fUY2x3zERoVVTsdnZM10yQ__82yxoHV') {
    console.warn('[NOTICE] Using publishable anon key for upsert; operations on fortunato.products require service_role key under RLS.');
  }

  const endpoint = `${supabaseUrl}/rest/v1/products`;
  const headers = {
    'apikey': serviceKey,
    'Authorization': `Bearer ${serviceKey}`,
    'Accept-Profile': 'fortunato',
    'Content-Profile': 'fortunato',
    'Content-Type': 'application/json',
    'Prefer': 'resolution=merge-duplicates,return=representation',
  };

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(records),
    });

    if (res.ok || res.status === 201) {
      const data = await res.json().catch(() => ({}));
      return { success: true, data };
    }

    const errText = await res.text();
    return {
      success: false,
      error: `PostgREST Error [HTTP ${res.status}]: ${errText}`,
    };
  } catch (err: any) {
    return {
      success: false,
      error: `Network Error connecting to Supabase: ${err?.message || String(err)}`,
    };
  }
}

// =============================================================================
// 5. CLI RUNNER & DISPATCHER
// =============================================================================

export function printHelp(stdout = console.log): void {
  stdout(`
===============================================================================
  FORTUNATO PO INGESTION CLI — CURATED AFFILIATE CATALOG INGESTION TOOL
===============================================================================

Usage:
  npx tsx scripts/ingest-curated-product.ts [options]
  npx tsx scripts/ingest-curated-product.ts --file <path-to-json> [options]

Core Options:
  --url <url>                    Marketplace product URL (Mercado Livre or Amazon)
  --affiliate-url <url>          Official affiliate URL (auto-generated if omitted)
  --id <id>                      Unique Product ID (e.g. MLB3418529011; auto-extracted if omitted)
  --title <title>                Full announcement title
  --name <name>                  Curated editorial product name (defaults to title)
  --slug <slug>                  Unique URL-safe kebab-case slug (auto-generated if omitted)
  --pillar <pillar>              Style pillar ('wardrobe_basics', 'footwear_accessories', 'fragrance', 'tailoring')
  --category <category>          Product category: strictly 'roupa' | 'calcado' | 'perfume'
  --current-price, --price <num> Current price (supports Brazilian format: "R$ 132,49" or numbers)
  --lowest-price-90d <num>       90-day lowest price (defaults to current-price if omitted)
  --original-price <num>         Strikethrough reference price (optional)
  --image-url <url>              High-resolution product image URL
  --blog-url, --blog-article-url Editorial style guide blog URL (optional)
  --is-essential-checklist       Marks product as Essential Checklist piece (default: false)
  --is-full                      Marks product as Full Fulfillment logistics (default: true)
  --seller-type <type>           Seller tier: 'mercadolider_platinum' | 'mercadolider_gold' | 'official_store'
  --seller-name <name>           Seller store name (e.g. 'Vicenza Alfaiataria', 'Loja Oficial Democrata')
  --rating-avg, --rating-average Average customer rating between 0.0 and 5.0
  --rating-count <int>           Number of customer reviews (integer >= 0)
  --coupon <code/text>           Active coupon discount badge (optional)
  --stylist-verdict <text>       Expert stylist verdict (auto-generated if omitted)
  --gatilho-pre-compra <text>    Consultative anti-trap alert (auto-generated if omitted)
  --specs, --especificacoes      Technical specifications as JSON string or object
  
Execution Controls:
  --file <path>                  Path to JSON file containing single product or array of products
  --dry-run                      Offline validation mode: validates inputs, prints JSON payload, skips network (exit code 0)
  --service-key <key>            Supabase service_role key for live database upsert
  --help, -h                     Display this help manual and exit 0
`);
}

export function parseCliArgs(argv: string[]): { input: IngestionInput; options: IngestionOptions; isHelp: boolean } {
  const input: IngestionInput = {};
  const options: IngestionOptions = {};
  let isHelp = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const next = argv[i + 1];

    if (arg === '--help' || arg === '-h') {
      isHelp = true;
      continue;
    }
    if (arg === '--dry-run') {
      options.dryRun = true;
      continue;
    }
    if (arg === '--file') {
      options.file = next;
      i++;
      continue;
    }
    if (arg === '--service-key') {
      options.serviceKey = next;
      i++;
      continue;
    }
    if (arg === '--supabase-url') {
      options.supabaseUrl = next;
      i++;
      continue;
    }

    if (arg === '--url') { input.url = next; i++; continue; }
    if (arg === '--clean-url') { input.clean_url = next; i++; continue; }
    if (arg === '--affiliate-url') { input.affiliate_url = next; i++; continue; }
    if (arg === '--id') { input.id = next; i++; continue; }
    if (arg === '--title') { input.title = next; i++; continue; }
    if (arg === '--name') { input.name = next; i++; continue; }
    if (arg === '--slug') { input.slug = next; i++; continue; }
    if (arg === '--pillar') { input.pillar = next; i++; continue; }
    if (arg === '--category') { input.category = next; i++; continue; }
    if (arg === '--current-price' || arg === '--price') { input.current_price = next; i++; continue; }
    if (arg === '--lowest-price-90d') { input.lowest_price_90d = next; i++; continue; }
    if (arg === '--original-price') { input.original_price = next; i++; continue; }
    if (arg === '--image-url') { input.image_url = next; i++; continue; }
    if (arg === '--blog-url' || arg === '--blog-article-url') { input.blog_article_url = next; i++; continue; }
    if (arg === '--is-essential-checklist') {
      if (next === 'true' || next === 'false') { input.is_essential_checklist = next === 'true'; i++; }
      else { input.is_essential_checklist = true; }
      continue;
    }
    if (arg === '--is-full') {
      if (next === 'true' || next === 'false') { input.is_full = next === 'true'; i++; }
      else { input.is_full = true; }
      continue;
    }
    if (arg === '--seller-type') { input.seller_type = next; i++; continue; }
    if (arg === '--seller-name') { input.seller_name = next; i++; continue; }
    if (arg === '--rating-avg' || arg === '--rating-average') { input.rating_average = next; i++; continue; }
    if (arg === '--rating-count') { input.rating_count = next; i++; continue; }
    if (arg === '--coupon') { input.coupon = next; i++; continue; }
    if (arg === '--stylist-verdict') { input.stylist_verdict = next; i++; continue; }
    if (arg === '--gatilho-pre-compra') { input.gatilho_pre_compra = next; i++; continue; }
    if (arg === '--specs' || arg === '--especificacoes') { input.specs = next; i++; continue; }
  }

  return { input, options, isHelp };
}

/**
 * Main ingestion logic runner. Returns exit code: 0 on success, 1 on validation/execution failure.
 */
export async function runIngestion(
  argv: string[],
  stdout = console.log,
  stderr = console.error
): Promise<number> {
  const { input, options, isHelp } = parseCliArgs(argv);

  if (isHelp) {
    printHelp(stdout);
    return 0;
  }

  let itemsToProcess: IngestionInput[] = [];

  // 1. File Mode
  if (options.file) {
    const filePath = path.resolve(options.file);
    if (!fs.existsSync(filePath)) {
      stderr(`File not found: ${options.file}`);
      return 1;
    }

    try {
      const fileContent = fs.readFileSync(filePath, 'utf8');
      const parsed = JSON.parse(fileContent);
      if (Array.isArray(parsed)) {
        itemsToProcess = parsed;
      } else if (parsed && typeof parsed === 'object') {
        itemsToProcess = [parsed];
      } else {
        stderr(`Invalid JSON structure in file: ${options.file}. Expected object or array of objects.`);
        return 1;
      }
    } catch (err: any) {
      stderr(`Invalid JSON syntax in file: ${options.file} — ${err?.message || String(err)}`);
      return 1;
    }
  } else {
    // 2. Direct CLI Flags Mode
    if (!input.url && !input.clean_url) {
      stderr('Missing mandatory input: --url or --file must be specified.');
      return 1;
    }

    // Check invalid JSON syntax in --specs flag
    if (input.specs && typeof input.specs === 'string') {
      try {
        JSON.parse(input.specs);
      } catch (err: any) {
        stderr(`Invalid JSON syntax in --specs: ${err?.message || String(err)}`);
        return 1;
      }
    }

    itemsToProcess = [input];
  }

  const validatedRecords: FortunatoProductRecord[] = [];
  const validationErrors: string[] = [];

  for (let idx = 0; idx < itemsToProcess.length; idx++) {
    const rawItem = itemsToProcess[idx];
    const record = buildProductRecord(rawItem);
    const { valid, errors } = validateProductRecord(record);

    if (!valid) {
      for (const err of errors) {
        validationErrors.push(`[Item ${idx + 1}] ${err}`);
      }
    } else {
      validatedRecords.push(record as FortunatoProductRecord);
    }
  }

  if (validationErrors.length > 0) {
    stderr('Validation Failed with errors:');
    for (const err of validationErrors) {
      stderr(`  ✕ ${err}`);
    }
    return 1;
  }

  // 3. Dry-Run Mode
  if (options.dryRun) {
    stdout(JSON.stringify(validatedRecords.length === 1 ? validatedRecords[0] : validatedRecords, null, 2));
    return 0;
  }

  // 4. Live Upsert Mode
  const upsertTarget = validatedRecords.length === 1 ? validatedRecords[0] : validatedRecords;
  const result = await upsertProductToSupabase(upsertTarget, options);

  if (result.success) {
    stdout(`Successfully upserted ${validatedRecords.length} product(s) to fortunato.products:`);
    stdout(JSON.stringify(result.data, null, 2));
    return 0;
  } else {
    stderr(`Failed to upsert product(s): ${result.error}`);
    return 1;
  }
}

// =============================================================================
// 6. PROCESS BOOTSTRAP
// =============================================================================

const isDirectExecution = (): boolean => {
  if (typeof process === 'undefined' || !process.argv || !process.argv[1]) return false;
  try {
    const currentScript = fileURLToPath(import.meta.url);
    const invokedScript = path.resolve(process.argv[1]);
    return currentScript === invokedScript || process.argv[1].endsWith('ingest-curated-product.ts');
  } catch {
    return false;
  }
};

if (isDirectExecution()) {
  runIngestion(process.argv.slice(2)).then(code => {
    if (code !== 0) {
      process.exit(code);
    }
  }).catch(err => {
    console.error('Fatal unhandled error in PO ingestion CLI:', err);
    process.exit(1);
  });
}
