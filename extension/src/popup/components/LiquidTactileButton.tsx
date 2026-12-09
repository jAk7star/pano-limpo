import React from 'react';
import { motion, useReducedMotion, type HTMLMotionProps } from 'motion/react';

export interface LiquidTactileButtonProps
  extends Omit<HTMLMotionProps<'button'>, 'children'> {
  children?: React.ReactNode;
  variant?: 'primary' | 'blue' | 'gold' | 'matte' | 'pill' | 'ghost';
  size?: 'xs' | 'sm' | 'md' | 'lg';
  squircle?: 'subtle' | 'organic' | 'pronounced';
  active?: boolean;
  icon?: React.ReactNode;
  iconPosition?: 'left' | 'right';
  isLoading?: boolean;
}

/**
 * LiquidTactileButton (Refatorado Pano Limpo Anti-Slop)
 * - Mantém assinatura para compatibilidade, eliminando gradientes, squircles assimétricos e sombras neon.
 * - Cantos retos (0px), borda hairline 1px, alto contraste monocromático (#F4F4F5/#111214 no escuro e inverso no claro).
 * - Micro-interação GPU-only via translate3d/opacity respeitando prefers-reduced-motion.
 */
export const LiquidTactileButton: React.FC<LiquidTactileButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  active = false,
  icon,
  iconPosition = 'left',
  isLoading = false,
  className = '',
  disabled,
  style,
  ...props
}) => {
  const systemReducedMotion = useReducedMotion();

  const sizeClasses = {
    xs: 'h-7 px-2.5 text-[11px] gap-1.5',
    sm: 'h-8 px-3 text-xs gap-1.5',
    md: 'h-10 px-4 text-xs gap-2',
    lg: 'h-12 px-5 text-sm gap-2.5',
  }[size];

  const isPrimaryVariant = variant === 'primary' || variant === 'blue' || variant === 'gold';

  const variantClasses = isPrimaryVariant
    ? 'bg-[var(--pl-cta-bg)] text-[var(--pl-cta-fg)] border-[var(--pl-cta-bg)] hover:opacity-90 font-semibold'
    : active
      ? 'bg-[var(--pl-surface-alt)] text-[var(--pl-text)] border-[var(--pl-green)] font-semibold'
      : variant === 'ghost'
        ? 'bg-transparent text-[var(--pl-text-secondary)] hover:text-[var(--pl-text)] border-[var(--pl-border)] hover:border-[var(--pl-border-strong)] hover:bg-[var(--pl-surface)] font-medium'
        : 'bg-[var(--pl-surface)] text-[var(--pl-text)] border-[var(--pl-border)] hover:border-[var(--pl-border-strong)] hover:bg-[var(--pl-surface-alt)] font-semibold';

  return (
    <motion.button
      disabled={disabled || isLoading}
      whileTap={disabled || systemReducedMotion ? undefined : { y: 1 }}
      transition={systemReducedMotion ? { duration: 0 } : { duration: 0.1 }}
      style={style}
      className={`
        relative inline-flex items-center justify-center select-none cursor-pointer
        rounded-none border outline-none
        focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22C55E] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--pl-bg)]
        disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none
        transition-[background-color,border-color,opacity,transform] duration-150
        ${sizeClasses}
        ${variantClasses}
        ${className}
      `}
      {...props}
    >
      <span className="inline-flex items-center gap-inherit">
        {isLoading ? (
          <span
            aria-hidden="true"
            className="inline-block w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin"
          />
        ) : (
          icon && iconPosition === 'left' && (
            <span className="flex-shrink-0" aria-hidden="true">
              {icon}
            </span>
          )
        )}
        <span>{children}</span>
        {!isLoading && icon && iconPosition === 'right' && (
          <span className="flex-shrink-0" aria-hidden="true">
            {icon}
          </span>
        )}
      </span>
    </motion.button>
  );
};
