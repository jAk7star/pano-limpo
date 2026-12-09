import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const SUPABASE_URL = process.env.SUPABASE_URL || 'https://vkqzbedbobqaregtdcbz.supabase.co';
const SUPABASE_ANON_KEY =
  process.env.SUPABASE_ANON_KEY || 'sb_publishable_fUY2x3zERoVVTsdnZM10yQ__82yxoHV';

const HTML_PATH =
  process.env.PANO_LIMPO_OPS_HTML || path.join(rootDir, 'dist', 'dashboard.html');

const DEFAULT_TOKEN_FILE = 'C:/Users/Vaio/.gemini/config/plugins/pano-limpo-ops/.ops-token';
const APP_URI = 'ui://pano-limpo-ops/dashboard.html';

function readOpsToken() {
  const configured = process.env.PANO_LIMPO_OPS_TOKEN_FILE;
  const candidates = [
    configured && !configured.includes('${PLUGIN_ROOT}') ? configured : null,
    DEFAULT_TOKEN_FILE,
  ].filter(Boolean);

  for (const filePath of candidates) {
    if (fs.existsSync(filePath)) {
      const token = fs.readFileSync(filePath, 'utf8').trim();
      if (token) return token;
    }
  }
  throw new Error('Token operacional local (.ops-token) não encontrado.');
}

async function callFortunatoRpc(fnName, body) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fnName}`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      'Accept-Profile': 'fortunato',
      'Content-Profile': 'fortunato',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  const text = await res.text();
  let parsed = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = text;
  }

  if (!res.ok) {
    const msg =
      (parsed && typeof parsed === 'object' && (parsed.message || parsed.error || parsed.hint)) ||
      `HTTP ${res.status}`;
    throw new Error(`Supabase RPC ${fnName} falhou: ${msg}`);
  }
  return parsed;
}

function summarizeSnapshot(snapshot) {
  const k = snapshot?.kpis;
  if (!k) return 'Painel Pano Limpo Ops carregado.';
  return [
    `Pano Limpo Ops (schema fortunato):`,
    `- Produtos: ${k.products.active}/${k.products.total} ativos`,
    `- Cupons: ${k.coupons.verified}/${k.coupons.total} verificados`,
    `- Alertas de preço: ${k.price_alerts.total} (${k.price_alerts.active} ativos, ${k.price_alerts.notified} notificados)`,
    `- Inscritos newsletter: ${k.newsletter_subscribers.active}/${k.newsletter_subscribers.total} ativos`,
    `- Cliques afiliado: ${k.affiliate_clicks.total}`,
    `- PII: ${snapshot.pii_revealed ? 'revelado' : 'mascarado (LGPD)'}`,
  ].join('\n');
}

const server = new McpServer({
  name: 'pano-limpo-ops',
  version: '1.0.0',
});

server.registerResource(
  'pano-limpo-ops-ui',
  APP_URI,
  {
    title: 'Pano Limpo Ops UI',
    description: 'Painel operacional anti-slop do Pano Limpo',
    mimeType: 'text/html;profile=mcp-app',
    _meta: {
      ui: {
        prefersBorder: false,
        csp: {
          resourceDomains: ['https://fonts.googleapis.com', 'https://fonts.gstatic.com'],
        },
      },
    },
  },
  async () => {
    const html = fs.readFileSync(HTML_PATH, 'utf8');
    return {
      contents: [
        {
          uri: APP_URI,
          mimeType: 'text/html;profile=mcp-app',
          text: html,
        },
      ],
    };
  }
);

server.registerTool(
  'open_pano_limpo_ops',
  {
    title: 'Pano Limpo Ops',
    description:
      'Abre o painel operacional do Pano Limpo conectado ao Supabase (produtos, cupons, monitoria de alertas de preço e inscritos da newsletter).',
    inputSchema: {
      tab: z.enum(['overview', 'products', 'coupons', 'alerts', 'subscribers']).optional(),
      search: z.string().optional(),
      status: z.string().optional(),
    },
    _meta: {
      ui: {
        resourceUri: APP_URI,
        visibility: ['model', 'app'],
      },
      'com.google.antigravity/ui': {
        entrypoints: [
          { type: 'aux_pane', title: 'Pano Limpo Ops' },
          { type: 'global', title: 'Pano Limpo Ops' },
        ],
      },
    },
  },
  async (args = {}) => {
    const token = readOpsToken();
    const snapshot = await callFortunatoRpc('ops_get_dashboard_snapshot', {
      p_ops_token: token,
      p_reveal_pii: false,
    });

    return {
      content: [{ type: 'text', text: summarizeSnapshot(snapshot) }],
      structuredContent: {
        snapshot,
        initialView: {
          tab: args.tab || 'overview',
          search: args.search || '',
          status: args.status || 'all',
        },
      },
    };
  }
);

server.registerTool(
  'ops_refresh',
  {
    title: 'Atualizar snapshot operacional',
    description: 'Atualiza o snapshot do painel operacional Pano Limpo (chamado apenas pela UI).',
    inputSchema: {
      revealPii: z.boolean().optional(),
    },
    _meta: {
      ui: {
        visibility: ['app'],
      },
    },
  },
  async (args = {}) => {
    const token = readOpsToken();
    const snapshot = await callFortunatoRpc('ops_get_dashboard_snapshot', {
      p_ops_token: token,
      p_reveal_pii: Boolean(args.revealPii),
    });

    return {
      content: [{ type: 'text', text: summarizeSnapshot(snapshot) }],
      structuredContent: { snapshot },
    };
  }
);

server.registerTool(
  'ops_mutate',
  {
    title: 'Executar mutação operacional',
    description: 'Executa ação operacional em produtos, cupons ou alertas (chamado apenas pela UI).',
    inputSchema: {
      action: z.enum([
        'toggle_product_active',
        'toggle_coupon_verified',
        'upsert_coupon',
        'update_alert_status',
      ]),
      payload: z.record(z.string(), z.unknown()),
      revealPii: z.boolean().optional(),
    },
    _meta: {
      ui: {
        visibility: ['app'],
      },
    },
  },
  async ({ action, payload, revealPii }) => {
    const token = readOpsToken();
    const mutation = await callFortunatoRpc('ops_mutate_entity', {
      p_ops_token: token,
      p_action: action,
      p_payload: payload || {},
    });
    const snapshot = await callFortunatoRpc('ops_get_dashboard_snapshot', {
      p_ops_token: token,
      p_reveal_pii: Boolean(revealPii),
    });

    return {
      content: [{ type: 'text', text: `Mutação ${action} aplicada.` }],
      structuredContent: { mutation, snapshot },
    };
  }
);

const transport = new StdioServerTransport();
await server.connect(transport);
