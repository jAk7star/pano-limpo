import { test } from 'node:test';
import assert from 'node:assert';
import {
  sanitizeMercadoLivreUrl,
  buildDeterministicAffiliateUrl,
  generateJustInTimeAffiliateUrl,
} from '../worker/src/services/mercadolivre-affiliate.ts';

test('ML Affiliate - sanitizeMercadoLivreUrl removes navigation params and internal ports', () => {
  const dirtyUrl = 'http://localhost:3002/p/MLB123456?pdp_filters=item_id:MLB123456&matt_tool=old&tracking_id=xyz';
  const clean = sanitizeMercadoLivreUrl(dirtyUrl);

  assert.strictEqual(clean.includes('localhost:3002'), false);
  assert.strictEqual(clean.includes('pdp_filters'), false);
  assert.strictEqual(clean.includes('tracking_id'), false);
  assert.strictEqual(clean.startsWith('https://'), true);
});

test('ML Affiliate - buildDeterministicAffiliateUrl applies default affiliate parameters', () => {
  const url = 'https://produto.mercadolivre.com.br/MLB-3418529011-camisa-linho-puro';
  const decorated = buildDeterministicAffiliateUrl(url, { tool: 'elitebot_test', word: 'radar_test' });

  assert.strictEqual(decorated.includes('matt_tool=elitebot_test'), true);
  assert.strictEqual(decorated.includes('matt_word=radar_test'), true);
});

test('ML Affiliate - generateJustInTimeAffiliateUrl falls back safely without breaking link', async () => {
  const url = 'https://produto.mercadolivre.com.br/MLB-2981746201-tenis-couro-branco';
  const res = await generateJustInTimeAffiliateUrl(url, { timeoutMs: 100 });

  assert.ok(res.affiliateUrl);
  assert.strictEqual(res.affiliateUrl.includes('matt_tool='), true);
  assert.strictEqual(res.isSecLink, false);
});

test('ML Affiliate - generateJustInTimeAffiliateUrl preserves existing /sec/ shortlinks', async () => {
  const secUrl = 'https://mercadolivre.com/sec/2abcXYZ';
  const res = await generateJustInTimeAffiliateUrl(secUrl);

  assert.strictEqual(res.affiliateUrl, secUrl);
  assert.strictEqual(res.isSecLink, true);
});
