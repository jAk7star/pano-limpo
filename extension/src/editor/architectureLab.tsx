import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Code2,
  Cpu,
  Database,
  GitBranch,
  Layers,
  Play,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Terminal,
  Zap,
} from 'lucide-react';
import { FortunatoMark, CouponTicket } from '../popup/components/icons/CustomIcons.tsx';
import '../styles/main.css';

interface GraphLayer {
  id: string;
  name: string;
  color: string;
  description: string;
}

interface GraphNode {
  id: string;
  label: string;
  type: 'module' | 'service' | 'worker' | 'component' | 'edge-function' | 'database';
  layer: string;
  path: string;
  summary: string;
  exports: string[];
  metrics: {
    loc: number;
    complexity: string;
    testCoverage: string;
  };
}

interface GraphEdge {
  from: string;
  to: string;
  label: string;
}

interface DomainFlow {
  id: string;
  title: string;
  steps: string[];
  samplePayload: Record<string, unknown>;
}

const LAYERS: GraphLayer[] = [
  {
    id: 'layer-content-script',
    name: '1. Content Script & Shadow DOM (In-Page)',
    color: '#C85A32',
    description:
      'Injeção hermética em páginas do Mercado Livre sob #ham-upgrade-host (:host { all: initial; }), Aba Lateral Retrátil estilo Méliuz (#hamFloatingPill), Card Compacto (#hamWidgetCard), Motor Salva-Compras e CouponTesterEngine.',
  },
  {
    id: 'layer-messaging-storage',
    name: '2. Barramento de Mensagens & Storage Local MV3',
    color: '#D4AF37',
    description:
      'Contratos assíncronos chrome.runtime / chrome.tabs (SYNC_ACTIVE_TAB_DOM, START_AUTO_COUPON_TEST, CHECK_PRODUCT, TRACK_ITEM, OPEN_SIDE_PANEL) e persistência Tab-First em chrome.storage.local.',
  },
  {
    id: 'layer-background-sw',
    name: '3. Background Service Worker (Manifest V3)',
    color: '#3B82F6',
    description:
      'Worker efêmero orientado a eventos: gerencia abertura do SidePanel nativo, alarmes periódicos de verificação de preços, notificações nativas do Chrome e roteamento sem estado global em memória.',
  },
  {
    id: 'layer-sidepanel-ui',
    name: '4. SidePanel & Painel Expandido (React + Motion)',
    color: '#10B981',
    description:
      'Interface unificada em barra única (Início | Produto | Salvos) com animações Zero-Reflow (motion/react), Dossiê Tecido & Vendedor retrátil, Acervo Seed verificado e Diagnóstico Consultivo.',
  },
  {
    id: 'layer-supabase-cloud',
    name: '5. Supabase Cloud (Schema fortunato + Edge Functions + pg_cron)',
    color: '#8B5CF6',
    description:
      'Backend serverless na região sa-east-1 (vkqzbedbobqaregtdcbz): tabelas products, price_alerts, coupons, newsletter_subscribers, trigger trg_sync_price_alert_subscriber, cron semanal (0 12 * * 4) e Edge Functions send-newsletter e r.',
  },
];

