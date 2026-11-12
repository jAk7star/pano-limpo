import React, { useState } from 'react';
import { PulsingBorder } from '@paper-design/shaders-react';

interface ShaderButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
  className?: string;
}

/**
 * Botão CTA com borda animada WebGL2 via Paper Shaders (@paper-design/shaders-react).
 * Respeita prefers-reduced-motion e mantém contraste alto no dark mode sartorial.
 */
export const ShaderButton: React.FC<ShaderButtonProps> = ({
  children,
  className = '',
  disabled,
  ...props
}) => {
  const [isHovered, setIsHovered] = useState(false);
  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  return (
    <button
      {...props}
      disabled={disabled}
      onMouseEnter={(e) => {
        setIsHovered(true);
        props.onMouseEnter?.(e);
      }}
      onMouseLeave={(e) => {
        setIsHovered(false);
        props.onMouseLeave?.(e);
      }}
      className={`relative overflow-hidden isolate rounded-xl bg-[#12141A] text-[#F1F2F5] font-semibold border border-white/10 transition-transform duration-200 cursor-pointer disabled:opacity-50 ${className}`}
    >
      {!disabled && (
        <PulsingBorder
          colors={['#C85A32', '#E59500', '#F59E0B']}
          colorBack="#12141A"
          roundness={0.35}
          thickness={0.08}
          softness={0.25}
          bloom={isHovered ? 0.85 : 0.45}
          intensity={isHovered ? 1.0 : 0.75}
          speed={reducedMotion ? 0 : isHovered ? 1.8 : 0.7}
          spots={2}
          pulse={0.15}
        />
      )}
      <span className="relative z-10 inline-flex items-center justify-center gap-2 pointer-events-none">
        {children}
      </span>
    </button>
  );
};
