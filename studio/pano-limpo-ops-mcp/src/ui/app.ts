import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables,
  type McpUiHostContext,
} from '@modelcontextprotocol/ext-apps';

type TabId = 'overview' | 'products' | 'coupons' | 'alerts' | 'subscribers';

interface DashboardSnapshot {
  generated_at: string;
  pii_revealed: boolean;
  kpis: {
    products: { total: number; active: number };
    coupons: { total: number; verified: number };
    price_alerts: {
      total: number;
      active: number;
      reached: number;
      notified: number;
      expired: number;
      canceled: number;
    };
    newsletter_subscribers: {
      total: number;
      active: number;
      unsubscribed: number;
      bounced: number;
    };
    affiliate_clicks: { total: number };
  };
  products: Array<{
    id: string;
    title: string | null;
    name: string | null;
    category: string | null;
    pillar: string | null;
    current_price: number | null;
    lowest_price_90d: number | null;
    original_price: number | null;
    coupon: string | null;
    is_active: boolean;
    is_essential_checklist: boolean | null;
    seller_name: string | null;
    rating_average: number | null;
    clean_url: string | null;
    updated_at: string | null;
  }>;
  coupons: Array<{
    id: string;
    store: string;
    code: string;
    discount_label: string;
    is_verified: boolean;
    success_count: number | null;
    last_tested_at: string | null;
    created_at: string | null;
  }>;
  top_watched_products: Array<{
    product_id: string;
    product_name: string | null;
    alerts_total: number;
    alerts_active: number;
    min_target_price: number | null;
    avg_current_price: number | null;
  }>;
  price_alerts: Array<{
    id: string;
    product_id: string;
    product_name: string;
    category_name: string | null;
    store_name: string;
    current_price: number;
    target_price: number;
    lowest_price_90d: number | null;
    coupon: string | null;
    email: string;
    status: string;
    created_at: string;
    updated_at: string | null;
  }>;
  newsletter_subscribers: Array<{
    id: string;
    email: string;
    status: string;
    archetype: string | null;
    preferred_pillar: string | null;
    source: string;
    welcome_sent_at: string | null;
    last_weekly_sent_at: string | null;
    consent_lgpd_at: string | null;
    unsubscribed_at: string | null;
    created_at: string;
  }>;
}

const state: {
  snapshot: DashboardSnapshot | null;
  tab: TabId;
  search: string;
  statusFilter: string;
  revealPii: boolean;
  theme: 'dark' | 'light';
  busy: boolean;
  notice: string;
  isError: boolean;
  couponCode: string;
  couponDiscount: string;
  couponStore: string;
} = {
  snapshot: null,
  tab: 'overview',
  search: '',
  statusFilter: 'all',
  revealPii: false,
  theme: 'dark',
  busy: false,
  notice: 'Conectando ao Supabase (schema fortunato)...',
  isError: false,
  couponCode: '',
  couponDiscount: '',
  couponStore: 'Mercado Livre',
};

const app = new App({ name: 'Pano Limpo Ops', version: '1.0.0' }, {});

