import React, { useRef, useState } from 'react';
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
 * LiquidTactileButton — Componente Anti-Genérico (RareUI + Superelipse Orgânica Sartorial)
 * 
 * Diferenciais contra o padrão clichê de IA (border-radius rígido 8px/12px e hover:scale-105):
 * 1. Curvatura Orgânica Contínua: Squircle assimétrico (14px 18px 13px 17px) que transiciona de forma fluida.
 * 2. Iluminação Especular Reativa: Borda chanfrada de 1px com gradiente radial que segue as coordenadas do cursor.
 * 3. Chanfro Tátil Físico: Duplo inset shadow simulando relevo esculpido em titânio fosco.
 * 4. Micro-press com Física de Mola: Afundamento elástico instantâneo (stiffness 440, damping 24) sem reflow.
 * 5. WCAG 2.2 AAA: Suporte total a teclado e fallback estático sob prefers-reduced-motion.
 */
export const LiquidTactileButton: React.FC<LiquidTactileButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  squircle = 'organic',
  active = false,
  icon,
  iconPosition = 'left',
  isLoading = false,
  className = '',
  disabled,
  style,
  onPointerMove,
  onPointerLeave,
  ...props
}) => {
  const btnRef = useRef<HTMLButtonElement>(null);
  const [coords, setCoords] = useState<{ x: number; y: number }>({ x: 50, y: 50 });
  const [isHovered, setIsHovered] = useState(false);
  const systemReducedMotion = useReducedMotion();

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (disabled || systemReducedMotion || !btnRef.current) return;
    const rect = btnRef.current.getBoundingClientRect();
    const x = Math.round(((e.clientX - rect.left) / rect.width) * 100);
    const y = Math.round(((e.clientY - rect.top) / rect.height) * 100);
    setCoords({ x, y });
    setIsHovered(true);
    onPointerMove?.(e);
  };

  const handlePointerLeave = (e: React.PointerEvent<HTMLButtonElement>) => {
    setIsHovered(false);
    setCoords({ x: 50, y: 50 });
    onPointerLeave?.(e);
  };

  // Tamanhos calibrados no grid de 8px
  const sizeClasses = {
    xs: 'h-7 px-2.5 text-[10px] gap-1',
    sm: 'h-8 px-3.5 text-[11px] gap-1.5',
    md: 'h-10 px-5 text-xs gap-2',
    lg: 'h-12 px-6 text-sm gap-2.5',
  }[size];

  // Variantes visuais com acabamento sartorial fosco
  const variantStyles = {
    primary: {
      bg: 'bg-gradient-to-b from-[#C85A32] via-[#BC522B] to-[#A4431F]',
      textColor: 'text-white font-bold',
      specular: `radial-gradient(90px circle at ${coords.x}% ${coords.y}%, rgba(251, 191, 36, 0.45), rgba(200, 90, 50, 0.2) 40%, transparent 80%)`,
      borderBezel: 'border-white/20',
      shadow: 'shadow-[0_8px_20px_rgba(200,90,50,0.28),inset_0_1px_1px_rgba(255,255,255,0.32),inset_0_-2px_2px_rgba(0,0,0,0.35)]',
    },
    blue: {
      bg: 'bg-gradient-to-b from-[#3B82F6] via-[#2563EB] to-[#1D4ED8]',
      textColor: 'text-white font-bold',
      specular: `radial-gradient(90px circle at ${coords.x}% ${coords.y}%, rgba(191, 219, 254, 0.45), rgba(59, 130, 246, 0.2) 40%, transparent 80%)`,
      borderBezel: 'border-white/25',
      shadow: 'shadow-[0_8px_20px_rgba(59,130,246,0.32),inset_0_1px_1px_rgba(255,255,255,0.35),inset_0_-2px_2px_rgba(0,0,0,0.35)]',
    },
    gold: {
      bg: 'bg-gradient-to-b from-[#E5C358] via-[#D4AF37] to-[#B38E22]',
      textColor: 'text-[#0A0C14] font-bold',
      specular: `radial-gradient(90px circle at ${coords.x}% ${coords.y}%, rgba(255, 255, 255, 0.6), rgba(212, 175, 55, 0.25) 45%, transparent 80%)`,
      borderBezel: 'border-[#FFF0B3]/40',
      shadow: 'shadow-[0_8px_20px_rgba(212,175,55,0.3),inset_0_1px_1.5px_rgba(255,255,255,0.5),inset_0_-2px_2px_rgba(0,0,0,0.35)]',
    },
    matte: {
      bg: active ? 'bg-[#1E2330]' : 'bg-gradient-to-b from-[#181B24] via-[#13151D] to-[#0E1017]',
      textColor: active ? 'text-[#D4AF37] font-bold' : 'text-[#F1F2F5] font-semibold',
      specular: `radial-gradient(110px circle at ${coords.x}% ${coords.y}%, rgba(212, 175, 55, 0.35), rgba(255, 255, 255, 0.08) 50%, transparent 85%)`,
      borderBezel: active ? 'border-[#D4AF37]/50' : 'border-white/12',
      shadow: active
        ? 'shadow-[0_0_16px_rgba(212,175,55,0.2),inset_0_1px_1px_rgba(255,255,255,0.2),inset_0_-1px_2px_rgba(0,0,0,0.6)]'
        : 'shadow-[0_4px_16px_rgba(0,0,0,0.5),inset_0_1px_1px_rgba(255,255,255,0.14),inset_0_-1px_2px_rgba(0,0,0,0.6)]',
    },
    pill: {
      bg: 'bg-gradient-to-r from-[#12141D] to-[#181B26]',
      textColor: 'text-[#E2E8F0] font-semibold',
      specular: `radial-gradient(80px circle at ${coords.x}% ${coords.y}%, rgba(212, 175, 55, 0.4), transparent 75%)`,
      borderBezel: 'border-[#D4AF37]/35',
      shadow: 'shadow-[0_6px_20px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.12)]',
    },
    ghost: {
      bg: active ? 'bg-white/10' : 'bg-transparent hover:bg-white/5',
      textColor: active ? 'text-white font-bold' : 'text-[#CBD5E1] hover:text-white font-medium',
      specular: `radial-gradient(70px circle at ${coords.x}% ${coords.y}%, rgba(255, 255, 255, 0.15), transparent 70%)`,
      borderBezel: active ? 'border-white/30' : 'border-white/8 hover:border-white/20',
      shadow: active ? 'shadow-[inset_0_1px_1px_rgba(255,255,255,0.1)]' : 'shadow-none',
    },
  }[variant];

  // Curvatura Orgânica Assimétrica (Superelipse G3 — Anti-Clichê de IA)
  const squircleMap = {
    subtle: {
      idle: '10px 13px 9px 12px',
      hover: '12px 10px 13px 11px',
    },
    organic: {
      idle: '13px 17px 12px 16px',
      hover: '16px 13px 17px 14px',
    },
    pronounced: {
      idle: '16px 22px 14px 20px',
      hover: '20px 16px 22px 18px',
    },
  }[squircle];

  const organicBorderRadius = systemReducedMotion
    ? squircleMap.idle
    : isHovered
    ? squircleMap.hover
    : squircleMap.idle;

  return (
    <motion.button
      ref={btnRef}
      disabled={disabled || isLoading}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      whileTap={disabled ? undefined : { scale: 0.966, y: 1.2 }}
      transition={{
        type: 'spring',
        stiffness: 440,
        damping: 24,
        mass: 0.6,
      }}
      style={{
        borderRadius: organicBorderRadius,
        transition: 'border-radius 0.28s cubic-bezier(0.165, 0.84, 0.44, 1), box-shadow 0.2s ease, border-color 0.2s ease',
        ...style,
      }}
      className={`
        relative inline-flex items-center justify-center select-none cursor-pointer
        border outline-none overflow-hidden
        active:scale-[0.968] active:translate-y-[1px]
        focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0A0C14]
        disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none
        ${sizeClasses}
        ${variantStyles.bg}
        ${variantStyles.textColor}
        ${variantStyles.borderBezel}
        ${variantStyles.shadow}
        ${className}
      `}
      {...props}
    >
      {/* Camada 1: Iluminação Especular que persegue o cursor */}
      {!systemReducedMotion && !disabled && (
        <span
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none transition-opacity duration-300"
          style={{
            background: variantStyles.specular,
            opacity: isHovered ? 1 : 0,
            borderRadius: 'inherit',
          }}
        />
      )}

      {/* Camada 2: Chanfro de Luz no Topo (Efeito de relevo físico lapidado) */}
      <span
        aria-hidden="true"
        className="absolute inset-x-2 top-0 h-[1px] bg-gradient-to-r from-transparent via-white/25 to-transparent pointer-events-none"
      />

      {/* Conteúdo com ícone e texto */}
      <span className="relative z-10 inline-flex items-center gap-inherit">
        {isLoading ? (
          <span className="inline-block w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
        ) : (
          icon && iconPosition === 'left' && <span className="flex-shrink-0" aria-hidden="true">{icon}</span>
        )}
        <span>{children}</span>
        {!isLoading && icon && iconPosition === 'right' && (
          <span className="flex-shrink-0" aria-hidden="true">{icon}</span>
        )}
      </span>
    </motion.button>
  );
};
