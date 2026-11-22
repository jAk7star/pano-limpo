import type { Data } from '@measured/puck';
import type { StudioComponentProps } from '../puck/config.tsx';
import type { DesignTokens } from '../tokens/themeStore.ts';

export function generateReactCode(
  data: Data<StudioComponentProps>,
  theme: DesignTokens
): string {
  const content = data.content || [];

  return `import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sparkles,
  ArrowRight,
  ShieldCheck,
  Check,
  X,
  ChevronDown,
  Star,
  CheckCircle2,
  ArrowUpRight
} from 'lucide-react';

/**
 * Landing Page gerada pelo Elite Motion Studio
 * Tema: ${theme.name}
 * Tipografia: Título: ${theme.fontHeading} | Corpo: ${theme.fontBody}
 */
export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[${theme.backgroundColor}] text-[${theme.textColor}] font-sans antialiased selection:bg-[${theme.primaryColor}] selection:text-white">
      {/* Elementos Renderizados */}
      ${content.map((block) => renderBlockCode(block, theme)).join('\n\n      ')}
    </div>
  );
}

${generateComponentSnippets()}
`;
}

function renderBlockCode(block: any, theme: DesignTokens): string {
  const p = block.props || {};

  switch (block.type) {
    case 'HeroBlock':
      return `<section className="py-20 px-6 max-w-4xl mx-auto text-${p.align || 'center'}">
        ${p.badge ? `<div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/5 border border-white/10 text-xs font-mono text-[${theme.primaryColor}] mb-6">
          <Sparkles className="w-3.5 h-3.5" />
          <span>${p.badge}</span>
        </div>` : ''}
        <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-white leading-tight">
          ${p.title}
        </h1>
        <p className="mt-6 text-base sm:text-lg text-white/70 max-w-2xl mx-auto leading-relaxed">
          ${p.subtitle}
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
          <a href="${p.ctaLink || '#'}" className="px-7 py-3.5 rounded-xl font-semibold text-sm text-white bg-[${theme.primaryColor}] hover:opacity-90 transition-all flex items-center gap-2 shadow-lg">
            <span>${p.ctaText}</span>
            <ArrowRight className="w-4 h-4" />
          </a>
        </div>
      </section>`;

    case 'SocialProofTickerBlock':
      return `<div className="py-6 border-y border-white/5 bg-black/40 overflow-hidden">
        <div className="flex gap-8 whitespace-nowrap animate-marquee">
          ${(p.tags || []).map((t: string) => `<span className="px-3 py-1 rounded bg-white/5 text-xs text-white/60 font-medium">${t}</span>`).join('\n          ')}
        </div>
      </div>`;

    case 'BentoGridBlock':
      return `<section className="py-20 px-6 max-w-6xl mx-auto">
        <div className="text-center mb-12">
          <h2 className="text-3xl sm:text-4xl font-bold text-white">${p.heading}</h2>
          <p className="mt-3 text-white/60">${p.subheading || ''}</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          ${(p.items || []).map((item: any) => `<div className="rounded-2xl p-7 bg-white/[0.03] border border-white/10 ${item.colSpan === '2' ? 'md:col-span-2' : ''}">
            <span className="text-[11px] font-mono font-semibold uppercase text-[${theme.primaryColor}]">${item.tag}</span>
            <h3 className="text-xl font-bold text-white mt-3 mb-2">${item.title}</h3>
            <p className="text-sm text-white/60">${item.description}</p>
            ${item.statValue ? `<div className="mt-4 pt-4 border-t border-white/5 text-2xl font-bold text-white">${item.statValue} <span className="text-xs text-white/40 font-normal">${item.statLabel || ''}</span></div>` : ''}
          </div>`).join('\n          ')}
        </div>
      </section>`;

    case 'ComparisonBlock':
      return `<section className="py-20 px-6 max-w-5xl mx-auto">
        <h2 className="text-3xl font-bold text-center text-white mb-10">${p.heading}</h2>
        <div className="rounded-2xl border border-white/10 overflow-hidden bg-white/[0.02]">
          <table className="w-full text-left">
            <tbody className="divide-y divide-white/5 text-sm">
              ${(p.rows || []).map((r: any) => `<tr>
                <td className="py-4 px-6 text-white/80">${r.feature}</td>
                <td className="py-4 px-6 font-semibold text-[${theme.primaryColor}]">${r.eliteMotion}</td>
                <td className="py-4 px-6 text-white/50">${r.traditional}</td>
              </tr>`).join('\n              ')}
            </tbody>
          </table>
        </div>
      </section>`;

    case 'FaqAccordionBlock':
      return `<section className="py-20 px-6 max-w-4xl mx-auto">
        <h2 className="text-3xl font-bold text-center text-white mb-10">${p.heading}</h2>
        <div className="space-y-3">
          ${(p.items || []).map((it: any) => `<div className="rounded-xl border border-white/5 bg-white/[0.02] p-5">
            <div className="font-semibold text-white mb-2">${it.question}</div>
            <div className="text-sm text-white/60">${it.answer}</div>
          </div>`).join('\n          ')}
        </div>
      </section>`;

    case 'CtaBannerBlock':
      return `<section className="py-20 px-6 max-w-4xl mx-auto text-center">
        <div className="rounded-3xl p-10 bg-gradient-to-b from-white/10 to-transparent border border-white/10">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white">${p.headline}</h2>
          <p className="mt-4 text-white/70 max-w-xl mx-auto">${p.subheadline}</p>
          <div className="mt-8">
            <a href="${p.buttonLink || '#'}" className="px-8 py-4 rounded-xl font-bold text-white bg-[${theme.primaryColor}] hover:opacity-90 inline-block shadow-lg">
              ${p.buttonText}
            </a>
          </div>
        </div>
      </section>`;

    default:
      return `{/* Bloco ${block.type} */}`;
  }
}

function generateComponentSnippets(): string {
  return `// Componentes e estilos auxiliares podem ser adaptados com seu tema base.`;
}
