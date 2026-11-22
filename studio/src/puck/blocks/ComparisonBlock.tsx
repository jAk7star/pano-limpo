import React from 'react';
import { motion } from 'motion/react';
import { Check, X, Sparkles } from 'lucide-react';

export interface ComparisonRow {
  feature: string;
  eliteMotion: string | boolean;
  traditional: string | boolean;
}

export interface ComparisonBlockProps {
  heading: string;
  subheading: string;
  badge: string;
  rows: ComparisonRow[];
}

export const ComparisonBlock: React.FC<ComparisonBlockProps> = ({
  heading = 'Elite Motion vs. Criadores Tradicionais',
  subheading = 'Compare a fidelidade técnica, controle de física e ausência de lock-in.',
  badge = 'COMPARAÇÃO DE PERFORMANCE',
  rows = [
    {
      feature: 'Shaders WebGL Nativos na GPU',
      eliteMotion: true,
      traditional: false,
    },
    {
      feature: 'Copilot com IA e Estrutura JSON',
      eliteMotion: true,
      traditional: 'Parcial (Apenas texto)',
    },
    {
      feature: 'Exportação de Código React/Tailwind Puro',
      eliteMotion: true,
      traditional: false,
    },
    {
      feature: 'Física de Mola & Zero Reflow',
      eliteMotion: true,
      traditional: false,
    },
    {
      feature: 'Mensalidade Obrigatória / Lock-in',
      eliteMotion: 'Zero (Seu Próprio Studio)',
      traditional: 'R$ 150 – 500 / mês',
    },
  ],
}) => {
  return (
    <section className="py-20 px-6 sm:px-12 max-w-5xl mx-auto">
      <div className="text-center max-w-3xl mx-auto mb-12">
        {badge && (
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-copper-500/10 border border-copper-500/20 text-xs font-mono font-medium text-copper-300 mb-4">
            <Sparkles className="w-3.5 h-3.5 text-copper-400" />
            {badge}
          </span>
        )}
        <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-white">
          {heading}
        </h2>
        {subheading && (
          <p className="mt-4 text-base text-white/60 leading-relaxed">
            {subheading}
          </p>
        )}
      </div>

      <div className="rounded-2xl border border-white/10 overflow-hidden bg-[#12141C]/90 backdrop-blur-xl shadow-glass-panel">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-white/10 bg-white/[0.02]">
              <th className="py-5 px-6 text-sm font-semibold text-white/70">
                Recursos & Capacidades
              </th>
              <th className="py-5 px-6 text-sm font-bold text-copper-400 bg-copper-500/10 border-x border-copper-500/20">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-copper-400" />
                  Elite Motion Studio
                </div>
              </th>
              <th className="py-5 px-6 text-sm font-semibold text-white/50">
                Construtores Convencionais
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5 text-sm">
            {rows.map((row, idx) => (
              <tr
                key={idx}
                className="hover:bg-white/[0.015] transition-colors"
              >
                <td className="py-4 px-6 text-white/80 font-medium">
                  {row.feature}
                </td>
                <td className="py-4 px-6 bg-copper-500/[0.06] border-x border-copper-500/20 font-semibold text-white">
                  {typeof row.eliteMotion === 'boolean' ? (
                    row.eliteMotion ? (
                      <span className="inline-flex items-center gap-1.5 text-emerald-400 font-mono text-xs">
                        <Check className="w-4 h-4" /> Incluído
                      </span>
                    ) : (
                      <X className="w-4 h-4 text-red-400" />
                    )
                  ) : (
                    <span className="font-mono text-xs text-copper-300">
                      {row.eliteMotion}
                    </span>
                  )}
                </td>
                <td className="py-4 px-6 text-white/50">
                  {typeof row.traditional === 'boolean' ? (
                    row.traditional ? (
                      <Check className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-white/40 font-mono text-xs">
                        <X className="w-4 h-4 text-white/30" /> Não suportado
                      </span>
                    )
                  ) : (
                    <span className="font-mono text-xs text-white/40">
                      {row.traditional}
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};
