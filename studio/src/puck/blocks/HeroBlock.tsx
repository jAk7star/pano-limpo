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

const getTitleGradientClass = (grad?: string): string => {
  switch (grad) {
    case 'gold':
      return 'bg-gradient-to-r from-[#F7E7CE] via-[#D4AF37] to-[#AA7C11] bg-clip-text text-transparent';
    case 'copper':
      return 'bg-gradient-to-r from-[#FFB59C] via-[#E46F45] to-[#C85A32] bg-clip-text text-transparent';
    case 'cyan':
      return 'bg-gradient-to-r from-[#22D3EE] via-[#06B6D4] to-[#10B981] bg-clip-text text-transparent';
    default:
      return 'text-white';
  }
};

export const HeroBlock: React.FC<HeroBlockProps> = ({
  badge = 'LANÇAMENTO EXCLUSIVO • EDILUXE',
  title = 'A Nova Dimensão do Design e Estética Digital',
  subtitle = 'Crie experiências visuais imersivas com shaders WebGL em tempo real, física de mola artesanal e inteligência generativa.',
  ctaText = 'Começar Agora — Gratuito',
  ctaLink = '#',
  secondaryCtaText = 'Ver Demonstração Ao Vivo',
  secondaryCtaLink = '#demo',
  showSocialProof = true,
  socialProofText = 'Mais de 14.000 criadores e marcas de luxo já utilizam',
  align = 'center',
  textGradient = 'none',
  fontFamily,
  localShader,
}) => {
  return (
    <section className="relative py-20 px-6 sm:px-12 overflow-hidden">
      <div
        className={`max-w-4xl mx-auto flex flex-col ${
          align === 'center' ? 'items-center text-center' : 'items-start text-left'
        }`}
      >
        {/* Badge Flutuante */}
        {badge && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/5 border border-white/10 text-xs font-mono font-medium tracking-wider text-copper-300 mb-6 backdrop-blur-md shadow-glass-panel"
          >
            <Sparkles className="w-3.5 h-3.5 text-copper-400" />
            <span>{badge}</span>
          </motion.div>
        )}

        {/* Título Principal */}
        <motion.h1
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          style={{ fontFamily: fontFamily || undefined }}
          className={`text-4xl sm:text-6xl font-extrabold tracking-tight leading-[1.1] max-w-3xl ${getTitleGradientClass(
            textGradient
          )}`}
        >
          {title}
        </motion.h1>

        {/* Subtítulo */}
        {subtitle && (
          <motion.p
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
            className="mt-6 text-base sm:text-lg text-white/70 leading-relaxed max-w-2xl font-normal"
          >
            {subtitle}
          </motion.p>
        )}

        {/* Ações (CTAs) */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.3 }}
          className="mt-10 flex flex-wrap items-center gap-4 justify-center"
        >
          <a
            href={ctaLink}
            className="relative group px-7 py-3.5 rounded-xl font-semibold text-sm text-white bg-copper-500 hover:bg-copper-600 transition-all duration-200 shadow-glow-copper flex items-center gap-2.5 overflow-hidden"
          >
            <span className="relative z-10">{ctaText}</span>
            <ArrowRight className="w-4 h-4 relative z-10 group-hover:translate-x-1 transition-transform" />
            <div className="absolute inset-0 bg-gradient-to-r from-white/0 via-white/20 to-white/0 opacity-0 group-hover:opacity-100 transition-opacity" />
          </a>

          {secondaryCtaText && (
            <a
              href={secondaryCtaLink}
              className="px-6 py-3.5 rounded-xl font-medium text-sm text-white/80 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 transition-all backdrop-blur-sm"
            >
              {secondaryCtaText}
            </a>
          )}
        </motion.div>

        {/* Social Proof */}
        {showSocialProof && socialProofText && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5, delay: 0.4 }}
            className="mt-8 flex items-center gap-2 text-xs text-white/50 font-mono"
          >
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>{socialProofText}</span>
          </motion.div>
        )}
      </div>
    </section>
  );
};