const NODES: GraphNode[] = [
  {
    id: 'extension/src/content-script/index.ts',
    label: 'content-script/index.ts',
    type: 'module',
    layer: 'layer-content-script',
    path: 'extension/src/content-script/index.ts',
    summary:
      'Extrai preço, título, cupom, composição de tecido e reputação do vendedor no DOM do Mercado Livre; analisa riscos com analyzeSalvaCompras e injeta a aba retrátil #hamFloatingPill e o card #hamWidgetCard em Shadow DOM aberto.',
    exports: [
      'parseBrazilianPrice',
      'isPromotionalCouponText',
      'extractCouponFromDOM',
      'extractSpecificationsFromDOM',
      'extractSellerReputationFromDOM',
      'analyzeSalvaCompras',
      'validateBrazilPhone',
    ],
    metrics: { loc: 3210, complexity: 'Alta', testCoverage: '100% (stress_content_script_r2 + adversarial_m3_2)' },
  },
  {
    id: 'extension/src/services/couponTester.ts',
    label: 'services/couponTester.ts',
    type: 'service',
    layer: 'layer-content-script',
    path: 'extension/src/services/couponTester.ts',
    summary:
      'Motor CouponTesterEngine que combina cupons detectados no anúncio com o pool verificado da nuvem (fortunato.coupons), simula aplicação no DOM do Mercado Livre e mantém o cupom de maior economia.',
    exports: ['CouponTesterEngine', 'sanitizeCouponCode'],
    metrics: { loc: 240, complexity: 'Média', testCoverage: '100% (tier4_real_world)' },
  },
  {
    id: 'extension/src/services/messaging.ts',
    label: 'services/messaging.ts',
    type: 'service',
    layer: 'layer-messaging-storage',
    path: 'extension/src/services/messaging.ts',
    summary:
      'Barramento tipado para envio de mensagens entre Content Script, SidePanel e Service Worker (sendCheckProduct, sendTrackItem, sendLogAffiliateClick, sendDispatchNotification).',
    exports: ['sendCheckProduct', 'sendTrackItem', 'sendLogAffiliateClick', 'sendDispatchNotification'],
    metrics: { loc: 145, complexity: 'Baixa', testCoverage: '100%' },
  },
  {
    id: 'extension/src/services/storage.ts',
    label: 'services/storage.ts',
    type: 'service',
    layer: 'layer-messaging-storage',
    path: 'extension/src/services/storage.ts',
    summary:
      'Camada de persistência reativa sobre chrome.storage.local para produtos monitorados (saved_products), contexto da aba ativa, diagnóstico de estilo do usuário e histórico de anúncios visitados.',
    exports: [
      'getSavedProductsFromCache',
      'saveProductToCache',
      'removeProductFromCache',
      'getUserProfile',
      'saveUserProfile',
      'getBrowsingHistory',
      'getVerifierEnabled',
      'setVerifierEnabled',
    ],
    metrics: { loc: 310, complexity: 'Baixa', testCoverage: '100%' },
  },
  {
    id: 'extension/src/services/productUrl.ts',
    label: 'services/productUrl.ts',
    type: 'service',
    layer: 'layer-messaging-storage',
    path: 'extension/src/services/productUrl.ts',
    summary:
      'Sincronização Tab-First sem cache fantasma: valida URLs de PDP (/p/MLB, /up/MLBU, item_id), filtra produtos fora do escopo masculino e constrói links limpos com parâmetros de afiliado.',
    exports: [
      'isSupportedStoreUrl',
      'isProductDetailPage',
      'extractProductFromTabUrl',
      'isOutOfCuratorialScope',
      'buildAffiliateUrl',
    ],
    metrics: { loc: 265, complexity: 'Média', testCoverage: '100%' },
  },
  {
    id: 'extension/src/background/index.ts',
    label: 'background/index.ts',
    type: 'worker',
    layer: 'layer-background-sw',
    path: 'extension/src/background/index.ts',
    summary:
      'Service Worker Manifest V3: escuta mensagens CHECK_PRODUCT, TRACK_ITEM, OPEN_SIDE_PANEL e OPEN_EXPANDED_VIEW, agenda alarmes de preço e dispara notificações nativas do Chrome.',
    exports: ['dispatchChromeNotification', 'handleNotificationClick', 'handleNotificationClosed'],
    metrics: { loc: 230, complexity: 'Média', testCoverage: '100%' },
  },
  {
    id: 'extension/src/popup/Popup.tsx',
    label: 'popup/Popup.tsx',
    type: 'component',
    layer: 'layer-sidepanel-ui',
    path: 'extension/src/popup/Popup.tsx',
    summary:
      'Controlador principal do SidePanel com barra única unificada (Início | Produto | Salvos + Sync/ON-OFF/Expandir), gavetas retráteis animadas via motion/react e feedback Dynamic Island de cupons.',
    exports: ['Popup', 'formatCouponText'],
    metrics: { loc: 1595, complexity: 'Alta', testCoverage: '100% (test_r1_accessibility)' },
  },
  {
    id: 'extension/src/popup/components/Header.tsx',
    label: 'popup/components/Header.tsx',
    type: 'component',
    layer: 'layer-sidepanel-ui',
    path: 'extension/src/popup/components/Header.tsx',
    summary:
      'Cluster utilitário compacto integrado à barra de abas: switch mecânico sincronizado ON/OFF (#fortunato-verifier-switch) e botão de abertura do Painel Completo (#fortunato-btn-open-expanded).',
    exports: ['Header'],
    metrics: { loc: 144, complexity: 'Baixa', testCoverage: '100%' },
  },
  {
    id: 'extension/src/popup/components/PriceAlertForm.tsx',
    label: 'popup/components/PriceAlertForm.tsx',
    type: 'component',
    layer: 'layer-sidepanel-ui',
    path: 'extension/src/popup/components/PriceAlertForm.tsx',
    summary:
      'Formulário de metas em 1 clique (-10%, -20%, Menor 90d) e card de monitoramento ativo com edição/exclusão acessível e sincronização híbrida (chrome.storage.local + Supabase fortunato.price_alerts).',
    exports: ['PriceAlertForm'],
    metrics: { loc: 604, complexity: 'Média', testCoverage: '100%' },
  },
  {
    id: 'extension/src/popup/components/ExpandedDashboard.tsx',
    label: 'popup/components/ExpandedDashboard.tsx',
    type: 'component',
    layer: 'layer-sidepanel-ui',
    path: 'extension/src/popup/components/ExpandedDashboard.tsx',
    summary:
      'Painel Widescreen (?mode=expanded): diagnóstico interativo de arquétipo em 3 etapas, cápsula recomendada com Triplo Filtro, histórico de produtos acessados no Mercado Livre e captura de e-mail para o Dossiê Semanal.',
    exports: ['ExpandedDashboard'],
    metrics: { loc: 1063, complexity: 'Média', testCoverage: '100%' },
  },
  {
    id: 'extension/src/services/api.ts',
    label: 'services/api.ts',
    type: 'service',
    layer: 'layer-supabase-cloud',
    path: 'extension/src/services/api.ts',
    summary:
      'Cliente PostgREST e Edge Functions para o schema fortunato no Supabase Cloud (createPriceAlert, apiRegisterLeadAndAlert, apiSubscribeNewsletter, fetchVerifiedCouponsFromCloud).',
    exports: ['createPriceAlert', 'apiRegisterLeadAndAlert', 'apiSubscribeNewsletter', 'fetchVerifiedCouponsFromCloud'],
    metrics: { loc: 790, complexity: 'Média', testCoverage: '100%' },
  },
  {
    id: 'supabase/functions/send-newsletter/index.ts',
    label: 'functions/send-newsletter/index.ts',
    type: 'edge-function',
    layer: 'layer-supabase-cloud',
    path: 'supabase/functions/send-newsletter/index.ts',
    summary:
      'Edge Function Deno (ACTIVE v1): processa boas-vindas imediatas (mode=welcome) e o Dossiê Semanal (mode=weekly_batch), valida estoque/preço ao vivo na API do Mercado Livre e dispara via Resend Batch API com link de descadastro em 1 clique.',
    exports: ['Deno.serve'],
    metrics: { loc: 385, complexity: 'Média', testCoverage: 'Live Verified (sa-east-1)' },
  },
  {
    id: 'supabase/functions/r/index.ts',
    label: 'functions/r/index.ts',
    type: 'edge-function',
    layer: 'layer-supabase-cloud',
    path: 'supabase/functions/r/index.ts',
    summary:
      'Edge Function Deno (ACTIVE v5): gerencia redirecionamento monetizado (?mlb=...), pausa de alerta (?action=pause&id=...) e descadastro LGPD em 1 clique (?action=unsubscribe&token=...).',
    exports: ['Deno.serve'],
    metrics: { loc: 265, complexity: 'Baixa', testCoverage: 'Live Verified (sa-east-1)' },
  },
  {
    id: 'supabase/migrations/20261122000001_newsletter_subscribers_and_weekly_cron.sql',
    label: 'migrations/newsletter_subscribers_and_weekly_cron.sql',
    type: 'database',
    layer: 'layer-supabase-cloud',
    path: 'supabase/migrations/20261122000001_newsletter_subscribers_and_weekly_cron.sql',
    summary:
      'Tabela fortunato.newsletter_subscribers com RLS, trigger trg_sync_price_alert_subscriber (sincroniza e-mails de price_alerts) e job pg_cron fortunato-weekly-newsletter-dossier (toda quinta às 09:00 BRT / 12:00 UTC).',
    exports: [
      'fortunato.newsletter_subscribers',
      'trg_sync_price_alert_subscriber',
      'fortunato.invoke_weekly_newsletter_dossier',
    ],
    metrics: { loc: 130, complexity: 'Baixa', testCoverage: 'Live Verified (6 active subscribers)' },
  },
];

