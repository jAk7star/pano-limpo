import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { PanoLimpoMark } from '../../popup/components/icons/CustomIcons.tsx';

export interface DynamicIslandNavItem {
  id: string;
  label: string;
  href?: string;
}

export interface DynamicIslandNavProps {
  items: DynamicIslandNavItem[];
  activeId?: string;
  onSelect?: (id: string) => void;
  compactOnScroll?: boolean;
  scrollOffset?: number;
  reducedMotion?: boolean;
  className?: string;
}

/**
 * DynamicIslandNav — Navegação editorial reta Pano Limpo.
 */
export const DynamicIslandNav: React.FC<DynamicIslandNavProps> = ({
  items,
  activeId,
  onSelect,
  compactOnScroll = true,
  scrollOffset = 140,
  reducedMotion = false,
  className = '',
}) => {
  const [isCompact, setIsCompact] = useState(false);

  useEffect(() => {
    if (!compactOnScroll) return;
    const onScroll = () => setIsCompact(window.scrollY > scrollOffset);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [compactOnScroll, scrollOffset]);

  const springTransition = reducedMotion
    ? { duration: 0 }
    : { type: 'spring' as const, stiffness: 380, damping: 32 };

  return (
    <motion.nav
      aria-label="Navegação Rápida Pano Limpo"
      layout={!reducedMotion}
      transition={springTransition}
      className={`relative z-20 mx-auto w-fit max-w-full flex items-center gap-2 rounded-none border border-[var(--pl-border)] bg-[var(--pl-surface)] ${
        isCompact ? 'px-2.5 py-1' : 'px-3.5 py-1.5'
      } ${className}`}
    >
      <span className="hidden sm:inline-flex items-center gap-2 px-2 text-[11px] font-sans font-semibold uppercase tracking-[0.1em] text-[var(--pl-text)]">
        <PanoLimpoMark size={16} aria-hidden="true" />
        <span>PANO LIMPO</span>
      </span>

      <div className="flex items-center gap-0.5 overflow-x-auto no-scrollbar border-l border-[var(--pl-border)] pl-2">
        {items.map((item) => {
          const isActive = activeId === item.id;
          const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
            onSelect?.(item.id);
            if (item.href?.startsWith('#')) {
              e.preventDefault();
              const targetEl = document.querySelector(item.href);
              if (targetEl) {
                targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
                if (item.id === 'newsletter') {
                  setTimeout(() => {
                    const input = document.getElementById('newsletter-email-input') as HTMLInputElement | null;
                    if (input) {
                      input.focus();
                      input.classList.add('ring-2', 'ring-[#22C55E]');
                      setTimeout(() => input.classList.remove('ring-2', 'ring-[#22C55E]'), 2000);
                    }
                  }, 450);
                }
              }
            }
          };

          return (
            <a
              key={item.id}
              href={item.href || `#${item.id}`}
              onClick={handleClick}
              className={`relative px-3 py-1 rounded-none text-[11px] font-mono font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22C55E] ${
                isActive
                  ? 'bg-[var(--pl-cta-bg)] text-[var(--pl-cta-fg)] font-semibold'
                  : 'text-[var(--pl-muted)] hover:text-[var(--pl-text)]'
              }`}
            >
              <span className="relative z-10">{item.label}</span>
            </a>
          );
        })}
      </div>
    </motion.nav>
  );
};

export default DynamicIslandNav;
