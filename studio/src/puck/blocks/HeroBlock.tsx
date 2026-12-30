import React from 'react';
import { motion } from 'motion/react';
import { Sparkles, ArrowRight, ShieldCheck } from 'lucide-react';

export interface HeroBlockProps {
  badge: string;
  title: string;
  subtitle: string;
  ctaText: string;
  ctaLink: string;
  secondaryCtaText?: string;
  secondaryCtaLink?: string;
  showSocialProof: boolean;
  socialProofText?: string;
  align: 'center' | 'left';
  textGradient?: string;
  fontFamily?: string;
  localShader?: string;
}

const getTitleColorClass = (_grad?: string): string => {
  // Anti-slop: solid high-contrast heading text instead of bg-clip-text gradients
  return 'text-white';
};

export const HeroBlock: React.FC<HeroBlockProps> = ({
  badge = '',
  title = 'Crie e publique landing pages sem código genérico',
  subtitle = 'Edite blocos visuais, ajuste tokens de cor e exporte HTML ou React pronto para produção.',
  ctaText = 'Abrir Editor Gratuito',
  ctaLink = '#',
  secondaryCtaText = '',
  secondaryCtaLink = '#demo',
  showSocialProof = false,
  socialProofText = '',
  align = 'left',
  textGradient = 'none',
  fontFamily,
}) => {
  return (
    <section className="relative py-20 px-6 sm:px-12 overflow-hidden">
      <div
        className={`max-w-4xl mx-auto flex flex-col ${
          align === 'center' ? 'items-center text-center' : 'items-start text-left'
        }`}
      >
        {/* Eyebrow opcional (desativado por padrão) */}
        {badge && (
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-white/[0.06] border border-white/15 text-xs font-mono font-medium tracking-wider text-copper-300 mb-6">
            <Sparkles className="w-3.5 h-3.5 text-copper-400" aria-hidden="true" />
            <span>{badge}</span>
          </div>
        )}

        {/* Título Principal */}
        <motion.h1
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          style={{
            fontFamily: fontFamily || undefined,
            fontSize: 'clamp(2.25rem, 1.4rem + 3.2vw, 4rem)',
            textWrap: 'balance',
          }}
          className={`font-extrabold tracking-tight leading-[1.08] max-w-3xl ${getTitleColorClass(
            textGradient
          )}`}
        >
          {title}
        </motion.h1>

        {/* Subtítulo */}
        {subtitle && (
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.08 }}
            style={{ textWrap: 'pretty' }}
            className="mt-6 text-base sm:text-lg text-white/75 leading-[1.5] max-w-[65ch] font-normal"
          >
            {subtitle}
          </motion.p>
        )}

        {/* Ação Principal (1 CTA claro no Hero) */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.14 }}
          className={`mt-9 flex flex-wrap items-center gap-4 ${
            align === 'center' ? 'justify-center' : 'justify-start'
          }`}
        >
          <a
            href={ctaLink}
            className="group min-h-[44px] px-7 py-3 rounded-lg font-semibold text-sm text-white bg-copper-500 hover:bg-copper-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white transition-colors flex items-center gap-2.5"
          >
            <span>{ctaText}</span>
            <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
          </a>

          {secondaryCtaText && (
            <a
              href={secondaryCtaLink}
              className="min-h-[44px] px-5 py-3 rounded-lg font-medium text-sm text-white/85 hover:text-white bg-white/[0.06] hover:bg-white/10 border border-white/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-copper-400 transition-colors flex items-center"
            >
              {secondaryCtaText}
            </a>
          )}
        </motion.div>

        {/* Prova Social verificável (opcional, desativada por padrão) */}
        {showSocialProof && socialProofText && (
          <div className="mt-7 flex items-center gap-2 text-xs text-white/60 font-mono">
            <ShieldCheck className="w-4 h-4 text-emerald-400" aria-hidden="true" />
            <span>{socialProofText}</span>
          </div>
        )}
      </div>
    </section>
  );
};
