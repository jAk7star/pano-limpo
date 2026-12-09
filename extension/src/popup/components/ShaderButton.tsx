import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useMotionTemplate, useMotionValue, useSpring } from 'motion/react';
import { PulsingBorder, GrainGradient, LiquidMetal } from '@paper-design/shaders-react';
import { useShaderLab } from '../../editor/ShaderLabContext.tsx';

const SHADER_CANVAS_STYLE: React.CSSProperties = {
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
  pointerEvents: 'none',
};

interface ShaderButtonBaseProps {
  children: React.ReactNode;
  className?: string;
  href?: string;
  disabled?: boolean;
}

type ShaderButtonProps = ShaderButtonBaseProps &
  Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'className'> &
  Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'children' | 'className'>;

/**
 * CTA Pano Limpo (Visual & Motion Lab)
 * - Cantos retos (0px), alto contraste monocromático com suporte a tema Claro/Escuro via CSS vars.
 * - No Lab, permite alternar presets do Paper Shaders sem poluição visual.
 */
export const ShaderButton: React.FC<ShaderButtonProps> = ({
  children,
  className = '',
  href,
  disabled,
  onMouseEnter,
  onMouseLeave,
  ...props
}) => {
  const elRef = useRef<HTMLSpanElement>(null);
  const [isHovered, setIsHovered] = useState(false);
  const { buttonShader, buttonTuning, reducedMotion: labReducedMotion } = useShaderLab();

  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const springX = useSpring(rawX, { stiffness: 220, damping: 20, mass: 0.5 });
  const springY = useSpring(rawY, { stiffness: 220, damping: 20, mass: 0.5 });

  const rawSx = useMotionValue(50);
  const rawSy = useMotionValue(50);
  const springSx = useSpring(rawSx, { stiffness: 260, damping: 26 });
  const springSy = useSpring(rawSy, { stiffness: 260, damping: 26 });

  const spotlightBg = useMotionTemplate`radial-gradient(110px circle at ${springSx}% ${springSy}%, rgba(244, 244, 245, 0.14), transparent 70%)`;

  useEffect(() => {
    if (labReducedMotion) {
      rawX.set(0);
      rawY.set(0);
      rawSx.set(50);
      rawSy.set(50);
      springX.jump(0);
      springY.jump(0);
    }
  }, [labReducedMotion, rawX, rawY, rawSx, rawSy, springX, springY]);

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (disabled || labReducedMotion || !elRef.current) return;
    const rect = elRef.current.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width;
    const relY = (e.clientY - rect.top) / rect.height;

    rawX.set((relX - 0.5) * 12);
    rawY.set((relY - 0.5) * 8);
    rawSx.set(relX * 100);
    rawSy.set(relY * 100);
  };

  const handleEnter = (e: React.MouseEvent<HTMLElement>) => {
    setIsHovered(true);
    if (href) {
      (onMouseEnter as React.MouseEventHandler<HTMLAnchorElement> | undefined)?.(
        e as React.MouseEvent<HTMLAnchorElement>
      );
    } else {
      (onMouseEnter as React.MouseEventHandler<HTMLButtonElement> | undefined)?.(
        e as React.MouseEvent<HTMLButtonElement>
      );
    }
  };

  const handleLeave = (e: React.MouseEvent<HTMLElement>) => {
    setIsHovered(false);
    rawX.set(0);
    rawY.set(0);
    rawSx.set(50);
    rawSy.set(50);
    if (href) {
      (onMouseLeave as React.MouseEventHandler<HTMLAnchorElement> | undefined)?.(
        e as React.MouseEvent<HTMLAnchorElement>
      );
    } else {
      (onMouseLeave as React.MouseEventHandler<HTMLButtonElement> | undefined)?.(
        e as React.MouseEvent<HTMLButtonElement>
      );
    }
  };

  const sharedClassName = `relative z-10 overflow-hidden isolate inline-flex items-center justify-center rounded-none bg-[var(--pl-cta-bg,#F4F4F5)] text-[var(--pl-cta-fg,#111214)] text-xs font-semibold px-5 py-2.5 border border-[var(--pl-cta-bg,#F4F4F5)] hover:opacity-90 transition-[border-color,background-color,opacity] duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22C55E] ${
    disabled ? 'opacity-50 pointer-events-none' : ''
  } ${className}`;

  const pulsingColors = useMemo(
    () =>
      buttonTuning.useTwoColors
        ? [buttonTuning.color1, buttonTuning.color2]
        : [buttonTuning.color1],
    [buttonTuning.useTwoColors, buttonTuning.color1, buttonTuning.color2]
  );

  const behindPulsingBorder =
    !disabled && (buttonShader === 'pulsing-hover' || buttonShader === 'pulsing-cyclic') ? (
      <span
        aria-hidden="true"
        className={`absolute -inset-[2px] rounded-none overflow-hidden pointer-events-none z-0 transition-opacity duration-300 ease-out ${
          buttonShader === 'pulsing-cyclic' || isHovered ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <PulsingBorder
          colors={pulsingColors}
          colorBack="#111214"
          roundness={buttonTuning.roundness}
          thickness={buttonTuning.thickness}
          softness={buttonTuning.softness}
          aspectRatio="auto"
          intensity={buttonTuning.intensity}
          bloom={buttonTuning.bloom}
          spots={buttonTuning.spots}
          spotSize={buttonTuning.spotSize}
          pulse={buttonTuning.pulse}
          smoke={buttonTuning.smoke}
          smokeSize={buttonTuning.smokeSize}
          speed={
            labReducedMotion || (buttonShader === 'pulsing-hover' && !isHovered)
              ? 0
              : isHovered
              ? Number((buttonTuning.speed * 1.25).toFixed(2))
              : buttonTuning.speed
          }
          scale={1}
          offsetX={0}
          marginLeft={0}
          marginRight={0}
          marginTop={0}
          marginBottom={0}
          style={SHADER_CANVAS_STYLE}
        />
      </span>
    ) : null;

  const labelTransition = labReducedMotion
    ? { duration: 0 }
    : { type: 'spring' as const, stiffness: 380, damping: 28 };
  const labelAnimate = { y: isHovered && !labReducedMotion ? '-100%' : '0%' };

  const innerContent = (
    <>
      {!disabled && buttonShader === 'liquid-metal' && (
        <span
          aria-hidden="true"
          className={`absolute inset-0 pointer-events-none transition-opacity duration-300 ease-out ${
            isHovered ? 'opacity-30' : 'opacity-0'
          }`}
        >
          <LiquidMetal
            colorBack="#17191C"
            colorTint="#22C55E"
            shape="none"
            distortion={0.05}
            repetition={2}
            softness={0.2}
            scale={1.4}
            speed={labReducedMotion || !isHovered ? 0 : 0.8}
            style={SHADER_CANVAS_STYLE}
          />
        </span>
      )}

      {!disabled && buttonShader === 'grain' && (
        <span aria-hidden="true" className="absolute inset-0 pointer-events-none opacity-45">
          <GrainGradient
            colorBack="#17191C"
            colors={['#17191C', '#24262B', '#22C55E33', '#111214']}
            softness={0.75}
            intensity={0.25}
            noise={0.25}
            shape="corners"
            speed={labReducedMotion ? 0 : isHovered ? 0.8 : 0.3}
            style={SHADER_CANVAS_STYLE}
          />
        </span>
      )}

      <motion.span
        aria-hidden="true"
        style={{ background: spotlightBg }}
        initial={false}
        animate={{ opacity: isHovered && !labReducedMotion ? 1 : 0 }}
        transition={{ duration: labReducedMotion ? 0 : 0.2 }}
        className="absolute inset-0 pointer-events-none"
      />

      <span className="relative z-10 overflow-hidden inline-flex flex-col h-5 leading-5 pointer-events-none">
        <motion.span initial={false} animate={labelAnimate} transition={labelTransition}>
          {children}
        </motion.span>
        <motion.span
          aria-hidden="true"
          initial={false}
          animate={labelAnimate}
          transition={labelTransition}
        >
          {children}
        </motion.span>
      </span>
    </>
  );

  const interactiveElement = href ? (
    <a
      href={href}
      className={sharedClassName}
      {...(props as React.AnchorHTMLAttributes<HTMLAnchorElement>)}
    >
      {innerContent}
    </a>
  ) : (
    <button
      type="button"
      disabled={disabled}
      className={sharedClassName}
      {...(props as React.ButtonHTMLAttributes<HTMLButtonElement>)}
    >
      {innerContent}
    </button>
  );

  return (
    <motion.span
      ref={elRef}
      onPointerMove={handlePointerMove}
      onMouseEnter={handleEnter}
      onMouseLeave={handleLeave}
      style={{ x: labReducedMotion ? 0 : springX, y: labReducedMotion ? 0 : springY }}
      whileTap={disabled || labReducedMotion ? undefined : { y: 1 }}
      className="js-animate-element group relative inline-flex isolate will-change-transform"
    >
      {behindPulsingBorder}
      {interactiveElement}
    </motion.span>
  );
};