function esc(value: unknown): string {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function fmtMoney(v: number | null | undefined): string {
  if (v === null || v === undefined || Number.isNaN(Number(v))) return '—';
  return `R$ ${Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function fmtDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}

function applyTheme(theme: 'dark' | 'light') {
  state.theme = theme;
  document.documentElement.setAttribute('data-theme', theme);
  applyDocumentTheme(theme);
}

function handleHostContext(ctx?: McpUiHostContext) {
  if (!ctx) return;
  if (ctx.theme === 'light' || ctx.theme === 'dark') {
    applyTheme(ctx.theme);
  }
  if (ctx.styles?.variables) {
    applyHostStyleVariables(ctx.styles.variables);
  }
}

async function refreshSnapshot(revealPii = state.revealPii) {
  state.busy = true;
  state.isError = false;
  state.notice = 'Sincronizando dados reais...';
  render();
  try {
    const res = await app.callServerTool({
      name: 'ops_refresh',
      arguments: { revealPii },
    });
    const sc = (res as { structuredContent?: { snapshot?: DashboardSnapshot } }).structuredContent;
    if (sc?.snapshot) {
      state.snapshot = sc.snapshot;
      state.revealPii = Boolean(sc.snapshot.pii_revealed);
      state.notice = `Atualizado em ${fmtDate(sc.snapshot.generated_at)}`;
    } else {
      state.notice = 'Resposta sem snapshot estruturado.';
      state.isError = true;
    }
  } catch (err) {
    state.notice = `Erro ao atualizar: ${err instanceof Error ? err.message : String(err)}`;
    state.isError = true;
  } finally {
    state.busy = false;
    render();
  }
}

async function runMutation(action: string, payload: Record<string, unknown>, label: string) {
  state.busy = true;
  state.isError = false;
  state.notice = `${label}...`;
  render();
  try {
    const res = await app.callServerTool({
      name: 'ops_mutate',
      arguments: { action, payload, revealPii: state.revealPii },
    });
    const sc = (res as { structuredContent?: { snapshot?: DashboardSnapshot } }).structuredContent;
    if (sc?.snapshot) {
      state.snapshot = sc.snapshot;
      state.notice = `${label} — concluído (${fmtDate(sc.snapshot.generated_at)})`;
    }
  } catch (err) {
    state.notice = `Falha em "${label}": ${err instanceof Error ? err.message : String(err)}`;
    state.isError = true;
  } finally {
    state.busy = false;
    render();
  }
}

function renderOverview(snap: DashboardSnapshot): string {
  const k = snap.kpis;
  const topRows = snap.top_watched_products
    .map(
      (item) => `
      <tr>
        <td>${esc(item.product_name || item.product_id)}</td>
        <td class="mono muted">${esc(item.product_id)}</td>
        <td class="mono">${item.alerts_total}</td>
        <td class="mono text-green">${item.alerts_active}</td>
        <td class="mono">${fmtMoney(item.min_target_price)}</td>
        <td class="mono">${fmtMoney(item.avg_current_price)}</td>
      </tr>`
    )
    .join('');

  return `
    <section class="kpi-grid">
      <div class="kpi-cell">
        <div class="kpi-label">Produtos</div>
        <div class="kpi-value">${k.products.active} / ${k.products.total}</div>
        <div class="kpi-sub">ativos na curadoria</div>
      </div>
      <div class="kpi-cell">
        <div class="kpi-label">Cupons</div>
        <div class="kpi-value">${k.coupons.verified} / ${k.coupons.total}</div>
        <div class="kpi-sub">verificados</div>
      </div>
      <div class="kpi-cell">
        <div class="kpi-label">Monitoria</div>
        <div class="kpi-value">${k.price_alerts.total}</div>
        <div class="kpi-sub"><span class="text-green">${k.price_alerts.active} ativos</span> · ${k.price_alerts.notified} notificados</div>
      </div>
      <div class="kpi-cell">
        <div class="kpi-label">Newsletter</div>
        <div class="kpi-value">${k.newsletter_subscribers.active} / ${k.newsletter_subscribers.total}</div>
        <div class="kpi-sub">ativos · ${k.newsletter_subscribers.unsubscribed} opt-out</div>
      </div>
      <div class="kpi-cell">
        <div class="kpi-label">Cliques Afiliado</div>
        <div class="kpi-value">${k.affiliate_clicks.total}</div>
        <div class="kpi-sub">registrados no banco</div>
      </div>
    </section>

    <div class="section-head">
      <span class="section-title">Top produtos mais monitorados</span>
      <span class="section-count">${snap.top_watched_products.length} itens</span>
    </div>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Produto</th>
            <th>ID</th>
            <th>Alertas</th>
            <th>Ativos</th>
            <th>Menor alvo</th>
            <th>Preço médio</th>
          </tr>
        </thead>
        <tbody>
          ${topRows || '<tr><td colspan="6" class="empty-state">Sem alertas agrupados.</td></tr>'}
        </tbody>
      </table>
    </div>
  `;
}

function renderProducts(snap: DashboardSnapshot, canOpenLink: boolean): string {
  const q = state.search.trim().toLowerCase();
  const list = snap.products.filter((p) => {
    if (!q) return true;
    return [p.title, p.name, p.id, p.category, p.coupon].some((v) => String(v || '').toLowerCase().includes(q));
  });

  const rows = list
    .map((p) => {
      const statusCls = p.is_active ? 'text-green' : 'text-red';
      const statusTxt = p.is_active ? 'Ativo' : 'Pausado';
      const openBtn =
        canOpenLink && p.clean_url
          ? `<button class="btn" data-open-url="${esc(p.clean_url)}">Abrir ML</button>`
          : '';
      return `
      <tr>
        <td>${esc(p.title || p.name || p.id)}</td>
        <td class="mono muted">${esc(p.category || p.pillar || '—')}</td>
        <td class="mono">${fmtMoney(p.current_price)}</td>
        <td class="mono">${fmtMoney(p.lowest_price_90d)}</td>
        <td class="mono">${esc(p.coupon || '—')}</td>
        <td class="mono ${statusCls}">${statusTxt}</td>
        <td class="actions-cell">
          <button class="btn" data-toggle-product="${esc(p.id)}" ${state.busy ? 'disabled' : ''}>${p.is_active ? 'Pausar' : 'Ativar'}</button>
          ${openBtn}
        </td>
      </tr>`;
    })
    .join('');

  return `
    <div class="toolbar">
      <input class="input" id="searchInput" type="search" placeholder="Filtrar produto, ID ou cupom..." value="${esc(state.search)}" />
      <span class="section-count">${list.length} de ${snap.products.length} produtos</span>
    </div>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Produto</th>
            <th>Categoria</th>
            <th>Atual</th>
            <th>Menor 90d</th>
            <th>Cupom</th>
            <th>Status</th>
            <th>Ações</th>
          </tr>
        </thead>
        <tbody>
          ${rows || '<tr><td colspan="7" class="empty-state">Nenhum produto encontrado.</td></tr>'}
        </tbody>
      </table>
    </div>
  `;
}

function renderCoupons(snap: DashboardSnapshot): string {
  const rows = snap.coupons
    .map((c) => {
      const cls = c.is_verified ? 'text-green' : 'text-red';
      return `
      <tr>
        <td class="mono">${esc(c.code)}</td>
        <td>${esc(c.discount_label)}</td>
        <td class="mono muted">${esc(c.store)}</td>
        <td class="mono">${c.success_count ?? 0}</td>
        <td class="mono muted">${fmtDate(c.last_tested_at)}</td>
        <td class="mono ${cls}">${c.is_verified ? 'Verificado' : 'Pendente'}</td>
        <td class="actions-cell">
          <button class="btn" data-toggle-coupon="${esc(c.id)}" ${state.busy ? 'disabled' : ''}>${c.is_verified ? 'Invalidar' : 'Verificar'}</button>
        </td>
      </tr>`;
    })
    .join('');

  return `
    <form class="toolbar" id="couponForm">
      <input class="input" id="couponCode" type="text" placeholder="Código (ex: PANO10)" value="${esc(state.couponCode)}" required />
      <input class="input" id="couponDiscount" type="text" placeholder="Desconto (ex: 10% OFF)" value="${esc(state.couponDiscount)}" required />
      <input class="input" id="couponStore" type="text" placeholder="Loja" value="${esc(state.couponStore)}" />
      <button class="btn btn-primary" type="submit" ${state.busy ? 'disabled' : ''}>Salvar cupom</button>
    </form>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Código</th>
            <th>Desconto</th>
            <th>Loja</th>
            <th>Usos</th>
            <th>Último teste</th>
            <th>Estado</th>
            <th>Ação</th>
          </tr>
        </thead>
        <tbody>
          ${rows || '<tr><td colspan="7" class="empty-state">Nenhum cupom cadastrado.</td></tr>'}
        </tbody>
      </table>
    </div>
  `;
}

function renderAlerts(snap: DashboardSnapshot, canAttachContext: boolean): string {
  const q = state.search.trim().toLowerCase();
  const list = snap.price_alerts.filter((a) => {
    const matchStatus = state.statusFilter === 'all' || a.status === state.statusFilter;
    const matchQuery =
      !q || [a.product_name, a.product_id, a.email, a.coupon].some((v) => String(v || '').toLowerCase().includes(q));
    return matchStatus && matchQuery;
  });

  const statuses = ['active', 'reached', 'notified', 'expired', 'canceled'];

  const rows = list
    .map((a) => {
      const deltaPct = a.current_price > 0 ? ((a.target_price - a.current_price) / a.current_price) * 100 : 0;
      const reachedNow = a.current_price <= a.target_price;
      const deltaCls = reachedNow ? 'text-green' : 'muted';
      const statusCls =
        a.status === 'active' || a.status === 'reached' || a.status === 'notified'
          ? 'text-green'
          : a.status === 'expired' || a.status === 'canceled'
            ? 'text-red'
            : '';

      const options = statuses
        .map((st) => `<option value="${st}" ${a.status === st ? 'selected' : ''}>${st}</option>`)
        .join('');

      const ctxBtn = canAttachContext
        ? `<button class="btn" data-context-alert="${esc(a.id)}">Contexto</button>`
        : '';

      return `
      <tr>
        <td>${esc(a.product_name)}</td>
        <td class="mono muted">${esc(a.email)}</td>
        <td class="mono">${fmtMoney(a.current_price)}</td>
        <td class="mono">${fmtMoney(a.target_price)}</td>
        <td class="mono ${deltaCls}">${deltaPct >= 0 ? '+' : ''}${deltaPct.toFixed(1)}%</td>
        <td class="mono ${statusCls}">${esc(a.status)}</td>
        <td class="actions-cell">
          <select class="select" data-alert-status="${esc(a.id)}" ${state.busy ? 'disabled' : ''}>${options}</select>
          ${ctxBtn}
        </td>
      </tr>`;
    })
    .join('');

  return `
    <div class="toolbar">
      <input class="input" id="searchInput" type="search" placeholder="Filtrar produto ou e-mail..." value="${esc(state.search)}" />
      <select class="select" id="statusSelect">
        <option value="all" ${state.statusFilter === 'all' ? 'selected' : ''}>Todos status</option>
        ${statuses.map((s) => `<option value="${s}" ${state.statusFilter === s ? 'selected' : ''}>${s}</option>`).join('')}
      </select>
      <span class="section-count">Exibindo ${list.length} de ${snap.kpis.price_alerts.total} alertas (últimos 120 carregados)</span>
    </div>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Produto</th>
            <th>E-mail</th>
            <th>Atual</th>
            <th>Alvo</th>
            <th>Distância</th>
            <th>Status</th>
            <th>Ações</th>
          </tr>
        </thead>
        <tbody>
          ${rows || '<tr><td colspan="7" class="empty-state">Nenhum alerta corresponde ao filtro.</td></tr>'}
        </tbody>
      </table>
    </div>
  `;
}

function renderSubscribers(snap: DashboardSnapshot): string {
  const q = state.search.trim().toLowerCase();
  const list = snap.newsletter_subscribers.filter((s) => {
    const matchStatus = state.statusFilter === 'all' || s.status === state.statusFilter;
    const matchQuery =
      !q || [s.email, s.preferred_pillar, s.archetype, s.source].some((v) => String(v || '').toLowerCase().includes(q));
    return matchStatus && matchQuery;
  });

  const rows = list
    .map((s) => {
      const cls = s.status === 'active' ? 'text-green' : 'text-red';
      return `
      <tr>
        <td class="mono">${esc(s.email)}</td>
        <td class="mono ${cls}">${esc(s.status)}</td>
        <td class="mono muted">${esc(s.preferred_pillar || s.archetype || '—')}</td>
        <td class="mono muted">${esc(s.source)}</td>
        <td class="mono muted">${fmtDate(s.welcome_sent_at)}</td>
        <td class="mono muted">${fmtDate(s.last_weekly_sent_at)}</td>
        <td class="mono muted">${fmtDate(s.consent_lgpd_at)}</td>
      </tr>`;
    })
    .join('');

  return `
    <div class="toolbar">
      <input class="input" id="searchInput" type="search" placeholder="Filtrar e-mail, pilar ou origem..." value="${esc(state.search)}" />
      <select class="select" id="statusSelect">
        <option value="all" ${state.statusFilter === 'all' ? 'selected' : ''}>Todos status</option>
        <option value="active" ${state.statusFilter === 'active' ? 'selected' : ''}>active</option>
        <option value="unsubscribed" ${state.statusFilter === 'unsubscribed' ? 'selected' : ''}>unsubscribed</option>
        <option value="bounced" ${state.statusFilter === 'bounced' ? 'selected' : ''}>bounced</option>
      </select>
      <span class="section-count">${list.length} inscritos</span>
    </div>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>E-mail</th>
            <th>Status</th>
            <th>Pilar / Arquétipo</th>
            <th>Origem</th>
            <th>Boas-vindas</th>
            <th>Último semanal</th>
            <th>LGPD</th>
          </tr>
        </thead>
        <tbody>
          ${rows || '<tr><td colspan="7" class="empty-state">Nenhum inscrito encontrado.</td></tr>'}
        </tbody>
      </table>
    </div>
  `;
}

function render() {
  const root = document.getElementById('app');
  if (!root) return;

  const caps = app.getHostCapabilities();
  const canOpenLink = Boolean(caps?.openLinks);
  const canAttachContext = Boolean(caps?.updateModelContext);

  const snap = state.snapshot;
  let body = '<div class="empty-state">Aguardando carga inicial do Supabase...</div>';

  if (snap) {
    if (state.tab === 'overview') body = renderOverview(snap);
    else if (state.tab === 'products') body = renderProducts(snap, canOpenLink);
    else if (state.tab === 'coupons') body = renderCoupons(snap);
    else if (state.tab === 'alerts') body = renderAlerts(snap, canAttachContext);
    else if (state.tab === 'subscribers') body = renderSubscribers(snap);
  }

  root.innerHTML = `
    <div class="app-shell">
      <header class="topbar">
        <div>
          <div class="brand-title">Pano Limpo · Painel Operacional</div>
          <div class="brand-meta">schema fortunato @ vkqzbedbobqaregtdcbz</div>
        </div>
        <div class="topbar-actions">
          <button class="btn ${state.revealPii ? 'btn-red' : 'btn-green'}" id="piiBtn" ${state.busy ? 'disabled' : ''}>
            LGPD: ${state.revealPii ? 'PII Visível' : 'Mascarado'}
          </button>
          <button class="btn" id="refreshBtn" ${state.busy ? 'disabled' : ''}>Atualizar</button>
          <button class="btn" id="themeBtn">${state.theme === 'dark' ? 'Claro' : 'Escuro'}</button>
        </div>
      </header>

      <nav class="tabs">
        <button class="tab-btn ${state.tab === 'overview' ? 'active' : ''}" data-tab="overview">Visão Geral</button>
        <button class="tab-btn ${state.tab === 'products' ? 'active' : ''}" data-tab="products">Produtos${snap ? ` (${snap.kpis.products.total})` : ''}</button>
        <button class="tab-btn ${state.tab === 'coupons' ? 'active' : ''}" data-tab="coupons">Cupons${snap ? ` (${snap.kpis.coupons.total})` : ''}</button>
        <button class="tab-btn ${state.tab === 'alerts' ? 'active' : ''}" data-tab="alerts">Monitoria${snap ? ` (${snap.kpis.price_alerts.total})` : ''}</button>
        <button class="tab-btn ${state.tab === 'subscribers' ? 'active' : ''}" data-tab="subscribers">Newsletter${snap ? ` (${snap.kpis.newsletter_subscribers.total})` : ''}</button>
      </nav>

      <div class="status-banner ${state.isError ? 'error' : ''}">
        <span>${esc(state.notice)}</span>
        <span class="mono">${state.busy ? 'Processando...' : 'Pronto'}</span>
      </div>

      <main>${body}</main>
    </div>
  `;

  document.getElementById('themeBtn')?.addEventListener('click', () => {
    applyTheme(state.theme === 'dark' ? 'light' : 'dark');
    render();
  });

  document.getElementById('refreshBtn')?.addEventListener('click', () => {
    void refreshSnapshot(state.revealPii);
  });

  document.getElementById('piiBtn')?.addEventListener('click', () => {
    void refreshSnapshot(!state.revealPii);
  });

  root.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.tab = (btn.dataset.tab as TabId) || 'overview';
      state.statusFilter = 'all';
      render();
    });
  });

  const searchInput = document.getElementById('searchInput') as HTMLInputElement | null;
  searchInput?.addEventListener('input', () => {
    const pos = searchInput.selectionStart ?? searchInput.value.length;
    state.search = searchInput.value;
    render();
    const next = document.getElementById('searchInput') as HTMLInputElement | null;
    if (next) {
      next.focus();
      next.setSelectionRange(pos, pos);
    }
  });

  const statusSelect = document.getElementById('statusSelect') as HTMLSelectElement | null;
  statusSelect?.addEventListener('change', () => {
    state.statusFilter = statusSelect.value;
    render();
  });

  root.querySelectorAll<HTMLButtonElement>('[data-toggle-product]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.toggleProduct;
      if (id) void runMutation('toggle_product_active', { id }, `Alternar produto ${id}`);
    });
  });

  root.querySelectorAll<HTMLButtonElement>('[data-open-url]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const url = btn.dataset.openUrl;
      if (url) void app.openLink({ url });
    });
  });

  root.querySelectorAll<HTMLButtonElement>('[data-toggle-coupon]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.toggleCoupon;
      if (id) void runMutation('toggle_coupon_verified', { id }, 'Alternar verificação do cupom');
    });
  });

  const couponForm = document.getElementById('couponForm') as HTMLFormElement | null;
  couponForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const code = (document.getElementById('couponCode') as HTMLInputElement)?.value.trim() || '';
    const discount = (document.getElementById('couponDiscount') as HTMLInputElement)?.value.trim() || '';
    const store = (document.getElementById('couponStore') as HTMLInputElement)?.value.trim() || 'Mercado Livre';
    if (!code || !discount) return;
    state.couponCode = '';
    state.couponDiscount = '';
    state.couponStore = store;
    void runMutation(
      'upsert_coupon',
      { code, discount_label: discount, store, is_verified: true },
      `Salvar cupom ${code.toUpperCase()}`
    );
  });

  root.querySelectorAll<HTMLSelectElement>('[data-alert-status]').forEach((sel) => {
    sel.addEventListener('change', () => {
      const id = sel.dataset.alertStatus;
      if (id) void runMutation('update_alert_status', { id, status: sel.value }, `Atualizar alerta -> ${sel.value}`);
    });
  });

  root.querySelectorAll<HTMLButtonElement>('[data-context-alert]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.contextAlert;
      const alertItem = state.snapshot?.price_alerts.find((a) => a.id === id);
      if (!alertItem) return;
      void app.updateModelContext({
        content: [
          {
            type: 'text',
            text: `Alerta Pano Limpo [${alertItem.id}]: ${alertItem.product_name} (${alertItem.product_id}) | Atual: ${fmtMoney(alertItem.current_price)} | Alvo: ${fmtMoney(alertItem.target_price)} | Status: ${alertItem.status}`,
            _meta: { 'com.google.antigravity/ui': { label: `Alerta: ${alertItem.product_name.slice(0, 28)}` } },
          },
        ],
      });
      state.notice = `Alerta "${alertItem.product_name.slice(0, 32)}" anexado ao próximo envio no chat.`;
      render();
    });
  });
}

// Registrar todos os handlers ANTES de conectar (regra obrigatória do MCP Apps SDK)
app.ontoolinput = ({ arguments: args }) => {
  const input = (args || {}) as { tab?: TabId; search?: string; status?: string };
  if (input.tab) state.tab = input.tab;
  if (typeof input.search === 'string') state.search = input.search;
  if (typeof input.status === 'string') state.statusFilter = input.status;
  state.busy = true;
  state.notice = 'Carregando dados operacionais do Supabase...';
  render();
};

app.ontoolresult = (result) => {
  const sc = (
    result as {
      structuredContent?: {
        snapshot?: DashboardSnapshot;
        initialView?: { tab?: TabId; search?: string; status?: string };
      };
    }
  )?.structuredContent;

  if (sc?.initialView?.tab) state.tab = sc.initialView.tab;
  if (typeof sc?.initialView?.search === 'string') state.search = sc.initialView.search;
  if (typeof sc?.initialView?.status === 'string') state.statusFilter = sc.initialView.status;

  if (sc?.snapshot) {
    state.snapshot = sc.snapshot;
    state.revealPii = Boolean(sc.snapshot.pii_revealed);
    state.notice = `Sincronizado (${fmtDate(sc.snapshot.generated_at)})`;
    state.isError = false;
  } else {
    state.notice = 'Tool executada sem snapshot estruturado.';
    state.isError = true;
  }
  state.busy = false;
  render();
};

app.onhostcontextchanged = (ctx) => {
  handleHostContext(ctx);
  render();
};

render();

void (async () => {
  try {
    await app.connect();
    handleHostContext(app.getHostContext());
    render();
  } catch (err) {
    state.isError = true;
    state.notice = `Falha na conexão MCP App: ${err instanceof Error ? err.message : String(err)}`;
    render();
  }
})();
