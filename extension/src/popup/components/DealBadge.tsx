import React from 'react';
import { Check, AlertTriangle } from 'lucide-react';

interface DealBadgeProps {
  classification?: 'excellent' | 'good' | 'normal' | 'expensive';
  savingsPercent?: number;
}

export const DealBadge: React.FC<DealBadgeProps> = ({ classification = 'excellent', savingsPercent = 20 }) => {
  if (classification === 'excellent') {
    return (
      <div className="flex items-center justify-between px-3 py-2 rounded-none bg-[var(--pl-green-soft)] border border-[#22C55E] text-[var(--pl-green)]">
        <div className="flex items-center gap-2">
          <Check className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="text-[11px] font-mono font-semibold uppercase tracking-wider">
            Oferta Verificada
          </span>
        </div>
        <span className="text-[11px] font-mono font-bold tabular-nums">
          -{savingsPercent}%
        </span>
      </div>
    );
  }

  if (classification === 'good') {
    return (
      <div className="flex items-center justify-between px-3 py-2 rounded-none bg-[var(--pl-surface)] border border-[var(--pl-border-strong)] text-[var(--pl-text)]">
        <div className="flex items-center gap-2">
          <Check className="w-3.5 h-3.5 text-[var(--pl-green)]" aria-hidden="true" />
          <span className="text-[11px] font-mono font-semibold uppercase tracking-wider">
            Bom Preço
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-between px-3 py-2 rounded-none bg-[var(--pl-surface)] border border-[var(--pl-border)] text-[var(--pl-muted)]">
      <div className="flex items-center gap-2">
        <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
        <span className="text-[11px] font-mono font-semibold uppercase tracking-wider">
          Preço Regular
        </span>
      </div>
    </div>
  );
};
