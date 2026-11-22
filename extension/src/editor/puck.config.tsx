import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { Config } from '@measured/puck';
import { ShaderButton } from '../popup/components/ShaderButton.tsx';
import {
  FortunatoMark,
  AuthenticityShield,
  CouponTicket,
  PriceRadar,
  BespokeTag,
  RareLoadingSpinner,
} from '../popup/components/icons/CustomIcons.tsx';
import {
  CURATED_FISHED_PRODUCTS,
  resolveProductFallbackSvg,
} from '../data/curatedCapsuleProducts.ts';
import { resolveAdImage } from '../data/productImageOverrides.ts';
import { ElementShaderLayer, useShaderLab } from './ShaderLabContext.tsx';

/**
 * Tipagem das Props dos Componentes Modulares do Ecossistema Fortunato (Puck Schema)
 * Permite montar Landing Pages, Vitrines de Afiliados e Blocos de Newsletter em JSON puro.
 */
export type FortunatoPuckProps = {
  HeroBlock: {
    badgeText?: string;
    title: string;
    subtitle?: string;
    ctaText: string;
    ctaSubtext?: string;
    ctaLink: string;
    align: 'left' | 'center';
  };
  ProductCard: {
    productId: string;
    title: string;
    imageUrl?: string;
    price: string;
    lowestPrice90d?: string;
    affiliateUrl: string;
    couponCode?: string;
    showPrice: boolean;
    badgeText?: string;
  };
  DemoShowcase: {
    heading: string;
    description: string;
    pillPrice: string;
    showAlertBadge: boolean;
  };
  NewsletterBlock: {
    headline: string;
    subheadline: string;
    sponsorTag?: string;
    ctaLabel: string;
  };
};

const HeroBlockView: React.FC<FortunatoPuckProps['HeroBlock']> = ({
  badgeText,
  title,
  subtitle,
  ctaText,
  ctaSubtext = 'Gratuito na Chrome Web Store — Zero cadastro obrigatório',
  ctaLink,
  align,
}) => {
  const { reducedMotion } = useShaderLab();
  const makeEnterTransition = (delay: number) =>
    reducedMotion
      ? { duration: 0 }
      : { type: 'spring' as const, stiffness: 300, damping: 28, delay };
  const initialPose = reducedMotion ? false : { opacity: 0, y: 12 };

  return (
    <section
      id="top"
      className={`scroll-mt-16 py-14 px-6 bg-transparent text-[#F1F2F5] border-b border-[#22242B] ${
        align === 'center' ? 'text-center' : 'text-left'
      }`}
    >
      <motion.div className={`js-animate-container max-w-3xl ${align === 'center' ? 'mx-auto' : ''}`}>
        {badgeText && (
          <motion.span
            initial={initialPose}
            animate={{ opacity: 1, y: 0 }}
            transition={makeEnterTransition(0)}
            className="js-animate-element inline-flex items-center gap-2.5 p-1.5 pr-4 rounded-[12px] bg-[#16181D] border border-[#262830] text-[11px] font-sans font-semibold uppercase tracking-[0.12em] text-[#E2E8F0] mb-5 shadow-[0_8px_30px_rgb(0,0,0,0.04)]"
          >
            <span className="w-5 h-5 rounded-[6px] overflow-hidden inline-flex items-center justify-center shrink-0">
              <FortunatoMark size={18} />
            </span>
            <span>{badgeText.replace(/\s*•\s*/g, ' — ')}</span>
          </motion.span>
        )}
        <h1 className="js-animate-element text-3xl sm:text-4xl font-bold tracking-tight leading-tight text-[#F1F2F5]">
          {title}
        </h1>
        {subtitle && (
          <motion.p
            initial={initialPose}
            animate={{ opacity: 1, y: 0 }}
            transition={makeEnterTransition(0.12)}
            className={`js-animate-element mt-4 text-sm sm:text-base text-[#94A3B8] leading-relaxed max-w-prose ${
              align === 'center' ? 'mx-auto' : ''
            }`}
          >
            {subtitle}
          </motion.p>
        )}
        <motion.div
          initial={initialPose}
          animate={{ opacity: 1, y: 0 }}
          transition={makeEnterTransition(0.18)}
          className="mt-7 space-y-2.5"
        >
          <div>
            <ShaderButton href={ctaLink || '#'}>{ctaText}</ShaderButton>
          </div>
          {ctaSubtext && (
            <p className="text-xs font-sans text-[#94A3B8] tracking-wide">
              {ctaSubtext}
            </p>
          )}
        </motion.div>
      </motion.div>
    </section>
  );
};

