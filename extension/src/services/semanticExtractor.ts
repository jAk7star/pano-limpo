/**
 * Open-SEO Inspired Semantic Extractor
 *
 * Inspeciona tags semânticas estruturadas padrão W3C/Google:
 * 1. <script type="application/ld+json"> (@type Product / Offer)
 * 2. Meta tags OpenGraph e Twitter Cards (og:price, og:title, og:image)
 * 3. Microdata / Schema.org (itemprop="price", itemprop="name")
 */

export interface SemanticProductData {
  title?: string;
  price?: number;
  currency?: string;
  imageUrl?: string;
  sku?: string;
  brand?: string;
  availability?: string;
  rawJsonLd?: any;
}

/**
 * Procura e analisa todos os blocos JSON-LD da página
 */
export function extractJsonLdProductData(doc?: Document | any): SemanticProductData | null {
  const targetDoc: Document = doc || (typeof document !== 'undefined' ? document : undefined);
  if (!targetDoc) return null;

  try {
    const scripts = targetDoc.querySelectorAll('script[type="application/ld+json"]');
    for (const script of Array.from(scripts)) {
      if (!script.textContent) continue;
      let parsed: any;
      try {
        parsed = JSON.parse(script.textContent.trim());
      } catch {
        continue;
      }

      const items = Array.isArray(parsed) ? parsed : parsed['@graph'] ? parsed['@graph'] : [parsed];

      for (const item of items) {
        if (!item) continue;
        const type = String(item['@type'] || '');

        if (type.toLowerCase() === 'product' || type.includes('Product')) {
          let price: number | undefined;
          let currency: string | undefined;
          let availability: string | undefined;

          // Offers pode ser objeto único ou array
          if (item.offers) {
            const offers = Array.isArray(item.offers) ? item.offers : [item.offers];
            const primaryOffer = offers[0] || {};
            const rawPrice = primaryOffer.price ?? primaryOffer.lowPrice ?? primaryOffer.priceSpecification?.price;
            if (rawPrice !== undefined) {
              const num = parseFloat(String(rawPrice).replace(/[^\d.]/g, ''));
              if (!isNaN(num) && num > 0) {
                price = num;
              }
            }
            currency = primaryOffer.priceCurrency || primaryOffer.priceSpecification?.priceCurrency;
            availability = primaryOffer.availability;
          }

          let imageUrl: string | undefined;
          if (item.image) {
            if (typeof item.image === 'string') {
              imageUrl = item.image;
            } else if (Array.isArray(item.image) && typeof item.image[0] === 'string') {
              imageUrl = item.image[0];
            } else if (item.image.url) {
              imageUrl = item.image.url;
            }
          }

          const title = item.name || item.headline || undefined;
          const sku = item.sku || item.productID || item.identifier || undefined;
          const brand = typeof item.brand === 'string' ? item.brand : item.brand?.name;

          if (title || price) {
            return {
              title: title ? String(title).trim() : undefined,
              price,
              currency,
              imageUrl,
              sku: sku ? String(sku).trim() : undefined,
              brand: brand ? String(brand).trim() : undefined,
              availability,
              rawJsonLd: item,
            };
          }
        }
      }
    }
  } catch (err) {
    console.warn('[Open-SEO] Erro ao extrair JSON-LD:', err);
  }

  return null;
}

/**
 * Extrai metadados de Produto via OpenGraph e Meta Tags
 */
export function extractOpenGraphProductData(doc?: Document | any): SemanticProductData | null {
  const targetDoc: Document = doc || (typeof document !== 'undefined' ? document : undefined);
  if (!targetDoc) return null;

  try {
    const getMeta = (props: string[]): string | undefined => {
      for (const p of props) {
        const el = targetDoc.querySelector(`meta[property="${p}"], meta[name="${p}"]`);
        const val = el?.getAttribute('content')?.trim();
        if (val) return val;
      }
      return undefined;
    };

    const title = getMeta(['og:title', 'twitter:title']);
    const rawPrice = getMeta(['product:price:amount', 'og:price:amount', 'price']);
    const currency = getMeta(['product:price:currency', 'og:price:currency']);
    const imageUrl = getMeta(['og:image', 'twitter:image', 'og:image:secure_url']);

    let price: number | undefined;
    if (rawPrice) {
      const num = parseFloat(rawPrice.replace(/[^\d.]/g, ''));
      if (!isNaN(num) && num > 0) {
        price = num;
      }
    }

    if (title || price) {
      return {
        title: title ? title.replace(/\s*\|\s*(Mercado\s*Livre|Amazon).*$/i, '').trim() : undefined,
        price,
        currency,
        imageUrl,
      };
    }
  } catch (err) {
    console.warn('[Open-SEO] Erro ao extrair OpenGraph:', err);
  }

  return null;
}
