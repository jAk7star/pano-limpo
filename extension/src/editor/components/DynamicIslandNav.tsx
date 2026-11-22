import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';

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
 * DynamicIslandNav — Navegação compacta com morphing ao rolar.
 * Inspirado em RareUI / ShitUI v2.0 (https://shitui.in), adaptado para React 18 + motion/react.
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
    : { type: 'spring' as const, stiffness: 380, damping: 30 };

  return (
    <motion.nav
      aria-label="Navegação Rápida da Arquitetura"
      layout={!reducedMotion}
      transition={springTransition}
      className={`relative z-20 mx-auto w-fit max-w-full flex items-center gap-1.5 rounded-full border border-[#262830] bg-[#13151B]/95 backdrop-blur-md shadow-[0_10px_30px_rgba(0,0,0,0.35)] ${
        isCompact ? 'px-2.5 py-1' : 'px-3.5 py-1.5'
      } ${className}`}
    >
      <span className="hidden sm:inline-flex items-center px-2.5 text-[11px] font-sans font-bold uppercase tracking-[0.14em] text-[#F1F2F5]">
        <span>FORTUNATO</span>
      </span>

      <div className="flex items-center gap-0.5 overflow-x-auto no-scrollbar">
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
                      input.classList.add('ring-2', 'ring-[#C85A32]');
                      setTimeout(() => input.classList.remove('ring-2', 'ring-[#C85A32]'), 2000);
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
              className={`relative px-3 py-1.5 rounded-full text-[11px] font-medium whitespace-nowrap transition-colors ${
                isActive ? 'text-white' : 'text-[#94A3B8] hover:text-[#F1F2F5]'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="dynamic-island-active-pill"
                  transition={springTransition}
                  className="absolute inset-0 rounded-full bg-[#C85A32]/90 border border-[#ED4D02]/40 -z-10"
                />
              )}
              <span className="relative z-10">{item.label}</span>
            </a>
          );
        })}
      </div>
    </motion.nav>
  );
};

export default DynamicIslandNav;
