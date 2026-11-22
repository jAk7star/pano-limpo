import React from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Sparkles, CheckCircle2 } from 'lucide-react';

export interface CtaBannerBlockProps {
  headline: string;
  subheadline: string;
  buttonText: string;
  buttonLink: string;
  bullets?: string[];
}

export const CtaBannerBlock: React.FC<CtaBannerBlockProps> = ({
  headline = 'Pronto para Elevar o Padrão Visual dos Seus Projetos?',
  subheadline = 'Junte-se à comunidade de elite e crie landing pages que convertem visitantes em clientes fiéis.',
  buttonText = 'Criar Meu Primeiro Design',
  buttonLink = '#',
  bullets = [
    'Exportação de código 100% limpa',
    'Sem mensalidades obrigatórias',
    'Assistente de IA integrado',
  ],
}) => {
  return (
    <section className="py-20 px-6 sm:px-12 max-w-5xl mx-auto">
      <div className="relative rounded-3xl p-8 sm:p-14 bg-gradient-to-b from-[#181B26] to-[#0E1017] border border-white/10 overflow-hidden shadow-glass-panel text-center">
        {/* Glow de fundo */}
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(200,90,50,0.18),_transparent_70%)] pointer-events-none" />

        <div className="relative z-10 max-w-2xl mx-auto">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-copper-500/20 text-copper-300 text-xs font-mono font-medium mb-6">
            <Sparkles className="w-3.5 h-3.5 text-copper-400" />
            COMECE EM SEGUNDOS
          </div>

          <h2 className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight leading-tight">
            {headline}
          </h2>

          <p className="mt-4 text-base sm:text-lg text-white/70 leading-relaxed font-normal">
            {subheadline}
          </p>

          <div className="mt-8 flex justify-center">
            <a
              href={buttonLink}
              className="px-8 py-4 rounded-xl font-semibold text-sm text-white bg-copper-500 hover:bg-copper-600 transition-all shadow-glow-copper flex items-center gap-2 group"
            >
              <span>{buttonText}</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </a>
          </div>

          {bullets && bullets.length > 0 && (
            <div className="mt-8 flex flex-wrap items-center justify-center gap-6 text-xs text-white/60 font-medium">
              {bullets.map((b, i) => (
                <div key={i} className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{b}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
