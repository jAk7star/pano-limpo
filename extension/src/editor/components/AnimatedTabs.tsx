import React from 'react';
import { motion } from 'motion/react';

export interface AnimatedTabItem {
  id: string;
  label: string;
}

export interface AnimatedTabsProps {
  tabs: AnimatedTabItem[];
  activeTab: string;
  onChange: (id: string) => void;
  reducedMotion?: boolean;
  className?: string;
}

/**
 * AnimatedTabs — Abas com destaque deslizante por física de mola.
 * Inspirado em RareUI / ShitUI v2.0 (https://shitui.in), adaptado para React 18 + motion/react.
 */
export const AnimatedTabs: React.FC<AnimatedTabsProps> = ({
  tabs,
  activeTab,
  onChange,
  reducedMotion = false,
  className = '',
}) => {
  const springTransition = reducedMotion
    ? { duration: 0 }
    : { type: 'spring' as const, stiffness: 420, damping: 32 };

  return (
    <div
      role="tablist"
      aria-label="Filtrar categoria da vitrine"
      className={`inline-flex flex-wrap items-center gap-1 p-1 rounded-[14px] bg-[#12141A] border border-[#262830] ${className}`}
    >
      {tabs.map((tab) => {
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.id)}
            className={`relative px-3.5 py-1.5 rounded-[10px] text-xs font-medium transition-colors ${
              isActive ? 'text-white' : 'text-[#94A3B8] hover:text-[#F1F2F5]'
            }`}
          >
            {isActive && (
              <motion.span
                layoutId="animated-tab-pill"
                transition={springTransition}
                className="absolute inset-0 rounded-[10px] bg-[#C85A32] shadow-sm"
              />
            )}
            <span className="relative z-10">{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
};
