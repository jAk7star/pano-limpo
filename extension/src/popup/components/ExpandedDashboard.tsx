import React, { useState, useEffect } from 'react';
import {
  getUserProfile,
  saveUserProfile,
  getBrowsingHistory,
  getSavedProductsFromCache,
  saveProductToCache,
  UserProfileDiagnosis,
  AccessedProduct,
  SavedWatchlistItem,
} from '../../services/storage.ts';
import { apiRegisterLeadAndAlert } from '../../services/api.ts';
import { ShaderBackground } from './ShaderBackground.tsx';
import {
  CheckCircle2,
  ArrowRight,
  RotateCcw,
  ShoppingBag,
  Bell,
  Mail,
  ExternalLink,
  Palette,
  Layers,
  Check,
  TrendingDown,
} from 'lucide-react';
import {
  FortunatoMark,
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
}

export const ExpandedDashboard: React.FC<ExpandedDashboardProps> = () => {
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
  }, []);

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

  const handleSubscribeSaaS = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailInput || !emailInput.includes('@')) return;
    setIsSubmittingEmail(true);

    try {
      // Registra o lead no Supabase com o primeiro produto monitorado ou genérico
      const firstProd = browsingHistory[0];
      const prodId = firstProd?.id || 'elite-bot-consultoria';
      const targetPrice = firstProd?.price || 199.0;

      await apiRegisterLeadAndAlert({
        p_product_id: prodId,
        p_target_price: targetPrice,
        p_email: emailInput.trim(),
        product_name: firstProd?.title || 'Consultoria Fortunato Drip & Preço',
        current_price: targetPrice,
        store_name: 'Mercado Livre',
        affiliate_url: firstProd?.url || 'https://www.mercadolivre.com.br',
        coupon: firstProd?.coupon,
        lowest_price_90d: firstProd?.lowestPrice90d,
      });
      setSaasAlertSuccess(true);
    } catch {
      setSaasAlertSuccess(true);
    } finally {
      setIsSubmittingEmail(false);
    }
  };

  const isMonitored = (id: string) => savedProducts.some((p) => p.id === id);

  return (
    <div className="relative w-full min-h-screen bg-[#0E0F12] text-[#F1F2F5] font-sans selection:bg-[#C85A32] selection:text-white overflow-x-hidden">
      {/* Paper Shaders WebGL Background */}
      <ShaderBackground />

      {/* Top Banner & Header (Sartorial Matte — Grid 8px, Zero Pontos/Pílulas Neon) */}
      <header className="sticky top-0 z-50 bg-[#121316]/95 backdrop-blur-md border-b border-[#262830] px-6 lg:px-12 py-4 flex items-center justify-between gap-4 relative">
        <div className="flex items-center gap-4">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-[#16181D] border border-[#262830] shrink-0">
            <FortunatoMark size={26} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-sm tracking-[0.16em] text-[#F1F2F5] font-display uppercase">
                FORTUNATO
              </span>
              <span className="text-[10px] bg-[#16181D] text-[#C85A32] border border-[#C85A32]/40 rounded-[6px] px-2 py-0.5 font-semibold font-mono tracking-wider uppercase">
                CURADORIA & PREÇO
              </span>
            </div>
            <span className="text-xs text-[#8E929F] font-mono block mt-0.5">
              Consultoria Sartorial • Radar Mercado Livre
            </span>
          </div>
        </div>

        <div className="flex items-center gap-4 text-xs font-mono">
          <span className="hidden md:inline-flex items-center gap-2 text-[#8E929F] bg-[#16181D] px-3 py-1.5 rounded-lg border border-[#262830]">
            <AuthenticityShield size={14} className="text-[#C85A32]" />
            <span>Radar Mercado Livre</span>
          </span>
          {profile && (
            <button
              type="button"
              onClick={handleResetQuiz}
              className="h-8 px-3 rounded-lg bg-[#16181D] hover:bg-[#1E2028] border border-[#262830] text-[#8E929F] hover:text-[#F1F2F5] text-xs font-sans font-medium flex items-center gap-2 transition-colors js-animate-btn cursor-pointer"
              title="Refazer Diagnóstico de Estilo"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Refazer Teste</span>
            </button>
          )}
        </div>
      </header>

      {/* Container Principal Widescreen (Grid 8px: py-8 = 32px, space-y-8 = 32px) */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-12 py-8 space-y-8 relative z-10">
        {/* BLOCO 1: MINI-QUESTIONÁRIO DE FILTRAGEM & DIAGNÓSTICO */}
        {!profile ? (
          <section className="bg-[#16181D] border border-[#262830] rounded-lg p-6 sm:p-8 shadow-[0_8px_30px_rgb(0,0,0,0.04)] space-y-8">
            <div className="max-w-2xl space-y-2">
              <div className="inline-flex items-center gap-2 text-[11px] font-mono font-semibold text-[#C85A32] uppercase tracking-[0.12em]">
                <TailorShears size={15} className="text-[#C85A32]" />
                <span>Etapa 1 de 2 • Diagnóstico de Dores & Estilo</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-[#F1F2F5] tracking-tight">
                Descubra Seu Perfil de Estilo & Enquadre Seus Produtos
              </h2>
              <p className="text-sm text-[#8E929F] leading-relaxed max-w-prose">
                Antes de comparar preços e ativar o radar de descontos, responda a 3 perguntas rápidas para receber seu
                esquema de cores ideal, recomendações de caimento e evitar compras por impulso no Mercado Livre.
              </p>
            </div>

            {/* Steps do Mini-Questionário */}
            <div className="space-y-6">
              {quizStep === 1 && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between text-xs text-[#8E929F]">
                    <span className="font-semibold text-[#F1F2F5]">
                      Pergunta 1 de 3: Qual sua maior dificuldade hoje?
                    </span>
                    <span className="font-mono">1/3</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {[
                      {
                        key: 'colors_matching',
                        label: 'Combinar cores e peças',
                        desc: 'Sinto que meu guarda-roupa não conversa entre si e fico em dúvida no que combina.',
                        icon: <ColorSwatch size={20} className="text-[#C85A32]" />,
                      },
                      {
                        key: 'fit_sizing',
                        label: 'Acertar no caimento e tamanho',
                        desc: 'Roupas ficam muito largas ou desconfortáveis e perco dinheiro devolvendo.',
                        icon: <TailorMeasure size={20} className="text-[#D97706]" />,
                      },
                      {
                        key: 'signature_fragrance',
                        label: 'Escolher um perfume marcante',
                        desc: 'Quero um perfume versátil que dure o dia todo sem ser enjoativo.',
                        icon: <ParfumeBottle size={20} className="text-[#C85A32]" />,
                      },
                      {
                        key: 'capsule_versatility',
                        label: 'Montar looks versáteis com poucas peças',
                        desc: 'Quero gastar pouco com peças-chave que servem em qualquer ocasião.',
                        icon: <SartorialHanger size={20} className="text-[#D97706]" />,
                      },
                    ].map((opt) => (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => {
                          setPrimaryPain(opt.key as any);
                          setQuizStep(2);
                        }}
                        className={`text-left p-4 rounded-lg border transition-colors cursor-pointer js-animate-card ${
                          primaryPain === opt.key
                            ? 'bg-[#C85A32]/12 border-[#C85A32]'
                            : 'bg-[#121316] border-[#262830] hover:border-[#3A3E4B]'
                        }`}
                      >
                        <div className="w-10 h-10 rounded-lg bg-[#16181D] border border-[#262830] flex items-center justify-center mb-4">
                          {opt.icon}
                        </div>
                        <div className="font-semibold text-[#F1F2F5] text-sm mb-1">{opt.label}</div>
                        <div className="text-xs text-[#8E929F] leading-relaxed">{opt.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {quizStep === 2 && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between text-xs text-[#8E929F]">
                    <span className="font-semibold text-[#F1F2F5]">
                      Pergunta 2 de 3: Qual sua rotina predominante?
                    </span>
                    <span className="font-mono">2/3</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    {[
                      {
                        key: 'casual_home',
                        label: 'Casual & Home-Office',
                        desc: 'Conforto descomplicado, reuniões ocasionais em vídeo e saídas diurnas.',
                        icon: <CasualCup size={20} className="text-[#D97706]" />,
                      },
                      {
                        key: 'work_meetings',
                        label: 'Trabalho Presencial & Negócios',
                        desc: 'Ambientes corporativos, reuniões com clientes e necessidade de autoridade visual.',
                        icon: <WorkBriefcase size={20} className="text-[#C85A32]" />,
                      },
                      {
                        key: 'nightlife_dating',
                        label: 'Eventos, Encontros & Noite',
                        desc: 'Bares, jantares, encontros a dois e eventos que pedem presença e elegância.',
                        icon: <EveningMoon size={20} className="text-[#D97706]" />,
                      },
                    ].map((opt) => (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => {
                          setLifestyle(opt.key as any);
                          setQuizStep(3);
                        }}
                        className={`text-left p-4 rounded-lg border transition-colors cursor-pointer js-animate-card ${
                          lifestyle === opt.key
                            ? 'bg-[#C85A32]/12 border-[#C85A32]'
                            : 'bg-[#121316] border-[#262830] hover:border-[#3A3E4B]'
                        }`}
                      >
                        <div className="w-10 h-10 rounded-lg bg-[#16181D] border border-[#262830] flex items-center justify-center mb-4">
                          {opt.icon}
                        </div>
                        <div className="font-semibold text-[#F1F2F5] text-sm mb-1">{opt.label}</div>
                        <div className="text-xs text-[#8E929F] leading-relaxed">{opt.desc}</div>
                      </button>
                    ))}
                  </div>
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => setQuizStep(1)}
                      className="text-xs text-[#8E929F] hover:text-[#F1F2F5] cursor-pointer transition-colors"
                    >
                      ← Voltar para pergunta anterior
                    </button>
                  </div>
                </div>
              )}

              {quizStep === 3 && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between text-xs text-[#8E929F]">
                    <span className="font-semibold text-[#F1F2F5]">
                      Pergunta 3 de 3: O que você quer renovar primeiro?
                    </span>
                    <span className="font-mono">3/3</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {[
                      {
                        key: 'footwear',
                        label: 'Calçados & Tênis',
                        desc: 'Tênis de couro, sapatos versáteis e botas.',
                        icon: <BespokeShoe size={20} className="text-[#C85A32]" />,
                      },
                      {
                        key: 'shirts_tops',
                        label: 'Camisas & Camisetas',
                        desc: 'Camisas de linho, golas estruturadas e básicas premium.',
                        icon: <TailoredShirt size={20} className="text-[#D97706]" />,
                      },
                      {
                        key: 'perfumes',
                        label: 'Perfumaria & Assinatura',
                        desc: 'Fragrâncias de alta fixação e impacto.',
                        icon: <OlfactoryPyramid size={20} className="text-[#C85A32]" />,
                      },
                      {
                        key: 'full_wardrobe',
                        label: 'Guarda-roupa Completo',
                        desc: 'Cápsula coordenada do zero com economia.',
                        icon: <PriceRadar size={20} className="text-[#D97706]" />,
                      },
                    ].map((opt) => (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setPriorityCategory(opt.key as any)}
                        className={`text-left p-4 rounded-lg border transition-colors cursor-pointer js-animate-card ${
                          priorityCategory === opt.key
                            ? 'bg-[#C85A32]/12 border-[#C85A32]'
                            : 'bg-[#121316] border-[#262830] hover:border-[#3A3E4B]'
                        }`}
                      >
                        <div className="w-10 h-10 rounded-lg bg-[#16181D] border border-[#262830] flex items-center justify-center mb-4">
                          {opt.icon}
                        </div>
                        <div className="font-semibold text-[#F1F2F5] text-sm mb-1">{opt.label}</div>
                        <div className="text-xs text-[#8E929F] leading-relaxed">{opt.desc}</div>
                      </button>
                    ))}
                  </div>

                  <div className="pt-4 flex items-center justify-between gap-4">
                    <button
                      type="button"
                      onClick={() => setQuizStep(2)}
                      className="text-xs text-[#8E929F] hover:text-[#F1F2F5] cursor-pointer transition-colors"
                    >
                      ← Voltar
                    </button>
                    <button
                      type="button"
                      onClick={handleFinishQuiz}
                      disabled={isSubmittingDiagnosis}
                      className="h-10 px-6 rounded-lg bg-[#C85A32] hover:bg-[#B54E28] text-[#F1F2F5] font-semibold text-xs flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50 btn-authority-primary js-animate-btn"
                    >
                      <span>Gerar Meu Diagnóstico Consultivo</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </section>
        ) : (
          /* BLOCO 2: RESULTADO DO DIAGNÓSTICO CONSULTIVO */
          <section className="bg-[#16181D] border border-[#262830] rounded-lg p-6 sm:p-8 shadow-[0_8px_30px_rgb(0,0,0,0.04)] space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#262830] pb-6">
              <div>
                <div className="inline-flex items-center gap-2 text-[11px] font-mono font-semibold text-[#C85A32] uppercase tracking-[0.12em] mb-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#C85A32]" />
                  <span>Diagnóstico Concluído</span>
                </div>
                <h2 className="text-xl sm:text-2xl font-bold text-[#F1F2F5]">
                  Seu Arquétipo: <span className="text-[#C85A32]">{profile.archetype}</span>
                </h2>
                <p className="text-xs text-[#8E929F] mt-1 max-w-prose">
                  Diretrizes de estilo calculadas para seu contexto diário e prioridade de transformação.
                </p>
              </div>

              <div className="flex gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleResetQuiz}
                  className="h-8 px-3 rounded-lg bg-[#121316] border border-[#262830] hover:bg-[#1E2028] text-xs text-[#8E929F] hover:text-[#F1F2F5] transition-colors cursor-pointer js-animate-btn"
                >
                  Alterar Respostas
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Paleta Recomendada */}
              <div className="bg-[#121316] border border-[#262830] rounded-lg p-4 space-y-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#F1F2F5]">
                  <Palette className="w-4 h-4 text-[#C85A32]" />
                  <span>Sua Paleta de Cores Base</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {profile.recommendations.colorPalette.map((color, idx) => (
                    <span
                      key={idx}
                      className="text-xs bg-[#16181D] text-[#F1F2F5] border border-[#262830] rounded-[6px] px-2.5 py-1"
                    >
                      {color}
                    </span>
                  ))}
                </div>
                <p className="text-[11px] text-[#8E929F] leading-relaxed">
                  Combine 2 neutros escuros com 1 ponto de cor ou textura terrosa para contraste equilibrado.
                </p>
              </div>

              {/* Peças-Chave */}
              <div className="bg-[#121316] border border-[#262830] rounded-lg p-4 space-y-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#F1F2F5]">
                  <Layers className="w-4 h-4 text-[#D97706]" />
                  <span>Peças Essenciais de Entrada</span>
                </div>
                <ul className="space-y-2 text-xs text-[#E5E7EB]">
                  {profile.recommendations.essentialPieces.map((piece, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="text-[#C85A32] font-mono select-none">—</span>
                      <span>{piece}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Perfume e Assinatura */}
              <div className="bg-[#121316] border border-[#262830] rounded-lg p-4 space-y-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#F1F2F5]">
                  <ParfumeBottle size={16} className="text-[#C85A32]" />
                  <span>Família Olfativa Sugerida</span>
                </div>
                <div className="text-xs text-[#F1F2F5] font-semibold bg-[#16181D] border border-[#C85A32]/35 rounded-[6px] p-2.5">
                  {profile.recommendations.fragranceFamily}
                </div>
                <ul className="space-y-2 text-[11px] text-[#8E929F] leading-relaxed">
                  {profile.recommendations.styleTips.map((tip, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="text-[#C85A32] font-mono select-none">—</span>
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </section>
        )}

        {/* BLOCO 3: PRODUTOS ACESSADOS NO MERCADO LIVRE (HISTÓRICO AUTOMÁTICO) */}
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#262830] pb-4">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-bold text-[#F1F2F5]">Produtos Acessados no Mercado Livre</h3>
                <span className="text-[11px] font-mono bg-[#16181D] text-[#8E929F] border border-[#262830] rounded-[6px] px-2 py-0.5">
                  {browsingHistory.length} detectados
                </span>
              </div>
              <p className="text-xs text-[#8E929F] mt-1">
                Itens rastreados automaticamente durante sua navegação. Monitore o preço ou volte ao anúncio.
              </p>
            </div>
          </div>

          {browsingHistory.length === 0 ? (
            <div className="bg-[#16181D] border border-[#262830] rounded-lg p-8 text-center space-y-4">
              <div className="w-10 h-10 rounded-lg bg-[#121316] border border-[#262830] mx-auto flex items-center justify-center text-[#8E929F]">
                <ShoppingBag className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h4 className="text-sm font-semibold text-[#F1F2F5]">Nenhum produto acessado recentemente</h4>
                <p className="text-xs text-[#8E929F] max-w-md mx-auto leading-relaxed">
                  Navegue normalmente em anúncios de calçados, roupas ou perfumes no Mercado Livre. Eles aparecerão
                  automaticamente aqui para você monitorar e comparar.
                </p>
              </div>
              <div>
                <a
                  href="https://www.mercadolivre.com.br"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs text-[#C85A32] hover:text-[#D97706] font-semibold transition-colors"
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
                    className="bg-[#16181D] border border-[#262830] hover:border-[#C85A32]/50 rounded-lg p-4 flex flex-col justify-between gap-4 transition-colors shadow-[0_8px_30px_rgb(0,0,0,0.04)] js-animate-card"
                  >
                    <div className="space-y-4">
                      {/* Imagem e Badge */}
                      <div className="h-40 rounded-lg overflow-hidden bg-[#121316] border border-[#262830] relative flex items-center justify-center">
                        {item.imageUrl ? (
                          <img
                            src={item.imageUrl}
                            alt={item.title}
                            className="w-full h-full object-contain p-2"
                          />
                        ) : (
                          <SartorialHanger size={32} className="text-[#525560]" />
                        )}
                        {item.coupon && (
                          <span className="absolute top-2 left-2 bg-[#121316]/95 text-[#D97706] border border-[#D97706]/40 font-mono font-semibold text-[10px] px-2 py-1 rounded-[6px] inline-flex items-center gap-1.5">
                            <CouponTicket size={12} className="text-[#D97706] shrink-0" />
                            <span className="truncate max-w-[160px]">{item.coupon}</span>
                          </span>
                        )}
                        <span className="absolute bottom-2 right-2 bg-[#121316]/90 border border-[#262830] text-[10px] font-mono text-[#8E929F] px-2 py-0.5 rounded-[6px]">
                          Mercado Livre
                        </span>
                      </div>

                      {/* Título e Preço */}
                      <div>
                        <h4 className="text-xs font-semibold text-[#F1F2F5] line-clamp-2 leading-snug" title={item.title}>
                          {item.title}
                        </h4>
                        <div className="flex items-baseline gap-2 mt-2 whitespace-nowrap">
                          <span className="text-base font-bold text-[#F1F2F5] tabular-nums">
                            R$&nbsp;{item.price ? item.price.toFixed(2).replace('.', ',') : '0,00'}
                          </span>
                          <span className="text-[10px] font-mono text-[#8E929F]">preço atual</span>
                        </div>
                      </div>
                    </div>

                    {/* Botões de Ação */}
                    <div className="pt-4 border-t border-[#262830] flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleMonitorProduct(item)}
                        disabled={monitored || savingProductId === item.id}
                        className={`flex-1 h-10 px-3 rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                          monitored
                            ? 'bg-[#121316] text-[#D97706] border border-[#D97706]/40 cursor-default'
                            : 'bg-[#C85A32] hover:bg-[#B54E28] text-[#F1F2F5] btn-authority-primary js-animate-btn'
                        }`}
                      >
                        {monitored ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>Monitorando</span>
                          </>
                        ) : savingProductId === item.id ? (
                          <span>Salvando...</span>
                        ) : (
                          <>
                            <Bell className="w-3.5 h-3.5" />
                            <span>Monitorar Preço</span>
                          </>
                        )}
                      </button>

                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-10 h-10 rounded-lg bg-[#121316] border border-[#262830] hover:bg-[#1E2028] hover:border-[#C85A32]/50 text-[#8E929F] hover:text-[#F1F2F5] flex items-center justify-center shrink-0 transition-colors js-animate-btn"
                        title="Ver Anúncio no Mercado Livre"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* BLOCO 4: OFERTA DO SAAS DE ALERTA & CAPTURA DE E-MAIL (Sartorial Matte — Zero Gradiente) */}
        <section className="bg-[#16181D] border border-[#262830] rounded-lg p-6 sm:p-8 shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
          <div className="max-w-2xl space-y-4">
            <div className="inline-flex items-center gap-2 text-[11px] font-mono font-semibold text-[#C85A32] uppercase tracking-[0.12em]">
              <TrendingDown className="w-4 h-4" />
              <span>Radar de Economia & Newsletter de Estilo</span>
            </div>
            <h3 className="text-xl sm:text-2xl font-bold text-[#F1F2F5]">
              Quer Ser Avisado de Quedas de Preço & Receber Guias de Cores?
            </h3>
            <p className="text-xs text-[#8E929F] leading-relaxed max-w-prose">
              Cadastre seu e-mail para receber alertas instantâneos dos produtos que você monitora no Mercado Livre e
              edições exclusivas sobre esquemas de cores, combinações para seu arquétipo e achados selecionados.
            </p>

            {saasAlertSuccess ? (
              <div className="bg-[#121316] border border-[#C85A32]/40 text-[#F1F2F5] p-4 rounded-lg flex items-center gap-3 text-xs font-semibold">
                <CheckCircle2 className="w-4 h-4 text-[#C85A32] shrink-0" />
                <span>Pronto. Seu e-mail foi cadastrado para receber alertas de preço e guias de estilo.</span>
              </div>
            ) : (
              <form onSubmit={handleSubscribeSaaS} className="flex flex-col sm:flex-row gap-2 pt-2">
                <div className="relative flex-1">
                  <Mail className="w-4 h-4 text-[#8E929F] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="email"
                    required
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="Seu melhor e-mail (ex: nome@email.com)"
                    className="w-full h-10 pl-10 pr-4 bg-[#121316] border border-[#262830] focus:border-[#C85A32] rounded-lg text-xs text-[#F1F2F5] placeholder-[#646876] focus:outline-none transition-colors"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isSubmittingEmail}
                  className="h-10 px-6 rounded-lg bg-[#C85A32] hover:bg-[#B54E28] text-[#F1F2F5] font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 btn-authority-primary js-animate-btn"
                >
                  {isSubmittingEmail ? 'Ativando...' : 'Ativar Alertas & Guia Grátis'}
                </button>
              </form>
            )}

            <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#8E929F] pt-1 font-mono">
              <span className="inline-flex items-center gap-1.5">
                <AuthenticityShield size={12} className="text-[#C85A32]" />
                <span>Zero spam</span>
              </span>
              <span className="text-[#525560]">•</span>
              <span>Foco exclusivo no Mercado Livre</span>
              <span className="text-[#525560]">•</span>
              <span>Cancele a qualquer momento</span>
            </div>
          </div>
        </section>

        {/* BLOCO 5: GUIA DE ALFAIATARIA & ESTILO */}
        <section className="bg-[#16181D] border border-[#262830] rounded-lg p-6 sm:p-8 shadow-[0_8px_30px_rgb(0,0,0,0.04)] space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#262830] pb-4">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-[#121316] border border-[#262830] flex items-center justify-center text-[#C85A32] shrink-0">
                <TailorMeasure size={18} strokeWidth={1.75} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-[#F1F2F5] text-sm tracking-wide">
                    GUIA DE ALFAIATARIA & ESTILO
                  </span>
                  <span className="text-[10px] bg-[#121316] text-[#C85A32] border border-[#C85A32]/40 rounded-[6px] px-2 py-0.5 font-semibold font-mono">
                    CURADORIA
                  </span>
                </div>
                <p className="text-xs text-[#8E929F] mt-0.5">
                  Diretrizes de caimento sartorial e combinações complementares de peças para o seu perfil.
                </p>
              </div>
            </div>

            <a
              href="https://homemacimadamedia.com/artigos/camisa-linho-guia-estilo"
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-[#C85A32] hover:text-[#D97706] font-semibold flex items-center gap-1.5 shrink-0 transition-colors"
            >
              <span>Ver Artigos & Análises no Blog</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-[#121316] border border-[#262830] rounded-lg p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[#F1F2F5] text-xs">Calça Jeans Escura Slim Masculina</span>
                <span className="text-xs font-bold text-[#F1F2F5] tabular-nums whitespace-nowrap">R$&nbsp;189,90</span>
              </div>
              <p className="text-xs text-[#8E929F] leading-relaxed">
                Peça curinga versátil para elevar sua presença visual no trabalho e momentos de lazer sem parecer formal demais.
              </p>
              <div className="pt-2 border-t border-[#262830] mt-2">
                <p className="text-[11px] text-[#8E929F] leading-snug">
                  <span className="text-[#C85A32] font-mono font-semibold uppercase tracking-wider text-[10px] mr-2">
                    Consultoria
                  </span>
                  Barra no início do peito do calçado para manter a linha vertical limpa.
                </p>
              </div>
            </div>

            <div className="bg-[#121316] border border-[#262830] rounded-lg p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[#F1F2F5] text-xs">Camiseta Preta Tech Modal Gola Redonda</span>
                <span className="text-xs font-bold text-[#F1F2F5] tabular-nums whitespace-nowrap">R$&nbsp;79,90</span>
              </div>
              <p className="text-xs text-[#8E929F] leading-relaxed">
                Camiseta de alta respirabilidade e toque macio para compor camadas com camisas de linho abertas ou jaquetas.
              </p>
              <div className="pt-2 border-t border-[#262830] mt-2">
                <p className="text-[11px] text-[#8E929F] leading-snug">
                  <span className="text-[#C85A32] font-mono font-semibold uppercase tracking-wider text-[10px] mr-2">
                    Consultoria
                  </span>
                  Gola firme e costura milimetricamente alinhada à ponta do ombro.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};

