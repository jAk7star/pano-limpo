import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { createUniver, LocaleType, mergeLocales } from '@univerjs/presets';
import { UniverSheetsCorePreset } from '@univerjs/preset-sheets-core';
import UniverPresetSheetsCoreEnUS from '@univerjs/preset-sheets-core/locales/en-US';
import '@univerjs/preset-sheets-core/lib/index.css';
import {
  Activity,
  ArrowRight,
  Bell,
  CheckCircle2,
  Code2,
  Copy,
  Cpu,
  Database,
  Download,
  FileSpreadsheet,
  GitBranch,
  Layers,
  Mail,
  Monitor,
  Moon,
  Play,
  RefreshCw,
  Send,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
  Terminal,
  Zap,
} from 'lucide-react';
import { FortunatoMark, CouponTicket } from '../popup/components/icons/CustomIcons.tsx';
import { LiquidTactileButton } from '../popup/components/LiquidTactileButton.tsx';
import { renderEmailTemplate, type EmailProduct } from '../services/emailTemplates.ts';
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

interface SkillRoutingRow {
  id: string;
  command: string;
  triad: string;
  priority: 'Core' | 'Sob Demanda';
  whenToUse: string;
  whenNotToUse: string;
  targetFiles: string;
  verification: string;
}

const SKILLS_ROUTING_ROWS: SkillRoutingRow[] = [
  {
    id: 'SK-01',
    command: '/fortunato-ux-motion',
    triad: '1. UX, Motion & A11y (Local)',
    priority: 'Core',
    whenToUse: 'Criar/editar SidePanel (Popup.tsx, Header.tsx, ExpandedDashboard.tsx) ou Shadow DOM (#hamFloatingPill, #hamWidgetCard), animações Méliuz e contraste WCAG 2.2 AAA.',
    whenNotToUse: 'NÃO usar para migrações SQL puras, Edge Functions ou diagnóstico exclusivo de backend.',
    targetFiles: 'extension/src/popup/**, extension/src/content-script/index.ts',
    verification: 'npx tsx tests/test_r1_accessibility.ts && npx tsx tests/adversarial_m3_2_shadow_dom_a11y.ts',
  },
  {
    id: 'SK-02',
    command: '/fortunato-system-architecture',
    triad: '3. Arquitetura & Supabase (Local)',
    priority: 'Core',
    whenToUse: 'Alterar barramento MV3 (messaging.ts, storage.ts, background), Tab-First Sync, schema fortunato, Edge Functions (send-newsletter, r), pg_cron ou planilha Univer.',
    whenNotToUse: 'NÃO usar para ajustes puramente cosméticos de CSS sem impacto em estado ou dados.',
    targetFiles: 'extension/src/services/**, supabase/**, .ua/knowledge-graph.json',
    verification: 'npx tsx tests/e2e_harness.ts && npx tsx tests/stress_content_script_r2.ts',
  },
  {
    id: 'SK-03',
    command: '/nielsen-heuristics-audit',
    triad: '1. UX, Motion & A11y',
    priority: 'Core',
    whenToUse: 'Analisar screenshots da extensão para caçar redundâncias visuais, botões duplicados e sobrecarga cognitiva (H4 Consistência e H8 Minimalismo).',
    whenNotToUse: 'NÃO usar sem uma tela, captura ou componente visual concreto.',
    targetFiles: 'extension/src/popup/Popup.tsx, extension/src/popup/components/**',
    verification: 'Relatório H1-H10 (Severidade 0 a 4)',
  },
  {
    id: 'SK-04',
    command: '/redesign-screen + /search',
    triad: '1. UX, Motion & A11y',
    priority: 'Core',
    whenToUse: 'Buscar referências reais de apps em produção no Mobbin (ex: Méliuz, Dynamic Island, drawers compactos) com evidência visual.',
    whenNotToUse: 'NÃO usar para tarefas de backend ou bugfixes simples.',
    targetFiles: 'extension/src/popup/**, extension/src/content-script/index.ts',
    verification: 'Job Walk (6 checagens) + evidência visual',
  },
  {
    id: 'SK-05',
    command: '/a11y-debugging',
    triad: '1. UX, Motion & A11y',
    priority: 'Core',
    whenToUse: 'Validar árvore semântica WAI-ARIA (tablist, dialog, switch, status), teclado (Tab, ArrowLeft/Right, Enter, Space, Esc) e contraste WCAG 2.2 AAA.',
    whenNotToUse: 'NÃO usar para tarefas sem interface HTML/JSX ou Shadow DOM.',
    targetFiles: 'extension/src/popup/**, studio/src/components/UnslopModal.tsx',
    verification: 'npx tsx tests/test_r1_accessibility.ts (20/20)',
  },
  {
    id: 'SK-06',
    command: '/web-animation-design + /crewdeck-design',
    triad: '2. Motion, UI & Ícones',
    priority: 'Core',
    whenToUse: 'Implementar animações GPU-Only Zero-Reflow (translate3d, scale3d, opacity), curvas cubic-bezier(0.165, 0.84, 0.44, 1), grid 8px e estética Sartorial Matte.',
    whenNotToUse: 'NÃO animar top/left/width/height contínuos nem ações vistas >100x/dia com duração >220ms.',
    targetFiles: 'extension/src/content-script/index.ts, extension/src/popup/Popup.tsx',
    verification: 'Tabela Before / After / Raciocínio',
  },
  {
    id: 'SK-07',
    command: '/rare-ui + /paper-shaders',
    triad: '2. Motion, UI & Ícones',
    priority: 'Core',
    whenToUse: 'Integrar micro-componentes com física de mola em motion/react (AnimatedTabs, Dynamic Island Toast) ou fundos WebGL2 (@paper-design/shaders-react).',
    whenNotToUse: 'NÃO instanciar múltiplos canvas WebGL simultâneos em listas; respeitar prefers-reduced-motion.',
    targetFiles: 'extension/src/popup/components/ShaderBackground.tsx, extension/src/popup/Popup.tsx',
    verification: 'npm --prefix extension run build',
  },
  {
    id: 'SK-08',
    command: '/modular-icon-copilot',
    triad: '2. Motion, UI & Ícones',
    priority: 'Sob Demanda',
    whenToUse: 'Criar ou auditar ícones SVG, favicons (16px-128px) e símbolos da marca (FortunatoMark) com Superelipse G3 (case Itaú), massa óptica e pixel snapping.',
    whenNotToUse: 'NÃO usar geração de imagem rasterizada por IA para ícones de UI.',
    targetFiles: 'extension/src/popup/components/icons/CustomIcons.tsx, extension/public/icons/**',
    verification: 'npx tsx tests/static_integrity.test.ts',
  },
  {
    id: 'SK-09',
    command: '/understand-anything',
    triad: '3. Arquitetura & Supabase',
    priority: 'Core',
    whenToUse: 'Atualizar o grafo .ua/knowledge-graph.json, medir Blast Radius antes de refatorações ou evoluir o simulador em extension/architecture-lab.html.',
    whenNotToUse: 'NÃO embutir o visualizador de grafo dentro do bundle de produção da extensão (0 bytes em dist/popup-*.js).',
    targetFiles: '.ua/knowledge-graph.json, extension/src/editor/architectureLab.tsx',
    verification: 'npm --prefix extension run arch-lab',
  },
  {
    id: 'SK-10',
    command: '/cloudflare-security-audit + /lgpd-skills',
    triad: '3. Arquitetura & Supabase',
    priority: 'Core',
    whenToUse: 'Auditar permissões do manifest.json, políticas RLS do schema fortunato, sanitização escapeHtml, consentimento LGPD e descadastro 1-clique (/r?action=unsubscribe).',
    whenNotToUse: 'NÃO expor service_role key no cliente nem usar DROP destrutivo em migrações.',
    targetFiles: 'extension/manifest.json, supabase/migrations/**, supabase/functions/**',
    verification: 'npx tsx tests/e2e_harness.ts (64/64)',
  },
  {
    id: 'SK-11',
    command: '/visual-motion-lab-test',
    triad: '2. Motion, UI & Ícones (Local)',
    priority: 'Sob Demanda',
    whenToUse: 'Rodar verify-lab.ps1 quando alterar landing-lab.html, ShaderButton.tsx ou editor Puck externo.',
    whenNotToUse: 'NÃO usar para criar features novas nem reintroduzir Puck dentro da extensão Chrome.',
    targetFiles: 'extension/landing-lab.html, studio/**',
    verification: 'powershell -File .agents/skills/visual-motion-lab-test/scripts/verify-lab.ps1',
  },
];