type VitrineCategory = 'all' | 'tailoring' | 'footwear' | 'basics' | 'fragrance';

const VITRINE_TABS: { id: VitrineCategory; label: string }[] = [
  { id: 'all', label: `Todos (${CURATED_FISHED_PRODUCTS.length})` },
  { id: 'tailoring', label: 'Alfaiataria & Linho' },
  { id: 'footwear', label: 'Calçados em Couro' },
  { id: 'basics', label: 'Básicos & Chino' },
  { id: 'fragrance', label: 'Perfumaria' },
];

/**
 * Componente de Imagem Otimizada com Esboço / Skeleton Shimmer (Até 4s)
 * - Aceita URLs dinâmicas e reais de produto
 * - Exibe shimmer/pulso de esboço se o carregamento demorar
 * - Se a imagem falhar ou der timeout (>4s), transiciona suavemente para o SVG local da curadoria
 * - Mantém dimensões consistentes no grid (w-14 h-14 = 56px) evitando CLS
 */
const ShimmerProductImage: React.FC<{
  src?: string;
  fallbackSrc: string;
  alt: string;
  className?: string;
  width?: number;
  height?: number;
}> = ({ src, fallbackSrc, alt, className = '', width = 56, height = 56 }) => {
  const targetSrc = src && src.trim() !== '' ? src : fallbackSrc;
  const [imgSrc, setImgSrc] = useState(targetSrc);
  const [loaded, setLoaded] = useState(false);
  const imgRef = React.useRef<HTMLImageElement>(null);

  useEffect(() => {
    const nextSrc = src && src.trim() !== '' ? src : fallbackSrc;
    setImgSrc(nextSrc);
    setLoaded(false);

    if (imgRef.current?.complete && imgRef.current.naturalWidth > 0) {
      setLoaded(true);
      return;
    }

    // Teto de 4 segundos: se a imagem remota não responder, faz fallback pro SVG local com segurança
    const timer = window.setTimeout(() => {
      if (!imgRef.current?.complete) {
        setImgSrc(fallbackSrc);
      }
      setLoaded(true);
    }, 4000);

    return () => window.clearTimeout(timer);
  }, [src, fallbackSrc]);

  return (
    <div className={`relative overflow-hidden bg-[#121316] border border-[#262830] rounded-lg shrink-0 aspect-square ${className}`}>
      <AnimatePresence>
        {!loaded && (
          <motion.div
            key="skeleton"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="absolute inset-0 z-10 bg-[#1A1D24] animate-pulse overflow-hidden"
          >
            <motion.div
              initial={{ x: '-120%' }}
              animate={{ x: '260%' }}
              transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
              className="h-full w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-[#C85A32]/25 to-transparent"
            />
          </motion.div>
        )}
      </AnimatePresence>

      <img
        ref={imgRef}
        src={imgSrc}
        alt={alt}
        width={width}
        height={height}
        loading="lazy"
        decoding="async"
        onLoad={() => setLoaded(true)}
        onError={() => {
          if (imgSrc !== fallbackSrc) {
            setImgSrc(fallbackSrc);
          } else {
            setLoaded(true);
          }
        }}
        className={`w-full h-full object-cover transition-opacity duration-300 ${
          loaded ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
};
const ProductCardView: React.FC<FortunatoPuckProps['ProductCard']> = ({
  productId,
  title,
  imageUrl,
  price,
  lowestPrice90d,
  affiliateUrl,
  couponCode,
  showPrice,
  badgeText,
}) => {
  const [hovered, setHovered] = useState(false);
  const [activeCategory, setActiveCategory] = useState<VitrineCategory>('all');
  const { surfaceShader, reducedMotion } = useShaderLab();

  const fallbackSvg =
    imageUrl && imageUrl.trim() !== '' ? imageUrl : resolveProductFallbackSvg(title);

  const filteredCatalog = CURATED_FISHED_PRODUCTS.filter((p) => {
    if (activeCategory === 'all') return true;
    const text = `${p.pieceCategory} ${p.name}`;
    if (activeCategory === 'tailoring') return /(linho|oxford|blazer)/i.test(text);
    if (activeCategory === 'footwear') return /(t[eê]nis|sapato|loafer|derby|bota|chelsea)/i.test(text);
    if (activeCategory === 'basics') return /(camiseta|modal|pima|chino|sarja|jaqueta|suede)/i.test(text);
    if (activeCategory === 'fragrance') return /(perfume|malbec|fragr[aâ]ncia)/i.test(text);
    return true;
  });

  return (
    <section id="vitrine" className="scroll-mt-16 py-12 px-6 border-b border-[#22242B] text-[#F1F2F5]">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Cabeçalho da Vitrine 90d */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <span className="text-[11px] font-sans font-semibold uppercase tracking-[0.12em] text-[#94A3B8] block">
              Vitrine 90 Dias — Mínimas Históricas Verificadas
            </span>
            <h2 className="text-2xl font-bold text-[#F1F2F5] tracking-tight">
              Peças Essenciais Auditadas pelo Triplo Filtro
            </h2>
            <p className="text-xs sm:text-sm text-[#94A3B8] max-w-2xl leading-relaxed">
              Lojas Oficiais ou MercadoLíder Platinum, entrega Full e matéria-prima auditada (linho puro, couro bovino legítimo, tech modal e perfumaria original).
            </p>
          </div>

          {/* Filtros de Categoria da Vitrine com AnimatedTabs Pill por Mola */}
          <div
            className="flex items-center gap-1 p-1 bg-[#16181D] border border-[#262830] rounded-xl overflow-x-auto max-w-full scrollbar-none shrink-0"
            role="tablist"
            aria-label="Filtrar categoria da Vitrine 90d"
          >
            {VITRINE_TABS.map((tab) => {
              const isActive = activeCategory === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveCategory(tab.id)}
                  className={`relative h-7.5 px-3 rounded-lg text-xs font-sans whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C85A32] ${
                    isActive
                      ? 'text-[#F1F2F5] font-semibold'
                      : 'text-[#94A3B8] hover:text-[#F1F2F5]'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="vitrine-active-filter-pill"
                      transition={{ type: 'spring', stiffness: 380, damping: 28 }}
                      className="absolute inset-0 bg-[#C85A32] rounded-lg shadow-sm -z-0"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Card Principal Editável no Puck (Peça Destaque da Semana) */}
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          whileHover={reducedMotion ? undefined : { y: -2 }}
          transition={
            reducedMotion
              ? { duration: 0 }
              : { type: 'spring', stiffness: 340, damping: 26 }
          }
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
          className="js-animate-card bg-[#16181D] border border-[#C85A32]/35 rounded-xl p-5 shadow-[0_8px_30px_rgba(0,0,0,0.08)] text-[#F1F2F5] relative overflow-hidden isolate"
        >
          <ElementShaderLayer mode={surfaceShader} isHovered={hovered} roundness={0.18} />
          <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5 min-w-0">
              <ShimmerProductImage
                src={resolveAdImage(productId, imageUrl)}
                fallbackSrc={fallbackSvg}
                alt={title}
                width={64}
                height={64}
                className="w-16 h-16"
              />
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-sans font-semibold uppercase tracking-wider text-[#E2E8F0] bg-[#121316] border border-[#262830] px-2 py-0.5 rounded">
                    Destaque da Semana
                  </span>
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[#94A3B8]">
                    #{productId}
                  </span>
                  {badgeText && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#121316] border border-[#262830] text-[#E2E8F0] text-[11px] font-sans font-medium">
                      <AuthenticityShield size={12} className="text-[#C85A32]" />
                      <span>{badgeText}</span>
                    </span>
                  )}
                </div>
                <h3 className="text-base font-semibold text-[#F1F2F5] leading-snug">{title}</h3>
                {showPrice && (
                  <div className="flex flex-wrap items-baseline gap-3 pt-0.5">
                    <span className="text-lg font-bold font-sans text-[#F1F2F5] tabular-nums">{price}</span>
                    {lowestPrice90d && (
                      <span
                        title="Menor preço verificado no Mercado Livre nos últimos 90 dias (E-E-A-T)"
                        className="inline-flex items-center gap-1 text-xs font-mono text-[#94A3B8] tabular-nums"
                      >
                        <PriceRadar size={12} className="text-[#C85A32]" aria-hidden="true" />
                        <span>Mín. 90d: {lowestPrice90d}</span>
                      </span>
                    )}
                    {couponCode && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-mono px-2 py-0.5 rounded bg-[#D97706]/15 text-[#F59E0B] border border-[#D97706]/30">
                        <CouponTicket size={12} />
                        <span>{couponCode}</span>
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>

            <motion.a
              href={affiliateUrl || '#'}
              target="_blank"
              rel="noopener noreferrer sponsored"
              whileHover={reducedMotion ? undefined : { scale: 1.015 }}
              whileTap={reducedMotion ? undefined : { scale: 0.98 }}
              transition={{ type: 'spring', stiffness: 400, damping: 28 }}
              className="h-10 px-4 rounded-xl bg-[#C85A32] hover:bg-[#B54E28] text-white text-xs font-semibold flex items-center justify-center gap-2 shrink-0 transition-colors"
            >
              <BespokeTag size={14} aria-hidden="true" />
              <span>Ver Oferta Verificada</span>
            </motion.a>
          </div>
        </motion.div>

        {/* Grid Completo da Vitrine 90d (Peças Curadas por Categoria) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {filteredCatalog.map((item) => (
            <div
              key={item.id}
              className="p-4 rounded-xl bg-[#16181D] border border-[#262830] hover:border-[#3A3E4B] transition-colors flex flex-col justify-between gap-3.5"
            >
              <div className="space-y-2.5">
                <div className="flex items-start gap-3">
                  <ShimmerProductImage
                    src={resolveAdImage(item.id, item.imageUrl)}
                    fallbackSrc={resolveProductFallbackSvg(item.name)}
                    alt={item.name}
                    width={56}
                    height={56}
                    className="w-14 h-14"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[10px] font-sans font-semibold uppercase tracking-wider text-[#94A3B8] truncate">
                        {item.pieceCategory}
                      </span>
                      <span className="text-[10px] font-mono text-[#E2E8F0] shrink-0">
                        ★ {item.ratingAverage}
                      </span>
                    </div>
                    <h4 className="text-xs font-semibold text-[#F1F2F5] leading-snug line-clamp-2">
                      {item.name}
                    </h4>
                  </div>
                </div>
                <p className="text-[11px] text-[#94A3B8] leading-relaxed line-clamp-2">
                  "{item.stylistVerdict}"
                </p>
              </div>

              <div className="pt-2.5 border-t border-[#22242B] flex items-center justify-between gap-2">
                <div>
                  <span className="text-sm font-bold text-[#F1F2F5] font-sans tabular-nums block">
                    R$ {item.price.toFixed(2).replace('.', ',')}
                  </span>
                  <span className="text-[10.5px] font-mono text-[#94A3B8] tabular-nums block">
                    Mín. 90d: R$ {item.lowestPrice90d.toFixed(2).replace('.', ',')}
                  </span>
                </div>
                <a
                  href={item.affiliateUrl}
                  target="_blank"
                  rel="noopener noreferrer sponsored"
                  className="h-8 px-3 rounded-lg bg-[#1E2028] hover:bg-[#C85A32] border border-[#2E323D] hover:border-[#C85A32] text-[#F1F2F5] text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors shrink-0"
                >
                  <span>Ver no ML</span>
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    title: 'Leitura Tab-First Instantânea',
    description:
      'Ao abrir um anúncio no Mercado Livre, a pílula discreta valida o preço atual contra a mínima verificada dos últimos 90 dias sem cobrir fotos ou botões.',
    icon: PriceRadar,
  },
  {
    step: '02',
    title: 'Teste Automático de Cupons',
    description:
      'Detecta badges de desconto ocultos na página e testa códigos promocionais compatíveis em 1 clique antes de você finalizar a compra.',
    icon: CouponTicket,
  },
  {
    step: '03',
    title: 'Alerta de Queda em 1 Clique',
    description:
      'Defina sua meta (-10%, -20% ou ★ Menor 90d) e receba notificação nativa no Chrome ou no e-mail assim que o produto atingir o valor ideal.',
    icon: AuthenticityShield,
  },
];

const FAQ_ITEMS = [
  {
    q: 'A extensão deixa o navegador lento ou abre popups sozinha?',
    a: 'Não. O Fortunato opera sob Manifest V3 estrito e inicia sempre recolhido como uma pílula discreta no canto inferior direito do Mercado Livre. Ele só expande quando você clica.',
  },
  {
    q: 'Como o menor preço de 90 dias é auditado?',
    a: 'Cruzamos o histórico real de variações do anúncio no Mercado Livre para separar quedas legítimas de falsas promoções ("metade do dobro") e destacar quando uma peça atinge a janela ideal de compra.',
  },
  {
    q: 'Por que o foco exclusivo no Mercado Livre e no guarda-roupa masculino?',
    a: 'Especialização gera precisão. Em vez de comparar dezenas de lojas genéricas com links quebrados, auditamos profundamente linho puro, algodão pima, calçados em couro bovino e perfumaria original em Lojas Oficiais e envio Full.',
  },
  {
    q: 'Preciso criar conta ou cadastrar cartão para usar?',
    a: 'Zero cadastro obrigatório e 100% gratuito. Seus alertas ficam salvos localmente no navegador, e o e-mail é opcional apenas para quem deseja receber o Dossiê de Terça.',
  },
  {
    q: 'Como o Fortunato se mantém gratuito e sem anúncios invasivos?',
    a: 'Quando você encontra uma peça na mínima histórica e clica para abrir a oferta verificada no Mercado Livre, podemos receber uma comissão padrão de afiliado da própria plataforma, sem alterar um centavo no seu preço final.',
  },
];

const DemoPillView: React.FC<{ pillPrice: string; showAlertBadge: boolean }> = ({
  pillPrice,
  showAlertBadge,
}) => {
  const [hovered, setHovered] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const { surfaceShader, reducedMotion } = useShaderLab();

  return (
    <div className="flex flex-col items-end gap-2 shrink-0">
      <motion.button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        initial={reducedMotion ? false : { opacity: 0, x: 12 }}
        whileInView={{ opacity: 1, x: 0 }}
        viewport={{ once: true }}
        whileHover={reducedMotion ? undefined : { y: -2, scale: 1.02 }}
        whileTap={reducedMotion ? undefined : { scale: 0.98 }}
        transition={
          reducedMotion
            ? { duration: 0 }
            : { type: 'spring', stiffness: 360, damping: 26 }
        }
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        aria-expanded={expanded}
        className="relative overflow-hidden isolate shrink-0 inline-flex items-center gap-3 p-2 pr-3 rounded-[16px] bg-[#16181D] border border-[#262830] hover:border-[#C85A32]/60 shadow-[0_8px_30px_rgba(0,0,0,0.25)] cursor-pointer"
      >
        <ElementShaderLayer mode={surfaceShader} isHovered={hovered} roundness={0.35} />
        <span className="relative z-10 w-7 h-7 rounded-[8px] overflow-hidden inline-flex items-center justify-center shrink-0">
          <FortunatoMark size={24} />
        </span>
        <span className="relative z-10 text-[11px] font-bold tracking-wider text-[#F1F2F5]">
          FORTUNATO
        </span>
        <span className="relative z-10 text-xs font-mono font-bold text-[#10B981]">{pillPrice}</span>
        <AnimatePresence initial={false}>
          {showAlertBadge && (
            <motion.span
              key="alert-badge"
              initial={reducedMotion ? false : { opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              transition={{ duration: reducedMotion ? 0 : 0.18 }}
              className="relative z-10 inline-flex items-center gap-1.5 text-[10px] font-mono px-2.5 py-1 rounded-[8px] bg-[#D97706]/15 text-[#F59E0B] border border-[#D97706]/30"
            >
              <AuthenticityShield size={12} />
              <span>ALERTA DE COMPRA</span>
            </motion.span>
          )}
        </AnimatePresence>
      </motion.button>
      <span className="text-[10.5px] font-sans text-[#94A3B8]">
        Clique na pílula acima para {expanded ? 'recolher' : 'simular expansão'}
      </span>
      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            key="pill-preview-card"
            initial={reducedMotion ? false : { opacity: 0, height: 0, scale: 0.95 }}
            animate={{
              opacity: 1,
              height: 'auto',
              scale: 1,
              transition: {
                height: { type: 'spring', stiffness: 280, damping: 22 },
                opacity: { duration: 0.2 },
                scale: { type: 'spring', stiffness: 320, damping: 24 },
              },
            }}
            exit={{
              opacity: 0,
              height: 0,
              scale: 0.95,
              transition: {
                height: { duration: 0.2, ease: 'easeInOut' },
                opacity: { duration: 0.15 },
              },
            }}
            className="w-72 p-3.5 rounded-xl bg-[#16181D] border border-[#262830] text-left space-y-2.5 shadow-xl overflow-hidden"
          >
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-sans font-semibold text-[#E2E8F0]">Mínima 90 Dias</span>
              <span className="font-mono font-bold text-[#10B981]">R$ 119,90 (-10%)</span>
            </div>
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-sans text-[#94A3B8]">Cupom Detectado</span>
              <span className="font-mono text-[#F59E0B]">10% OFF no Pix</span>
            </div>
            <div className="pt-2 border-t border-[#22242B]/80 flex items-center justify-between text-[10px] text-[#94A3B8]">
              <span>Injetado em Shadow DOM</span>
              <span className="font-mono text-[#10B981]">Zero Conflito CSS</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

const DemoShowcaseView: React.FC<FortunatoPuckProps['DemoShowcase']> = ({
  heading,
  description,
  pillPrice,
  showAlertBadge,
}) => {
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  return (
    <section
      id="demonstracao"
      className="scroll-mt-16 py-12 px-6 bg-[#121316] border-b border-[#22242B] text-[#F1F2F5]"
    >
      <div className="max-w-4xl mx-auto space-y-10">
        {/* Bloco 1: Cabeçalho Como Funciona + Pílula Interativa */}
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 p-6 rounded-2xl bg-[#16181D] border border-[#262830]">
          <div className="space-y-2 max-w-prose">
            <span className="text-[11px] font-sans font-semibold uppercase tracking-[0.12em] text-[#94A3B8] block">
              Como Funciona — Arquitetura Silenciosa
            </span>
            <h2 className="text-xl font-bold text-[#F1F2F5]">{heading}</h2>
            <p className="text-sm text-[#94A3B8] leading-relaxed">{description}</p>
          </div>
          <DemoPillView pillPrice={pillPrice} showAlertBadge={showAlertBadge} />
        </div>

        {/* Bloco 2: Os 3 Passos de Operação com Stagger e Hover Fluido */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {HOW_IT_WORKS_STEPS.map((item, idx) => {
            const IconComponent = item.icon;
            return (
              <motion.div
                key={item.step}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{
                  duration: 0.4,
                  delay: idx * 0.1,
                  ease: [0.215, 0.61, 0.355, 1],
                }}
                whileHover={{ y: -4, transition: { type: 'spring', stiffness: 300, damping: 20 } }}
                className="p-5 rounded-xl bg-[#16181D] border border-[#262830] hover:border-[#C85A32]/40 transition-[border-color] space-y-2.5 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-bold text-[#94A3B8]">
                    PASSO {item.step}
                  </span>
                  <span className="w-8 h-8 rounded-lg bg-[#121316] border border-[#262830] inline-flex items-center justify-center text-[#C85A32]">
                    <IconComponent size={16} />
                  </span>
                </div>
                <h3 className="text-sm font-bold text-[#F1F2F5]">{item.title}</h3>
                <p className="text-xs text-[#94A3B8] leading-relaxed">{item.description}</p>
              </motion.div>
            );
          })}
        </div>

        {/* Bloco 3: FAQ Interativo (Perguntas Frequentes) */}
        <div id="faq" className="scroll-mt-20 pt-4 border-t border-[#22242B] space-y-4">
          <div className="space-y-1">
            <span className="text-[11px] font-sans font-semibold uppercase tracking-[0.12em] text-[#94A3B8] block">
              FAQ — Perguntas Frequentes
            </span>
            <h3 className="text-lg font-bold text-[#F1F2F5]">
              Tudo sobre o funcionamento, privacidade e precisão de preços
            </h3>
          </div>

          <div className="space-y-2">
            {FAQ_ITEMS.map((faq, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div
                  key={faq.q}
                  className="rounded-xl bg-[#16181D] border border-[#262830] overflow-hidden"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    className="w-full px-4 py-3.5 text-left flex items-center justify-between gap-4 cursor-pointer hover:bg-[#1A1D24] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C85A32]"
                  >
                    <span className="text-xs sm:text-sm font-semibold text-[#F1F2F5]">
                      {faq.q}
                    </span>
                    <span
                      style={{
                        transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                        transition: 'transform 260ms cubic-bezier(0.16, 1, 0.3, 1)',
                      }}
                      className="text-sm font-mono font-bold text-[#94A3B8] shrink-0 will-change-transform inline-block"
                    >
                      {isOpen ? '−' : '+'}
                    </span>
                  </button>
                  {/* Acordeão Zero-Reflow via CSS Grid (60-120 FPS cravados) */}
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateRows: isOpen ? '1fr' : '0fr',
                      transition: 'grid-template-rows 280ms cubic-bezier(0.16, 1, 0.3, 1)',
                    }}
                    className="overflow-hidden"
                  >
                    <div className="min-h-0 overflow-hidden">
                      <div className="px-4 pb-4 pt-1 text-xs text-[#94A3B8] leading-relaxed border-t border-[#22242B]/60">
                        {faq.a}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};

const NewsletterBlockView: React.FC<FortunatoPuckProps['NewsletterBlock']> = ({
  headline,
  subheadline,
  sponsorTag,
  ctaLabel,
}) => {
  const { reducedMotion } = useShaderLab();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
      setErrorMsg('Informe um e-mail válido (ex: voce@dominio.com).');
      return;
    }
    setErrorMsg(null);
    setSubmitting(true);
    setTimeout(() => {
      setSubmitting(false);
      setSubscribed(true);
    }, 350);
  };

  return (
    <section id="newsletter" className="scroll-mt-16 py-12 px-6 bg-[#0E0F12] text-[#F1F2F5]">
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Os 3 Pilares de Autoridade da Edição de Terça */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-4 rounded-xl bg-[#16181D] border border-[#262830]">
            <span className="text-[10px] font-mono text-[#94A3B8] block">TODA TERÇA ÀS 08H</span>
            <p className="text-xs font-semibold text-[#F1F2F5] mt-1">3 Quedas Reais de 90 Dias</p>
          </div>
          <div className="p-4 rounded-xl bg-[#16181D] border border-[#262830]">
            <span className="text-[10px] font-mono text-[#94A3B8] block">CURADORIA TÉCNICA</span>
            <p className="text-xs font-semibold text-[#F1F2F5] mt-1">1 Guia de Caimento e Tecido</p>
          </div>
          <div className="p-4 rounded-xl bg-[#16181D] border border-[#262830]">
            <span className="text-[10px] font-mono text-[#94A3B8] block">ECONOMIA IMEDIATA</span>
            <p className="text-xs font-semibold text-[#F1F2F5] mt-1">Vouchers Testados no Carrinho</p>
          </div>
        </div>

        {/* Bloco Focado 100% em Conversão Direta do Lead */}
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={
            reducedMotion
              ? { duration: 0 }
              : { type: 'spring', stiffness: 300, damping: 28 }
          }
          className="p-8 rounded-2xl bg-[#16181D] border border-[#262830] shadow-[0_8px_30px_rgba(0,0,0,0.12)] space-y-4 text-center sm:text-left"
        >
          {sponsorTag && (
            <span className="inline-flex items-center gap-1.5 text-[10.5px] font-sans font-semibold uppercase tracking-[0.12em] text-[#94A3B8]">
              <span>{sponsorTag.replace(/\s*•\s*/g, ' — ')}</span>
            </span>
          )}
          <h2 className="text-2xl font-bold text-[#F1F2F5]">{headline}</h2>
          <p className="text-sm text-[#94A3B8] leading-relaxed max-w-xl">{subheadline}</p>

          <form onSubmit={handleSubscribe} className="space-y-3 pt-2" noValidate>
            <div className="flex flex-col sm:flex-row gap-2.5 max-w-xl">
              <label htmlFor="newsletter-email-input" className="sr-only">
                Seu melhor e-mail para o Dossiê Semanal
              </label>
              <input
                id="newsletter-email-input"
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (subscribed) setSubscribed(false);
                }}
                placeholder="seu.melhor@email.com"
                className="flex-1 h-12 px-4 rounded-xl bg-[#0E0F12] border border-[#262830] focus:border-[#C85A32] focus:outline-none text-sm text-[#F1F2F5] placeholder-[#94A3B8] transition-colors"
              />
              <motion.button
                type="submit"
                disabled={submitting}
                whileHover={reducedMotion ? undefined : { scale: 1.02 }}
                whileTap={reducedMotion ? undefined : { scale: 0.98 }}
                transition={{ type: 'spring', stiffness: 400, damping: 28 }}
                className="h-12 px-6 rounded-xl bg-[#C85A32] hover:bg-[#B54E28] text-white text-xs font-semibold shrink-0 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-md"
              >
                {submitting ? (
                  <RareLoadingSpinner size={16} />
                ) : (
                  <span>{subscribed ? 'Inscrição Confirmada ✓' : ctaLabel}</span>
                )}
              </motion.button>
            </div>

            {errorMsg && (
              <p role="alert" className="text-xs text-[#EF4444] font-medium">
                {errorMsg}
              </p>
            )}
            {subscribed && (
              <p role="status" className="text-xs text-[#10B981] font-medium">
                ✓ Dossiê ativado para {email}. Você receberá a próxima edição de terça às 08h.
              </p>
            )}
            <p className="text-xs text-[#94A3B8]">
              ✓ Sem spam, sem enrolação e saída em 1 clique. Só enviamos quando auditamos queda real verificada no Mercado Livre.
            </p>
          </form>
        </motion.div>
      </div>
    </section>
  );
};

export const fortunatoPuckConfig: Config<FortunatoPuckProps> = {
  components: {
    HeroBlock: {
      label: 'Hero Editorial (CrewDeck)',
      fields: {
        badgeText: { type: 'text', label: 'Badge Superior' },
        title: { type: 'text', label: 'Título Principal' },
        subtitle: { type: 'textarea', label: 'Subtítulo / Descrição (max-w-prose)' },
        ctaText: { type: 'text', label: 'Texto do Botão Primário' },
        ctaSubtext: { type: 'text', label: 'Micro-texto Secundário (Redução de Atrito)' },
        ctaLink: { type: 'text', label: 'URL de Destino' },
        align: {
          type: 'radio',
          label: 'Alinhamento',
          options: [
            { label: 'Esquerda', value: 'left' },
            { label: 'Centro', value: 'center' },
          ],
        },
      },
      defaultProps: {
        badgeText: 'FORTUNATO — CUSTO-BENEFÍCIO COM AUTORIDADE',
        title: 'Vista-se com Autoridade Pagando o Mínimo Histórico',
        subtitle:
          'Radar em tempo real no Mercado Livre, cupons testados em 1 clique e curadoria sartorial sem poluição visual.',
        ctaText: 'Ativar no Chrome',
        ctaSubtext: 'Gratuito na Chrome Web Store — Zero cadastro obrigatório',
        ctaLink: '#demonstracao',
        align: 'center',
      },
      render: (props) => <HeroBlockView {...props} />,
    },

    ProductCard: {
      label: 'Card de Produto Afiliado',
      fields: {
        productId: { type: 'text', label: 'ID do Produto (MLB / ASIN)' },
        title: { type: 'text', label: 'Nome da Peça' },
        imageUrl: { type: 'text', label: 'URL da Imagem do Produto' },
        price: { type: 'text', label: 'Preço Atual (ex: R$ 132,49)' },
        lowestPrice90d: { type: 'text', label: 'Mínima 90 Dias (ex: R$ 119,90)' },
        affiliateUrl: { type: 'text', label: 'Link Afiliado (/sec/ ou matt_tool)' },
        couponCode: { type: 'text', label: 'Cupom Detectado (opcional)' },
        showPrice: {
          type: 'radio',
          label: 'Exibir Preço?',
          options: [
            { label: 'Sim', value: true },
            { label: 'Não', value: false },
          ],
        },
        badgeText: { type: 'text', label: 'Selo Curado (ex: Linho Puro)' },
      },
      defaultProps: {
        productId: 'MLB4007635433',
        title: 'Camisa Masculina 100% Linho Puro Manga Longa Slim',
        imageUrl: './products/camisa-linho.svg',
        price: 'R$ 132,49',
        lowestPrice90d: 'R$ 119,90',
        affiliateUrl: 'https://www.mercadolivre.com.br/?matt_tool=elitebot&matt_word=homem_barato',
        couponCode: '10% OFF',
        showPrice: true,
        badgeText: 'Selo Curadoria 4.8',
      },
      render: (props) => <ProductCardView {...props} />,
    },

    DemoShowcase: {
      label: 'Demonstração Pílula In-Page',
      fields: {
        heading: { type: 'text', label: 'Título da Demonstração' },
        description: { type: 'textarea', label: 'Explicação do Fluxo' },
        pillPrice: { type: 'text', label: 'Preço na Pílula (ex: R$ 132,49)' },
        showAlertBadge: {
          type: 'radio',
          label: 'Exibir Micro-Badge de Alerta?',
          options: [
            { label: 'Sim', value: true },
            { label: 'Não', value: false },
          ],
        },
      },
      defaultProps: {
        heading: 'Pílula Discreta sem Obstrução de Tela',
        description:
          'Fica recolhida no canto inferior direito do Mercado Livre sem cobrir botões de compra ou fotos.',
        pillPrice: 'R$ 132,49',
        showAlertBadge: true,
      },
      render: (props) => <DemoShowcaseView {...props} />,
    },

    NewsletterBlock: {
      label: 'Newsletter Editorial (News Today)',
      fields: {
        headline: { type: 'text', label: 'Manchete da Edição' },
        subheadline: { type: 'textarea', label: 'Resumo Editorial' },
        sponsorTag: { type: 'text', label: 'Espaço Patrocinado / AdSense' },
        ctaLabel: { type: 'text', label: 'Texto do Botão de Inscrição' },
      },
      defaultProps: {
        headline: 'Radar Semanal de Drip & Desconto',
        subheadline:
          'Toda terça às 08h: 3 achados com queda real de preço, 1 guia rápido de caimento e cupons secretos antes de expirarem.',
        sponsorTag: 'Edição com espaço editorial para parceiros selecionados',
        ctaLabel: 'Receber no E-mail',
      },
      render: (props) => <NewsletterBlockView {...props} />,
    },
  },
};
