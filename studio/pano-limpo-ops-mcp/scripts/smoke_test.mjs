import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

async function main() {
  const transport = new StdioClientTransport({
    command: 'node',
    args: [path.join(rootDir, 'src', 'server.mjs')],
    env: {
      ...process.env,
      PANO_LIMPO_OPS_HTML: path.join(rootDir, 'dist', 'dashboard.html'),
      PANO_LIMPO_OPS_TOKEN_FILE: 'C:/Users/Vaio/.gemini/config/plugins/pano-limpo-ops/.ops-token',
    },
  });

  const client = new Client({ name: 'pano-limpo-smoke-test', version: '1.0.0' });
  await client.connect(transport);

  try {
    const toolsRes = await client.listTools();
    const names = toolsRes.tools.map((t) => t.name);
    assert.ok(names.includes('open_pano_limpo_ops'), 'open_pano_limpo_ops deve estar registrada');
    assert.ok(names.includes('ops_refresh'), 'ops_refresh deve estar registrada');
    assert.ok(names.includes('ops_mutate'), 'ops_mutate deve estar registrada');

    const openTool = toolsRes.tools.find((t) => t.name === 'open_pano_limpo_ops');
    assert.equal(openTool._meta?.ui?.resourceUri, 'ui://pano-limpo-ops/dashboard.html');
    const entryTypes = (openTool._meta?.['com.google.antigravity/ui']?.entrypoints || []).map((e) => e.type);
    assert.ok(entryTypes.includes('aux_pane'), 'entrypoint aux_pane obrigatório');
    assert.ok(entryTypes.includes('global'), 'entrypoint global obrigatório');

    const resData = await client.readResource({ uri: 'ui://pano-limpo-ops/dashboard.html' });
    assert.equal(resData.contents.length, 1);
    assert.equal(resData.contents[0].mimeType, 'text/html;profile=mcp-app');
    assert.ok(resData.contents[0].text.includes('Pano Limpo Ops'), 'HTML deve conter título Pano Limpo Ops');
    assert.ok(Buffer.byteLength(resData.contents[0].text, 'utf8') < 1024 * 1024, 'HTML deve ser < 1 MiB');

    const callRes = await client.callTool({ name: 'open_pano_limpo_ops', arguments: {} });
    const sc = callRes.structuredContent;
    assert.ok(sc?.snapshot?.kpis, 'structuredContent.snapshot.kpis deve existir');
    assert.equal(sc.snapshot.pii_revealed, false, 'PII deve iniciar mascarado');
    assert.ok(sc.snapshot.kpis.products.total >= 12, 'products >= 12');
    assert.ok(sc.snapshot.kpis.coupons.total >= 4, 'coupons >= 4');
    assert.ok(sc.snapshot.kpis.price_alerts.total >= 392, 'price_alerts >= 392');
    assert.ok(sc.snapshot.kpis.newsletter_subscribers.total >= 6, 'newsletter_subscribers >= 6');

    for (const a of sc.snapshot.price_alerts) {
      if (a.email) {
        assert.ok(a.email.includes('***'), `E-mail de alerta deve vir mascarado: ${a.email}`);
      }
    }
    for (const s of sc.snapshot.newsletter_subscribers) {
      if (s.email) {
        assert.ok(s.email.includes('***'), `E-mail de inscrito deve vir mascarado: ${s.email}`);
      }
    }

    // Teste negativo: token inválido deve falhar na RPC do Supabase
    const badRpcRes = await fetch('https://vkqzbedbobqaregtdcbz.supabase.co/rest/v1/rpc/ops_get_dashboard_snapshot', {
      method: 'POST',
      headers: {
        apikey: 'sb_publishable_fUY2x3zERoVVTsdnZM10yQ__82yxoHV',
        Authorization: 'Bearer sb_publishable_fUY2x3zERoVVTsdnZM10yQ__82yxoHV',
        'Accept-Profile': 'fortunato',
        'Content-Profile': 'fortunato',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ p_ops_token: 'invalid-token-000', p_reveal_pii: false }),
    });
    assert.equal(badRpcRes.ok, false, 'RPC com token inválido deve falhar');

    console.log('SMOKE_TEST_OK', JSON.stringify(sc.snapshot.kpis));
  } finally {
    await client.close();
  }
}

main().catch((err) => {
  console.error('SMOKE_TEST_FAILED', err);
  process.exit(1);
});
