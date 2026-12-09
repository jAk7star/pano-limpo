import React, { createContext, useContext } from 'react';
import { motion } from 'motion/react';
import {
  PulsingBorder,
  GrainGradient,
  PaperTexture,
  LiquidMetal,
} from '@paper-design/shaders-react';

export type ButtonShaderMode = 'pulsing-cyclic' | 'pulsing-hover' | 'liquid-metal' | 'grain' | 'none';
export type SurfaceShaderMode = 'none' | 'paper' | 'grain' | 'pulsing-hover';

export interface PulsingButtonTuning {
  color1: string;
  color2: string;
  useTwoColors: boolean;
  roundness: number;
  thickness: number;
  softness: number;
  intensity: number;
  bloom: number;
  spots: number;
  spotSize: number;
  pulse: number;
  smoke: number;
  smokeSize: number;
  speed: number;
}

export const DEFAULT_PULSING_TUNING: PulsingButtonTuning = {
  color1: '#F4F4F5',
  color2: '#22C55E',
  useTwoColors: true,
  roundness: 0.02,
  thickness: 0.14,
  softness: 0.65,
  intensity: 0.18,
  bloom: 0.15,
  spots: 2,
  spotSize: 0.35,
  pulse: 0.25,
  smoke: 0.4,
  smokeSize: 0.45,
  speed: 0.85,
};

export interface ShaderLabConfig {
  buttonShader: ButtonShaderMode;
  surfaceShader: SurfaceShaderMode;
  reducedMotion: boolean;
  buttonTuning: PulsingButtonTuning;
}

const defaultShaderLabConfig: ShaderLabConfig = {
  buttonShader: 'none',
  surfaceShader: 'none',
  reducedMotion: false,
  buttonTuning: DEFAULT_PULSING_TUNING,
};

export const ShaderLabContext = createContext<ShaderLabConfig>(defaultShaderLabConfig);

export const useShaderLab = (): ShaderLabConfig => useContext(ShaderLabContext);

interface ElementShaderLayerProps {
  mode: SurfaceShaderMode;
  isHovered?: boolean;
  colorBack?: string;
  roundness?: number;
}

/**
 * Camada reutilizável de shader para superfícies no Visual & Motion Lab Pano Limpo.
 * Em produção (surfaceShader='none'), retorna null com custo zero.
 */
export const ElementShaderLayer: React.FC<ElementShaderLayerProps> = ({
  mode,
  isHovered = false,
  colorBack = '#111214',
  roundness = 0.02,
}) => {
  const { reducedMotion } = useShaderLab();
  if (mode === 'none') return null;

  const baseStyle: React.CSSProperties = {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    pointerEvents: 'none',
  };

  if (mode === 'paper') {
    return (
      <span aria-hidden="true" className="absolute inset-0 pointer-events-none opacity-40">
        <PaperTexture
          colorBack={colorBack}
          colorPaper="#17191C"
          colorShadow="#090A0B"
          roughness={0.3}
          fiber={0.3}
          folds={0.15}
          blending={0.6}
          fit="cover"
          scale={1}
          speed={0}
          style={baseStyle}
        />
      </span>
    );
  }

  if (mode === 'grain') {
    return (
      <span aria-hidden="true" className="absolute inset-0 pointer-events-none opacity-45">
        <GrainGradient
          colorBack={colorBack}
          colors={['#111214', '#17191C', '#22C55E22', '#111214']}
          softness={0.75}
          intensity={0.25}
          noise={0.22}
          shape="corners"
          speed={reducedMotion ? 0 : 0.4}
          style={baseStyle}
        />
      </span>
    );
  }

  if (mode === 'pulsing-hover') {
    return (
      <motion.span
        aria-hidden="true"
        initial={false}
        animate={{ opacity: isHovered ? 1 : 0 }}
        transition={{ duration: reducedMotion ? 0 : 0.2, ease: 'easeOut' }}
        className="absolute inset-0 pointer-events-none"
      >
        <PulsingBorder
          colors={['#22C55E', '#F4F4F5']}
          colorBack={colorBack}
          roundness={roundness}
          thickness={0.04}
          softness={0.65}
          aspectRatio="auto"
          intensity={0.15}
          bloom={0.15}
          spots={2}
          spotSize={0.35}
          pulse={0.3}
          smoke={0.2}
          smokeSize={0.4}
          speed={reducedMotion || !isHovered ? 0 : 0.9}
          scale={0.98}
          style={baseStyle}
        />
      </motion.span>
    );
  }

  return null;
};

export { LiquidMetal };