const EDGES: GraphEdge[] = [
  { from: 'extension/src/content-script/index.ts', to: 'extension/src/services/couponTester.ts', label: 'START_AUTO_COUPON_TEST' },
  { from: 'extension/src/content-script/index.ts', to: 'extension/src/services/messaging.ts', label: 'CHECK_PRODUCT / TRACK_ITEM' },
  { from: 'extension/src/services/messaging.ts', to: 'extension/src/background/index.ts', label: 'chrome.runtime.sendMessage' },
  { from: 'extension/src/popup/Popup.tsx', to: 'extension/src/content-script/index.ts', label: 'chrome.tabs.sendMessage (SYNC_ACTIVE_TAB_DOM)' },
  { from: 'extension/src/popup/Popup.tsx', to: 'extension/src/popup/components/Header.tsx', label: 'Barra Única Unificada' },
  { from: 'extension/src/popup/Popup.tsx', to: 'extension/src/popup/components/PriceAlertForm.tsx', label: 'Metas -10% / -20% / Menor 90d' },
  { from: 'extension/src/popup/Popup.tsx', to: 'extension/src/popup/components/ExpandedDashboard.tsx', label: '?mode=expanded' },
  { from: 'extension/src/popup/components/PriceAlertForm.tsx', to: 'extension/src/services/storage.ts', label: 'saveProductToCache' },
  { from: 'extension/src/popup/components/PriceAlertForm.tsx', to: 'extension/src/services/api.ts', label: 'createPriceAlert' },
  { from: 'extension/src/popup/components/ExpandedDashboard.tsx', to: 'extension/src/services/api.ts', label: 'apiSubscribeNewsletter' },
  { from: 'extension/src/services/api.ts', to: 'supabase/migrations/20261122000001_newsletter_subscribers_and_weekly_cron.sql', label: 'PostgREST (Accept-Profile: fortunato)' },
  { from: 'extension/src/services/api.ts', to: 'supabase/functions/send-newsletter/index.ts', label: 'POST /functions/v1/send-newsletter' },
  { from: 'supabase/migrations/20261122000001_newsletter_subscribers_and_weekly_cron.sql', to: 'supabase/functions/send-newsletter/index.ts', label: 'pg_cron (0 12 * * 4) -> pg_net.http_post' },
  { from: 'supabase/functions/send-newsletter/index.ts', to: 'supabase/functions/r/index.ts', label: '/r?mlb=... & /r?action=unsubscribe' },
];

