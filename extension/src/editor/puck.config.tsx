import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { Config } from '@measured/puck';
import { ShaderButton } from '../popup/components/ShaderButton.tsx';
import {
  PanoLimpoMark,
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
 * Tipagem das Props dos Componentes Modulares Pano Limpo (Puck Schema)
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
      : { type: 'spring' as const, stiffness: 320, damping: 28, delay };
  const initialPose = reducedMotion ? false : { opacity: 0, y: 10 };

  return (
    <section
      id="top"
      className={`scroll-mt-16 py-14 px-6 bg-transparent text-[var(--pl-text)] border-b border-[var(--pl-border)] ${
        align === 'center' ? 'text-center' : 'text-left'
      }`}
    >
      <motion.div className={`js-animate-container max-w-3xl ${align === 'center' ? 'mx-auto' : ''}`}>
        {badgeText && (
          <motion.span
            initial={initialPose}
            animate={{ opacity: 1, y: 0 }}
            transition={makeEnterTransition(0)}
            className="js-animate-element inline-flex items-center gap-2.5 px-3 py-1.5 rounded-none bg-[var(--pl-surface)] border border-[var(--pl-border)] text-[11px] font-mono font-semibold uppercase tracking-[0.1em] text-[var(--pl-text-secondary)] mb-5"
          >
            <PanoLimpoMark size={16} aria-hidden="true" />
            <span>{badgeText.replace(/\s*•\s*/g, ' — ')}</span>
          </motion.span>
        )}
        <h1 className="js-animate-element text-3xl sm:text-4xl font-semibold tracking-tight leading-tight text-[var(--pl-text)]">
          {title}
        </h1>
        {subtitle && (
          <motion.p
            initial={initialPose}
            animate={{ opacity: 1, y: 0 }}
            transition={makeEnterTransition(0.1)}
            className={`js-animate-element mt-4 text-sm sm:text-base text-[var(--pl-muted)] leading-relaxed max-w-prose ${
              align === 'center' ? 'mx-auto' : ''
            }`}
          >
            {subtitle}
          </motion.p>
        )}
        <motion.div
          initial={initialPose}
          animate={{ opacity: 1, y: 0 }}
          transition={makeEnterTransition(0.16)}
          className="mt-7 space-y-2.5"
        >
          <div>
            <ShaderButton href={ctaLink || '#'}>{ctaText}</ShaderButton>
          </div>
          {ctaSubtext && (
            <p className="text-xs font-mono text-[var(--pl-muted)] tracking-wide">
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

    const timer = window.setTimeout(() => {
      if (!imgRef.current?.complete) {
        setImgSrc(fallbackSrc);
      }
      setLoaded(true);
    }, 4000);

    return () => window.clearTimeout(timer);
  }, [src, fallbackSrc]);

  return (
    <div className={`relative overflow-hidden bg-[var(--pl-bg)] border border-[var(--pl-border)] rounded-none shrink-0 aspect-square ${className}`}>
      <AnimatePresence>
        {!loaded && (
          <motion.div
            key="skeleton"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="absolute inset-0 z-10 bg-[var(--pl-surface-alt)] animate-pulse overflow-hidden"
          />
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
        className={`w-full h-full object-cover transition-opacity duration-200 ${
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
    <section id="vitrine" className="scroll-mt-16 py-12 px-6 border-b border-[var(--pl-border)] text-[var(--pl-text)]">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Cabeçalho da Vitrine 90d */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <span className="text-[11px] font-mono font-semibold uppercase tracking-[0.1em] text-[var(--pl-green)] block">
              Vitrine 90 Dias — Mínimas Históricas Verificadas
            </span>
            <h2 className="text-2xl font-semibold text-[var(--pl-text)] tracking-tight">
              Peças Auditadas por Etiqueta &amp; Reputação
            </h2>
            <p className="text-xs sm:text-sm text-[var(--pl-muted)] max-w-2xl leading-relaxed">
              Lojas Oficiais ou MercadoLíder, entrega Full e matéria-prima verificada (linho puro, couro bovino legítimo, tech modal e perfumaria original).
            </p>
          </div>

          <div
            className="flex items-center gap-1 p-1 bg-[var(--pl-surface)] border border-[var(--pl-border)] rounded-none overflow-x-auto max-w-full scrollbar-none shrink-0"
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
                  className={`relative h-7 px-3 rounded-none text-xs font-mono whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22C55E] ${
                    isActive
                      ? 'bg-[var(--pl-cta-bg)] text-[var(--pl-cta-fg)] font-semibold'
                      : 'text-[var(--pl-muted)] hover:text-[var(--pl-text)]'
                  }`}
                >
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Destaque da Semana */}
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={
            reducedMotion
              ? { duration: 0 }
              : { type: 'spring', stiffness: 340, damping: 26 }
          }
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
          className="js-animate-card bg-[var(--pl-surface)] border border-[var(--pl-border-strong)] rounded-none p-5 text-[var(--pl-text)] relative overflow-hidden isolate"
        >
          <ElementShaderLayer mode={surfaceShader} isHovered={hovered} roundness={0.02} />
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
                  <span className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[var(--pl-green)] border border-[var(--pl-green)] px-2 py-0.5 rounded-none">
                    Destaque da Semana
                  </span>
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--pl-muted)]">
                    #{productId}
                  </span>
                  {badgeText && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-none bg-[var(--pl-bg)] border border-[var(--pl-border)] text-[var(--pl-text-secondary)] text-[11px] font-mono font-medium">
                      <AuthenticityShield size={12} className="text-[var(--pl-green)]" />
                      <span>{badgeText}</span>
                    </span>
                  )}
                </div>
                <h3 className="text-base font-semibold text-[var(--pl-text)] leading-snug">{title}</h3>
                {showPrice && (
                  <div className="flex flex-wrap items-baseline gap-3 pt-0.5">
                    <span className="text-lg font-semibold font-mono text-[var(--pl-text)] tabular-nums">{price}</span>
                    {lowestPrice90d && (
                      <span
                        title="Menor preço verificado no Mercado Livre nos últimos 90 dias"
                        className="inline-flex items-center gap-1 text-xs font-mono text-[var(--pl-green)] tabular-nums"
                      >
                        <PriceRadar size={12} aria-hidden="true" />
                        <span>Mín. 90d: {lowestPrice90d}</span>
                      </span>
                    )}
                    {couponCode && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-mono px-2 py-0.5 rounded-none bg-[var(--pl-green-soft)] text-[var(--pl-green)] border border-[var(--pl-green)]">
                        <CouponTicket size={12} />
                        <span>{couponCode}</span>
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>

            <a
              href={affiliateUrl || '#'}
              target="_blank"
              rel="noopener noreferrer sponsored"
              className="h-10 px-4 rounded-none bg-[var(--pl-cta-bg)] text-[var(--pl-cta-fg)] hover:opacity-90 border border-[var(--pl-cta-bg)] text-xs font-semibold flex items-center justify-center gap-2 shrink-0 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22C55E]"
            >
              <BespokeTag size={14} aria-hidden="true" />
              <span>Ver Oferta Verificada</span>
            </a>
          </div>
        </motion.div>

        {/* Grid da Vitrine 90d */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {filteredCatalog.map((item) => (
            <div
              key={item.id}
              className="p-4 rounded-none bg-[var(--pl-surface)] border border-[var(--pl-border)] hover:border-[var(--pl-border-strong)] transition-colors flex flex-col justify-between gap-3.5"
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
                      <span className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[var(--pl-muted)] truncate">
                        {item.pieceCategory}
                      </span>
                      <span className="text-[10px] font-mono text-[var(--pl-text-secondary)] shrink-0 tabular-nums">
                        ★ {item.ratingAverage}
                      </span>
                    </div>
                    <h4 className="text-xs font-semibold text-[var(--pl-text)] leading-snug line-clamp-2">
                      {item.name}
                    </h4>
                  </div>
                </div>
                <p className="text-[11px] text-[var(--pl-muted)] leading-relaxed line-clamp-2">
                  {item.stylistVerdict}
                </p>
              </div>

              <div className="pt-2.5 border-t border-[var(--pl-border)] flex items-center justify-between gap-2">
                <div>
                  <span className="text-sm font-semibold text-[var(--pl-text)] font-mono tabular-nums block">
                    R$ {item.price.toFixed(2).replace('.', ',')}
                  </span>
                  <span className="text-[10.5px] font-mono text-[var(--pl-green)] tabular-nums block">
                    Mín. 90d: R$ {item.lowestPrice90d.toFixed(2).replace('.', ',')}
                  </span>
                </div>
                <a
                  href={item.affiliateUrl}
                  target="_blank"
                  rel="noopener noreferrer sponsored"
                  className="h-8 px-3 rounded-none bg-[var(--pl-bg)] hover:bg-[var(--pl-cta-bg)] border border-[var(--pl-border)] hover:border-[var(--pl-cta-bg)] text-[var(--pl-text)] hover:text-[var(--pl-cta-fg)] text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22C55E]"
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
    title: 'Raio-X Têxtil & Reputação',
    description:
      'Ao abrir um anúncio no Mercado Livre, a aba recolhida lê a composição da etiqueta, compara com a mínima de 90 dias e sinaliza risco de poliéster ou vendedor fraco.',
    icon: PriceRadar,
  },
  {
    step: '02',
    title: 'Teste Automático de Cupons',
    description:
      'Detecta badges de desconto ocultos na página e testa códigos compatíveis em 1 clique no carrinho antes do pagamento.',
    icon: CouponTicket,
  },
  {
    step: '03',
    title: 'Alerta de Queda em 1 Clique',
    description:
      'Defina sua meta (-10%, -20% ou Menor 90d) e receba notificação nativa no Chrome ou por e-mail quando atingir o valor ideal.',
    icon: AuthenticityShield,
  },
];

const FAQ_ITEMS = [
  {
    q: 'A extensão deixa o navegador lento ou abre popups sozinha?',
    a: 'Não. O Pano Limpo opera sob Manifest V3 estrito e inicia recolhido na borda direita da tela do Mercado Livre. Ele expande apenas sob clique.',
  },
  {
    q: 'Como o menor preço de 90 dias é auditado?',
    a: 'Cruzamos o histórico de variações do anúncio no Mercado Livre para separar quedas reais de preços inflados antes de liquidações.',
  },
  {
    q: 'Por que o foco no Mercado Livre e na composição das peças?',
    a: 'Anúncios comuns frequentemente misturam sintéticos sob nomes como linho ou couro. Auditar a tabela técnica evita compras ruins e trocas.',
  },
  {
    q: 'Preciso criar conta ou cadastrar cartão para usar?',
    a: 'Não. Os alertas ficam salvos no armazenamento local do navegador e o e-mail é opcional para receber o resumo semanal.',
  },
  {
    q: 'Como o Pano Limpo se mantém gratuito?',
    a: 'Links abertos para ofertas verificadas usam parâmetros oficiais de afiliado do Mercado Livre, sem alterar o preço final.',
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
        initial={reducedMotion ? false : { opacity: 0, x: 10 }}
        whileInView={{ opacity: 1, x: 0 }}
        viewport={{ once: true }}
        transition={
          reducedMotion
            ? { duration: 0 }
            : { type: 'spring', stiffness: 360, damping: 28 }
        }
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        aria-expanded={expanded}
        className="relative overflow-hidden isolate shrink-0 inline-flex items-center gap-2.5 p-2 pr-3 rounded-none bg-[var(--pl-bg)] border border-[var(--pl-border-strong)] hover:border-[var(--pl-text)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22C55E]"
      >
        <ElementShaderLayer mode={surfaceShader} isHovered={hovered} roundness={0.02} />
        <PanoLimpoMark size={20} className="relative z-10" aria-hidden="true" />
        <span className="relative z-10 text-[11px] font-semibold tracking-wider text-[var(--pl-text)] uppercase">
          PANO LIMPO
        </span>
        <span className="relative z-10 text-xs font-mono font-semibold text-[var(--pl-green)] tabular-nums">
          {pillPrice}
        </span>
        <AnimatePresence initial={false}>
          {showAlertBadge && (
            <motion.span
              key="alert-badge"
              initial={reducedMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reducedMotion ? 0 : 0.15 }}
              className="relative z-10 inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-none bg-[var(--pl-red-soft)] text-[var(--pl-red)] border border-[#EF4444]"
            >
              <AuthenticityShield size={11} />
              <span>ALERTA DE COMPRA</span>
            </motion.span>
          )}
        </AnimatePresence>
      </motion.button>
      <span className="text-[10.5px] font-mono text-[var(--pl-muted)]">
        Clique na aba acima para {expanded ? 'recolher' : 'expandir'}
      </span>
      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            key="pill-preview-card"
            initial={reducedMotion ? false : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.18 }}
            className="w-72 p-3.5 rounded-none bg-[var(--pl-bg)] border border-[var(--pl-border-strong)] text-left space-y-2.5 overflow-hidden"
          >
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-sans font-semibold text-[var(--pl-text)]">Mínima 90 Dias</span>
              <span className="font-mono font-semibold text-[var(--pl-green)] tabular-nums">R$ 119,90 (-10%)</span>
            </div>
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-sans text-[var(--pl-muted)]">Cupom Detectado</span>
              <span className="font-mono text-[var(--pl-text)]">10% OFF no Pix</span>
            </div>
            <div className="pt-2 border-t border-[var(--pl-border)] flex items-center justify-between text-[10px] font-mono text-[var(--pl-muted)]">
              <span>Shadow DOM Isolado</span>
              <span className="text-[var(--pl-green)]">Zero Conflito CSS</span>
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
      className="scroll-mt-16 py-12 px-6 bg-[var(--pl-bg)] border-b border-[var(--pl-border)] text-[var(--pl-text)]"
    >
      <div className="max-w-4xl mx-auto space-y-10">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 p-6 rounded-none bg-[var(--pl-surface)] border border-[var(--pl-border)]">
          <div className="space-y-2 max-w-prose">
            <span className="text-[11px] font-mono font-semibold uppercase tracking-[0.1em] text-[var(--pl-green)] block">
              Como Funciona — Arquitetura Silenciosa
            </span>
            <h2 className="text-xl font-semibold text-[var(--pl-text)]">{heading}</h2>
            <p className="text-sm text-[var(--pl-muted)] leading-relaxed">{description}</p>
          </div>
          <DemoPillView pillPrice={pillPrice} showAlertBadge={showAlertBadge} />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {HOW_IT_WORKS_STEPS.map((item, idx) => {
            const IconComponent = item.icon;
            return (
              <motion.div
                key={item.step}
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{
                  duration: 0.25,
                  delay: idx * 0.06,
                }}
                className="p-5 rounded-none bg-[var(--pl-surface)] border border-[var(--pl-border)] hover:border-[var(--pl-border-strong)] transition-colors space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-semibold text-[var(--pl-muted)]">
                    PASSO {item.step}
                  </span>
                  <span className="w-8 h-8 rounded-none bg-[var(--pl-bg)] border border-[var(--pl-border)] inline-flex items-center justify-center text-[var(--pl-green)]">
                    <IconComponent size={16} />
                  </span>
                </div>
                <h3 className="text-sm font-semibold text-[var(--pl-text)]">{item.title}</h3>
                <p className="text-xs text-[var(--pl-muted)] leading-relaxed">{item.description}</p>
              </motion.div>
            );
          })}
        </div>

        <div id="faq" className="scroll-mt-20 pt-4 border-t border-[var(--pl-border)] space-y-4">
          <div className="space-y-1">
            <span className="text-[11px] font-mono font-semibold uppercase tracking-[0.1em] text-[var(--pl-muted)] block">
              FAQ — Perguntas Frequentes
            </span>
            <h3 className="text-lg font-semibold text-[var(--pl-text)]">
              Funcionamento, privacidade e auditoria de preços
            </h3>
          </div>

          <div className="space-y-2">
            {FAQ_ITEMS.map((faq, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div
                  key={faq.q}
                  className="rounded-none bg-[var(--pl-surface)] border border-[var(--pl-border)] overflow-hidden"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    className="w-full px-4 py-3.5 text-left flex items-center justify-between gap-4 cursor-pointer hover:bg-[var(--pl-surface-alt)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22C55E]"
                  >
                    <span className="text-xs sm:text-sm font-semibold text-[var(--pl-text)]">
                      {faq.q}
                    </span>
                    <span
                      className="text-sm font-mono font-semibold text-[var(--pl-muted)] shrink-0 inline-block"
                    >
                      {isOpen ? '−' : '+'}
                    </span>
                  </button>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateRows: isOpen ? '1fr' : '0fr',
                      transition: 'grid-template-rows 240ms cubic-bezier(0.16, 1, 0.3, 1)',
                    }}
                    className="overflow-hidden"
                  >
                    <div className="min-h-0 overflow-hidden">
                      <div className="px-4 pb-4 pt-2 text-xs text-[var(--pl-text-secondary)] leading-relaxed border-t border-[var(--pl-border)]">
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
    <section id="newsletter" className="scroll-mt-16 py-12 px-6 bg-[var(--pl-bg)] text-[var(--pl-text)]">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-4 rounded-none bg-[var(--pl-surface)] border border-[var(--pl-border)]">
            <span className="text-[10px] font-mono text-[var(--pl-muted)] block">TODA TERÇA ÀS 08H</span>
            <p className="text-xs font-semibold text-[var(--pl-text)] mt-1">3 Quedas Reais de 90 Dias</p>
          </div>
          <div className="p-4 rounded-none bg-[var(--pl-surface)] border border-[var(--pl-border)]">
            <span className="text-[10px] font-mono text-[var(--pl-muted)] block">RAIO-X TÉCNICO</span>
            <p className="text-xs font-semibold text-[var(--pl-text)] mt-1">1 Critério de Tecido &amp; Etiqueta</p>
          </div>
          <div className="p-4 rounded-none bg-[var(--pl-surface)] border border-[var(--pl-border)]">
            <span className="text-[10px] font-mono text-[var(--pl-muted)] block">ECONOMIA DIRETA</span>
            <p className="text-xs font-semibold text-[var(--pl-text)] mt-1">Cupons Testados no Carrinho</p>
          </div>
        </div>

        <div className="p-8 rounded-none bg-[var(--pl-surface)] border border-[var(--pl-border)] space-y-4 text-center sm:text-left">
          {sponsorTag && (
            <span className="inline-flex items-center gap-1.5 text-[10.5px] font-mono font-semibold uppercase tracking-[0.1em] text-[var(--pl-green)]">
              <span>{sponsorTag.replace(/\s*•\s*/g, ' — ')}</span>
            </span>
          )}
          <h2 className="text-2xl font-semibold text-[var(--pl-text)]">{headline}</h2>
          <p className="text-sm text-[var(--pl-muted)] leading-relaxed max-w-xl">{subheadline}</p>

          <form onSubmit={handleSubscribe} className="space-y-3 pt-2" noValidate>
            <div className="flex flex-col sm:flex-row gap-2.5 max-w-xl">
              <label htmlFor="newsletter-email-input" className="sr-only">
                Seu e-mail para o resumo semanal Pano Limpo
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
                className="flex-1 h-11 px-4 rounded-none bg-[var(--pl-bg)] border border-[var(--pl-border)] focus:border-[var(--pl-border-strong)] focus:outline-none text-sm text-[var(--pl-text)] placeholder-[#94A3B8] transition-colors"
              />
              <button
                type="submit"
                disabled={submitting}
                className="h-11 px-6 rounded-none bg-[var(--pl-cta-bg)] text-[var(--pl-cta-fg)] hover:opacity-90 text-xs font-semibold shrink-0 inline-flex items-center justify-center gap-2 transition-opacity cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22C55E]"
              >
                {submitting ? (
                  <RareLoadingSpinner size={16} />
                ) : (
                  <span>{subscribed ? 'Inscrição Confirmada ✓' : ctaLabel}</span>
                )}
              </button>
            </div>

            {errorMsg && (
              <p role="alert" className="text-xs text-[var(--pl-red)] font-medium">
                {errorMsg}
              </p>
            )}
            {subscribed && (
              <p role="status" className="text-xs text-[var(--pl-green)] font-medium">
                ✓ Resumo ativado para {email}. Cancelamento em 1 clique.
              </p>
            )}
            <p className="text-xs font-mono text-[var(--pl-muted)]">
              Sem spam, sem enrolação e saída em 1 clique (LGPD).
            </p>
          </form>
        </div>
      </div>
    </section>
  );
};

export const fortunatoPuckConfig: Config<FortunatoPuckProps> = {
  components: {
    HeroBlock: {
      label: 'Hero Editorial (Pano Limpo)',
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
        badgeText: 'PANO LIMPO — RAIO-X TÊXTIL & PREÇO 90D',
        title: 'Compre roupa de fibra natural no Mercado Livre pelo menor preço real',
        subtitle:
          'Auditoria automática de etiqueta, histórico de 90 dias e cupons testados no carrinho sem poluição visual.',
        ctaText: 'Adicionar ao Chrome',
        ctaSubtext: 'Extensão gratuita MV3 — Sem conta obrigatória',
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
        badgeText: 'Linho Puro Auditado 4.8',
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
        heading: 'Aba lateral recolhida sem obstrução',
        description:
          'Permanece recolhida na borda direita do Mercado Livre sem cobrir botões de compra ou galeria.',
        pillPrice: 'R$ 132,49',
        showAlertBadge: true,
      },
      render: (props) => <DemoShowcaseView {...props} />,
    },

    NewsletterBlock: {
      label: 'Newsletter Editorial (Pano Limpo)',
      fields: {
        headline: { type: 'text', label: 'Manchete da Edição' },
        subheadline: { type: 'textarea', label: 'Resumo Editorial' },
        sponsorTag: { type: 'text', label: 'Selo / Subtítulo' },
        ctaLabel: { type: 'text', label: 'Texto do Botão de Inscrição' },
      },
      defaultProps: {
        headline: 'Resumo Semanal Pano Limpo',
        subheadline:
          'Toda terça às 08h: 3 achados com queda real de 90 dias no Mercado Livre e 1 critério objetivo de etiqueta.',
        sponsorTag: 'Edição Semanal Auditada',
        ctaLabel: 'Receber Alertas Grátis',
      },
      render: (props) => <NewsletterBlockView {...props} />,
    },
  },
};
