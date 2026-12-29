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

const getHeadingColorClass = (_grad?: string): string => {
  return 'text-white';
};

export const BentoGridBlock: React.FC<BentoGridBlockProps> = ({
  heading = 'O que o editor entrega na prática',
  subheading = 'Foco em estrutura clara, controle de tokens e exportação sem dependência externa.',
  items = [
    {
      id: '1',
      colSpan: '2',
      tag: 'RENDERIZAÇÃO',
      title: 'Fundos dinâmicos com pausa automática',
      description:
        'A camada visual pausa fora da tela, em abas ocultas e quando o usuário ativa movimento reduzido no sistema.',
      accentColor: '#C85A32',
    },
    {
      id: '2',
      colSpan: '1',
      tag: 'ASSISTENTE',
      title: 'Edição guiada por referências',
      description:
        'Descreva o layout ou envie uma captura para montar os blocos iniciais da página.',
      accentColor: '#7FA3B8',
    },
    {
      id: '3',
      colSpan: '1',
      tag: 'TOKENS',
      title: 'Cores e tipografia centralizadas',
      description:
        'Altere paleta, fontes e bordas em um só lugar mantendo contraste consistente.',
      accentColor: '#D97706',
    },
    {
      id: '4',
      colSpan: '2',
      tag: 'EXPORTAÇÃO',
      title: 'Código React e HTML autocontido',
      description:
        'Baixe os componentes ou o arquivo HTML pronto para publicar em qualquer servidor.',
      accentColor: '#1F6F5B',
    },
  ],
  textGradient = 'none',
  fontFamily,
}) => {
  return (
    <section className="py-20 px-6 sm:px-12 max-w-6xl mx-auto">
      {/* Header da Seção */}
      <div className="max-w-3xl mb-12">
        <h2
          style={{ fontFamily: fontFamily || undefined, textWrap: 'balance' }}
          className={`text-3xl sm:text-4xl font-bold tracking-tight ${getHeadingColorClass(
            textGradient
          )}`}
        >
          {heading}
        </h2>
        {subheading && (
          <p className="mt-4 text-base text-white/70 leading-[1.5] font-normal max-w-[65ch]">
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
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.35, delay: index * 0.05 }}
              className={`relative rounded-xl p-7 bg-[#12141C] border border-white/10 hover:border-white/20 transition-colors group overflow-hidden ${
                isLarge ? 'md:col-span-2' : 'md:col-span-1'
              }`}
            >
              <div className="flex flex-col h-full justify-between relative z-10">
                <div>
                  {/* Tag Superior */}
                  <div className="flex items-center justify-between mb-4">
                    <span
                      className="text-[11px] font-mono font-semibold tracking-wider uppercase"
                      style={{
                        color: item.accentColor || '#E46F45',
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
