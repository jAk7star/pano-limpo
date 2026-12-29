import React from 'react';
import { Star, ShieldCheck } from 'lucide-react';

export interface SocialProofTickerBlockProps {
  label: string;
  ratingText: string;
  starsCount: number;
  tags: string[];
}

export const SocialProofTickerBlock: React.FC<SocialProofTickerBlockProps> = ({
  label = 'FUNCIONALIDADES INCLUÍDAS',
  ratingText = '',
  starsCount = 0,
  tags = [
    'Exportação HTML e React',
    'Contraste validado',
    'Tokens centralizados',
    'Sem rastreamento',
    'Responsivo por padrão',
  ],
}) => {
  return (
    <section className="py-10 border-y border-white/10 bg-[#0B0D12] overflow-hidden">
      <div className="max-w-6xl mx-auto px-6 mb-4 flex flex-wrap items-center justify-between gap-3 text-xs font-mono text-white/60">
        <span className="tracking-widest uppercase flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-copper-400" aria-hidden="true" />
          {label}
        </span>
        {ratingText && starsCount > 0 && (
          <div className="flex items-center gap-2">
            <div className="flex text-amber-400" aria-hidden="true">
              {Array.from({ length: starsCount }).map((_, i) => (
                <Star key={i} className="w-3.5 h-3.5 fill-current" />
              ))}
            </div>
            <span>{ratingText}</span>
          </div>
        )}
      </div>

      {/* Marquee Infinito */}
      <div className="relative flex overflow-x-hidden mask-gradient-x">
        <div className="flex gap-8 py-2 animate-marquee whitespace-nowrap">
          {tags.concat(tags).map((tag, idx) => (
            <div
              key={idx}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white/[0.03] border border-white/5 text-xs font-medium text-white/70 hover:text-white transition-colors"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-copper-400" />
              <span>{tag}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
