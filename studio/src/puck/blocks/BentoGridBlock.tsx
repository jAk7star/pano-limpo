import React from 'react';
import { motion } from 'motion/react';
import {
  Sparkles,
  Zap,
  Shield,
  Layers,
  Flame,
  ArrowUpRight,
} from 'lucide-react';

export interface BentoItem {
  id: string;
  colSpan: '1' | '2';
  tag: string;
  title: string;
  description: string;
  statValue?: string;
  statLabel?: string;
  accentColor?: string;
}

export interface BentoGridBlockProps {
  heading: string;
  subheading: string;
  items: BentoItem[];
  textGradient?: string;
  fontFamily?: string;
}

const getHeadingGradientClass = (grad?: string): string => {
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

export const BentoGridBlock: React.FC<BentoGridBlockProps> = ({
  heading = 'Projetado para Criar Desejo & Autoridade',
  subheading = 'Cada detalhe foi refinado com proporções matemáticas e aceleração por hardware.',
  items = [
    {
      id: '1',
      colSpan: '2',
      tag: 'WEBGL CORE',
      title: 'Shaders em Tempo Real a 60 FPS',
      description:
        'Sem vídeos pesados ou GIFs granulados. Malhas dinâmicas renderizadas diretamente na GPU do cliente com consumo de memória ultra-baixo.',
      statValue: '60 FPS',
      statLabel: 'Zero perda de quadros',
      accentColor: '#C85A32',
    },
    {
      id: '2',
      colSpan: '1',
      tag: 'IA MULTIMODAL',
      title: 'Copilot com Leitura de Referências',
      description:
        'Cole prints de mockups ou descreva em linguagem natural. A IA monta a árvore visual estruturada em segundos.',
      statValue: '10x',
      statLabel: 'Velocidade de iteração',
      accentColor: '#06B6D4',
    },
    {
      id: '3',
      colSpan: '1',
      tag: 'ZERO REFUSAL',
      title: 'Design System & Tokens Puros',
      description:
        'Alterne entre Obsidian Luxury, Cyber e Minimalist com 1 clique, mantendo a consistência de fontes, cantos e elevações.',
      accentColor: '#F59E0B',
    },
    {
      id: '4',
      colSpan: '2',
      tag: 'EXPORT LIVRE',
      title: 'Código Limpo React, Tailwind e HTML Autocontido',
      description:
        'Zero lock-in. Exporte seus blocos como componentes React/Next.js ou baixe o arquivo HTML pronto para publicar em qualquer servidor.',
      statValue: '100%',
      statLabel: 'Código proprietário seu',
      accentColor: '#10B981',
    },
  ],
  textGradient = 'none',
  fontFamily,
}) => {
  return (
    <section className="py-20 px-6 sm:px-12 max-w-6xl mx-auto">
      {/* Header da Seção */}
      <div className="text-center max-w-3xl mx-auto mb-14">
        <h2
          style={{ fontFamily: fontFamily || undefined }}
          className={`text-3xl sm:text-4xl font-bold tracking-tight ${getHeadingGradientClass(
            textGradient
          )}`}
        >
          {heading}
        </h2>
        {subheading && (
          <p className="mt-4 text-base text-white/60 leading-relaxed font-normal">
            {subheading}
          </p>
        )}
      </div>

      {/* Grid Bento */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {items.map((item, index) => {
          const isLarge = item.colSpan === '2';
          return (
            <motion.div
              key={item.id || index}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.4, delay: index * 0.08 }}
              className={`relative rounded-2xl p-7 bg-[#12141C]/80 border border-white/5 hover:border-white/15 transition-all duration-300 backdrop-blur-xl group overflow-hidden ${
                isLarge ? 'md:col-span-2' : 'md:col-span-1'
              }`}
            >
              {/* Glow suave no hover */}
              <div
                className="absolute -right-20 -top-20 w-52 h-52 rounded-full opacity-0 group-hover:opacity-20 transition-opacity blur-3xl pointer-events-none"
                style={{ backgroundColor: item.accentColor || '#C85A32' }}
              />

              <div className="flex flex-col h-full justify-between relative z-10">
                <div>
                  {/* Tag Superior */}
                  <div className="flex items-center justify-between mb-4">
                    <span
                      className="px-2.5 py-1 rounded-md text-[11px] font-mono font-semibold tracking-wider uppercase border border-white/10"
                      style={{
                        color: item.accentColor || '#C85A32',
                        backgroundColor: `${item.accentColor || '#C85A32'}15`,
                      }}
                    >
                      {item.tag}
                    </span>
                    <ArrowUpRight className="w-4 h-4 text-white/30 group-hover:text-white transition-colors" />
                  </div>

                  {/* Título & Descrição */}
                  <h3 className="text-xl font-bold text-white mb-2 leading-snug">
                    {item.title}
                  </h3>
                  <p className="text-sm text-white/60 leading-relaxed">
                    {item.description}
                  </p>
                </div>

                {/* Stat Opcional */}
                {item.statValue && (
                  <div className="mt-6 pt-5 border-t border-white/5 flex items-baseline gap-2.5">
                    <span className="text-2xl sm:text-3xl font-extrabold font-mono text-white tracking-tight">
                      {item.statValue}
                    </span>
                    {item.statLabel && (
                      <span className="text-xs text-white/50 font-medium">
                        {item.statLabel}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
};
