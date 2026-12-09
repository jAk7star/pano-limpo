/**
 * Testes unitários do serviço de telemetria de funil (sem PII).
 * Execução: npx tsx tests/tracking_unit.ts
 */
import assert from 'node:assert/strict';

// Mock mínimo de chrome.storage.local em memória
const mem: Record<string, unknown> = {};
(globalThis as any).chrome = {
  storage: {
    local: {
      get: async (k: string) => ({ [k]: mem[k] }),
      set: async (o: Record<string, unknown>) => Object.assign(mem, o),
    },
  },
  runtime: { sendMessage: () => Promise.resolve() },
};

const { withUtm, hashEmail, trackEvent, setTelemetryOptOut, getAnonId } = await import(
  '../extension/src/services/tracking.ts'
);

let passed = 0;
async function test(name: string, fn: () => Promise<void> | void) {
  await fn();
  passed++;
  console.log(`  ✓ ${name}`);
}

await test('withUtm é idempotente e preserva parâmetros de afiliado', () => {
  const base = 'https://www.mercadolivre.com.br/p/MLB123?matt_tool=elitebot&matt_word=homem_barato';
  const once = withUtm(base, { source: 'alert_email', medium: 'email', campaign: 'price_drop' });
  const twice = withUtm(once, { source: 'newsletter', medium: 'email', campaign: 'outra' });
  assert.equal(once, twice);
  const u = new URL(once);
  assert.equal(u.searchParams.get('matt_tool'), 'elitebot');
  assert.equal(u.searchParams.get('utm_source'), 'alert_email');
});

await test('hashEmail normaliza caixa e espaços e gera SHA-256 hex', async () => {
  const a = await hashEmail('  Joao@Example.COM ');
  const b = await hashEmail('joao@example.com');
  assert.equal(a, b);
  assert.match(a, /^[0-9a-f]{64}$/);
});

await test('anon_id é estável por instalação', async () => {
  assert.equal(await getAnonId(), await getAnonId());
});

await test('trackEvent enfileira evento sem e-mail em texto puro', async () => {
  mem.ham_event_queue = [];
  await trackEvent('alert_submit', { emailHash: await hashEmail('x@y.com'), productExternalId: 'MLB1' });
  const q = mem.ham_event_queue as any[];
  assert.equal(q.length, 1);
  assert.doesNotMatch(JSON.stringify(q), /@/);
});

await test('opt-out limpa a fila e bloqueia novos eventos', async () => {
  await setTelemetryOptOut(true);
  await trackEvent('pill_view');
  assert.deepEqual(mem.ham_event_queue, []);
  await setTelemetryOptOut(false);
});

console.log(`\nTRACKING UNIT: ${passed} passed`);
