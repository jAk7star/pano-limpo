import React from 'react';

interface SizeSelectorProps {
  sizes?: (string | number)[];
  selectedSize?: string | number;
  onSelectSize?: (size: string | number) => void;
}

export const SizeSelector: React.FC<SizeSelectorProps> = ({ sizes, selectedSize, onSelectSize }) => {
  if (!sizes || sizes.length === 0) return null;

  const activeSize = selectedSize ?? sizes[0];

  return (
    <div className="bg-[var(--pl-surface)] p-3 rounded-none border border-[var(--pl-border)] space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-mono font-semibold uppercase tracking-[0.1em] text-[var(--pl-muted)]">
          Tamanho
        </span>
        <span className="text-[10px] font-mono text-[var(--pl-text)] font-semibold">
          {activeSize}
        </span>
      </div>

      <div className="flex items-center gap-1.5 flex-wrap" role="group" aria-label="Seleção de tamanho">
        {sizes.map((size) => {
          const isSelected = String(size) === String(activeSize);
          return (
            <button
              key={size}
              type="button"
              aria-pressed={isSelected}
              aria-label={`Tamanho ${size}`}
              onClick={() => onSelectSize?.(size)}
              className={`min-w-8 h-8 px-2.5 rounded-none text-xs font-mono font-semibold transition-colors flex items-center justify-center focus-visible:ring-2 focus-visible:ring-[#22C55E] focus-visible:outline-none border ${
                isSelected
                  ? 'bg-[var(--pl-cta-bg)] text-[var(--pl-cta-fg)] border-[var(--pl-cta-bg)]'
                  : 'bg-[var(--pl-bg)] text-[var(--pl-text-secondary)] hover:text-[var(--pl-text)] border-[var(--pl-border)] hover:border-[var(--pl-border-strong)]'
              }`}
            >
              {size}
            </button>
          );
        })}
      </div>
    </div>
  );
};
