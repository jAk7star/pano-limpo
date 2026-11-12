import { describe, it } from 'node:test';
import assert from 'node:assert';
import { fortunatoPuckConfig } from '../extension/src/editor/puck.config.tsx';
import { initialLandingData } from '../extension/src/editor/initialLandingData.ts';

describe('Suite: Puck Visual Editor (puck.config & JSON Data)', () => {
  it('define todos os componentes modulares do ecossistema Fortunato no Config do Puck', () => {
    const components = fortunatoPuckConfig.components;
    assert.ok(components.HeroBlock, 'HeroBlock deve existir no config');
    assert.ok(components.ProductCard, 'ProductCard deve existir no config');
    assert.ok(components.DemoShowcase, 'DemoShowcase deve existir no config');
    assert.ok(components.NewsletterBlock, 'NewsletterBlock deve existir no config');

    // Verifica campos essenciais de formulário do Puck
    assert.ok(components.HeroBlock.fields?.title);
    assert.ok(components.ProductCard.fields?.affiliateUrl);
    assert.ok(components.DemoShowcase.fields?.pillPrice);
    assert.ok(components.NewsletterBlock.fields?.headline);
  });

  it('valida que initialLandingData é um payload JSON puro compatível com <Puck /> e <Render />', () => {
    assert.ok(Array.isArray(initialLandingData.content), 'content deve ser um array de blocos');
    assert.strictEqual(initialLandingData.content.length, 4);

    const types = initialLandingData.content.map((item) => item.type);
    assert.deepStrictEqual(types, [
      'HeroBlock',
      'DemoShowcase',
      'ProductCard',
      'NewsletterBlock',
    ]);

    // Garante serialização JSON pura (sem funções ou referências circulares)
    const serialized = JSON.stringify(initialLandingData);
    const parsed = JSON.parse(serialized);
    assert.strictEqual(parsed.content[2].props.productId, 'MLB4007635433');
    assert.ok(parsed.content[2].props.affiliateUrl.includes('matt_tool=elitebot'));
  });
});
