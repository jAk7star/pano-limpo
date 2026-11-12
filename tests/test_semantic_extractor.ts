import { test } from 'node:test';
import assert from 'node:assert';
import {
  extractJsonLdProductData,
  extractOpenGraphProductData,
} from '../extension/src/services/semanticExtractor.ts';

// Mock simples de DOM para teste sem browser
class MockElement {
  textContent: string | null;
  attributes: Record<string, string>;

  constructor(textContent: string | null = null, attributes: Record<string, string> = {}) {
    this.textContent = textContent;
    this.attributes = attributes;
  }

  getAttribute(name: string): string | null {
    return this.attributes[name] ?? null;
  }
}

class MockDocument {
  private scripts: MockElement[] = [];
  private metas: MockElement[] = [];

  addScript(json: any) {
    this.scripts.push(new MockElement(JSON.stringify(json), { type: 'application/ld+json' }));
  }

  addMeta(prop: string, content: string) {
    this.metas.push(new MockElement(null, { property: prop, content }));
  }

  querySelectorAll(selector: string) {
    if (selector.includes('application/ld+json')) {
      return this.scripts;
    }
    return [];
  }

  querySelector(selector: string) {
    for (const m of this.metas) {
      if (selector.includes(m.getAttribute('property') || '')) {
        return m;
      }
    }
    return null;
  }
}

test('SemanticExtractor - extractJsonLdProductData parses Schema.org Product and Offer', () => {
  const doc = new MockDocument();
  doc.addScript({
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: 'Camisa 100% Linho Slim Fit',
    image: 'https://http2.mlstatic.com/linho.jpg',
    sku: 'MLB-12345',
    offers: {
      '@type': 'Offer',
      price: 139.9,
      priceCurrency: 'BRL',
      availability: 'https://schema.org/InStock',
    },
  });

  const res = extractJsonLdProductData(doc as any);
  assert.ok(res);
  assert.strictEqual(res.title, 'Camisa 100% Linho Slim Fit');
  assert.strictEqual(res.price, 139.9);
  assert.strictEqual(res.sku, 'MLB-12345');
  assert.strictEqual(res.imageUrl, 'https://http2.mlstatic.com/linho.jpg');
});

test('SemanticExtractor - extractOpenGraphProductData parses og tags', () => {
  const doc = new MockDocument();
  doc.addMeta('og:title', 'Tênis Couro Legítimo Masculino | Mercado Livre');
  doc.addMeta('product:price:amount', '229.90');
  doc.addMeta('og:image', 'https://http2.mlstatic.com/tenis.jpg');

  const res = extractOpenGraphProductData(doc as any);
  assert.ok(res);
  assert.strictEqual(res.title, 'Tênis Couro Legítimo Masculino');
  assert.strictEqual(res.price, 229.9);
});