const DOMAIN_FLOWS: DomainFlow[] = [
  {
    id: 'flow-meliuz-pill-sync',
    title: 'Fluxo 1: Leitura Tab-First & Pílula Retrátil (Padrão Méliuz)',
    steps: [
      '1. Usuário abre um anúncio no Mercado Livre (/p/MLB3418529011).',
      '2. content-script/index.ts extrai preço à vista (R$ 189,90), cupom (MODA15), composição de tecido e medalha do vendedor.',
      '3. analyzeSalvaCompras audita tecido e reputação do vendedor em tempo real.',
      '4. Shadow DOM (#ham-upgrade-host) acopla a aba lateral discreta #hamFloatingPill na borda direita com grip ⋮⋮.',
      '5. Clique ou tecla Enter/Space expande #hamWidgetCard com curva GPU cubic-bezier(0.165, 0.84, 0.44, 1).',
    ],
    samplePayload: {
      action: 'SYNC_ACTIVE_TAB_DOM',
      product: {
        externalId: 'MLB3418529011',
        title: 'Camisa 100% Linho Puro Masculina Vicenza',
        price: 189.9,
        lowestPrice90d: 169.9,
        coupon: 'MODA15',
        marketplace: 'mercadolivre',
        salvaCompras: { triggered: false, status: 'Fibra Nobre Aprovada' },
      },
    },
  },
  {
    id: 'flow-auto-coupon-test',
    title: 'Fluxo 2: Teste Automático de Cupons em 1 Clique',
    steps: [
      '1. Usuário clica em "Testar" no card de cupom do SidePanel ou "Testar Cupons Disponíveis" no card in-page.',
      '2. Popup.tsx ativa o toast animado Dynamic Island e envia START_AUTO_COUPON_TEST via chrome.tabs.sendMessage.',
      '3. CouponTesterEngine mescla o cupom da página com fortunato.coupons (is_verified=true).',
      '4. Simula códigos no carrinho do Mercado Livre e aplica automaticamente o de maior desconto.',
    ],
    samplePayload: {
      action: 'START_AUTO_COUPON_TEST',
      pool: ['MODA15', 'ESTILO20', 'VALE10', 'GANHE15'],
      result: {
        testedCount: 4,
        bestCoupon: 'MODA15',
        savedAmount: 28.48,
        finalPrice: 161.42,
      },
    },
  },
  {
    id: 'flow-hybrid-price-alert',
    title: 'Fluxo 3: Monitoramento de Preço & Sincronização Híbrida',
    steps: [
      '1. Usuário seleciona meta em 1 clique ("Menor 90d: R$ 169,90") em PriceAlertForm.tsx.',
      '2. storage.ts persiste em chrome.storage.local (sincronizando SidePanel e Painel Expandido instantaneamente).',
      '3. api.ts faz POST em /rest/v1/price_alerts com header Content-Profile: fortunato.',
      '4. Trigger Postgres trg_sync_price_alert_subscriber faz upsert automático do e-mail em fortunato.newsletter_subscribers.',
    ],
    samplePayload: {
      endpoint: 'POST https://vkqzbedbobqaregtdcbz.supabase.co/rest/v1/price_alerts',
      headers: { 'Content-Profile': 'fortunato', Prefer: 'return=minimal' },
      body: {
        product_id: 'MLB3418529011',
        product_name: 'Camisa 100% Linho Puro Masculina Vicenza',
        current_price: 189.9,
        target_price: 169.9,
        lowest_price_90d: 169.9,
        store_name: 'Mercado Livre',
        status: 'active',
      },
    },
  },
  {
    id: 'flow-weekly-newsletter-dossier',
    title: 'Fluxo 4: Dossiê Semanal de Ofertas & Estilo (pg_cron + Edge Function)',
    steps: [
      '1. No cadastro imediato, apiSubscribeNewsletter invoca send-newsletter com mode="welcome".',
      '2. Toda quinta-feira às 09:00 BRT (0 12 * * 4 UTC), pg_cron executa fortunato.invoke_weekly_newsletter_dossier().',
      '3. Edge Function send-newsletter consulta assinantes ativos, alertas em price_alerts, top 3 achados em products e cupom do dia.',
      '4. Valida estoque e preço em tempo real na API do Mercado Livre e envia lote via Resend Batch API com descadastro em 1 clique (/r?action=unsubscribe&token=...).',
    ],
    samplePayload: {
      cronJob: 'fortunato-weekly-newsletter-dossier (0 12 * * 4)',
      edgeFunction: 'POST /functions/v1/send-newsletter',
      payload: {
        mode: 'weekly_batch',
        triggered_by: 'pg_cron',
        verifiedLiveOnMeliApi: true,
        unsubscribeRoute: 'https://vkqzbedbobqaregtdcbz.supabase.co/functions/v1/r?action=unsubscribe&token=<uuid>',
      },
    },
  },
];

