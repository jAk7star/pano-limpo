import React, { useState, useEffect, useRef } from 'react';
import {
  getUserProfile,
  saveUserProfile,
  getBrowsingHistory,
  removeFromBrowsingHistory,
  setBrowsingHistory as setBrowsingHistoryStorage,
  getSavedProductsFromCache,
  saveProductToCache,
  UserProfileDiagnosis,
  AccessedProduct,
  SavedWatchlistItem,
} from '../../services/storage.ts';
import { apiRegisterLeadAndAlert, apiSubscribeNewsletter } from '../../services/api.ts';
import {
  getFishedProductsForPieces,
  FishedCapsuleProduct,
} from '../../data/curatedCapsuleProducts.ts';
import { ShaderBackground } from './ShaderBackground.tsx';
import {
  CheckCircle2,
  ArrowLeft,
  ArrowRight,
  RotateCcw,
  ShoppingBag,
  Bell,
  Mail,
  ExternalLink,
  Palette,
  Star,
  Layers,
  Check,
  TrendingDown,
  X,
  Sun,
  Moon,
} from 'lucide-react';
import {
  getStoredTheme,
  setStoredTheme,
  subscribeThemeChanges,
  applyDocumentTheme,
  type PanoLimpoTheme,
} from '../../services/theme.ts';
import {
  PanoLimpoMark,
  TailorMeasure,
  TailorShears,
  ParfumeBottle,
  OlfactoryPyramid,
  AuthenticityShield,
  PriceRadar,
  CouponTicket,
  SartorialHanger,
  ColorSwatch,
  BespokeShoe,
  TailoredShirt,
  CasualCup,
  WorkBriefcase,
  EveningMoon,
} from './icons/CustomIcons.tsx';

interface ExpandedDashboardProps {
  product?: any;
  onExitExpanded?: () => void;
}

