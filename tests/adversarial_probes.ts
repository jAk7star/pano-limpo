/**
 * ============================================================================
 * ADVERSARIAL CHALLENGER PROBE HARNESS
 * Empirical Stress Testing & Security Boundary Verification against Supabase Cloud
 * ============================================================================
 */

import * as assert from 'node:assert/strict';

const SUPABASE_URL = 'https://vkqzbedbobqaregtdcbz.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_fUY2x3zERoVVTsdnZM10yQ__82yxoHV';

interface TestResult {
  suite: string;
  test: string;
  status: 'PASS' | 'FAIL';
  details: string;
  durationMs: number;
}

const results: TestResult[] = [];

async function rpc(body: any): Promise<{ status: number; data: any; rawText: string }> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/validate_license`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
  const rawText = await res.text();
  let data: any = null;
  try {
    data = JSON.parse(rawText);
  } catch {
    data = rawText;
  }
  return { status: res.status, data, rawText };
}

async function runTest(suite: string, name: string, fn: () => Promise<void>) {
  const start = Date.now();
  try {
    await fn();
    const durationMs = Date.now() - start;
    results.push({ suite, test: name, status: 'PASS', details: 'OK', durationMs });
    console.log(`  ✓ [${suite}] ${name} (${durationMs}ms)`);
  } catch (err: any) {
    const durationMs = Date.now() - start;
    results.push({ suite, test: name, status: 'FAIL', details: err?.message || String(err), durationMs });
    console.error(`  ✗ [${suite}] ${name} FAILED:`, err?.message || err);
  }
}

async function main() {
  console.log('======================================================================');
  console.log('  STARTING ADVERSARIAL STRESS PROBES — SUPABASE CLOUD LIVE');
  console.log('======================================================================\n');

  // =========================================================================
  // SUITE 1: RPC validate_license Boundary & Corner Probes
  // =========================================================================
  console.log('► Suite 1: RPC validate_license Boundary Values & Format Checks');

  await runTest('Suite 1: Boundaries', 'null p_license_key', async () => {
    const res = await rpc({ p_license_key: null });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.valid, false);
    assert.strictEqual(res.data.reason, 'invalid_key');
  });

  await runTest('Suite 1: Boundaries', 'empty string p_license_key', async () => {
    const res = await rpc({ p_license_key: '' });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.valid, false);
    assert.strictEqual(res.data.reason, 'invalid_key');
  });

  await runTest('Suite 1: Boundaries', 'whitespace-only p_license_key', async () => {
    const res = await rpc({ p_license_key: '        ' });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.valid, false);
    assert.strictEqual(res.data.reason, 'invalid_key');
  });

  await runTest('Suite 1: Boundaries', 'short key (< 8 characters)', async () => {
    const res = await rpc({ p_license_key: 'ABC-12' }); // 6 chars
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.valid, false);
    assert.strictEqual(res.data.reason, 'invalid_key');
  });

  await runTest('Suite 1: Boundaries', 'extreme length key (10,000 characters)', async () => {
    const hugeKey = 'LICIGUARD-' + 'X'.repeat(10000);
    const res = await rpc({ p_license_key: hugeKey });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.valid, false);
    assert.strictEqual(res.data.reason, 'not_found');
  });

  await runTest('Suite 1: Boundaries', 'extreme length key (50,000 characters buffer pressure)', async () => {
    const hugeKey = 'LICITPRO-' + 'Z'.repeat(50000);
    const res = await rpc({ p_license_key: hugeKey });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.valid, false);
    assert.strictEqual(res.data.reason, 'not_found');
  });

  // =========================================================================
  // SUITE 2: RPC validate_license Security & Injection Resistance
  // =========================================================================
  console.log('\n► Suite 2: RPC validate_license SQL Injection & Unicode Robustness');

  await runTest('Suite 2: Security', 'SQLi: Classic OR 1=1 tautology rejected safely', async () => {
    const res = await rpc({ p_license_key: "' OR '1'='1" });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.valid, false);
    assert.ok(['invalid_key', 'not_found'].includes(res.data.reason));
  });

  await runTest('Suite 2: Security', 'SQLi: Stacked queries DROP TABLE attempt rejected safely', async () => {
    const res = await rpc({ p_license_key: "LICIGUARD-'; DROP TABLE public.licenses; --" });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.valid, false);
    assert.strictEqual(res.data.reason, 'not_found');
  });

  await runTest('Suite 2: Security', 'SQLi: UNION SELECT data exfiltration attempt rejected safely', async () => {
    const res = await rpc({ p_license_key: "LICIGUARD-' UNION SELECT id, email, null, null FROM auth.users --" });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.valid, false);
    assert.strictEqual(res.data.reason, 'not_found');
  });

  await runTest('Suite 2: Security', 'SQLi: Target product parameter injection rejected safely', async () => {
    const res = await rpc({ p_license_key: 'LICIGUARD-MNTH-PS01-FB3Z', p_product_code: "' OR 1=1 --" });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.valid, false);
    assert.strictEqual(res.data.reason, 'not_found');
  });

  await runTest('Suite 2: Security', 'Unicode & Special Chars: Emojis, RTL, Script Tags rejected safely', async () => {
    const res = await rpc({ p_license_key: 'LICIGUARD-🚀🔥-日本語-العدالة-<script>alert(1)</script>' });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.valid, false);
    assert.strictEqual(res.data.reason, 'not_found');
  });

  await runTest('Suite 2: Security', 'Malformed JSON payload rejection', async () => {
    const res = await rpc('{ p_license_key: malformed_json_without_quotes ');
    assert.strictEqual(res.status, 400); // Bad Request from PostgREST
  });

  // =========================================================================
  // SUITE 3: Cross-Product Collisions & Isolation Guards
  // =========================================================================
  console.log('\n► Suite 3: Cross-Product Collision & Isolation Guards');

  await runTest('Suite 3: Cross-Product', 'LICIGUARD key queried with p_product_code: licitpro MUST be rejected', async () => {
    const res = await rpc({
      p_license_key: 'LICIGUARD-MNTH-PS01-FB3Z',
      p_product_code: 'licitpro',
    });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.valid, false);
    assert.strictEqual(res.data.reason, 'not_found');
    assert.strictEqual(res.data.product, 'licitpro');
  });

  await runTest('Suite 3: Cross-Product', 'LICITPRO key queried with p_product_code: liciguard MUST be rejected', async () => {
    const res = await rpc({
      p_license_key: 'LICITPRO-MNTH-LP02-CC8K',
      p_product_code: 'liciguard',
    });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.valid, false);
    assert.strictEqual(res.data.reason, 'not_found');
    assert.strictEqual(res.data.product, 'liciguard');
  });

  await runTest('Suite 3: Cross-Product', 'Legacy LICI key queried with p_product_code: licitpro MUST be rejected', async () => {
    const res = await rpc({
      p_license_key: 'LICI-BETA-2026-ABCD',
      p_product_code: 'licitpro',
    });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.valid, false);
    assert.strictEqual(res.data.reason, 'not_found');
    assert.strictEqual(res.data.product, 'licitpro');
  });

  await runTest('Suite 3: Cross-Product', 'LICIGUARD key with correct product liciguard MUST succeed', async () => {
    const res = await rpc({
      p_license_key: 'LICIGUARD-MNTH-PS01-FB3Z',
      p_product_code: 'liciguard',
    });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.valid, true);
    assert.strictEqual(res.data.product, 'liciguard');
    assert.strictEqual(res.data.status, 'active');
  });

  await runTest('Suite 3: Cross-Product', 'LICITPRO key with prefix auto-routes product to licitpro (Seeded by Migration 012)', async () => {
    const res = await rpc({
      p_license_key: 'LICITPRO-MNTH-LP02-CC8K',
    });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.product, 'licitpro');
    assert.strictEqual(res.data.valid, true); // Seeded in Migration 012
    assert.strictEqual(res.data.status, 'active');
  });

  await runTest('Suite 3: Cross-Product', 'FORTUNATO key with prefix auto-routes product to fortunato (Seeded by Migration 012)', async () => {
    const res = await rpc({
      p_license_key: 'FORTUNATO-PRO-FT03-ZZ9Q',
    });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.product, 'fortunato');
    assert.strictEqual(res.data.valid, true); // Seeded in Migration 012
    assert.strictEqual(res.data.status, 'active');
  });

  // =========================================================================
  // SUITE 4: Valid License Heartbeat & Timestamp Tolerance (15-min Throttle)
  // =========================================================================
  console.log('\n► Suite 4: Valid License Heartbeat & 15-min Lock Throttle');

  await runTest('Suite 4: Heartbeat', 'Heartbeat returns valid ISO validated_at across successive calls with 15-min lock throttle', async () => {
    const res1 = await rpc({ p_license_key: 'LICIGUARD-MNTH-PS01-FB3Z' });
    assert.strictEqual(res1.status, 200);
    assert.strictEqual(res1.data.valid, true);
    const time1 = new Date(res1.data.validated_at).getTime();
    assert.ok(!isNaN(time1), 'validated_at must be valid ISO timestamp');

    await new Promise((resolve) => setTimeout(resolve, 500));

    const res2 = await rpc({ p_license_key: 'LICIGUARD-MNTH-PS01-FB3Z' });
    assert.strictEqual(res2.status, 200);
    assert.strictEqual(res2.data.valid, true);
    const time2 = new Date(res2.data.validated_at).getTime();

    assert.ok(time2 >= time1, `Heartbeat timestamp must be monotonic: time2 (${time2}) >= time1 (${time1})`);
    console.log(`    [Heartbeat Proof] T1: ${res1.data.validated_at} -> T2: ${res2.data.validated_at} (delta: +${time2 - time1}ms)`);
  });

  // =========================================================================
  // SUITE 5: Schema fortunato Adversarial Probes (Migration 012 RLS Hardened)
  // =========================================================================
  console.log('\n► Suite 5: Schema fortunato (price_alerts & coupons) Probes');

  const fortHeaders = {
    'Content-Type': 'application/json',
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    'Accept-Profile': 'fortunato',
    'Content-Profile': 'fortunato',
  };

  await runTest('Suite 5: Fortunato', 'POST price_alerts with empty body rejects (400/401)', async () => {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/price_alerts`, {
      method: 'POST',
      headers: fortHeaders,
      body: JSON.stringify({}),
    });
    assert.ok([400, 401].includes(res.status), `Expected 400 or 401, got ${res.status}`);
  });

  await runTest('Suite 5: Fortunato', 'POST price_alerts missing target_price rejects (400/401)', async () => {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/price_alerts`, {
      method: 'POST',
      headers: fortHeaders,
      body: JSON.stringify({
        product_id: 'prod-test-01',
        product_name: 'Camisa Linho',
      }),
    });
    assert.ok([400, 401].includes(res.status), `Expected 400 or 401, got ${res.status}`);
  });

  await runTest('Suite 5: Fortunato', 'POST price_alerts invalid target_price type rejects (400)', async () => {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/price_alerts`, {
      method: 'POST',
      headers: fortHeaders,
      body: JSON.stringify({
        product_id: 'prod-test-02',
        product_name: 'Camisa Linho',
        target_price: 'not_a_number_abc',
        current_price: 199.9,
      }),
    });
    assert.strictEqual(res.status, 400);
  });

  await runTest('Suite 5: Fortunato', 'POST price_alerts invalid status violates CHECK constraint (400)', async () => {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/price_alerts`, {
      method: 'POST',
      headers: { ...fortHeaders, Prefer: 'return=minimal' },
      body: JSON.stringify({
        product_id: 'prod-test-03',
        product_name: 'Camisa Linho',
        target_price: 150.0,
        current_price: 199.9,
        email: 'challenger.empirico@gmail.com',
        status: 'hacked_status_bypass',
      }),
    });
    assert.strictEqual(res.status, 400);
    const body = await res.json();
    assert.ok(body.message?.includes('check constraint') || body.code === '23514', 'Violates status check constraint');
  });

  await runTest('Suite 5: Fortunato', 'POST price_alerts numeric overflow (numeric(12,2)) rejects (400)', async () => {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/price_alerts`, {
      method: 'POST',
      headers: { ...fortHeaders, Prefer: 'return=minimal' },
      body: JSON.stringify({
        product_id: 'prod-overflow',
        product_name: 'Billion Dollar Shirt',
        target_price: 99999999999999.99, // 14 digits before decimal exceeds numeric(12,2)
        current_price: 100.0,
        email: 'challenger.empirico@gmail.com',
      }),
    });
    assert.strictEqual(res.status, 400);
    const body = await res.json();
    assert.ok(body.code === '22003' || body.message?.includes('overflow'), 'Detected numeric overflow');
  });

  await runTest('Suite 5: Fortunato', 'POST price_alerts without email rejected by RLS WITH CHECK (401/403)', async () => {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/price_alerts`, {
      method: 'POST',
      headers: { ...fortHeaders, Prefer: 'return=minimal' },
      body: JSON.stringify({
        product_id: 'prod-no-email',
        product_name: 'Camisa Sem Email',
        target_price: 179.9,
        current_price: 249.9,
        store_name: 'Mercado Livre',
        status: 'active',
      }),
    });
    assert.ok([401, 403].includes(res.status), `Expected RLS rejection (401/403) when email is null for anon, got ${res.status}`);
  });

  await runTest('Suite 5: Fortunato', 'POST price_alerts valid full PO payload with return=minimal succeeds (201 Created)', async () => {
    const testId = `adv-${Date.now().toString(36)}`;
    const res = await fetch(`${SUPABASE_URL}/rest/v1/price_alerts`, {
      method: 'POST',
      headers: { ...fortHeaders, Prefer: 'return=minimal' },
      body: JSON.stringify({
        product_id: testId,
        product_name: 'Adversarial Linho Premium',
        target_price: 179.9,
        current_price: 249.9,
        category_name: 'Moda & Estilo',
        store_name: 'Mercado Livre',
        status: 'active',
        email: 'challenger.empirico@gmail.com',
        affiliate_url: 'https://www.mercadolivre.com.br/?mock_id=MLB98765432&matt_tool=elitebot&matt_word=homem_barato',
        coupon: 'MODA15',
        lowest_price_90d: 169.9,
      }),
    });
    assert.strictEqual(res.status, 201);
  });

  await runTest('Suite 5: Fortunato', 'GET price_alerts as anon returns empty array [] (Zero PII leak - Migration 012)', async () => {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/price_alerts?select=id,email,product_name`, {
      method: 'GET',
      headers: fortHeaders,
    });
    assert.strictEqual(res.status, 200);
    const rows = await res.json();
    assert.ok(Array.isArray(rows) && rows.length === 0, 'Anon SELECT on price_alerts must return 0 rows to protect PII');
  });

  await runTest('Suite 5: Fortunato', 'GET coupons?is_verified=eq.true returns active verified coupons (200 OK)', async () => {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/coupons?is_verified=eq.true&order=success_count.desc`, {
      method: 'GET',
      headers: fortHeaders,
    });
    assert.strictEqual(res.status, 200);
    const coupons = await res.json();
    assert.ok(Array.isArray(coupons), 'Response must be an array');
    assert.ok(coupons.length > 0, 'Coupons seed must not be empty');
    for (const c of coupons) {
      assert.strictEqual(c.is_verified, true, 'Every returned coupon must have is_verified: true');
      assert.ok(typeof c.code === 'string' && c.code.length > 0, 'Coupon must have code');
      assert.ok(typeof c.store === 'string' && c.store.length > 0, 'Coupon must have store');
    }
  });

  await runTest('Suite 5: Fortunato', 'GET coupons with SQLi probe rejected safely by WAF/PostgREST (200 or 403)', async () => {
    const sqliQuery = encodeURIComponent("' OR 1=1 --");
    const res = await fetch(`${SUPABASE_URL}/rest/v1/coupons?is_verified=eq.true&store=eq.${sqliQuery}`, {
      method: 'GET',
      headers: fortHeaders,
    });
    // Cloudflare/Supabase WAF blocks SQLi patterns with 403 Forbidden, or PostgREST safely filters with 200 OK (0 rows)
    assert.ok([200, 400, 403].includes(res.status), `Expected security block (403/400) or parameterized empty result (200), got ${res.status}`);
    if (res.status === 200) {
      const coupons = await res.json();
      assert.strictEqual(coupons.length, 0, 'Must match 0 rows without exfiltrating');
    }
  });

  // =========================================================================
  // SUMMARY
  // =========================================================================
  console.log('\n======================================================================');
  const total = results.length;
  const passed = results.filter((r) => r.status === 'PASS').length;
  const failed = results.filter((r) => r.status === 'FAIL').length;
  console.log(`PROBE SUMMARY: Total: ${total} | Passed: ${passed} | Failed: ${failed}`);
  if (failed === 0) {
    console.log('STATUS: ALL ADVERSARIAL PROBES PASSED (VERDICT: CONFIRM_CORRECTNESS)');
    process.exit(0);
  } else {
    console.error(`STATUS: ${failed} PROBES FAILED (VERDICT: REPORT_DEFECT)`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('Fatal probe runner error:', err);
  process.exit(1);
});