function buildUniverWorkbookSnapshot(): Record<string, any> {
  const sheet1Cells: Record<number, Record<number, { v?: string | number; f?: string }>> = {
    0: {
      0: { v: 'ID' },
      1: { v: 'Comando / Skill' },
      2: { v: 'Tríade' },
      3: { v: 'Prioridade' },
      4: { v: 'Quando Usar (Gatilho Positivo)' },
      5: { v: 'Quando NÃO Usar (Fronteira Negativa)' },
      6: { v: 'Arquivos-Alvo no Elite-Bot' },
      7: { v: 'Verificação Automatizada' },
    },
  };
  SKILLS_ROUTING_ROWS.forEach((row, idx) => {
    sheet1Cells[idx + 1] = {
      0: { v: row.id },
      1: { v: row.command },
      2: { v: row.triad },
      3: { v: row.priority },
      4: { v: row.whenToUse },
      5: { v: row.whenNotToUse },
      6: { v: row.targetFiles },
      7: { v: row.verification },
    };
  });

  const contracts = [
    ['1. Content Script & Shadow DOM', 'extension/src/content-script/index.ts', 'SYNC_ACTIVE_TAB_DOM / #ham-upgrade-host', '/fortunato-ux-motion', '/a11y-debugging', 'tests/stress_content_script_r2.ts', 21],
    ['1. Content Script & Shadow DOM', 'content-script/index.ts (Salva-Compras)', 'analyzeSalvaCompras (Tecido & Vendedor)', '/fortunato-ux-motion', '/nielsen-heuristics-audit', 'tests/adversarial_m3_2_shadow_dom_a11y.ts', 23],
    ['1. Content Script & Shadow DOM', 'extension/src/services/couponTester.ts', 'START_AUTO_COUPON_TEST (CouponTesterEngine)', '/fortunato-system-architecture', '/cloudflare-security-audit', 'tests/tier4_real_world.test.ts', 8],
    ['2. Barramento & Storage MV3', 'extension/src/services/messaging.ts', 'CHECK_PRODUCT / TRACK_ITEM / LOG_AFFILIATE_CLICK', '/fortunato-system-architecture', '/understand-anything', 'tests/tier1_feature_coverage.test.ts', 12],
    ['2. Barramento & Storage MV3', 'extension/src/services/storage.ts', 'chrome.storage.local (saved_products, profile)', '/fortunato-system-architecture', '/lgpd-skills', 'tests/tier3_cross_feature.test.ts', 14],
    ['2. Barramento & Storage MV3', 'extension/src/services/productUrl.ts', 'extractProductFromTabUrl (Tab-First Sync)', '/fortunato-system-architecture', '/cloudflare-security-audit', 'tests/tier2_boundary_corner.test.ts', 14],
    ['3. Background Service Worker', 'extension/src/background/index.ts', 'OPEN_SIDE_PANEL / chrome.notifications', '/fortunato-system-architecture', '/cloudflare-security-audit', 'tests/tier4_real_world.test.ts', 8],
    ['4. SidePanel & Painel Expandido', 'extension/src/popup/Popup.tsx + Header.tsx', 'Barra Única Unificada (Início | Produto | Salvos)', '/fortunato-ux-motion', '/nielsen-heuristics-audit', 'tests/test_r1_accessibility.ts', 12],
    ['4. SidePanel & Painel Expandido', 'extension/src/popup/components/PriceAlertForm.tsx', 'Metas 1-Clique (-10%, -20%, Menor 90d)', '/fortunato-ux-motion', '/a11y-debugging', 'tests/test_r1_accessibility.ts', 8],
    ['5. Supabase Cloud (sa-east-1)', 'supabase/functions/send-newsletter + r', 'pg_cron (0 12 * * 4) + Resend + /r?action=unsubscribe', '/fortunato-system-architecture', '/lgpd-skills', 'tests/static_integrity.test.ts', 8],
  ] as const;

  const sheet2Cells: Record<number, Record<number, { v?: string | number; f?: string }>> = {
    0: {
      0: { v: 'Camada Arquitetural' },
      1: { v: 'Módulo / Arquivo' },
      2: { v: 'Contrato / Evento Principal' },
      3: { v: 'Skill Primária' },
      4: { v: 'Skill de Auditoria' },
      5: { v: 'Suíte de Teste' },
      6: { v: 'Nº de Testes' },
    },
  };
  contracts.forEach((c, idx) => {
    sheet2Cells[idx + 1] = {
      0: { v: c[0] },
      1: { v: c[1] },
      2: { v: c[2] },
      3: { v: c[3] },
      4: { v: c[4] },
      5: { v: c[5] },
      6: { v: c[6] },
    };
  });
  sheet2Cells[contracts.length + 1] = {
    0: { v: 'TOTAL DE ASSERÇÕES AUTOMATIZADAS' },
    6: { f: '=SUM(G2:G11)', v: 128 },
  };

  const sheet3Cells: Record<number, Record<number, { v?: string | number; f?: string }>> = {
    0: {
      0: { v: 'Métrica de Governança' },
      1: { v: 'Valor / Fórmula Dinâmica' },
      2: { v: 'Meta do Contrato' },
      3: { v: 'Status' },
    },
    1: {
      0: { v: 'Total de Skills Catalogadas na Matriz' },
      1: { f: "=COUNTA('Matriz de Skills'!A2:A12)", v: 11 },
      2: { v: '11 (9 Core + 2 Sob Demanda)' },
      3: { v: 'OK' },
    },
    2: {
      0: { v: 'Skills Core Ativas no Fluxo Diário' },
      1: { f: '=COUNTIF(\'Matriz de Skills\'!D2:D12, "Core")', v: 9 },
      2: { v: '>= 8 Core Skills' },
      3: { v: 'OK' },
    },
    3: {
      0: { v: 'Total de Asserções Automatizadas (4 Suítes)' },
      1: { f: "=SUM('Módulos & Contratos'!G2:G11)", v: 128 },
      2: { v: '128/128 (100% Green Exit Code 0)' },
      3: { v: '100% PASS' },
    },
    4: {
      0: { v: 'Impacto do Puck & Architecture Lab no Bundle Prod' },
      1: { v: 0 },
      2: { v: '0 Bytes em extension/dist/assets/popup-*.js' },
      3: { v: 'ISOLADO' },
    },
    5: {
      0: { v: 'Checklist Remove One Accessory (Anthropic frontend-design)' },
      1: { v: '4/4 Redundâncias Eliminadas' },
      2: { v: 'Zero Concorrência Visual (Padrão Méliuz)' },
      3: { v: 'APROVADO' },
    },
  };

  return {
    id: 'fortunato-skills-and-architecture-workbook',
    name: 'Fortunato — Planilha Mestre de Skills & Arquitetura',
    appVersion: '1.6.0',
    locale: LocaleType.EN_US,
    styles: {},
    sheetOrder: ['sheet-skills-routing', 'sheet-arch-contracts', 'sheet-kpis-governance'],
    sheets: {
      'sheet-skills-routing': {
        id: 'sheet-skills-routing',
        name: 'Matriz de Skills',
        rowCount: 30,
        columnCount: 10,
        cellData: sheet1Cells,
      },
      'sheet-arch-contracts': {
        id: 'sheet-arch-contracts',
        name: 'Módulos & Contratos',
        rowCount: 30,
        columnCount: 10,
        cellData: sheet2Cells,
      },
      'sheet-kpis-governance': {
        id: 'sheet-kpis-governance',
        name: 'KPIs & Governança',
        rowCount: 25,
        columnCount: 8,
        cellData: sheet3Cells,
      },
    },
  };
}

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
  const [liquidButtonToast, setLiquidButtonToast] = useState<string | null>(null);
  const [forceReducedMotion, setForceReducedMotion] = useState<boolean>(false);
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = forceReducedMotion || Boolean(systemReducedMotion);

  // Instância Univer Sheets (dream-num/univer + Facade API)
  const univerContainerRef = useRef<HTMLDivElement | null>(null);
  const univerApiRef = useRef<any>(null);
  const univerInstanceRef = useRef<any>(null);
  const [univerReady, setUniverReady] = useState<boolean>(false);
  const [exportedSnapshotJson, setExportedSnapshotJson] = useState<string | null>(null);
  const [selectedTriadFilter, setSelectedTriadFilter] = useState<string>('all');
  const [activeMainTab, setActiveMainTab] = useState<'all' | 'layers' | 'flows' | 'motion' | 'univer' | 'email'>('all');

  // Estados do Laboratório Visual de E-mails & Notificações (Seção 5)
  const [emailMode, setEmailMode] = useState<'welcome' | 'weekly' | 'price_drop'>('weekly');
  const [emailViewport, setEmailViewport] = useState<'desktop' | 'mobile'>('desktop');
  const [emailClientMode, setEmailClientMode] = useState<'native_dark' | 'gmail_inverted' | 'apple_light'>('native_dark');
  const [emailArchetype, setEmailArchetype] = useState<string>('Casual & Home-Office');
  const [isDispatchingTestEmail, setIsDispatchingTestEmail] = useState<boolean>(false);
  const [emailDispatchToast, setEmailDispatchToast] = useState<string | null>(null);
  const [isCopiedHtml, setIsCopiedHtml] = useState<boolean>(false);

  useEffect(() => {
    const container = univerContainerRef.current;
    if (!container || univerInstanceRef.current) return;

    let destroyed = false;
    const timer = setTimeout(() => {
      if (destroyed || !container) return;
      try {
        container.innerHTML = '';
        const { univer, univerAPI } = createUniver({
          locale: LocaleType.EN_US,
          locales: {
            [LocaleType.EN_US]: mergeLocales(UniverPresetSheetsCoreEnUS),
          },
          presets: [
            UniverSheetsCorePreset({
              container,
            }),
          ],
        });
        univerInstanceRef.current = univer;
        univerApiRef.current = univerAPI;
        univerAPI.createWorkbook(buildUniverWorkbookSnapshot());
        setUniverReady(true);
      } catch (err) {
        console.warn('[ArchitectureLab] Aviso ao inicializar Univer Sheets:', err);
      }
    }, 60);

    return () => {
      destroyed = true;
      clearTimeout(timer);
      try {
        univerInstanceRef.current?.dispose();
        univerInstanceRef.current = null;
      } catch {
        // ignore dispose cleanup
      }
    };
  }, []);

  const handleExportUniverSnapshot = () => {
    try {
      const wb = univerApiRef.current?.getActiveWorkbook?.();
      const snapshot = wb?.save ? wb.save() : buildUniverWorkbookSnapshot();
      const jsonStr = JSON.stringify(snapshot, null, 2);
      setExportedSnapshotJson(jsonStr);
    } catch {
      setExportedSnapshotJson(JSON.stringify(buildUniverWorkbookSnapshot(), null, 2));
    }
  };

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

      {/* BARRA DE NAVEGAÇÃO POR ABAS DO LAB (WAI-ARIA TABLIST) */}
      <nav className="max-w-7xl w-full mx-auto px-6 pt-6" aria-label="Navegação do Laboratório">
        <div className="flex flex-wrap items-center gap-2 border-b border-white/10 pb-3" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeMainTab === 'all'}
            onClick={() => setActiveMainTab('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-mono font-semibold transition-colors ${
              activeMainTab === 'all'
                ? 'bg-white/15 text-white border border-white/20'
                : 'text-[#94A3B8] hover:text-white hover:bg-white/5 border border-transparent'
            }`}
          >
            Visão Geral (Todas)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeMainTab === 'layers'}
            onClick={() => setActiveMainTab('layers')}
            className={`px-3 py-1.5 rounded-lg text-xs font-mono font-semibold transition-colors ${
              activeMainTab === 'layers'
                ? 'bg-[#3B82F6]/20 text-[#3B82F6] border border-[#3B82F6]/40'
                : 'text-[#94A3B8] hover:text-white hover:bg-white/5 border border-transparent'
            }`}
          >
            1. Camadas &amp; Blast Radius
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeMainTab === 'flows'}
            onClick={() => setActiveMainTab('flows')}
            className={`px-3 py-1.5 rounded-lg text-xs font-mono font-semibold transition-colors ${
              activeMainTab === 'flows'
                ? 'bg-[#8B5CF6]/20 text-[#A78BFA] border border-[#8B5CF6]/40'
                : 'text-[#94A3B8] hover:text-white hover:bg-white/5 border border-transparent'
            }`}
          >
            2. Simulador de Fluxos MV3
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeMainTab === 'motion'}
            onClick={() => setActiveMainTab('motion')}
            className={`px-3 py-1.5 rounded-lg text-xs font-mono font-semibold transition-colors ${
              activeMainTab === 'motion'
                ? 'bg-[#C85A32]/25 text-[#E46F45] border border-[#C85A32]/50'
                : 'text-[#94A3B8] hover:text-white hover:bg-white/5 border border-transparent'
            }`}
          >
            3. Sandbox de Motion (Méliuz &amp; Island)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeMainTab === 'univer'}
            onClick={() => setActiveMainTab('univer')}
            className={`px-3 py-1.5 rounded-lg text-xs font-mono font-semibold transition-colors ${
              activeMainTab === 'univer'
                ? 'bg-[#10B981]/20 text-[#34D399] border border-[#10B981]/40'
                : 'text-[#94A3B8] hover:text-white hover:bg-white/5 border border-transparent'
            }`}
          >
            4. Planilha Univer (Matriz de Skills)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeMainTab === 'email'}
            onClick={() => setActiveMainTab('email')}
            className={`px-3 py-1.5 rounded-lg text-xs font-mono font-semibold transition-colors ${
              activeMainTab === 'email'
                ? 'bg-[#D4AF37]/25 text-[#D4AF37] border border-[#D4AF37]/50'
                : 'text-[#94A3B8] hover:text-white hover:bg-white/5 border border-transparent'
            }`}
          >
            5. Laboratório de E-mails &amp; Alertas
          </button>
        </div>
      </nav>

      <main className="max-w-7xl w-full mx-auto px-6 py-8 space-y-8 flex-1">
        {/* SEÇÃO 1: GRAFO DE ARQUITETURA EM 5 CAMADAS & INSPETOR DE IMPACTO (BLAST RADIUS) */}
        {(activeMainTab === 'all' || activeMainTab === 'layers') && (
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
        )}

        {/* SEÇÃO 2: SIMULADOR INTERATIVO DE FLUXOS DE DOMÍNIO & BARRAMENTO MV3 */}
        {(activeMainTab === 'all' || activeMainTab === 'flows') && (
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
        )}

        {/* SEÇÃO 3: SANDBOX DE MOTION ZERO-REFLOW (PADRÃO MÉLIUZ + RAREUI / WEB-ANIMATION-DESIGN) */}
        {(activeMainTab === 'all' || activeMainTab === 'motion') && (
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

                    <LiquidTactileButton
                      variant="primary"
                      size="md"
                      onClick={handleSandboxCouponTest}
                      disabled={isSandboxTestingCoupons}
                      isLoading={isSandboxTestingCoupons}
                      icon={<CouponTicket size={14} className="text-white" aria-hidden="true" />}
                      className="w-full"
                    >
                      {isSandboxTestingCoupons ? 'Testando Cupons...' : 'Testar Cupons Disponíveis'}
                    </LiquidTactileButton>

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

          {/* Vitrine Interativa de Botões Líquidos Táteis (Anti-Clichê de IA) */}
          <div className="p-5 rounded-2xl bg-[#0E1017] border border-white/10 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/10 pb-3">
              <div>
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#D4AF37]">
                  RareUI Liquid Tactile Engine • Superelipse G3
                </span>
                <h3 className="text-sm font-bold text-white">
                  Showcase de Botões Anti-Clichê (Curvatura Orgânica &amp; Iluminação Especular)
                </h3>
              </div>
              <div className="text-[11px] font-mono text-[#94A3B8]">
                Passe o mouse para testar o brilho especular e clique para sentir a mola elástica
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5 pt-1">
              <div className="space-y-2 text-center p-3 rounded-xl bg-[#141720] border border-white/5">
                <span className="text-[10px] font-mono text-[#94A3B8] block">Primary (Terracota)</span>
                <LiquidTactileButton
                  variant="primary"
                  size="md"
                  squircle="organic"
                  icon={<Zap size={14} className="text-amber-300" />}
                  onClick={() => setLiquidButtonToast('Primary: Mola Spring disparada (scale: 0.966, y: 1.2px), chanfro superior ativo e squircle 13px/17px.')}
                  className="w-full"
                >
                  Ativar Oferta
                </LiquidTactileButton>
              </div>

              <div className="space-y-2 text-center p-3 rounded-xl bg-[#141720] border border-white/5">
                <span className="text-[10px] font-mono text-[#94A3B8] block">Brand Blue (Alerta)</span>
                <LiquidTactileButton
                  variant="blue"
                  size="md"
                  squircle="pronounced"
                  icon={<Bell size={14} className="text-white" />}
                  onClick={() => setLiquidButtonToast('Brand Blue: CTA de monitoramento de preço com curvatura G3 proeminente e chanfro azul-safira.')}
                  className="w-full"
                >
                  Monitorar
                </LiquidTactileButton>
              </div>

              <div className="space-y-2 text-center p-3 rounded-xl bg-[#141720] border border-white/5">
                <span className="text-[10px] font-mono text-[#94A3B8] block">Bespoke Gold</span>
                <LiquidTactileButton
                  variant="gold"
                  size="md"
                  squircle="organic"
                  icon={<Sparkles size={14} className="text-[#0A0C14]" />}
                  onClick={() => setLiquidButtonToast('Bespoke Gold: Dourado sartorial acetinado para recomendações do stylist e menores preços históricos.')}
                  className="w-full"
                >
                  Curadoria
                </LiquidTactileButton>
              </div>

              <div className="space-y-2 text-center p-3 rounded-xl bg-[#141720] border border-white/5">
                <span className="text-[10px] font-mono text-[#94A3B8] block">Titânio Matte</span>
                <LiquidTactileButton
                  variant="matte"
                  size="md"
                  squircle="subtle"
                  icon={<ShieldCheck size={14} className="text-[#34D399]" />}
                  onClick={() => setLiquidButtonToast('Titânio Matte: Acabamento escuro acetinado com iluminação especular guiada pelo cursor.')}
                  className="w-full"
                >
                  Verificado
                </LiquidTactileButton>
              </div>

              <div className="space-y-2 text-center p-3 rounded-xl bg-[#141720] border border-white/5">
                <span className="text-[10px] font-mono text-[#94A3B8] block">Pill Retrátil</span>
                <LiquidTactileButton
                  variant="pill"
                  size="md"
                  icon={<FortunatoMark size={14} />}
                  onClick={() => setLiquidButtonToast('Pill: Borda chanfrada dourada e relevo tátil para CTAs retráteis de borda.')}
                  className="w-full"
                >
                  Pílula
                </LiquidTactileButton>
              </div>

              <div className="space-y-2 text-center p-3 rounded-xl bg-[#141720] border border-white/5">
                <span className="text-[10px] font-mono text-[#94A3B8] block">Ghost Sutil</span>
                <LiquidTactileButton
                  variant="ghost"
                  size="md"
                  icon={<ArrowRight size={14} />}
                  iconPosition="right"
                  onClick={() => setLiquidButtonToast('Ghost: Translúcido com micro-borda reativa para ações secundárias sem poluição visual.')}
                  className="w-full"
                >
                  Ver Mais
                </LiquidTactileButton>
              </div>
            </div>

            {liquidButtonToast && (
              <motion.div
                initial={{ opacity: 0, y: -4, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0 }}
                className="p-3 rounded-xl bg-[#16181D] border border-[#D4AF37]/30 text-xs font-mono text-[#F1F2F5] flex items-center justify-between gap-3 shadow-lg"
              >
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#D4AF37] shrink-0" aria-hidden="true" />
                  <span>{liquidButtonToast}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setLiquidButtonToast(null)}
                  className="text-[10px] text-[#94A3B8] hover:text-white px-2 py-0.5 rounded bg-black/40 border border-white/10"
                >
                  Fechar
                </button>
              </motion.div>
            )}
          </div>
        </section>
        )}

        {/* SEÇÃO 4: PLANILHA MESTRE DUAL — UNIVER SHEETS SDK + PADRÃO ANTHROPIC SKILLS (XLSX / SKILL-CREATOR) */}
        {(activeMainTab === 'all' || activeMainTab === 'univer') && (
        <section className="p-6 rounded-xl bg-[#121316] border border-white/10 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-4">
            <div>
              <span className="text-[11px] font-mono font-semibold uppercase tracking-[0.12em] text-emerald-400 block">
                4. Planilha Mestre Dual (dream-num/univer + anthropics/skills)
              </span>
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-emerald-400" aria-hidden="true" />
                <span>Catálogo Interativo de Skills &amp; Arquitetura (Univer Sheets + .xlsx/.json)</span>
              </h2>
              <p className="text-xs text-[#CBD5E1] mt-1">
                Sincronizada entre a planilha ao vivo abaixo (3 abas: <strong>Matriz de Skills</strong>, <strong>Módulos &amp; Contratos</strong> e <strong>KPIs &amp; Governança</strong> com fórmulas <code>=COUNTIF</code> e <code>=SUM</code>) e os arquivos <code>.agents/skills-matrix.xlsx</code>, <code>.agents/skills-catalog.json</code> e <code>.agents/SKILLS_MATRIX.md</code>.
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className="text-[11px] font-mono px-2.5 py-1 rounded-lg bg-[#16181D] border border-white/10 text-emerald-400">
                {univerReady ? '● Univer Facade API Ativa' : '○ Inicializando Univer...'}
              </span>
              <button
                type="button"
                onClick={handleExportUniverSnapshot}
                className="h-9 px-3.5 rounded-lg bg-[#3B82F6] hover:bg-blue-600 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-[#3B82F6] focus-visible:outline-none"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Exportar Snapshot JSON (Facade API)</span>
              </button>
            </div>
          </div>

          {/* Filtro Rápido de Consulta por Tríade (Sincronizado com a Aba 1) */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#CBD5E1]">
                Consulta Rápida de Roteamento (Quando Usar vs. Quando NÃO Usar):
              </span>
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtrar skills por tríade">
                {[
                  { key: 'all', label: 'Todas as Skills (11)' },
                  { key: '1. UX', label: '1. UX, Motion & A11y' },
                  { key: '2. Motion', label: '2. Motion, UI & Ícones' },
                  { key: '3. Arquitetura', label: '3. Arquitetura & Supabase' },
                ].map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    aria-pressed={selectedTriadFilter === tab.key}
                    onClick={() => setSelectedTriadFilter(tab.key)}
                    className={`h-7 px-2.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-[#3B82F6] focus-visible:outline-none ${
                      selectedTriadFilter === tab.key
                        ? 'bg-[#3B82F6] border-[#3B82F6] text-white font-semibold'
                        : 'bg-[#16181D] border-white/10 text-[#CBD5E1] hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#0A0C14]">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-white/10 bg-[#16181D] text-[#F8FAFC] font-mono text-[11px]">
                    <th className="p-2.5">ID</th>
                    <th className="p-2.5">Skill / Comando</th>
                    <th className="p-2.5">Tríade</th>
                    <th className="p-2.5">Quando Usar (Gatilho Positivo)</th>
                    <th className="p-2.5">Quando NÃO Usar (Fronteira Negativa)</th>
                    <th className="p-2.5">Verificação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {SKILLS_ROUTING_ROWS.filter(
                    (r) => selectedTriadFilter === 'all' || r.triad.startsWith(selectedTriadFilter)
                  ).map((row) => (
                    <tr key={row.id} className="hover:bg-white/[0.03] transition-colors">
                      <td className="p-2.5 font-mono font-bold text-[#D4AF37] whitespace-nowrap">{row.id}</td>
                      <td className="p-2.5 font-mono font-bold text-white whitespace-nowrap">{row.command}</td>
                      <td className="p-2.5 text-[#CBD5E1] whitespace-nowrap">{row.triad}</td>
                      <td className="p-2.5 text-[#F8FAFC] leading-relaxed">{row.whenToUse}</td>
                      <td className="p-2.5 text-[#CBD5E1] leading-relaxed">{row.whenNotToUse}</td>
                      <td className="p-2.5 font-mono text-[11px] text-emerald-400">{row.verification}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Canvas Oficial do Univer Sheets (@univerjs/preset-sheets-core) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-[#CBD5E1]">
              <span className="font-mono font-semibold text-white">
                Univer Sheets Interactive Workbook (3 Abas: Matriz de Skills • Módulos &amp; Contratos • KPIs &amp; Governança)
              </span>
              <span className="font-mono text-[11px] text-[#94A3B8]">
                Edite células ou alterne as abas no rodapé da planilha abaixo
              </span>
            </div>
            <div
              ref={univerContainerRef}
              id="univer-sheets-workbench"
              style={{ height: '520px', width: '100%' }}
              className="rounded-xl border border-white/15 overflow-hidden bg-white text-[#121316]"
            />
          </div>

          {exportedSnapshotJson && (
            <div className="p-4 rounded-xl bg-[#0A0C14] border border-[#3B82F6]/40 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono font-bold text-[#3B82F6]">
                  Snapshot IWorkbookData Exportado via univerAPI.getActiveWorkbook().save()
                </span>
                <button
                  type="button"
                  onClick={() => setExportedSnapshotJson(null)}
                  className="text-xs font-mono text-[#CBD5E1] hover:text-white px-2 py-0.5 rounded bg-[#16181D] border border-white/10 cursor-pointer focus-visible:ring-2 focus-visible:ring-[#3B82F6] focus-visible:outline-none"
                >
                  Fechar Snapshot
                </button>
              </div>
              <pre className="text-[11px] font-mono text-[#CBD5E1] max-h-60 overflow-auto leading-relaxed">
                {exportedSnapshotJson}
              </pre>
            </div>
          )}
        </section>
        )}

        {/* SEÇÃO 5: LABORATÓRIO VISUAL DE E-MAILS & NOTIFICAÇÕES (MOBBIN BENCHMARKS + PLAIN WRITING) */}
        {(activeMainTab === 'all' || activeMainTab === 'email') && (() => {
          const sampleEmailPicks: EmailProduct[] = [
            {
              id: 'MLB-LINHO-101',
              name: 'Camisa 100% Linho Puro Manga Longa Slim',
              category: 'Alfaiataria',
              currentPrice: 132.49,
              originalPrice: 159.90,
              lowestPrice90d: 119.90,
              sellerName: 'Loja Oficial Principessa',
              ratingAverage: 4.8,
              isFull: true,
              coupon: 'LINHO10',
              stylistVerdict: 'Fibra pura natural com excelente caimento sem esquentar nos dias quentes.',
              affiliateUrl: 'https://produto.mercadolivre.com.br/MLB-98765432',
            },
            {
              id: 'MLB-CHINO-102',
              name: 'Calça Chino Sarja Alfaiataria Slim',
              category: 'Alfaiataria',
              currentPrice: 139.90,
              originalPrice: 169.90,
              lowestPrice90d: 124.90,
              sellerName: 'Oficina Reserva Oficial',
              ratingAverage: 4.7,
              isFull: true,
              stylistVerdict: 'Corte slim sob medida que substitui o jeans tradicional com elegância.',
              affiliateUrl: 'https://produto.mercadolivre.com.br/MLB-98765433',
            },
            {
              id: 'MLB-CHELSEA-103',
              name: 'Bota Chelsea Couro Legítimo Café',
              category: 'Calçados',
              currentPrice: 279.90,
              originalPrice: 349.90,
              lowestPrice90d: 249.90,
              sellerName: 'Kallucci Calçados Oficial',
              ratingAverage: 4.8,
              isFull: true,
              stylistVerdict: 'Cano médio com elástico duplo reforçado e couro legítimo de alta durabilidade.',
              affiliateUrl: 'https://produto.mercadolivre.com.br/MLB-98765434',
            },
          ];

          const sampleAlertItem = {
            id: 'MLB-LINHO-101',
            productName: 'Camisa 100% Linho Puro Manga Longa Slim',
            currentPrice: 132.49,
            targetPrice: 140.00,
            previousPrice: 159.90,
            coupon: 'LINHO10',
            affiliateUrl: 'https://produto.mercadolivre.com.br/MLB-98765432',
          };

          const emailTemplateResult = renderEmailTemplate({
            mode: emailMode,
            subscriber: {
              email: 'j.gabrielamaralnunes@gmail.com',
              archetype: emailArchetype,
              preferredPillar: 'Alfaiataria',
              unsubscribeToken: 'demo_token_123',
            },
            picks: sampleEmailPicks,
            alertItem: sampleAlertItem,
            featuredCoupon: {
              code: 'MODA10',
              discountLabel: '10% OFF em itens selecionados',
              store: 'Mercado Livre',
            },
            clientMode: emailClientMode,
          });

          const handleDispatchTestEmail = async () => {
            setIsDispatchingTestEmail(true);
            setEmailDispatchToast(null);
            try {
              const res = await fetch('https://vkqzbedbobqaregtdcbz.supabase.co/functions/v1/send-newsletter', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                  mode: emailMode === 'welcome' ? 'welcome' : 'weekly_batch',
                  to_email: 'j.gabrielamaralnunes@gmail.com',
                  archetype: emailArchetype,
                  force_send: true,
                }),
              });
              if (res.ok) {
                setEmailDispatchToast(`E-mail de teste disparado com sucesso via Resend para j.gabrielamaralnunes@gmail.com! (Status HTTP ${res.status})`);
              } else {
                const text = await res.text();
                setEmailDispatchToast(`Resposta do servidor: HTTP ${res.status} - ${text}`);
              }
            } catch (err: any) {
              setEmailDispatchToast(`Erro no envio: ${err?.message || err}`);
            } finally {
              setIsDispatchingTestEmail(false);
            }
          };

          const handleCopyHtml = () => {
            navigator.clipboard.writeText(emailTemplateResult.html);
            setIsCopiedHtml(true);
            setTimeout(() => setIsCopiedHtml(false), 2500);
          };

          return (
            <section className="p-6 rounded-xl bg-[#121316] border border-white/10 space-y-6">
              {/* Header da Seção 5 */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-4">
                <div>
                  <span className="text-[11px] font-mono font-semibold uppercase tracking-[0.12em] text-[#D4AF37] block">
                    5. Laboratório Visual de E-mails &amp; Alertas (Mobbin Benchmarks + Plain Writing)
                  </span>
                  <h2 className="text-lg font-bold text-white">
                    Simulador Interativo de Newsletters &amp; Disparos Transacionais Resend
                  </h2>
                </div>

                <div className="flex items-center gap-2">
                  <LiquidTactileButton
                    variant="ghost"
                    size="sm"
                    squircle="subtle"
                    icon={<Copy size={13} />}
                    onClick={handleCopyHtml}
                  >
                    {isCopiedHtml ? 'HTML Copiado!' : 'Copiar Código HTML'}
                  </LiquidTactileButton>

                  <LiquidTactileButton
                    variant="primary"
                    size="sm"
                    squircle="subtle"
                    icon={<Send size={13} />}
                    isLoading={isDispatchingTestEmail}
                    disabled={isDispatchingTestEmail}
                    onClick={handleDispatchTestEmail}
                  >
                    Disparar E-mail Real (Resend)
                  </LiquidTactileButton>
                </div>
              </div>

              {/* Toast de Feedback de Disparo */}
              {emailDispatchToast && (
                <div className="p-3.5 rounded-lg bg-[#141722] border border-[#D4AF37]/40 flex items-center justify-between gap-3 text-xs text-white">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>{emailDispatchToast}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEmailDispatchToast(null)}
                    className="text-[11px] font-mono text-[#94A3B8] hover:text-white cursor-pointer px-2 py-0.5 rounded bg-white/5"
                  >
                    Fechar
                  </button>
                </div>
              )}

              {/* Barra de Controles Interativos */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 p-4 rounded-xl bg-[#0A0C14] border border-white/10 text-xs">
                {/* Controle 1: Fluxo do E-mail */}
                <div className="space-y-1.5">
                  <span className="text-[10px] font-mono font-bold uppercase text-[#C85A32] block">
                    1. Fluxo do E-mail
                  </span>
                  <div className="flex flex-col gap-1">
                    {[
                      { id: 'weekly', label: 'Dossiê Semanal (3 Peças)' },
                      { id: 'welcome', label: 'Boas-Vindas (Welcome Lead)' },
                      { id: 'price_drop', label: 'Queda de Preço Crítica' },
                    ].map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setEmailMode(f.id as any)}
                        className={`px-2.5 py-1.5 rounded-md text-left font-sans transition-colors cursor-pointer border ${
                          emailMode === f.id
                            ? 'bg-[#C85A32]/20 border-[#C85A32] text-white font-bold'
                            : 'bg-white/5 border-transparent text-[#94A3B8] hover:text-white'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Controle 2: Viewport / Dispositivo */}
                <div className="space-y-1.5">
                  <span className="text-[10px] font-mono font-bold uppercase text-[#3B82F6] block">
                    2. Dispositivo / Viewport
                  </span>
                  <div className="flex flex-col gap-1">
                    <button
                      type="button"
                      onClick={() => setEmailViewport('desktop')}
                      className={`px-2.5 py-1.5 rounded-md text-left font-sans transition-colors cursor-pointer border flex items-center gap-2 ${
                        emailViewport === 'desktop'
                          ? 'bg-[#3B82F6]/20 border-[#3B82F6] text-white font-bold'
                          : 'bg-white/5 border-transparent text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      <Monitor size={13} />
                      <span>Desktop (600px Central)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setEmailViewport('mobile')}
                      className={`px-2.5 py-1.5 rounded-md text-left font-sans transition-colors cursor-pointer border flex items-center gap-2 ${
                        emailViewport === 'mobile'
                          ? 'bg-[#3B82F6]/20 border-[#3B82F6] text-white font-bold'
                          : 'bg-white/5 border-transparent text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      <Smartphone size={13} />
                      <span>Mobile (375px Tela Estreita)</span>
                    </button>
                  </div>
                </div>

                {/* Controle 3: Simulação de Cliente de E-mail */}
                <div className="space-y-1.5">
                  <span className="text-[10px] font-mono font-bold uppercase text-[#D4AF37] block">
                    3. Cliente de E-mail
                  </span>
                  <div className="flex flex-col gap-1">
                    {[
                      { id: 'native_dark', label: 'Dark Mode Nativo (#0A0C14)', icon: <Moon size={12} /> },
                      { id: 'gmail_inverted', label: 'Gmail Inverted Mode (#0F1219)', icon: <Moon size={12} /> },
                      { id: 'apple_light', label: 'Apple Mail Light (#F1F5F9)', icon: <Sun size={12} /> },
                    ].map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setEmailClientMode(c.id as any)}
                        className={`px-2.5 py-1.5 rounded-md text-left font-sans transition-colors cursor-pointer border flex items-center gap-1.5 ${
                          emailClientMode === c.id
                            ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-white font-bold'
                            : 'bg-white/5 border-transparent text-[#94A3B8] hover:text-white'
                        }`}
                      >
                        {c.icon}
                        <span className="truncate">{c.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Controle 4: Arquétipo do Usuário */}
                <div className="space-y-1.5">
                  <span className="text-[10px] font-mono font-bold uppercase text-[#10B981] block">
                    4. Arquétipo do Lead
                  </span>
                  <div className="flex flex-col gap-1">
                    {[
                      'Casual & Home-Office',
                      'Trabalho Presencial & Negócios',
                      'Eventos, Encontros & Noite',
                    ].map((arc) => (
                      <button
                        key={arc}
                        type="button"
                        onClick={() => setEmailArchetype(arc)}
                        className={`px-2.5 py-1.5 rounded-md text-left font-sans transition-colors cursor-pointer border truncate ${
                          emailArchetype === arc
                            ? 'bg-[#10B981]/20 border-[#10B981] text-white font-bold'
                            : 'bg-white/5 border-transparent text-[#94A3B8] hover:text-white'
                        }`}
                      >
                        {arc}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Moldura de Inspeção do Cliente de E-mail */}
              <div className="rounded-xl border border-white/15 bg-[#0A0C14] overflow-hidden shadow-2xl">
                {/* Barra de Janela do Webmail */}
                <div className="px-4 py-2.5 bg-[#141722] border-b border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-red-500/80 inline-block" />
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-500/80 inline-block" />
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/80 inline-block" />
                    <span className="font-mono text-[#CBD5E1] ml-2 text-[11px]">
                      De: Fortunato Sartorial &lt;onboarding@resend.dev&gt;
                    </span>
                  </div>

                  <div className="font-mono text-[11px] text-[#D4AF37] flex items-center gap-1.5">
                    <span>Assunto:</span>
                    <strong className="text-white font-sans">{emailTemplateResult.subject}</strong>
                  </div>
                </div>

                {/* Viewport Renderizado */}
                <div className="p-6 bg-[#08090E] flex items-center justify-center min-h-[640px] overflow-auto">
                  <div
                    style={{
                      width: emailViewport === 'mobile' ? '375px' : '640px',
                      transition: 'width 0.3s cubic-bezier(0.165, 0.84, 0.44, 1)',
                    }}
                    className="border border-white/10 rounded-xl overflow-hidden shadow-2xl bg-black"
                  >
                    <iframe
                      title="Preview do E-mail Editorial"
                      srcDoc={emailTemplateResult.html}
                      style={{
                        width: '100%',
                        height: '780px',
                        border: 'none',
                        display: 'block',
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* Card de Governança de Plain Writing & Anti-Clichês de IA */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
                <div className="p-4 rounded-xl bg-[#141722] border border-white/5 space-y-1.5 text-xs text-[#CBD5E1]">
                  <span className="text-[10px] font-mono font-bold uppercase text-[#D4AF37] block">
                    ✓ Regra de Ouro: Zero Em-Dashes
                  </span>
                  <p className="leading-relaxed">
                    Nenhum travessão duplo ou em-dash (—) é injetado na prosa. A pontuação é estritamente limpa e natural com pontos e vírgulas.
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-[#141722] border border-white/5 space-y-1.5 text-xs text-[#CBD5E1]">
                  <span className="text-[10px] font-mono font-bold uppercase text-[#3B82F6] block">
                    ✓ Factual vs. Adjetivos Vazios
                  </span>
                  <p className="leading-relaxed">
                    Eliminados termos como "impecável", "elegância única" ou "revolucionário". O e-mail comunica a gramatura do tecido, o corte real e a reputação do vendedor no Mercado Livre.
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-[#141722] border border-white/5 space-y-1.5 text-xs text-[#CBD5E1]">
                  <span className="text-[10px] font-mono font-bold uppercase text-[#10B981] block">
                    ✓ Conformidade LGPD &amp; Resend
                  </span>
                  <p className="leading-relaxed">
                    Link de descadastro direto em 1 clique (`/r?action=unsubscribe`), sem confirmações redundantes ou barreiras cognitivas.
                  </p>
                </div>
              </div>
            </section>
          );
        })()}
      </main>
    </div>
  );
};

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(<ArchitectureLab />);
}