export const ArchitectureLab: React.FC = () => {
  const [selectedLayerId, setSelectedLayerId] = useState<string>('all');
  const [selectedNode, setSelectedNode] = useState<GraphNode>(NODES[0]);
  const [activeFlow, setActiveFlow] = useState<DomainFlow>(DOMAIN_FLOWS[0]);
  const [activeFlowStep, setActiveFlowStep] = useState<number>(0);
  const [isSimulatingFlow, setIsSimulatingFlow] = useState<boolean>(false);

  // Sandbox Interativo de Motion (Pílula Retrátil Méliuz + Card Compacto + Gaveta + Dynamic Island Toast)
  const [isSandboxCardOpen, setIsSandboxCardOpen] = useState<boolean>(false);
  const [isSandboxDrawerOpen, setIsSandboxDrawerOpen] = useState<boolean>(false);
  const [isSandboxTestingCoupons, setIsSandboxTestingCoupons] = useState<boolean>(false);
  const [sandboxCouponResult, setSandboxCouponResult] = useState<string | null>(null);
  const [forceReducedMotion, setForceReducedMotion] = useState<boolean>(false);
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = forceReducedMotion || Boolean(systemReducedMotion);

  const filteredNodes =
    selectedLayerId === 'all'
      ? NODES
      : NODES.filter((n) => n.layer === selectedLayerId);

  const incomingEdges = EDGES.filter((e) => e.to === selectedNode.id);
  const outgoingEdges = EDGES.filter((e) => e.from === selectedNode.id);

  const handleRunFlowSimulation = () => {
    setIsSimulatingFlow(true);
    setActiveFlowStep(0);
    let step = 0;
    const interval = setInterval(() => {
      step += 1;
      if (step >= activeFlow.steps.length) {
        clearInterval(interval);
        setIsSimulatingFlow(false);
      } else {
        setActiveFlowStep(step);
      }
    }, 650);
  };

  const handleSandboxCouponTest = () => {
    setIsSandboxTestingCoupons(true);
    setSandboxCouponResult('Testando 4 cupons verificados no Mercado Livre...');
    setTimeout(() => {
      setIsSandboxTestingCoupons(false);
      setSandboxCouponResult('Economia de R$ 28,48 aplicada com o cupom MODA15!');
    }, 1800);
  };

  return (
    <div className="min-h-screen bg-[#0A0C14] text-[#F8FAFC] flex flex-col font-sans">
      {/* Header do Laboratório de Arquitetura */}
      <header className="sticky top-0 z-30 bg-[#0A0C14]/95 backdrop-blur-md border-b border-white/10 px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#16181D] border border-white/10 flex items-center justify-center">
            <FortunatoMark size={24} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-bold tracking-[0.14em] uppercase text-white">
                FORTUNATO • SYSTEM ARCHITECTURE &amp; MOTION LAB
              </h1>
              <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded bg-[#3B82F6]/15 text-[#3B82F6] border border-[#3B82F6]/30">
                Understand-Anything (.ua/knowledge-graph.json)
              </span>
            </div>
            <p className="text-xs text-[#CBD5E1] mt-0.5">
              Topologia interativa das 5 camadas MV3 + Simulador de Barramento de Mensagens + Sandbox Zero-Reflow (Padrão Méliuz)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 text-xs font-mono">
          <span className="px-2.5 py-1 rounded-lg bg-[#16181D] border border-white/10 text-[#CBD5E1] inline-flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-[#3B82F6]" aria-hidden="true" />
            <span>{LAYERS.length} Camadas</span>
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-[#16181D] border border-white/10 text-[#CBD5E1] inline-flex items-center gap-1.5">
            <Cpu className="w-3.5 h-3.5 text-[#D4AF37]" aria-hidden="true" />
            <span>{NODES.length} Módulos</span>
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-[#16181D] border border-white/10 text-emerald-400 inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            <span>0 Bytes no Bundle Prod</span>
          </span>
        </div>
      </header>

      <main className="max-w-7xl w-full mx-auto px-6 py-8 space-y-8 flex-1">
        {/* SEÇÃO 1: GRAFO DE ARQUITETURA EM 5 CAMADAS & INSPETOR DE IMPACTO (BLAST RADIUS) */}
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span className="text-[11px] font-mono font-semibold uppercase tracking-[0.12em] text-[#3B82F6] block">
                1. Grafo de Conhecimento (Understand-Anything)
              </span>
              <h2 className="text-lg font-bold text-white">
                Topologia de Camadas &amp; Raio de Impacto (Blast Radius)
              </h2>
            </div>

            {/* Filtro de Camadas */}
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtrar módulos por camada arquitetural">
              <button
                type="button"
                aria-pressed={selectedLayerId === 'all'}
                onClick={() => setSelectedLayerId('all')}
                className={`h-8 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-[#3B82F6] focus-visible:outline-none border ${
                  selectedLayerId === 'all'
                    ? 'bg-[#3B82F6] border-[#3B82F6] text-white'
                    : 'bg-[#16181D] border-white/10 text-[#CBD5E1] hover:text-white'
                }`}
              >
                Todas ({NODES.length})
              </button>
              {LAYERS.map((layer) => (
                <button
                  key={layer.id}
                  type="button"
                  aria-pressed={selectedLayerId === layer.id}
                  onClick={() => setSelectedLayerId(layer.id)}
                  className={`h-8 px-2.5 rounded-lg text-xs font-medium transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-[#3B82F6] focus-visible:outline-none border flex items-center gap-1.5 ${
                    selectedLayerId === layer.id
                      ? 'bg-white/15 border-white/30 text-white font-semibold'
                      : 'bg-[#16181D] border-white/10 text-[#CBD5E1] hover:text-white'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: layer.color }}
                    aria-hidden="true"
                  />
                  <span>{layer.name.split('.')[0]}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Lista de Nós por Camada */}
            <div className="lg:col-span-7 space-y-3">
              {LAYERS.filter((l) => selectedLayerId === 'all' || l.id === selectedLayerId).map((layer) => {
                const layerNodes = filteredNodes.filter((n) => n.layer === layer.id);
                return (
                  <div
                    key={layer.id}
                    className="p-4 rounded-xl bg-[#121316] border border-white/10 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: layer.color }}
                            aria-hidden="true"
                          />
                          <h3 className="text-xs font-bold uppercase tracking-wider text-white">
                            {layer.name}
                          </h3>
                        </div>
                        <p className="text-[11px] text-[#CBD5E1] mt-1 leading-relaxed">
                          {layer.description}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                      {layerNodes.map((node) => {
                        const isSelected = selectedNode.id === node.id;
                        return (
                          <button
                            key={node.id}
                            type="button"
                            onClick={() => setSelectedNode(node)}
                            className={`p-3 rounded-lg border text-left transition-all cursor-pointer focus-visible:ring-2 focus-visible:ring-[#3B82F6] focus-visible:outline-none ${
                              isSelected
                                ? 'bg-[#3B82F6]/15 border-[#3B82F6] shadow-[0_0_20px_rgba(59,130,246,0.18)]'
                                : 'bg-[#16181D] border-white/10 hover:border-white/25'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-mono font-bold text-white truncate">
                                {node.label}
                              </span>
                              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-black/40 text-[#CBD5E1] border border-white/10 uppercase">
                                {node.type}
                              </span>
                            </div>
                            <p className="text-[11px] text-[#CBD5E1] line-clamp-2 mt-1.5 leading-snug">
                              {node.summary}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Inspetor de Nó & Dependências (Callers / Callees / Blast Radius) */}
            <div className="lg:col-span-5">
              <div className="sticky top-24 p-5 rounded-xl bg-[#121316] border border-white/15 space-y-4 shadow-xl">
                <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
                  <div>
                    <span className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#D4AF37] block font-bold">
                      Inspetor de Módulo &amp; Blast Radius
                    </span>
                    <h3 className="text-sm font-mono font-bold text-white mt-0.5 break-all">
                      {selectedNode.path}
                    </h3>
                  </div>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#3B82F6]/15 text-[#3B82F6] border border-[#3B82F6]/30 uppercase shrink-0">
                    {selectedNode.type}
                  </span>
                </div>

                <p className="text-xs text-[#CBD5E1] leading-relaxed">
                  {selectedNode.summary}
                </p>

                {/* Métricas do Módulo */}
                <div className="grid grid-cols-3 gap-2">
                  <div className="p-2.5 rounded-lg bg-[#16181D] border border-white/10">
                    <span className="text-[10px] font-mono text-[#94A3B8] block">LOC</span>
                    <span className="text-xs font-bold text-white font-mono">
                      {selectedNode.metrics.loc} linhas
                    </span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#16181D] border border-white/10">
                    <span className="text-[10px] font-mono text-[#94A3B8] block">Complexidade</span>
                    <span className="text-xs font-bold text-white font-mono">
                      {selectedNode.metrics.complexity}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#16181D] border border-white/10">
                    <span className="text-[10px] font-mono text-[#94A3B8] block">Verificação</span>
                    <span className="text-[11px] font-bold text-emerald-400 font-mono truncate block">
                      {selectedNode.metrics.testCoverage}
                    </span>
                  </div>
                </div>

                {/* Símbolos Exportados */}
                <div className="space-y-1.5">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#94A3B8] flex items-center gap-1.5">
                    <Code2 className="w-3.5 h-3.5 text-[#3B82F6]" aria-hidden="true" />
                    <span>Contratos &amp; Exports ({selectedNode.exports.length})</span>
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedNode.exports.map((exp) => (
                      <span
                        key={exp}
                        className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#16181D] border border-white/10 text-[#F8FAFC]"
                      >
                        {exp}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Arestas de Entrada e Saída (Blast Radius) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-white/10">
                  <div className="space-y-1.5">
                    <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#94A3B8] flex items-center gap-1">
                      <GitBranch className="w-3 h-3 text-[#D4AF37]" aria-hidden="true" />
                      <span>Quem Chama ({incomingEdges.length})</span>
                    </span>
                    {incomingEdges.length === 0 ? (
                      <p className="text-[11px] text-[#94A3B8] italic">Ponto de entrada raiz</p>
                    ) : (
                      <div className="space-y-1">
                        {incomingEdges.map((edge, i) => (
                          <button
                            key={i}
                            type="button"
                            onClick={() => {
                              const found = NODES.find((n) => n.id === edge.from);
                              if (found) setSelectedNode(found);
                            }}
                            className="w-full text-left p-2 rounded bg-[#16181D] hover:bg-white/5 border border-white/10 text-[11px] transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-[#3B82F6] focus-visible:outline-none"
                          >
                            <span className="font-mono text-white block truncate">{edge.from.split('/').pop()}</span>
                            <span className="font-mono text-[10px] text-[#D4AF37] block truncate">← {edge.label}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#94A3B8] flex items-center gap-1">
                      <ArrowRight className="w-3 h-3 text-[#10B981]" aria-hidden="true" />
                      <span>Impacta Diretamente ({outgoingEdges.length})</span>
                    </span>
                    {outgoingEdges.length === 0 ? (
                      <p className="text-[11px] text-[#94A3B8] italic">Nó terminal / persistência</p>
                    ) : (
                      <div className="space-y-1">
                        {outgoingEdges.map((edge, i) => (
                          <button
                            key={i}
                            type="button"
                            onClick={() => {
                              const found = NODES.find((n) => n.id === edge.to);
                              if (found) setSelectedNode(found);
                            }}
                            className="w-full text-left p-2 rounded bg-[#16181D] hover:bg-white/5 border border-white/10 text-[11px] transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-[#3B82F6] focus-visible:outline-none"
                          >
                            <span className="font-mono text-white block truncate">{edge.to.split('/').pop()}</span>
                            <span className="font-mono text-[10px] text-emerald-400 block truncate">→ {edge.label}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SEÇÃO 2: SIMULADOR INTERATIVO DE FLUXOS DE DOMÍNIO & BARRAMENTO MV3 */}
        <section className="p-6 rounded-xl bg-[#121316] border border-white/10 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-4">
            <div>
              <span className="text-[11px] font-mono font-semibold uppercase tracking-[0.12em] text-[#D4AF37] block">
                2. Simulador de Fluxos de Domínio (/understand-domain)
              </span>
              <h2 className="text-lg font-bold text-white">
                Barramento de Mensagens Chrome Runtime &amp; Pipeline Supabase
              </h2>
            </div>

            <button
              type="button"
              onClick={handleRunFlowSimulation}
              disabled={isSimulatingFlow}
              className="h-9 px-4 rounded-lg bg-[#3B82F6] hover:bg-blue-600 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-[#3B82F6] focus-visible:outline-none shrink-0"
            >
              {isSimulatingFlow ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  <span>Simulando Pipeline...</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Simular Passo a Passo</span>
                </>
              )}
            </button>
          </div>

          {/* Seletor de Fluxo */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {DOMAIN_FLOWS.map((flow) => {
              const isSelected = activeFlow.id === flow.id;
              return (
                <button
                  key={flow.id}
                  type="button"
                  onClick={() => {
                    setActiveFlow(flow);
                    setActiveFlowStep(0);
                  }}
                  className={`p-3 rounded-lg border text-left transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-[#3B82F6] focus-visible:outline-none ${
                    isSelected
                      ? 'bg-[#3B82F6]/15 border-[#3B82F6] text-white'
                      : 'bg-[#16181D] border-white/10 text-[#CBD5E1] hover:text-white'
                  }`}
                >
                  <span className="text-xs font-bold block leading-snug">{flow.title}</span>
                </button>
              );
            })}
          </div>

          {/* Passos do Fluxo + Payload JSON */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-2">
            <div className="lg:col-span-7 space-y-2">
              {activeFlow.steps.map((stepText, idx) => {
                const isDone = idx <= activeFlowStep;
                const isCurrent = idx === activeFlowStep;
                return (
                  <motion.div
                    key={idx}
                    initial={false}
                    animate={{
                      opacity: isDone ? 1 : 0.55,
                      x: isCurrent && !reducedMotion ? 4 : 0,
                    }}
                    transition={{ duration: 0.2, ease: [0.165, 0.84, 0.44, 1] }}
                    onClick={() => setActiveFlowStep(idx)}
                    className={`p-3 rounded-lg border flex items-start gap-3 cursor-pointer transition-colors ${
                      isCurrent
                        ? 'bg-[#3B82F6]/15 border-[#3B82F6] text-white'
                        : isDone
                        ? 'bg-[#16181D] border-emerald-500/30 text-[#F8FAFC]'
                        : 'bg-[#16181D]/60 border-white/5 text-[#94A3B8]'
                    }`}
                  >
                    <CheckCircle2
                      className={`w-4 h-4 shrink-0 mt-0.5 ${
                        isCurrent ? 'text-[#3B82F6]' : isDone ? 'text-emerald-400' : 'text-[#94A3B8]'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="text-xs leading-relaxed">{stepText}</span>
                  </motion.div>
                );
              })}
            </div>

            <div className="lg:col-span-5">
              <div className="p-4 rounded-xl bg-[#0A0C14] border border-white/10 space-y-2 h-full flex flex-col">
                <div className="flex items-center justify-between text-[11px] font-mono text-[#94A3B8] border-b border-white/10 pb-2">
                  <span className="flex items-center gap-1.5 text-[#D4AF37] font-bold">
                    <Terminal className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Contrato JSON do Barramento</span>
                  </span>
                  <span>UTF-8 • MV3</span>
                </div>
                <pre className="text-[11px] font-mono text-[#CBD5E1] overflow-x-auto leading-relaxed pt-1">
                  {JSON.stringify(activeFlow.samplePayload, null, 2)}
                </pre>
              </div>
            </div>
          </div>
        </section>

        {/* SEÇÃO 3: SANDBOX DE MOTION ZERO-REFLOW (PADRÃO MÉLIUZ + RAREUI / WEB-ANIMATION-DESIGN) */}
        <section className="p-6 rounded-xl bg-[#121316] border border-white/10 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-4">
            <div>
              <span className="text-[11px] font-mono font-semibold uppercase tracking-[0.12em] text-[#C85A32] block">
                3. Motion &amp; Dedicated Components Sandbox (web-animation-design + rare-ui)
              </span>
              <h2 className="text-lg font-bold text-white">
                Teste ao Vivo: Aba Retrátil de Borda (Méliuz) &amp; Dynamic Island Coupon Toast
              </h2>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                role="switch"
                aria-checked={forceReducedMotion}
                onClick={() => setForceReducedMotion((v) => !v)}
                className="h-8 px-3 rounded-lg bg-[#16181D] hover:bg-white/10 border border-white/10 text-xs font-mono text-[#CBD5E1] flex items-center gap-2 cursor-pointer focus-visible:ring-2 focus-visible:ring-[#3B82F6] focus-visible:outline-none"
              >
                <Activity className="w-3.5 h-3.5 text-[#D4AF37]" aria-hidden="true" />
                <span>prefers-reduced-motion: {forceReducedMotion ? 'reduce' : 'no-preference'}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            {/* Explicação das Curvas e Governança */}
            <div className="lg:col-span-5 space-y-3 text-xs text-[#CBD5E1]">
              <div className="p-3.5 rounded-lg bg-[#16181D] border border-white/10 space-y-1">
                <span className="text-[10px] font-mono font-bold uppercase text-[#C85A32] block">
                  Curva de Entrada / Saída (--ease-out-quart)
                </span>
                <p className="font-mono text-[11px] text-white">cubic-bezier(0.165, 0.84, 0.44, 1) • 220ms</p>
                <p className="text-[11px] text-[#CBD5E1]">
                  Ancorada no canto inferior direito (`transform-origin: bottom right`), operando apenas com `translate3d` e `scale3d` na GPU (Zero Layout Reflow na loja).
                </p>
              </div>

              <div className="p-3.5 rounded-lg bg-[#16181D] border border-white/10 space-y-1">
                <span className="text-[10px] font-mono font-bold uppercase text-[#D4AF37] block">
                  Dynamic Island Coupon Tester (Motion Spring)
                </span>
                <p className="text-[11px] text-[#CBD5E1]">
                  Clique em <strong>Testar Cupons Disponíveis</strong> no card ao lado para validar a barra de progresso animada e a gaveta retrátil de alerta.
                </p>
              </div>
            </div>

            {/* Palco Simulado da Página do Mercado Livre com a Borda Direita */}
            <div className="lg:col-span-7 relative min-h-[360px] rounded-xl bg-[#0A0C14] border border-white/15 overflow-hidden flex items-end justify-end p-6">
              <div className="absolute top-3 left-4 text-[11px] font-mono text-[#94A3B8] flex items-center gap-2">
                <Database className="w-3.5 h-3.5 text-[#3B82F6]" aria-hidden="true" />
                <span>Viewport Simulado: produto.mercadolivre.com.br (Shadow DOM #ham-upgrade-host)</span>
              </div>

              <AnimatePresence mode="wait">
                {!isSandboxCardOpen ? (
                  <motion.button
                    key="sandbox-pill"
                    type="button"
                    onClick={() => setIsSandboxCardOpen(true)}
                    initial={reducedMotion ? { opacity: 1 } : { opacity: 0, x: 14, scale: 0.95 }}
                    animate={{ opacity: 1, x: 0, scale: 1 }}
                    exit={reducedMotion ? { opacity: 0 } : { opacity: 0, x: 14, scale: 0.95 }}
                    transition={{ duration: 0.2, ease: [0.165, 0.84, 0.44, 1] }}
                    className="group -mr-6 bg-[#121316]/95 border border-white/15 border-r-0 rounded-l-xl pl-2 pr-1.5 py-2 flex items-center gap-2 shadow-2xl hover:border-[#D4AF37]/60 cursor-pointer focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none"
                    title="Clique para expandir o card compacto estilo Méliuz"
                  >
                    <div className="w-8 h-8 rounded-lg bg-black/50 border border-white/10 flex items-center justify-center">
                      <FortunatoMark size={18} />
                    </div>
                    <div className="hidden group-hover:flex items-center gap-2 pr-1">
                      <span className="text-[10.5px] font-bold tracking-wider text-[#D4AF37]">FORTUNATO</span>
                      <span className="text-[11px] font-bold bg-black/50 px-2 py-0.5 rounded border border-white/10 text-white">
                        R$ 189,90
                      </span>
                    </div>
                    <div className="w-3.5 h-8 flex items-center justify-center text-[#94A3B8] border-l border-white/10 pl-1" aria-hidden="true">
                      ⋮⋮
                    </div>
                  </motion.button>
                ) : (
                  <motion.div
                    key="sandbox-card"
                    initial={reducedMotion ? { opacity: 1 } : { opacity: 0, x: 16, y: 6, scale: 0.94 }}
                    animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
                    exit={reducedMotion ? { opacity: 0 } : { opacity: 0, x: 12, y: 4, scale: 0.95 }}
                    transition={{ duration: 0.22, ease: [0.165, 0.84, 0.44, 1] }}
                    style={{ transformOrigin: 'bottom right' }}
                    className="w-[308px] rounded-2xl bg-[#121316]/98 border border-white/15 p-4 shadow-2xl space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold tracking-[0.1em] text-[#D4AF37]">FORTUNATO</span>
                      <button
                        type="button"
                        onClick={() => setIsSandboxCardOpen(false)}
                        aria-label="Recolher para aba lateral"
                        className="w-6 h-6 rounded-md bg-[#16181D] border border-white/10 text-[#94A3B8] hover:text-white flex items-center justify-center text-xs cursor-pointer focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none"
                      >
                        ✕
                      </button>
                    </div>

                    <div className="text-center space-y-1 py-1">
                      <span className="text-[11px] font-semibold text-[#94A3B8] block">Mercado Livre</span>
                      <span className="text-2xl font-extrabold text-white block tabular-nums">R$ 189,90</span>
                      <span className="text-xs text-[#94A3B8] block tabular-nums">Menor preço 90d: R$ 169,90</span>
                    </div>

                    <div className="flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-[#D97706]/15 border border-[#D97706]/35 text-xs font-semibold text-white">
                      <Zap className="w-3.5 h-3.5 text-[#D97706]" aria-hidden="true" />
                      <span>Meta sugerida:</span>
                      <span className="px-2 py-0.5 rounded bg-[#16181D] border border-white/10 font-bold tabular-nums">
                        R$ 169,90
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-[#16181D] text-[#D4AF37] font-bold">-11%</span>
                    </div>

                    <button
                      type="button"
                      onClick={handleSandboxCouponTest}
                      disabled={isSandboxTestingCoupons}
                      className="w-full h-10 rounded-xl bg-[#C85A32] hover:bg-[#B54E28] disabled:opacity-60 text-white text-xs font-bold flex items-center justify-center gap-2 transition-transform cursor-pointer focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none"
                    >
                      <CouponTicket size={14} className="text-white" aria-hidden="true" />
                      <span>{isSandboxTestingCoupons ? 'Testando Cupons...' : 'Testar Cupons Disponíveis'}</span>
                    </button>

                    <AnimatePresence initial={false}>
                      {(isSandboxTestingCoupons || sandboxCouponResult) && (
                        <motion.div
                          key="sandbox-coupon-toast"
                          initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: -4, scale: 0.98 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0 }}
                          transition={{ duration: 0.2, ease: [0.165, 0.84, 0.44, 1] }}
                          className="p-2.5 rounded-xl bg-[#16181D] border border-[#D4AF37]/40 text-[11px] text-white space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="flex items-center gap-1.5">
                              <Sparkles className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" aria-hidden="true" />
                              <span>{sandboxCouponResult}</span>
                            </span>
                          </div>
                          {isSandboxTestingCoupons && (
                            <div className="w-full h-1 rounded-full bg-black/60 overflow-hidden">
                              <motion.div
                                className="h-full bg-[#D4AF37] rounded-full"
                                initial={{ x: '-100%' }}
                                animate={{ x: '100%' }}
                                transition={{ repeat: Infinity, duration: 1.1, ease: 'easeInOut' }}
                              />
                            </div>
                          )}
                        </motion.div>
                      )}
                    </AnimatePresence>

                    <button
                      type="button"
                      aria-expanded={isSandboxDrawerOpen}
                      onClick={() => setIsSandboxDrawerOpen((v) => !v)}
                      className="w-full h-8 rounded-lg border border-white/10 hover:bg-white/5 text-[11px] font-semibold text-[#CBD5E1] flex items-center justify-center gap-1.5 cursor-pointer focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none"
                    >
                      <span>Alerta de queda &amp; diagnóstico</span>
                      <span className={`text-[10px] transition-transform ${isSandboxDrawerOpen ? 'rotate-180' : ''}`}>▼</span>
                    </button>

                    <AnimatePresence initial={false}>
                      {isSandboxDrawerOpen && (
                        <motion.div
                          key="sandbox-drawer"
                          initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: -6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                          transition={{ duration: 0.2, ease: [0.165, 0.84, 0.44, 1] }}
                          className="p-3 rounded-lg bg-[#16181D] border border-white/10 text-[11px] text-[#CBD5E1] space-y-2"
                        >
                          <span className="font-bold text-white block">Gaveta Retrátil Zero-Reflow</span>
                          <p>Expande sob demanda sem bloquear a foto ou o botão de compra da loja.</p>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <React.StrictMode>
      <ArchitectureLab />
    </React.StrictMode>
  );
}
