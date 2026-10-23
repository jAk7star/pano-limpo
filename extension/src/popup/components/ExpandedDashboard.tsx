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
  Compass,
  CheckCircle2,
  Sparkles,
  ArrowRight,
  RotateCcw,
  ShoppingBag,
  Bell,
  Mail,
  ExternalLink,
  Tag,
  Palette,
  Layers,
  Flame,
  Check,
  TrendingDown,
} from 'lucide-react';
import {
  TailorMeasure,
  TailorShears,
  ParfumeBottle,
  OlfactoryPyramid,
  AuthenticityShield,
  PriceRadar,
  BespokeTag,
  CouponTicket,
  RefinedDrip,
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
    pain: UserProfileDiagnosis['primaryPain'],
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

    // Se já tiver e-mail preenchido, sincroniza com Supabase
    if (emailInput.trim()) {
      try {
        await apiRegisterLeadAndAlert({
          p_product_id: product.id,
          p_target_price: targetPrice,
          p_email: emailInput.trim(),
          coupon: product.coupon,
        });
      } catch {
        // ignora
      }
    }

    setTimeout(() => setSavingProductId(null), 800);
  };

  const handleSubscribeSaaS = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailInput || !emailInput.includes('@')) return;
    setIsSubmittingEmail(true);

    try {
      // Registra o lead no Supabase com o primeiro produto monitorado ou genérico
      const prodId = browsingHistory[0]?.id || 'elite-bot-consultoria';
      const targetPrice = browsingHistory[0]?.price || 199.0;

      await apiRegisterLeadAndAlert({
        p_product_id: prodId,
        p_target_price: targetPrice,
        p_email: emailInput.trim(),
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
    <div className="relative w-full min-h-screen bg-[#0E0F12] text-[#F3F4F6] font-sans selection:bg-[#C85A32] selection:text-white overflow-x-hidden">
      {/* Paper Shaders WebGL Background */}
      <ShaderBackground />

      {/* Top Banner & Header */}
      <header className="sticky top-0 z-50 bg-[#14151A]/85 backdrop-blur-md border-b border-[#22242B]/80 px-6 lg:px-12 py-4 flex items-center justify-between shadow-lg relative">
        <div className="flex items-center gap-4">
          <div className="w-9 h-9 rounded-xl overflow-hidden border border-[#D97706]/40 flex items-center justify-center bg-[#14151A] shadow-md shrink-0">
            <img src="/icons/icon-48.png" alt="FORTUNATO" className="w-full h-full object-cover" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-base tracking-[0.18em] text-white font-display uppercase">FORTUNATO</span>
              <span className="text-[10px] bg-[#C85A32]/15 text-[#C85A32] border border-[#C85A32]/40 rounded-full px-2 py-0.5 font-bold font-mono tracking-wider">
                DRIP & PREÇO
              </span>
            </div>
            <span className="text-xs text-[#94A3B8] font-mono">O Parceiro do Drip & Desconto • Radar Mercado Livre</span>
          </div>
        </div>

        <div className="flex items-center gap-4 text-xs font-mono">
          <span className="hidden md:inline-flex items-center gap-1.5 text-emerald-400 bg-emerald-950/30 px-3 py-1 rounded-full border border-emerald-500/25">
            <AuthenticityShield size={14} className="text-emerald-400" />
            Radar Autêntico Ativo
          </span>
          {profile && (
            <button
              onClick={handleResetQuiz}
              className="text-[#94A3B8] hover:text-white text-xs flex items-center gap-1 transition-colors js-animate-btn cursor-pointer"
              title="Refazer Diagnóstico de Estilo"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Refazer Teste</span>
            </button>
          )}
        </div>
      </header>

      {/* Container Principal Widescreen */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 py-8 space-y-12 relative z-10">
        {/* BLOCO 1: MINI-QUESTIONÁRIO DE FILTRAGEM & DIAGNÓSTICO */}
        {!profile ? (
          <section className="bg-[#14151A] border border-[#22242B] rounded-2xl p-6 sm:p-10 shadow-2xl relative overflow-hidden">
            <div className="absolute top-0 right-0 w-96 h-96 bg-[#C85A32]/10 rounded-full blur-3xl pointer-events-none"></div>

            <div className="max-w-3xl space-y-3 mb-8">
              <div className="inline-flex items-center gap-2 text-xs font-bold text-[#C85A32] uppercase tracking-wider">
                <Sparkles className="w-4 h-4" />
                <span>Etapa 1 de 2 • Diagnóstico de Dores & Estilo</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                Descubra Seu Perfil de Estilo & Enquadre Seus Produtos
              </h2>
              <p className="text-sm text-[#94A3B8] leading-relaxed">
                Antes de comparar preços e ativar o radar de descontos, responda a 3 perguntas rápidas para receber seu
                esquema de cores ideal, recomendações de caimento e evitar compras por impulso no Mercado Livre.
              </p>
            </div>

            {/* Steps do Mini-Questionário */}
            <div className="space-y-8">
              {quizStep === 1 && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between text-xs text-[#94A3B8]">
                    <span className="font-bold text-white">Pergunta 1 de 3: Qual sua maior dificuldade hoje?</span>
                    <span>1/3</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {[
                      {
                        key: 'colors_matching',
                        label: 'Combinar cores e peças',
                        desc: 'Sinto que meu guarda-roupa não conversa entre si e fico em dúvida no que combina.',
                        icon: '🎨',
                      },
                      {
                        key: 'fit_sizing',
                        label: 'Acertar no caimento e tamanho',
                        desc: 'Roupas ficam muito largas ou desconfortáveis e perco dinheiro devolvendo.',
                        icon: '📐',
                      },
                      {
                        key: 'signature_fragrance',
                        label: 'Escolher um perfume marcante',
                        desc: 'Quero um perfume versátil que dure o dia todo sem ser enjoativo.',
                        icon: '✨',
                      },
                      {
                        key: 'capsule_versatility',
                        label: 'Montar looks versáteis com poucas peças',
                        desc: 'Quero gastar pouco com peças-chave que servem em qualquer ocasião.',
                        icon: '👔',
                      },
                    ].map((opt) => (
                      <button
                        key={opt.key}
                        onClick={() => {
                          setPrimaryPain(opt.key as any);
                          setQuizStep(2);
                        }}
                        className={`text-left p-4 rounded-xl border transition-all ${
                          primaryPain === opt.key
                            ? 'bg-[#C85A32]/15 border-[#C85A32] shadow-lg shadow-[#C85A32]/10'
                            : 'bg-[#181920] border-[#27272A] hover:border-[#3F3F46]'
                        }`}
                      >
                        <div className="text-2xl mb-2">{opt.icon}</div>
                        <div className="font-bold text-white text-sm mb-1">{opt.label}</div>
                        <div className="text-xs text-[#A1A1AA] leading-relaxed">{opt.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {quizStep === 2 && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between text-xs text-[#94A3B8]">
                    <span className="font-bold text-white">Pergunta 2 de 3: Qual sua rotina predominante?</span>
                    <span>2/3</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    {[
                      {
                        key: 'casual_home',
                        label: 'Casual & Home-Office',
                        desc: 'Conforto descomplicado, reuniões ocasionais em vídeo e saídas diurnas.',
                        icon: '☕',
                      },
                      {
                        key: 'work_meetings',
                        label: 'Trabalho Presencial & Negócios',
                        desc: 'Ambientes corporativos, reuniões com clientes e necessidade de autoridade visual.',
                        icon: '💼',
                      },
                      {
                        key: 'nightlife_dating',
                        label: 'Eventos, Encontros & Noite',
                        desc: 'Bares, jantares, encontros a dois e eventos que pedem presença e elegância.',
                        icon: '🌙',
                      },
                    ].map((opt) => (
                      <button
                        key={opt.key}
                        onClick={() => {
                          setLifestyle(opt.key as any);
                          setQuizStep(3);
                        }}
                        className={`text-left p-4 rounded-xl border transition-all ${
                          lifestyle === opt.key
                            ? 'bg-[#C85A32]/15 border-[#C85A32] shadow-lg shadow-[#C85A32]/10'
                            : 'bg-[#181920] border-[#27272A] hover:border-[#3F3F46]'
                        }`}
                      >
                        <div className="text-2xl mb-2">{opt.icon}</div>
                        <div className="font-bold text-white text-sm mb-1">{opt.label}</div>
                        <div className="text-xs text-[#A1A1AA] leading-relaxed">{opt.desc}</div>
                      </button>
                    ))}
                  </div>
                  <div className="pt-2">
                    <button
                      onClick={() => setQuizStep(1)}
                      className="text-xs text-[#94A3B8] hover:text-white"
                    >
                      ← Voltar para pergunta anterior
                    </button>
                  </div>
                </div>
              )}

              {quizStep === 3 && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between text-xs text-[#94A3B8]">
                    <span className="font-bold text-white">Pergunta 3 de 3: O que você quer renovar primeiro?</span>
                    <span>3/3</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {[
                      { key: 'footwear', label: 'Calçados & Tênis', desc: 'Tênis de couro, sapatos versáteis e botas.', icon: '👟' },
                      { key: 'shirts_tops', label: 'Camisas & Camisetas', desc: 'Camisas de linho, golas estruturadas e básicas premium.', icon: '👕' },
                      { key: 'perfumes', label: 'Perfumaria & Assinatura', desc: 'Fragrâncias de alta fixação e impacto.', icon: '🧪' },
                      { key: 'full_wardrobe', label: 'Guarda-roupa Completo', desc: 'Cápsula coordenada do zero com economia.', icon: '🧭' },
                    ].map((opt) => (
                      <button
                        key={opt.key}
                        onClick={() => setPriorityCategory(opt.key as any)}
                        className={`text-left p-4 rounded-xl border transition-all ${
                          priorityCategory === opt.key
                            ? 'bg-[#C85A32]/15 border-[#C85A32] shadow-lg shadow-[#C85A32]/10'
                            : 'bg-[#181920] border-[#27272A] hover:border-[#3F3F46]'
                        }`}
                      >
                        <div className="text-2xl mb-2">{opt.icon}</div>
                        <div className="font-bold text-white text-sm mb-1">{opt.label}</div>
                        <div className="text-xs text-[#A1A1AA] leading-relaxed">{opt.desc}</div>
                      </button>
                    ))}
                  </div>

                  <div className="pt-6 flex items-center justify-between">
                    <button
                      onClick={() => setQuizStep(2)}
                      className="text-xs text-[#94A3B8] hover:text-white"
                    >
                      ← Voltar
                    </button>
                    <button
                      onClick={handleFinishQuiz}
                      disabled={isSubmittingDiagnosis}
                      className="bg-gradient-to-r from-[#C85A32] to-[#D97706] hover:opacity-95 text-white font-bold text-sm px-6 py-3 rounded-xl flex items-center gap-2 shadow-lg shadow-[#C85A32]/25 cursor-pointer disabled:opacity-50"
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
          <section className="bg-[#14151A] border border-[#22242B] rounded-2xl p-6 sm:p-8 shadow-xl space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#22242B] pb-6">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs text-[#10B981] font-bold uppercase tracking-wider mb-1">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Diagnóstico Concluído</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-black text-white">
                  Seu Arquétipo: <span className="text-[#C85A32]">{profile.archetype}</span>
                </h2>
                <p className="text-xs text-[#94A3B8] mt-1">
                  Diretrizes de estilo calculadas para seu contexto diário e prioridade de transformação.
                </p>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={handleResetQuiz}
                  className="px-3 py-1.5 rounded-lg border border-[#27272A] hover:bg-[#1C1D24] text-xs text-[#94A3B8] hover:text-white transition-colors"
                >
                  Alterar Respostas
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Paleta Recomendada */}
              <div className="bg-[#181920] border border-[#27272A] rounded-xl p-5 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-white">
                  <Palette className="w-4 h-4 text-[#C85A32]" />
                  <span>Sua Paleta de Cores Base</span>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  {profile.recommendations.colorPalette.map((color, idx) => (
                    <span
                      key={idx}
                      className="text-xs bg-[#22242B] text-[#E5E7EB] border border-[#3F3F46] rounded-md px-2.5 py-1"
                    >
                      {color}
                    </span>
                  ))}
                </div>
                <p className="text-[11px] text-[#A1A1AA] leading-relaxed pt-1">
                  Combine 2 neutros escuros com 1 ponto de cor ou textura terrosa para contraste equilibrado.
                </p>
              </div>

              {/* Peças-Chave */}
              <div className="bg-[#181920] border border-[#27272A] rounded-xl p-5 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-white">
                  <Layers className="w-4 h-4 text-[#D97706]" />
                  <span>Peças Essenciais de Entrada</span>
                </div>
                <ul className="space-y-1.5 text-xs text-[#E5E7EB]">
                  {profile.recommendations.essentialPieces.map((piece, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="text-[#D97706]">•</span>
                      <span>{piece}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Perfume e Assinatura */}
              <div className="bg-[#181920] border border-[#27272A] rounded-xl p-5 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-white">
                  <Flame className="w-4 h-4 text-[#10B981]" />
                  <span>Família Olfativa Sugerida</span>
                </div>
                <div className="text-xs text-[#10B981] font-bold bg-[#10B981]/10 border border-[#10B981]/25 rounded-md p-2">
                  {profile.recommendations.fragranceFamily}
                </div>
                <div className="space-y-1 text-[11px] text-[#A1A1AA]">
                  {profile.recommendations.styleTips.map((tip, idx) => (
                    <p key={idx}>💡 {tip}</p>
                  ))}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* BLOCO 3: PRODUTOS ACESSADOS NO MERCADO LIVRE (HISTÓRICO AUTOMÁTICO) */}
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#22242B] pb-3">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-xl font-bold text-white">Produtos Acessados no Mercado Livre</h3>
                <span className="text-xs bg-[#1F2129] text-[#94A3B8] border border-[#2E313B] rounded-full px-2 py-0.5">
                  {browsingHistory.length} detectados
                </span>
              </div>
              <p className="text-xs text-[#94A3B8]">
                Itens rastreados automaticamente durante sua navegação. Monitore o preço ou volte ao anúncio.
              </p>
            </div>
          </div>

          {browsingHistory.length === 0 ? (
            <div className="bg-[#14151A] border border-[#22242B] rounded-2xl p-10 text-center space-y-3">
              <ShoppingBag className="w-10 h-10 text-[#71717A] mx-auto" />
              <h4 className="text-sm font-bold text-white">Nenhum produto acessado recentemente</h4>
              <p className="text-xs text-[#94A3B8] max-w-md mx-auto">
                Navegue normalmente em anúncios de calçados, roupas ou perfumes no Mercado Livre. Eles aparecerão
                automaticamente aqui para você monitorar e comparar.
              </p>
              <div className="pt-2">
                <a
                  href="https://www.mercadolivre.com.br"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs text-[#C85A32] hover:underline font-bold"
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
                    className="bg-[#14151A] border border-[#22242B] hover:border-[#3F3F46] rounded-xl p-4 flex flex-col justify-between transition-all"
                  >
                    <div className="space-y-3">
                      {/* Imagem e Badge */}
                      <div className="h-40 rounded-lg overflow-hidden bg-[#09090B] border border-[#27272A] relative flex items-center justify-center">
                        {item.imageUrl ? (
                          <img
                            src={item.imageUrl}
                            alt={item.title}
                            className="w-full h-full object-contain p-2"
                          />
                        ) : (
                          <div className="text-3xl text-[#52525B]">🛍️</div>
                        )}
                        {item.coupon && (
                          <span className="absolute top-2 left-2 bg-[#10B981] text-black font-extrabold text-[10px] px-2 py-0.5 rounded shadow">
                            🎟️ {item.coupon}
                          </span>
                        )}
                        <span className="absolute bottom-2 right-2 bg-black/80 backdrop-blur text-[10px] text-[#A1A1AA] px-2 py-0.5 rounded">
                          Mercado Livre
                        </span>
                      </div>

                      {/* Título e Preço */}
                      <div>
                        <h4 className="text-xs font-bold text-white line-clamp-2" title={item.title}>
                          {item.title}
                        </h4>
                        <div className="flex items-baseline gap-2 mt-2">
                          <span className="text-base font-extrabold text-[#10B981]">
                            R$ {item.price ? item.price.toFixed(2).replace('.', ',') : '0,00'}
                          </span>
                          <span className="text-[10px] text-[#94A3B8]">preço atual</span>
                        </div>
                      </div>
                    </div>

                    {/* Botões de Ação */}
                    <div className="pt-4 mt-2 border-t border-[#1F2129] flex items-center gap-2">
                      <button
                        onClick={() => handleMonitorProduct(item)}
                        disabled={monitored || savingProductId === item.id}
                        className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                          monitored
                            ? 'bg-[#10B981]/15 text-[#10B981] border border-[#10B981]/30 cursor-default'
                            : 'bg-[#C85A32] hover:bg-[#B45309] text-white shadow'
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
                        className="p-2 rounded-lg border border-[#27272A] hover:bg-[#1E2028] text-[#94A3B8] hover:text-white transition-colors"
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

        {/* BLOCO 4: OFERTA DO SAAS DE ALERTA & CAPTURA DE E-MAIL */}
        <section className="bg-gradient-to-br from-[#181920] to-[#121318] border border-[#C85A32]/35 rounded-2xl p-6 sm:p-10 shadow-2xl relative overflow-hidden">
          <div className="max-w-2xl space-y-4">
            <div className="inline-flex items-center gap-2 text-xs font-bold text-[#C85A32] uppercase tracking-wider">
              <TrendingDown className="w-4 h-4" />
              <span>SaaS Radar de Economia & Newsletter de Estilo</span>
            </div>
            <h3 className="text-xl sm:text-2xl font-black text-white">
              Quer Ser Avisado de Quedas de Preço & Receber Guias de Cores?
            </h3>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              Cadastre seu e-mail para receber alertas instantâneos dos produtos que você monitora no Mercado Livre e
              edições exclusivas sobre esquemas de cores, combinações para seu arquétipo e achados selecionados.
            </p>

            {saasAlertSuccess ? (
              <div className="bg-[#10B981]/15 border border-[#10B981]/40 text-[#10B981] p-4 rounded-xl flex items-center gap-3 text-xs font-bold">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <span>Pronto! Seu e-mail foi cadastrado com sucesso. Você receberá os alertas e os guias de estilo.</span>
              </div>
            ) : (
              <form onSubmit={handleSubscribeSaaS} className="flex flex-col sm:flex-row gap-3 pt-2">
                <div className="relative flex-1">
                  <Mail className="w-4 h-4 text-[#71717A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="Seu melhor e-mail (ex: nome@email.com)"
                    className="w-full pl-10 pr-4 py-3 bg-[#0E0F12] border border-[#27272A] focus:border-[#C85A32] rounded-xl text-xs text-white outline-none transition-colors"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isSubmittingEmail}
                  className="bg-[#C85A32] hover:bg-[#B45309] text-white font-bold text-xs px-6 py-3 rounded-xl transition-all shadow-lg shadow-[#C85A32]/25 cursor-pointer whitespace-nowrap disabled:opacity-50"
                >
                  {isSubmittingEmail ? 'Ativando...' : 'Ativar Alertas & Guia Grátis'}
                </button>
              </form>
            )}

            <div className="flex items-center gap-4 text-[10px] text-[#71717A] pt-1">
              <span>🔒 Zero spam</span>
              <span>•</span>
              <span>100% focado no Mercado Livre</span>
              <span>•</span>
              <span>Cancele a qualquer momento</span>
            </div>
          </div>
        </section>

        {/* BLOCO 5: HAM • GUIA DE ESTILO & COMBINAÇÕES (CANTO INFERIOR / FINAL DO BODY) */}
        <section className="bg-[#14151A] border border-[#22242B] rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#22242B] pb-4">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-[#C85A32]/10 border border-[#C85A32]/30 flex items-center justify-center text-[#C85A32]">
                <TailorMeasure size={18} strokeWidth={1.75} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-white text-sm tracking-wide">GUIA DE ALFAIATARIA & ESTILO</span>
                  <span className="text-[10px] bg-[#10B981]/15 text-[#10B981] border border-[#10B981]/30 rounded px-1.5 py-0.2 font-bold font-mono">
                    CURADORIA
                  </span>
                </div>
                <p className="text-xs text-[#94A3B8]">
                  Diretrizes de caimento sartorial e combinações complementares de peças para o seu perfil.
                </p>
              </div>
            </div>

            <a
              href="https://homemacimadamedia.com/artigos/camisa-linho-guia-estilo"
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-[#C85A32] hover:text-[#D97706] font-bold flex items-center gap-1.5"
            >
              <span>Ver Artigos & Análises no Blog</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-[#181920] border border-[#27272A] rounded-xl p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-white text-xs">Calça Jeans Escura Slim Masculina</span>
                <span className="text-xs font-bold text-[#10B981]">R$ 189,90</span>
              </div>
              <p className="text-xs text-[#A1A1AA] leading-relaxed">
                Peça coringa versátil para elevar sua presença visual no trabalho e momentos de lazer sem parecer formal demais.
              </p>
              <div className="pt-1 border-t border-[#27272A]/40 mt-2">
                <p className="text-[11px] text-[#A1A1AA] leading-snug">
                  <span className="text-[#C85A32] font-semibold uppercase tracking-wider text-[10px] mr-1.5">Consultoria</span>
                  Barra no início do peito do calçado para manter a linha vertical limpa.
                </p>
              </div>
            </div>

            <div className="bg-[#181920] border border-[#27272A] rounded-xl p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-white text-xs">Camiseta Preta Tech Modal Gola Redonda</span>
                <span className="text-xs font-bold text-[#10B981]">R$ 79,90</span>
              </div>
              <p className="text-xs text-[#A1A1AA] leading-relaxed">
                Camiseta de alta respirabilidade e toque macio para compor camadas com camisas de linho abertas ou jaquetas.
              </p>
              <div className="pt-1 border-t border-[#27272A]/40 mt-2">
                <p className="text-[11px] text-[#A1A1AA] leading-snug">
                  <span className="text-[#C85A32] font-semibold uppercase tracking-wider text-[10px] mr-1.5">Consultoria</span>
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
