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
  color1: '#807d00',
  color2: '#ed4d02',
  useTwoColors: true,
  roundness: 0.35,
  thickness: 0.44,
  softness: 0.75,
  intensity: 0.2,
  bloom: 0.25,
  spots: 4,
  spotSize: 0.5,
  pulse: 0.25,
  smoke: 1,
  smokeSize: 0.6,
  speed: 1,
};

export interface ShaderLabConfig {
  buttonShader: ButtonShaderMode;
  surfaceShader: SurfaceShaderMode;
  reducedMotion: boolean;
  buttonTuning: PulsingButtonTuning;
}

const defaultShaderLabConfig: ShaderLabConfig = {
  buttonShader: 'pulsing-cyclic',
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
 * Camada reutilizável de shader para cards e pílulas no Shader Lab.
 * Em produção (surfaceShader='none'), retorna null com custo zero.
 */
export const ElementShaderLayer: React.FC<ElementShaderLayerProps> = ({
  mode,
  isHovered = false,
  colorBack = '#16181D',
  roundness = 0.2,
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
      <span aria-hidden="true" className="absolute inset-0 pointer-events-none opacity-45">
        <PaperTexture
          colorBack={colorBack}
          colorPaper="#1D2028"
          colorShadow="#0B0C0F"
          roughness={0.35}
          fiber={0.35}
          folds={0.2}
          blending={0.65}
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
      <span aria-hidden="true" className="absolute inset-0 pointer-events-none opacity-55">
        <GrainGradient
          colorBack={colorBack}
          colors={['#16181D', '#2A1812', '#C85A3238', '#121316']}
          softness={0.75}
          intensity={0.3}
          noise={0.25}
          shape="corners"
          speed={reducedMotion ? 0 : 0.45}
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
        transition={{ duration: reducedMotion ? 0 : 0.25, ease: 'easeOut' }}
        className="absolute inset-0 pointer-events-none"
      >
        <PulsingBorder
          colors={['#C85A32']}
          colorBack={colorBack}
          roundness={roundness}
          thickness={0.06}
          softness={0.75}
          aspectRatio="auto"
          intensity={0.2}
          bloom={0.25}
          spots={2}
          spotSize={0.38}
          pulse={0.4}
          smoke={0.3}
          smokeSize={0.6}
          speed={reducedMotion || !isHovered ? 0 : 1.0}
          scale={0.97}
          style={baseStyle}
        />
      </motion.span>
    );
  }

  return null;
};

export { LiquidMetal };