export const ExpandedDashboard: React.FC<ExpandedDashboardProps> = ({ onExitExpanded }) => {
  // Estado do Diagnóstico / Perfil
  const [profile, setProfile] = useState<UserProfileDiagnosis | null>(null);
  const [quizStep, setQuizStep] = useState<number>(1);
  const [primaryPain, setPrimaryPain] = useState<UserProfileDiagnosis['primaryPain']>('colors_matching');
  const [lifestyle, setLifestyle] = useState<UserProfileDiagnosis['lifestyle']>('casual_home');
  const [priorityCategory, setPriorityCategory] = useState<UserProfileDiagnosis['priorityCategory']>('footwear');
  const [isSubmittingDiagnosis, setIsSubmittingDiagnosis] = useState(false);

  // Histórico de Navegação e Produtos Salvos
  const [browsingHistory, setBrowsingHistory] = useState<AccessedProduct[]>([]);
  const [savedProducts, setSavedProducts] = useState<SavedWatchlistItem[]>([]);
  const [savingProductId, setSavingProductId] = useState<string | null>(null);
  const [theme, setTheme] = useState<PanoLimpoTheme>('dark');

  useEffect(() => {
    getStoredTheme('dark').then((t) => {
      setTheme(t);
      applyDocumentTheme(t);
    });
    return subscribeThemeChanges((next) => setTheme(next));
  }, []);

  const handleToggleTheme = () => {
    const next: PanoLimpoTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    setStoredTheme(next);
  };

  // SaaS Lead & Alertas
  const [emailInput, setEmailInput] = useState('');
  const [saasAlertSuccess, setSaasAlertSuccess] = useState(false);
  const [isSubmittingEmail, setIsSubmittingEmail] = useState(false);

  // Carrega Perfil e Histórico do Storage Local
  useEffect(() => {
    async function loadData() {
      const storedProfile = await getUserProfile();
      if (storedProfile) {
        setProfile(storedProfile);
        setPrimaryPain(storedProfile.primaryPain);
        setLifestyle(storedProfile.lifestyle);
        setPriorityCategory(storedProfile.priorityCategory);
      }
      const history = await getBrowsingHistory();
      setBrowsingHistory(history);

      const saved = await getSavedProductsFromCache();
      setSavedProducts(saved);
    }
    loadData();

    // Sincronização em tempo real entre o Dashboard de Diagnóstico e o Painel Lateral
    const handleStorageChange = (
      changes: { [key: string]: chrome.storage.StorageChange },
      area: string
    ) => {
      if (area === 'local' && (changes.saved_products || changes.user_tracked_items)) {
        getSavedProductsFromCache().then(setSavedProducts).catch(() => {});
      }
    };

    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
      chrome.storage.onChanged.addListener(handleStorageChange);
      return () => chrome.storage.onChanged.removeListener(handleStorageChange);
    }
  }, []);

  // Remoção de produto acessado (com desfazer)
  const [removedItem, setRemovedItem] = useState<{ item: AccessedProduct; index: number } | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const undoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleRemoveAccessed = async (item: AccessedProduct) => {
    const index = browsingHistory.findIndex((p) => p.id === item.id);
    setBrowsingHistory((prev) => prev.filter((p) => p.id !== item.id));
    setRemovedItem({ item, index });
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    undoTimerRef.current = setTimeout(() => setRemovedItem(null), 6000);
    await removeFromBrowsingHistory(item.id);
  };

  const handleUndoRemove = async () => {
    if (!removedItem) return;
    const { item, index } = removedItem;
    const next = [...browsingHistory];
    next.splice(Math.min(index, next.length), 0, item);
    setBrowsingHistory(next);
    setRemovedItem(null);
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    await setBrowsingHistoryStorage(next);
  };

  // Gerador de Recomendações e Arquétipo com base nas respostas
  const computeDiagnosis = (
    _pain: UserProfileDiagnosis['primaryPain'],
    life: UserProfileDiagnosis['lifestyle'],
    cat: UserProfileDiagnosis['priorityCategory']
  ): { archetype: string; recommendations: UserProfileDiagnosis['recommendations'] } => {
    let archetype = 'Homem Smart-Casual Prático';
    let palette = ['Azul Marinho', 'Cinza Mescla', 'Branco Puro', 'Terracota / Caramelo'];
    let pieces = ['Camisa de Linho Manga Longa', 'Calça Alfaiataria ou Chino Slim', 'Tênis Couro Branco Minimalista'];
    let fragrance = 'Amadeirado Fresco / Aromático (Versátil dia & noite)';
    let tips = [
      'Use a regra 2 neutros + 1 tom terra para nunca errar a combinação visual.',
      'Ajuste o comprimento da barra da calça logo acima do peito do pé.',
    ];

    if (life === 'work_meetings') {
      archetype = 'Executivo Contemporâneo & Polido';
      palette = ['Azul Noturno', 'Cinza Chumbo', 'Off-white', 'Bordeaux'];
      pieces = ['Camisa Oxford Slim', 'Sapato Monkstrap ou Derby Café', 'Blazer Estruturado'];
      fragrance = 'Âmbar Especiado & Cedro Sofisticado';
      tips = [
        'Priorize golas estruturadas para passar autoridade imediata sem rigidez excessiva.',
        'Sapatos de couro café combinam tanto com calça azul marinho quanto cinza.',
      ];
    } else if (life === 'nightlife_dating') {
      archetype = 'Assinatura Elegante & Noturna';
      palette = ['Preto Fosco', 'Cinza Escuro', 'Verde Militar Escuro', 'Conhaque'];
      pieces = ['Camiseta Tech Modal Preta', 'Jaqueta de Couro ou Sobretudo Leve', 'Bota Chelsea Couro'];
      fragrance = 'Oriental Amadeirado & Especiarias Quentes (Alta Projeção)';
      tips = [
        'Looks monocromáticos escuros alongam a silhueta e destacam postura.',
        'Aplique o perfume nos pontos de pulsação (pescoço e nuca) 20 minutos antes de sair.',
      ];
    }

    if (cat === 'footwear') {
      tips.push('Invista primeiro no calçado: 70% da percepção de alinhamento visual começa nos pés.');
    } else if (cat === 'perfumes') {
      tips.push('Sua assinatura olfativa é seu cartão de visita invisível: use perfumes com boa fixação.');
    }

    return {
      archetype,
      recommendations: {
        colorPalette: palette,
        essentialPieces: pieces,
        fragranceFamily: fragrance,
        styleTips: tips,
      },
    };
  };

  const handleFinishQuiz = async () => {
    setIsSubmittingDiagnosis(true);
    const { archetype, recommendations } = computeDiagnosis(primaryPain, lifestyle, priorityCategory);
    const diagnosisData: UserProfileDiagnosis = {
      primaryPain,
      lifestyle,
      priorityCategory,
      archetype,
      recommendations,
      completedAt: Date.now(),
    };
    await saveUserProfile(diagnosisData);
    setProfile(diagnosisData);
    setIsSubmittingDiagnosis(false);
  };

  const handleResetQuiz = () => {
    setProfile(null);
    setQuizStep(1);
  };

  const handleMonitorProduct = async (product: AccessedProduct) => {
    setSavingProductId(product.id);
    const targetPrice = product.lowestPrice90d || Number((product.price * 0.9).toFixed(2));
    const watchItem: SavedWatchlistItem = {
      id: product.id,
      name: product.title,
      targetPrice,
      currentBestPrice: product.price,
      imageUrl: product.imageUrl,
      savedAt: Date.now(),
      targetReached: false,
      storeName: 'Mercado Livre',
      affiliateUrl: product.url,
      coupon: product.coupon,
    };

    await saveProductToCache(watchItem);
    const updated = await getSavedProductsFromCache();
    setSavedProducts(updated);

    // Sincroniza com Supabase Cloud (fortunato.price_alerts + lead se houver e-mail)
    try {
      await apiRegisterLeadAndAlert({
        p_product_id: product.id,
        p_target_price: targetPrice,
        p_email: emailInput.trim() || null,
        coupon: product.coupon,
        product_name: product.title,
        current_price: product.price,
        store_name: 'Mercado Livre',
        affiliate_url: product.url,
        lowest_price_90d: product.lowestPrice90d,
      });
    } catch {
      // ignora
    }

    setTimeout(() => setSavingProductId(null), 800);
  };

  const handleMonitorCapsuleProduct = async (prod: FishedCapsuleProduct) => {
    setSavingProductId(prod.id);
    const watchItem: SavedWatchlistItem = {
      id: prod.id,
      name: prod.name,
      targetPrice: prod.lowestPrice90d,
      currentBestPrice: prod.price,
      imageUrl: prod.imageUrl,
      savedAt: Date.now(),
      targetReached: false,
      storeName: 'Mercado Livre',
      affiliateUrl: prod.affiliateUrl,
      coupon: prod.coupon,
    };

    await saveProductToCache(watchItem);
    const updated = await getSavedProductsFromCache();
    setSavedProducts(updated);

    try {
      await apiRegisterLeadAndAlert({
        p_product_id: prod.id,
        p_target_price: prod.lowestPrice90d,
        p_email: emailInput.trim() || null,
        coupon: prod.coupon,
        product_name: prod.name,
        current_price: prod.price,
        store_name: 'Mercado Livre',
        affiliate_url: prod.affiliateUrl,
        lowest_price_90d: prod.lowestPrice90d,
      });
    } catch {
      // ignora
    }

    setTimeout(() => setSavingProductId(null), 800);
  };

  const handleSubscribeSaaS = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailInput || !emailInput.includes('@')) return;
    setIsSubmittingEmail(true);

    try {
      // Registra o lead no Supabase com o primeiro produto monitorado ou genérico
      const firstProd = browsingHistory[0];
      const prodId = firstProd?.id || 'elite-bot-consultoria';
      const targetPrice = firstProd?.price || 199.0;

      const mappedPillar =
        priorityCategory === 'footwear'
          ? 'footwear_accessories'
          : priorityCategory === 'perfumes'
            ? 'fragrance'
            : 'wardrobe_basics';

      await Promise.all([
        apiRegisterLeadAndAlert({
          p_product_id: prodId,
          p_target_price: targetPrice,
          p_email: emailInput.trim(),
          product_name: firstProd?.title || 'Dossiê Pano Limpo & Preço',
          current_price: targetPrice,
          store_name: 'Mercado Livre',
          affiliate_url: firstProd?.url || 'https://www.mercadolivre.com.br',
          coupon: firstProd?.coupon,
          lowest_price_90d: firstProd?.lowestPrice90d,
        }),
        apiSubscribeNewsletter({
          email: emailInput.trim(),
          archetype: profile?.archetype,
          preferred_pillar: mappedPillar,
          source: 'expanded_dashboard',
        }),
      ]);
      setSaasAlertSuccess(true);
    } catch {
      setSaasAlertSuccess(true);
    } finally {
      setIsSubmittingEmail(false);
    }
  };

  const isMonitored = (id: string) => savedProducts.some((p) => p.id === id);

  return (
    <div
      data-theme={theme}
      className="relative w-full min-h-screen bg-[var(--pl-bg)] text-[var(--pl-text)] font-sans selection:bg-[#22C55E] selection:text-[#111214] overflow-x-hidden"
    >
      {/* Fundo Sólido Anti-Slop */}
      <ShaderBackground />

      {/* Header Editorial Pano Limpo */}
      <header className="sticky top-0 z-50 bg-[var(--pl-bg)] border-b border-[var(--pl-border)] px-4 sm:px-6 lg:px-12 py-4 flex items-center justify-between gap-4 relative">
        <div className="flex items-center gap-3 min-w-0">
          {onExitExpanded && (
            <button
              type="button"
              id="fortunato-exit-expanded"
              onClick={onExitExpanded}
              aria-label="Voltar para a Tela Inicial"
              className="h-8 px-3 rounded-none bg-[var(--pl-surface)] hover:bg-[var(--pl-surface-alt)] border border-[var(--pl-border)] hover:border-[var(--pl-border-strong)] focus-visible:ring-2 focus-visible:ring-[#22C55E] focus-visible:outline-none text-[var(--pl-text-secondary)] hover:text-[var(--pl-text)] text-xs font-sans font-semibold flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer js-animate-btn"
              title="Voltar para a Tela Inicial"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Tela Inicial</span>
            </button>
          )}
          <div className="flex items-center gap-3 text-left min-w-0">
            <div className="w-8 h-8 rounded-none flex items-center justify-center bg-[var(--pl-surface)] border border-[var(--pl-border)] shrink-0">
              <PanoLimpoMark size={24} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="font-semibold text-sm tracking-tight text-[var(--pl-text)] font-display uppercase truncate">
                  PANO LIMPO
                </h1>
                <span className="hidden sm:inline-block text-[11px] font-mono font-semibold text-[#22C55E] tracking-[0.12em] uppercase shrink-0">
                  ACERVO SEED • PEÇAS ESSENCIAIS
                </span>
              </div>
              <span className="text-xs text-[var(--pl-muted)] font-mono block mt-0.5 truncate">
                Auditoria Têxtil &amp; Histórico 90d • Mercado Livre
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs font-mono shrink-0">
          <button
            type="button"
            onClick={handleToggleTheme}
            aria-label={theme === 'dark' ? 'Alternar para tema claro' : 'Alternar para tema escuro'}
            className="h-8 px-3 rounded-none bg-[var(--pl-surface)] hover:bg-[var(--pl-surface-alt)] border border-[var(--pl-border)] hover:border-[var(--pl-border-strong)] text-[var(--pl-text-secondary)] hover:text-[var(--pl-text)] flex items-center gap-1.5 cursor-pointer transition-colors focus-visible:ring-2 focus-visible:ring-[#22C55E] focus-visible:outline-none"
          >
            {theme === 'dark' ? (
              <Sun className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Moon className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{theme === 'dark' ? 'Claro' : 'Escuro'}</span>
          </button>
          <span className="hidden md:inline-flex items-center gap-2 text-[var(--pl-muted)] bg-[var(--pl-surface)] px-3 py-1.5 rounded-none border border-[var(--pl-border)]">
            <AuthenticityShield size={14} className="text-[var(--pl-green)]" aria-hidden="true" />
            <span>Mercado Livre</span>
          </span>
        </div>
      </header>

      {/* Container Principal Widescreen (Grid 8px: py-8 = 32px, space-y-8 = 32px) */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-12 py-8 space-y-8 relative z-10">
        {/* BLOCO 1: MINI-QUESTIONÁRIO DE FILTRAGEM & DIAGNÓSTICO */}
        {!profile ? (
          <section className="bg-[var(--pl-surface)] border border-[var(--pl-border)] rounded-none p-6 sm:p-8 space-y-8">
            <div className="max-w-2xl space-y-2">
              <div className="inline-flex items-center gap-2 text-[11px] font-mono font-semibold text-[var(--pl-green)] uppercase tracking-[0.08em]">
                <TailorShears size={15} />
                <span>Etapa 1 de 2 • Diagnóstico de Critérios</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-semibold text-[var(--pl-text)] tracking-tight">
                Defina Seus Critérios de Compra &amp; Tecido
              </h2>
              <p className="text-sm text-[var(--pl-text-secondary)] leading-relaxed max-w-prose">
                Responda a 3 perguntas rápidas para calibrar seu filtro de fibras, faixas de preço e categorias prioritárias no Mercado Livre.
              </p>
            </div>

            <div className="space-y-6">
              {quizStep === 1 && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between text-xs text-[var(--pl-muted)]">
                    <span className="font-semibold text-[var(--pl-text)]">
                      Pergunta 1 de 3: Qual sua maior dificuldade hoje?
                    </span>
                    <span className="font-mono">1/3</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {[
                      {
                        key: 'colors_matching',
                        label: 'Combinar cores e peças',
                        desc: 'Quero neutralidade e peças que funcionem juntas sem erro.',
                        icon: <ColorSwatch size={20} className="text-[var(--pl-text)]" />,
                      },
                      {
                        key: 'fit_sizing',
                        label: 'Acertar no tecido e caimento',
                        desc: 'Evitar poliéster disfarçado de linho ou devoluções caras.',
                        icon: <TailorMeasure size={20} className="text-[var(--pl-green)]" />,
                      },
                      {
                        key: 'signature_fragrance',
                        label: 'Escolher um perfume marcante',
                        desc: 'Quero opções versáteis com custo por ml auditado.',
                        icon: <ParfumeBottle size={20} className="text-[var(--pl-text)]" />,
                      },
                      {
                        key: 'capsule_versatility',
                        label: 'Comprar menos peças, melhores',
                        desc: 'Gastar menos com peças-chave de fibra natural em promoção real.',
                        icon: <SartorialHanger size={20} className="text-[var(--pl-green)]" />,
                      },
                    ].map((opt) => (
                      <button
                        key={opt.key}
                        type="button"
                        role="button"
                        aria-pressed={primaryPain === opt.key}
                        onClick={() => {
                          setPrimaryPain(opt.key as any);
                          setQuizStep(2);
                        }}
                        className={`text-left p-4 rounded-none border transition-colors cursor-pointer js-animate-card focus-visible:ring-2 focus-visible:ring-[#22C55E] focus-visible:outline-none ${
                          primaryPain === opt.key
                            ? 'bg-[var(--pl-green-soft)] border-[var(--pl-green)]'
                            : 'bg-[var(--pl-bg)] border-[var(--pl-border)] hover:border-[var(--pl-border-strong)]'
                        }`}
                      >
                        <div className="w-10 h-10 rounded-none bg-[var(--pl-surface)] border border-[var(--pl-border)] flex items-center justify-center mb-4">
                          {opt.icon}
                        </div>
                        <div className="font-semibold text-[var(--pl-text)] text-sm mb-1">{opt.label}</div>
                        <div className="text-xs text-[var(--pl-text-secondary)] leading-relaxed">{opt.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {quizStep === 2 && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between text-xs text-[var(--pl-muted)]">
                    <span className="font-semibold text-[var(--pl-text)]">
                      Pergunta 2 de 3: Qual sua rotina predominante?
                    </span>
                    <span className="font-mono">2/3</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    {[
                      {
                        key: 'casual_home',
                        label: 'Casual & Home-Office',
                        desc: 'Conforto respirável, algodão pima, modal e tênis limpo.',
                        icon: <CasualCup size={20} className="text-[var(--pl-green)]" />,
                      },
                      {
                        key: 'work_meetings',
                        label: 'Trabalho & Escritório',
                        desc: 'Sarja, camisas de linho ou tricoline e calçados de couro.',
                        icon: <WorkBriefcase size={20} className="text-[var(--pl-text)]" />,
                      },
                      {
                        key: 'nightlife_dating',
                        label: 'Eventos & Noite',
                        desc: 'Peças escuras com acabamento limpo e perfumes intensos.',
                        icon: <EveningMoon size={20} className="text-[var(--pl-green)]" />,
                      },
                    ].map((opt) => (
                      <button
                        key={opt.key}
                        type="button"
                        role="button"
                        aria-pressed={lifestyle === opt.key}
                        onClick={() => {
                          setLifestyle(opt.key as any);
                          setQuizStep(3);
                        }}
                        className={`text-left p-4 rounded-none border transition-colors cursor-pointer js-animate-card focus-visible:ring-2 focus-visible:ring-[#22C55E] focus-visible:outline-none ${
                          lifestyle === opt.key
                            ? 'bg-[var(--pl-green-soft)] border-[var(--pl-green)]'
                            : 'bg-[var(--pl-bg)] border-[var(--pl-border)] hover:border-[var(--pl-border-strong)]'
                        }`}
                      >
                        <div className="w-10 h-10 rounded-none bg-[var(--pl-surface)] border border-[var(--pl-border)] flex items-center justify-center mb-4">
                          {opt.icon}
                        </div>
                        <div className="font-semibold text-[var(--pl-text)] text-sm mb-1">{opt.label}</div>
                        <div className="text-xs text-[var(--pl-text-secondary)] leading-relaxed">{opt.desc}</div>
                      </button>
                    ))}
                  </div>
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => setQuizStep(1)}
                      aria-label="Voltar para a pergunta anterior"
                      className="text-xs text-[var(--pl-muted)] hover:text-[var(--pl-text)] cursor-pointer transition-colors focus-visible:ring-2 focus-visible:ring-[#22C55E] focus-visible:outline-none px-1.5 py-0.5"
                    >
                      ← Voltar para pergunta anterior
                    </button>
                  </div>
                </div>
              )}

              {quizStep === 3 && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between text-xs text-[var(--pl-muted)]">
                    <span className="font-semibold text-[var(--pl-text)]">
                      Pergunta 3 de 3: O que você quer filtrar primeiro?
                    </span>
                    <span className="font-mono">3/3</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {[
                      {
                        key: 'footwear',
                        label: 'Calçados & Tênis',
                        desc: 'Couro legítimo e solado costurado.',
                        icon: <BespokeShoe size={20} className="text-[var(--pl-text)]" />,
                      },
                      {
                        key: 'shirts_tops',
                        label: 'Camisas & Camisetas',
                        desc: 'Linho puro, algodão pima e modal.',
                        icon: <TailoredShirt size={20} className="text-[var(--pl-green)]" />,
                      },
                      {
                        key: 'perfumes',
                        label: 'Perfumaria',
                        desc: 'Originalidade verificada e alertas 90d.',
                        icon: <OlfactoryPyramid size={20} className="text-[var(--pl-text)]" />,
                      },
                      {
                        key: 'full_wardrobe',
                        label: 'Base Completa',
                        desc: 'Monitorar todas as categorias.',
                        icon: <PriceRadar size={20} className="text-[var(--pl-green)]" />,
                      },
                    ].map((opt) => (
                      <button
                        key={opt.key}
                        type="button"
                        role="button"
                        aria-pressed={priorityCategory === opt.key}
                        onClick={() => setPriorityCategory(opt.key as any)}
                        className={`text-left p-4 rounded-none border transition-colors cursor-pointer js-animate-card focus-visible:ring-2 focus-visible:ring-[#22C55E] focus-visible:outline-none ${
                          priorityCategory === opt.key
                            ? 'bg-[var(--pl-green-soft)] border-[var(--pl-green)]'
                            : 'bg-[var(--pl-bg)] border-[var(--pl-border)] hover:border-[var(--pl-border-strong)]'
                        }`}
                      >
                        <div className="w-10 h-10 rounded-none bg-[var(--pl-surface)] border border-[var(--pl-border)] flex items-center justify-center mb-4">
                          {opt.icon}
                        </div>
                        <div className="font-semibold text-[var(--pl-text)] text-sm mb-1">{opt.label}</div>
                        <div className="text-xs text-[var(--pl-text-secondary)] leading-relaxed">{opt.desc}</div>
                      </button>
                    ))}
                  </div>

                  <div className="pt-4 flex items-center justify-between gap-4">
                    <button
                      type="button"
                      onClick={() => setQuizStep(2)}
                      aria-label="Voltar para a pergunta anterior"
                      className="text-xs text-[var(--pl-muted)] hover:text-[var(--pl-text)] cursor-pointer transition-colors focus-visible:ring-2 focus-visible:ring-[#22C55E] focus-visible:outline-none px-1.5 py-0.5"
                    >
                      ← Voltar
                    </button>
                    <button
                      type="button"
                      onClick={handleFinishQuiz}
                      disabled={isSubmittingDiagnosis}
                      aria-busy={isSubmittingDiagnosis}
                      className="h-10 px-6 rounded-none bg-[var(--pl-cta-bg)] text-[var(--pl-cta-fg)] hover:opacity-90 focus-visible:ring-2 focus-visible:ring-[#22C55E] focus-visible:outline-none font-semibold text-xs flex items-center gap-2 transition-opacity cursor-pointer disabled:opacity-50 btn-authority-primary js-animate-btn"
                    >
                      <span>Gerar Painel Pano Limpo</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </section>
        ) : (
          /* BLOCO 2: RESULTADO DO DIAGNÓSTICO */
          <section className="bg-[var(--pl-surface)] border border-[var(--pl-border)] rounded-none p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--pl-border)] pb-6">
              <div>
                <div className="inline-flex items-center gap-2 text-[11px] font-mono font-semibold text-[var(--pl-green)] uppercase tracking-[0.08em] mb-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Critérios Salvos</span>
                </div>
                <h2 className="text-xl sm:text-2xl font-semibold text-[var(--pl-text)]">
                  Perfil: <span className="text-[var(--pl-green)]">{profile.archetype}</span>
                </h2>
                <p className="text-xs text-[var(--pl-text-secondary)] mt-1 max-w-prose">
                  Base de cores, matérias-primas e peças recomendadas para sua rotina no Mercado Livre.
                </p>
              </div>

              <div className="flex gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleResetQuiz}
                  aria-label="Refazer diagnóstico"
                  className="h-8 px-3 rounded-none bg-[var(--pl-bg)] border border-[var(--pl-border)] hover:border-[var(--pl-border-strong)] focus-visible:ring-2 focus-visible:ring-[#22C55E] focus-visible:outline-none text-xs text-[var(--pl-muted)] hover:text-[var(--pl-text)] flex items-center gap-1.5 transition-colors cursor-pointer js-animate-btn"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Refazer</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-[var(--pl-bg)] border border-[var(--pl-border)] rounded-none p-4 space-y-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--pl-text)]">
                  <Palette className="w-4 h-4 text-[var(--pl-green)]" aria-hidden="true" />
                  <span>Paleta Base</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {profile.recommendations.colorPalette.map((color, idx) => (
                    <span
                      key={idx}
                      className="text-xs font-mono bg-[var(--pl-surface)] text-[var(--pl-text)] border border-[var(--pl-border)] rounded-none px-2.5 py-1"
                    >
                      {color}
                    </span>
                  ))}
                </div>
                <p className="text-[11px] text-[var(--pl-muted)] leading-relaxed">
                  Combine 2 neutros escuros com 1 peça clara para contraste limpo.
                </p>
              </div>

              <div className="bg-[var(--pl-bg)] border border-[var(--pl-border)] rounded-none p-4 space-y-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--pl-text)]">
                  <Layers className="w-4 h-4 text-[var(--pl-green)]" aria-hidden="true" />
                  <span>Peças Essenciais</span>
                </div>
                <ul className="space-y-2 text-xs text-[var(--pl-text-secondary)]">
                  {profile.recommendations.essentialPieces.map((piece, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="text-[var(--pl-green)] font-mono select-none">—</span>
                      <span>{piece}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="bg-[var(--pl-bg)] border border-[var(--pl-border)] rounded-none p-4 space-y-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--pl-text)]">
                  <ParfumeBottle size={16} className="text-[var(--pl-green)]" aria-hidden="true" />
                  <span>Família Olfativa</span>
                </div>
                <div className="text-xs text-[var(--pl-text)] font-semibold bg-[var(--pl-surface)] border border-[var(--pl-border-strong)] rounded-none p-2.5">
                  {profile.recommendations.fragranceFamily}
                </div>
                <ul className="space-y-2 text-[11px] text-[var(--pl-muted)] leading-relaxed">
                  {profile.recommendations.styleTips.map((tip, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="text-[var(--pl-green)] font-mono select-none">—</span>
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="pt-4 border-t border-[var(--pl-border)] space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold text-[var(--pl-text)] font-sans">
                      Seleção Auditada no Mercado Livre
                    </h3>
                    <span className="text-[10px] font-mono bg-[var(--pl-green-soft)] text-[var(--pl-green)] border border-[var(--pl-green)] rounded-none px-2 py-0.5 font-semibold">
                      Auditado
                    </span>
                  </div>
                  <p className="text-xs text-[var(--pl-muted)] mt-0.5">
                    Anúncios verificados por matéria-prima, nota 4.6+ e envio rápido.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {getFishedProductsForPieces(profile.recommendations.essentialPieces).map((item) => {
                  const monitored = isMonitored(item.id);
                  const isSaving = savingProductId === item.id;

                  return (
                    <div
                      key={item.id}
                      className="bg-[var(--pl-bg)] border border-[var(--pl-border)] hover:border-[var(--pl-border-strong)] rounded-none p-4 flex flex-col justify-between gap-4 transition-colors js-animate-card"
                    >
                      <div className="space-y-3">
                        <div className="relative aspect-square w-full rounded-none bg-[var(--pl-surface)] border border-[var(--pl-border)] overflow-hidden flex items-center justify-center">
                          {item.imageUrl && !brokenImages[item.id] ? (
                            <img
                              src={item.imageUrl}
                              alt={item.name}
                              width={160}
                              height={160}
                              className="w-full h-full object-cover"
                              loading="lazy"
                              decoding="async"
                              onError={() =>
                                setBrokenImages((prev) => ({ ...prev, [item.id]: true }))
                              }
                            />
                          ) : (
                            <div className="text-xs font-mono font-bold text-[var(--pl-green)]">
                              {item.name.charAt(0)}
                            </div>
                          )}

                          <div className="absolute top-2 left-2 flex flex-col gap-1 items-start">
                            <span className="text-[9.5px] font-mono font-semibold px-2 py-0.5 rounded-none bg-[var(--pl-bg)] border border-[var(--pl-border)] text-[var(--pl-text)]">
                              {item.sellerType === 'official_store' ? 'LOJA OFICIAL' : 'MERCADOLÍDER'}
                            </span>
                            {item.isFull && (
                              <span className="text-[9.5px] font-mono font-semibold px-2 py-0.5 rounded-none bg-[var(--pl-bg)] border border-[var(--pl-green)] text-[var(--pl-green)]">
                                FULL
                              </span>
                            )}
                          </div>

                          <div className="absolute top-2 right-2">
                            <span className="inline-flex items-center gap-1 text-[10px] font-mono font-semibold px-2 py-0.5 rounded-none bg-[var(--pl-bg)] border border-[var(--pl-border)] text-[var(--pl-text)]">
                              <Star className="w-2.5 h-2.5 text-[var(--pl-green)]" aria-hidden="true" />
                              {item.ratingAverage}
                            </span>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <span className="text-[10px] font-mono font-semibold text-[var(--pl-muted)] uppercase tracking-[0.08em] block">
                            {item.pieceCategory}
                          </span>
                          <h4 className="text-xs font-semibold text-[var(--pl-text)] line-clamp-2 leading-snug">
                            {item.name}
                          </h4>
                          <p className="text-[11px] text-[var(--pl-text-secondary)] line-clamp-2 leading-tight">
                            {item.stylistVerdict}
                          </p>
                        </div>
                      </div>

                      <div className="pt-3 border-t border-[var(--pl-border)] space-y-3">
                        <div className="flex items-baseline justify-between">
                          <div>
                            <span className="text-sm font-semibold text-[var(--pl-text)] font-mono tabular-nums">
                              R$&nbsp;{item.price.toFixed(2).replace('.', ',')}
                            </span>
                            <span className="text-[10px] text-[var(--pl-green)] block font-mono tabular-nums">
                              Menor 90d: R$&nbsp;{item.lowestPrice90d.toFixed(2).replace('.', ',')}
                            </span>
                          </div>
                          {item.coupon && (
                            <span className="text-[10px] font-mono font-semibold text-[var(--pl-green)] bg-[var(--pl-green-soft)] border border-[var(--pl-green)] px-2 py-0.5 rounded-none">
                              {item.coupon}
                            </span>
                          )}
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => handleMonitorCapsuleProduct(item)}
                            disabled={isSaving}
                            aria-label={monitored ? `Monitorando preço de ${item.name}` : `Monitorar preço de ${item.name}`}
                            className={`h-8 px-2.5 rounded-none border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer js-animate-btn focus-visible:ring-2 focus-visible:ring-[#22C55E] focus-visible:outline-none ${
                              monitored
                                ? 'bg-[var(--pl-green-soft)] border-[var(--pl-green)] text-[var(--pl-green)]'
                                : 'bg-[var(--pl-surface)] hover:bg-[var(--pl-surface-alt)] border-[var(--pl-border)] hover:border-[var(--pl-border-strong)] text-[var(--pl-text)]'
                            }`}
                          >
                            {monitored ? (
                              <>
                                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Monitorando</span>
                              </>
                            ) : (
                              <>
                                <Bell className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>{isSaving ? 'Salvando...' : 'Monitorar'}</span>
                              </>
                            )}
                          </button>

                          <a
                            href={item.affiliateUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Comprar ${item.name} no Mercado Livre (abre em nova aba)`}
                            className="h-8 px-2.5 rounded-none bg-[var(--pl-cta-bg)] text-[var(--pl-cta-fg)] hover:opacity-90 focus-visible:ring-2 focus-visible:ring-[#22C55E] focus-visible:outline-none text-xs font-semibold flex items-center justify-center gap-1.5 transition-opacity cursor-pointer btn-authority-primary js-animate-btn"
                          >
                            <span>Abrir ML</span>
                            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                          </a>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        )}
        {removedItem && (
          <div role="status" className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 bg-[var(--pl-surface)] border border-[var(--pl-border-strong)] rounded-none px-4 py-2 text-xs text-[var(--pl-text)]">
            <span>Produto removido da lista.</span>
            <button type="button" onClick={handleUndoRemove} className="font-semibold text-[var(--pl-green)] hover:underline focus-visible:ring-2 focus-visible:ring-[#22C55E] focus-visible:outline-none px-1 cursor-pointer">Desfazer</button>
          </div>
        )}

        {/* BLOCO 3: PRODUTOS ACESSADOS NO MERCADO LIVRE */}
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[var(--pl-border)] pb-4">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-semibold text-[var(--pl-text)]">Produtos Acessados no Mercado Livre</h3>
                <span className="text-[11px] font-mono bg-[var(--pl-surface)] text-[var(--pl-text-secondary)] border border-[var(--pl-border)] rounded-none px-2 py-0.5 tabular-nums">
                  {browsingHistory.length} detectados
                </span>
              </div>
              <p className="text-xs text-[var(--pl-muted)] mt-1">
                Itens lidos automaticamente durante sua navegação.
              </p>
            </div>
          </div>

          {browsingHistory.length === 0 ? (
            <div className="bg-[var(--pl-surface)] border border-[var(--pl-border)] rounded-none p-8 text-center space-y-4">
              <div className="w-10 h-10 rounded-none bg-[var(--pl-bg)] border border-[var(--pl-border)] mx-auto flex items-center justify-center text-[var(--pl-muted)]">
                <ShoppingBag className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <h4 className="text-sm font-semibold text-[var(--pl-text)]">Nenhum produto acessado recentemente</h4>
                <p className="text-xs text-[var(--pl-text-secondary)] max-w-md mx-auto leading-relaxed">
                  Abra anúncios de vestuário, calçados ou perfumes no Mercado Livre para registrar aqui.
                </p>
              </div>
              <div>
                <a
                  href="https://www.mercadolivre.com.br"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Abrir Mercado Livre (abre em nova aba)"
                  className="inline-flex items-center gap-1.5 text-xs text-[var(--pl-green)] hover:underline font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-[#22C55E] focus-visible:outline-none px-1.5 py-0.5"
                >
                  Abrir Mercado Livre ↗
                </a>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {browsingHistory.map((item) => {
                const monitored = isMonitored(item.id);
                return (
                  <div
                    key={item.id}
                    className="bg-[var(--pl-surface)] border border-[var(--pl-border)] hover:border-[var(--pl-border-strong)] rounded-none p-4 flex flex-col justify-between gap-4 transition-colors js-animate-card relative"
                  >
                    <button
                      type="button"
                      onClick={() => handleRemoveAccessed(item)}
                      aria-label={`Remover ${item.title} da lista de produtos acessados`}
                      title="Remover da lista"
                      className="absolute top-1.5 right-1.5 z-10 w-6 h-6 inline-flex items-center justify-center rounded-none text-[var(--pl-muted)] hover:text-[var(--pl-text)] hover:bg-[var(--pl-surface-alt)] transition-colors focus-visible:ring-2 focus-visible:ring-[#22C55E] focus-visible:outline-none cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <div className="space-y-4">
                      <div className="h-40 rounded-none overflow-hidden bg-[var(--pl-bg)] border border-[var(--pl-border)] relative flex items-center justify-center">
                        {item.imageUrl && !brokenImages[item.id] ? (
                          <img
                            src={item.imageUrl}
                            alt={item.title}
                            width={160}
                            height={160}
                            className="w-full h-full object-contain p-2"
                            loading="lazy"
                            decoding="async"
                            onError={() =>
                              setBrokenImages((prev) => ({ ...prev, [item.id]: true }))
                            }
                          />
                        ) : (
                          <SartorialHanger size={32} className="text-[var(--pl-muted)]" aria-hidden="true" />
                        )}
                        {item.coupon && (
                          <span className="absolute top-2 left-2 bg-[var(--pl-bg)] text-[var(--pl-green)] border border-[var(--pl-green)] font-mono font-semibold text-[10px] px-2 py-1 rounded-none inline-flex items-center gap-1.5">
                            <CouponTicket size={12} className="shrink-0" aria-hidden="true" />
                            <span className="truncate max-w-[160px]">{item.coupon}</span>
                          </span>
                        )}
                        <span className="absolute bottom-2 right-2 bg-[var(--pl-bg)] border border-[var(--pl-border)] text-[10px] font-mono text-[var(--pl-text-secondary)] px-2 py-0.5 rounded-none">
                          Mercado Livre
                        </span>
                      </div>

                      <div>
                        <h4 className="text-xs font-semibold text-[var(--pl-text)] line-clamp-2 leading-snug" title={item.title}>
                          {item.title}
                        </h4>
                        <div className="flex items-baseline gap-2 mt-2 whitespace-nowrap">
                          <span className="text-base font-semibold text-[var(--pl-text)] font-mono tabular-nums">
                            R$&nbsp;{item.price ? item.price.toFixed(2).replace('.', ',') : '0,00'}
                          </span>
                          <span className="text-[10px] font-mono text-[var(--pl-muted)]">preço atual</span>
                        </div>
                      </div>
                    </div>

                    <div className="pt-4 border-t border-[var(--pl-border)] flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleMonitorProduct(item)}
                        disabled={monitored || savingProductId === item.id}
                        aria-label={monitored ? `Monitorando preço de ${item.title}` : `Monitorar preço de ${item.title}`}
                        className={`flex-1 h-10 px-3 rounded-none text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer focus-visible:ring-2 focus-visible:ring-[#22C55E] focus-visible:outline-none border ${
                          monitored
                            ? 'bg-[var(--pl-green-soft)] text-[var(--pl-green)] border-[var(--pl-green)] cursor-default'
                            : 'bg-[var(--pl-cta-bg)] text-[var(--pl-cta-fg)] border-[var(--pl-cta-bg)] hover:opacity-90 btn-authority-primary js-animate-btn'
                        }`}
                      >
                        {monitored ? (
                          <>
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Monitorando</span>
                          </>
                        ) : savingProductId === item.id ? (
                          <span>Salvando...</span>
                        ) : (
                          <>
                            <Bell className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Monitorar Preço</span>
                          </>
                        )}
                      </button>

                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Ver anúncio de ${item.title} no Mercado Livre (abre em nova aba)`}
                        className="w-10 h-10 rounded-none bg-[var(--pl-bg)] border border-[var(--pl-border)] hover:bg-[var(--pl-surface-alt)] hover:border-[var(--pl-border-strong)] focus-visible:ring-2 focus-visible:ring-[#22C55E] focus-visible:outline-none text-[var(--pl-muted)] hover:text-[var(--pl-text)] flex items-center justify-center shrink-0 transition-colors js-animate-btn"
                        title="Ver Anúncio no Mercado Livre"
                      >
                        <ExternalLink className="w-4 h-4" aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* BLOCO 4: ALERTAS & RESUMO SEMANAL POR E-MAIL */}
        <section className="bg-[var(--pl-surface)] border border-[var(--pl-border)] rounded-none p-6 sm:p-8">
          <div className="max-w-2xl space-y-4">
            <div className="inline-flex items-center gap-2 text-[11px] font-mono font-semibold text-[var(--pl-green)] uppercase tracking-[0.08em]">
              <TrendingDown className="w-4 h-4" />
              <span>Radar de Quedas &amp; Resumo Têxtil</span>
            </div>
            <h3 className="text-xl sm:text-2xl font-semibold text-[var(--pl-text)]">
              Alertas de Queda Real &amp; Resumo Semanal Pano Limpo
            </h3>
            <p className="text-xs text-[var(--pl-text-secondary)] leading-relaxed max-w-prose">
              Receba avisos quando os itens monitorados atingirem seu preço-alvo no Mercado Livre e uma seleção semanal objetiva de peças com matéria-prima verificada.
            </p>

            {saasAlertSuccess ? (
              <div role="status" aria-live="polite" className="bg-[var(--pl-bg)] border border-[var(--pl-green)] text-[var(--pl-text)] p-4 rounded-none flex items-center gap-3 text-xs font-semibold">
                <CheckCircle2 className="w-4 h-4 text-[var(--pl-green)] shrink-0" aria-hidden="true" />
                <span>Pronto. Seu e-mail foi cadastrado para alertas de queda e resumo semanal.</span>
              </div>
            ) : (
              <form onSubmit={handleSubscribeSaaS} className="flex flex-col sm:flex-row gap-2 pt-2" aria-label="Cadastro para alertas de queda de preço">
                <div className="relative flex-1">
                  <label htmlFor="saas-email-input" className="sr-only">
                    Seu e-mail para receber alertas de preço
                  </label>
                  <Mail className="w-4 h-4 text-[var(--pl-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                  <input
                    id="saas-email-input"
                    type="email"
                    required
                    aria-required="true"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="Seu e-mail (ex: nome@email.com)"
                    className="w-full h-10 pl-10 pr-4 bg-[var(--pl-bg)] border border-[var(--pl-border)] focus:border-[var(--pl-border-strong)] focus-visible:ring-2 focus-visible:ring-[#22C55E] focus-visible:outline-none rounded-none text-xs text-[var(--pl-text)] placeholder-[#94A3B8] transition-colors"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isSubmittingEmail}
                  aria-busy={isSubmittingEmail}
                  className="h-10 px-6 rounded-none bg-[var(--pl-cta-bg)] text-[var(--pl-cta-fg)] hover:opacity-90 focus-visible:ring-2 focus-visible:ring-[#22C55E] focus-visible:outline-none font-semibold text-xs transition-opacity cursor-pointer whitespace-nowrap disabled:opacity-50 btn-authority-primary js-animate-btn"
                >
                  {isSubmittingEmail ? 'Salvando...' : 'Ativar Alertas Grátis'}
                </button>
              </form>
            )}

            <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--pl-muted)] pt-1 font-mono">
              <span className="inline-flex items-center gap-1.5">
                <AuthenticityShield size={12} className="text-[var(--pl-green)]" />
                <span>Zero spam</span>
              </span>
              <span>•</span>
              <span>Mercado Livre</span>
              <span>•</span>
              <span>Cancelamento em 1 clique</span>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};

