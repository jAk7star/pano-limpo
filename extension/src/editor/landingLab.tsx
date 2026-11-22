import React, { useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { Puck, Render, type Data } from '@measured/puck';
import '@measured/puck/puck.css';
import {
  MeshGradient,
  GrainGradient,
  GodRays,
  PaperTexture,
  SmokeRing,
  Swirl,
  Voronoi,
  Waves,
} from '@paper-design/shaders-react';
import {
  Sparkles,
  Eye,
  Layers,
  RotateCcw,
  SlidersHorizontal,
  Code2,
  Check,
  X,
} from 'lucide-react';
import { fortunatoPuckConfig } from './puck.config.tsx';
import { initialLandingData } from './initialLandingData.ts';
import DynamicIslandNav from './components/DynamicIslandNav.tsx';
import {
  ShaderLabContext,
  DEFAULT_PULSING_TUNING,
  type ButtonShaderMode,
  type SurfaceShaderMode,
  type PulsingButtonTuning,
} from './ShaderLabContext.tsx';
import '../styles/main.css';

const PUCK_STORAGE_KEY = 'fortunato_puck_landing_data';

type ShaderPresetId =
  | 'mesh'
  | 'grain'
  | 'godrays'
  | 'smoke'
  | 'swirl'
  | 'voronoi'
  | 'waves'
  | 'paper'
  | 'none';

const SHADER_PRESETS: { id: ShaderPresetId; label: string }[] = [
  { id: 'mesh', label: 'Mesh' },
  { id: 'grain', label: 'Grain' },
  { id: 'godrays', label: 'GodRays' },
  { id: 'smoke', label: 'SmokeRing' },
  { id: 'swirl', label: 'Swirl' },
  { id: 'voronoi', label: 'Voronoi' },
  { id: 'waves', label: 'Waves' },
  { id: 'paper', label: 'Paper' },
  { id: 'none', label: 'Nenhum' },
];

const BUTTON_SHADER_OPTIONS: { id: ButtonShaderMode; label: string }[] = [
  { id: 'pulsing-cyclic', label: 'Pulsing (Cíclico)' },
  { id: 'pulsing-hover', label: 'Pulsing (Hover)' },
  { id: 'liquid-metal', label: 'LiquidMetal' },
  { id: 'grain', label: 'Grain' },
  { id: 'none', label: 'Só Tátil' },
];

const SURFACE_SHADER_OPTIONS: { id: SurfaceShaderMode; label: string }[] = [
  { id: 'none', label: 'Nenhum' },
  { id: 'paper', label: 'Paper' },
  { id: 'grain', label: 'Grain' },
  { id: 'pulsing-hover', label: 'Pulsing (Hover)' },
];

const BUTTON_TUNING_PRESETS: { name: string; tuning: PulsingButtonTuning }[] = [
  {
    name: 'Oliva / Terracota',
    tuning: DEFAULT_PULSING_TUNING,
  },
  {
    name: 'Âmbar Eclipse',
    tuning: {
      color1: '#fda10d',
      color2: '#C85A32',
      useTwoColors: false,
      roundness: 0.28,
      thickness: 0,
      softness: 0.75,
      intensity: 0.2,
      bloom: 0.45,
      spots: 3,
      spotSize: 0.4,
      pulse: 0.5,
      smoke: 1,
      smokeSize: 0,
      speed: 1,
    },
  },
  {
    name: 'Terracota Sólida',
    tuning: {
      color1: '#C85A32',
      color2: '#E46F45',
      useTwoColors: false,
      roundness: 0.35,
      thickness: 0.08,
      softness: 0.75,
      intensity: 0.2,
      bloom: 0.25,
      spots: 2,
      spotSize: 0.38,
      pulse: 0.4,
      smoke: 0.3,
      smokeSize: 0.6,
      speed: 1,
    },
  },
  {
    name: 'Obsidian Esmeralda',
    tuning: {
      color1: '#10B981',
      color2: '#059669',
      useTwoColors: true,
      roundness: 0.35,
      thickness: 0.14,
      softness: 0.75,
      intensity: 0.2,
      bloom: 0.25,
      spots: 3,
      spotSize: 0.42,
      pulse: 0.35,
      smoke: 0.5,
      smokeSize: 0.5,
      speed: 0.9,
    },
  },
];

const LandingShaderBackdrop: React.FC<{
  preset: ShaderPresetId;
  reducedMotion: boolean;
  bgSpeed: number;
}> = ({ preset, reducedMotion, bgSpeed }) => {
  if (preset === 'none') return null;

  const effectiveSpeed = reducedMotion ? 0 : bgSpeed;
  const commonStyle: React.CSSProperties = {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    pointerEvents: 'none',
  };

  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 overflow-hidden pointer-events-none select-none z-0"
    >
      {preset === 'mesh' && (
        <MeshGradient
          colors={['#0E0F12', '#16181D', '#2A150E', '#121316']}
          distortion={0.35}
          swirl={0.18}
          speed={effectiveSpeed * 0.35}
          style={commonStyle}
        />
      )}
      {preset === 'grain' && (
        <GrainGradient
          colorBack="#0E0F12"
          colors={['#16181D', '#2A1812', '#C85A3240', '#121316']}
          softness={0.75}
          intensity={0.35}
          noise={0.25}
          shape="corners"
          speed={effectiveSpeed * 0.6}
          style={commonStyle}
        />
      )}
      {preset === 'godrays' && (
        <GodRays
          colorBack="#0E0F12"
          colorBloom="#C85A32"
          colors={['#C85A3238', '#D9770626', '#E46F451A']}
          offsetX={0}
          offsetY={-0.55}
          density={0.35}
          spotty={0.3}
          midIntensity={0.35}
          midSize={0.2}
          intensity={0.55}
          bloom={0.3}
          speed={effectiveSpeed * 0.65}
          style={commonStyle}
        />
      )}
      {preset === 'smoke' && (
        <SmokeRing
          colorBack="#0E0F12"
          colors={['#C85A32', '#807d00', '#16181D']}
          noiseScale={3}
          noiseIterations={8}
          radius={0.35}
          thickness={0.45}
          innerShape={0.7}
          scale={1.1}
          speed={effectiveSpeed * 0.5}
          style={commonStyle}
        />
      )}
      {preset === 'swirl' && (
        <Swirl
          colorBack="#0E0F12"
          colors={['#16181D', '#2A150E', '#C85A3244']}
          bandCount={4}
          twist={0.15}
          center={0.25}
          proportion={0.5}
          softness={0.6}
          noiseFrequency={0.4}
          noise={0.2}
          speed={effectiveSpeed * 0.32}
          style={commonStyle}
        />
      )}
      {preset === 'voronoi' && (
        <Voronoi
          colors={['#1C120E', '#C85A3244']}
          stepsPerColor={3}
          colorGlow="#C85A3222"
          colorGap="#0E0F12"
          distortion={0.4}
          gap={0.04}
          glow={0.15}
          scale={0.7}
          speed={effectiveSpeed * 0.45}
          style={commonStyle}
        />
      )}
      {preset === 'waves' && (
        <Waves
          colorFront="#C85A3233"
          colorBack="#0E0F12"
          shape={0.4}
          frequency={0.5}
          amplitude={0.45}
          spacing={1.2}
          proportion={0.12}
          softness={0.6}
          scale={0.85}
          style={commonStyle}
        />
      )}
      {preset === 'paper' && (
        <PaperTexture
          colorBack="#0E0F12"
          colorPaper="#14161B"
          colorShadow="#090A0D"
          roughness={0.35}
          fiber={0.35}
          folds={0.25}
          blending={0.7}
          fit="cover"
          scale={1}
          speed={0}
          style={commonStyle}
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[#0E0F12]/40 to-[#0E0F12]" />
    </div>
  );
};

interface SliderRowProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (val: number) => void;
}

const SliderRow: React.FC<SliderRowProps> = ({ label, value, min, max, step, onChange }) => (
  <label className="flex items-center justify-between gap-2 text-[11px] font-mono">
    <span className="text-[#94A3B8] w-24 shrink-0">{label}</span>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(parseFloat(e.target.value))}
      className="flex-1 accent-[#C85A32] cursor-pointer h-1.5 bg-[#22242B] rounded-lg"
    />
    <input
      type="number"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => {
        const n = parseFloat(e.target.value);
        if (!Number.isNaN(n)) onChange(Math.min(max, Math.max(min, n)));
      }}
      className="w-14 px-1.5 py-0.5 rounded bg-[#0E0F12] border border-[#262830] text-right text-[#F1F2F5] text-[10.5px]"
    />
  </label>
);

const LandingLabApp: React.FC = () => {
  const [data, setData] = useState<Data>(initialLandingData);
  const [mode, setMode] = useState<'preview' | 'edit'>('preview');
  const [shaderPreset, setShaderPreset] = useState<ShaderPresetId>('mesh');
  const [buttonShader, setButtonShader] = useState<ButtonShaderMode>('pulsing-cyclic');
  const [surfaceShader, setSurfaceShader] = useState<SurfaceShaderMode>('none');
  const [buttonTuning, setButtonTuning] = useState<PulsingButtonTuning>(DEFAULT_PULSING_TUNING);
  const [bgSpeed, setBgSpeed] = useState<number>(1);
  const [inspectorOpen, setInspectorOpen] = useState<boolean>(false);
  const [copiedType, setCopiedType] = useState<'jsx' | 'json' | null>(null);
  const [osReducedMotion, setOsReducedMotion] = useState(false);
  const [forceAnimateInLab, setForceAnimateInLab] = useState(true);
  const [activeNav, setActiveNav] = useState('inicio');

  const effectiveReducedMotion = forceAnimateInLab ? false : osReducedMotion;

  useEffect(() => {
    try {
      const raw = localStorage.getItem(PUCK_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Data;
        // Normaliza slogans legados e garante imageUrl nos cards persistidos
        if (Array.isArray(parsed.content)) {
          parsed.content = parsed.content.map((block: any) => {
            if (block?.props?.badgeText && typeof block.props.badgeText === 'string') {
              if (
                /RADAR MASCULINO NO MERCADO LIVRE|PARCEIRO DO DRIP/i.test(block.props.badgeText)
              ) {
                block.props.badgeText = 'FORTUNATO — CUSTO-BENEFÍCIO COM AUTORIDADE';
              } else {
                block.props.badgeText = block.props.badgeText.replace(/\s*•\s*/g, ' — ');
              }
            }
            if (block?.type === 'HeroBlock' && block?.props) {
              if (
                typeof block.props.ctaText === 'string' &&
                /Testar Radar ao Vivo|Instalar Extens[aã]o Gratuita/i.test(block.props.ctaText)
              ) {
                block.props.ctaText = 'Ativar no Chrome';
              }
              if (!block.props.ctaSubtext) {
                block.props.ctaSubtext =
                  'Gratuito na Chrome Web Store — Zero cadastro obrigatório';
              }
            }
            if (block?.type === 'ProductCard' && block?.props && !block.props.imageUrl) {
              block.props.imageUrl = './products/camisa-linho.svg';
            }
            if (block?.props?.sponsorTag && typeof block.props.sponsorTag === 'string') {
              block.props.sponsorTag = block.props.sponsorTag.replace(/\s*•\s*/g, ' — ');
            }
            return block;
          });
        }
        setData(parsed);
      }
    } catch {
      // mantém payload inicial
    }

    try {
      const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      setOsReducedMotion(mq.matches);
      const onChange = (e: MediaQueryListEvent) => setOsReducedMotion(e.matches);
      mq.addEventListener?.('change', onChange);
      return () => mq.removeEventListener?.('change', onChange);
    } catch {
      // ignora em ambiente sem matchMedia
    }
  }, []);

  const handlePublish = (savedData: Data) => {
    setData(savedData);
    try {
      localStorage.setItem(PUCK_STORAGE_KEY, JSON.stringify(savedData));
    } catch {
      // ignora se storage estiver indisponível
    }
    setMode('preview');
  };

  const handleReset = () => {
    setData(initialLandingData);
    setButtonTuning(DEFAULT_PULSING_TUNING);
    setBgSpeed(1);
    try {
      localStorage.removeItem(PUCK_STORAGE_KEY);
    } catch {
      // ignora
    }
  };

  const buildJsxSnippet = () => {
    const colorsStr = buttonTuning.useTwoColors
      ? `["${buttonTuning.color1}", "${buttonTuning.color2}"]`
      : `["${buttonTuning.color1}"]`;
    return `<PulsingBorder
  colors={${colorsStr}}
  colorBack="#0E0F12"
  roundness={${buttonTuning.roundness}}
  thickness={${buttonTuning.thickness}}
  softness={${buttonTuning.softness}}
  aspectRatio="auto"
  intensity={${buttonTuning.intensity}}
  bloom={${buttonTuning.bloom}}
  spots={${buttonTuning.spots}}
  spotSize={${buttonTuning.spotSize}}
  pulse={${buttonTuning.pulse}}
  smoke={${buttonTuning.smoke}}
  smokeSize={${buttonTuning.smokeSize}}
  speed={${buttonTuning.speed}}
  scale={1}
/>`;
  };

  const handleCopy = async (type: 'jsx' | 'json') => {
    const payload = type === 'jsx' ? buildJsxSnippet() : JSON.stringify(data, null, 2);
    try {
      await navigator.clipboard.writeText(payload);
      setCopiedType(type);
      setTimeout(() => setCopiedType(null), 2000);
    } catch {
      // ignora sem clipboard
    }
  };

  const updateTuning = <K extends keyof PulsingButtonTuning>(
    key: K,
    val: PulsingButtonTuning[K]
  ) => {
    setButtonTuning((prev) => ({ ...prev, [key]: val }));
  };

  return (
    <ShaderLabContext.Provider
      value={{
        buttonShader,
        surfaceShader,
        reducedMotion: effectiveReducedMotion,
        buttonTuning,
      }}
    >
      <MotionConfig
        reducedMotion={effectiveReducedMotion ? 'always' : 'never'}
        transition={{ type: 'spring', stiffness: 340, damping: 28 }}
      >
        <div className="min-h-screen bg-[#0E0F12] text-[#F1F2F5] flex flex-col font-sans">
        {/* Barra do Simulador & Shader Lab Multi-Elemento */}
        <header className="px-4 py-2 bg-[#121316]/95 backdrop-blur border-b border-[#22242B] flex items-center justify-between gap-3 flex-wrap sticky top-0 z-40">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#C85A32]" />
            <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#F1F2F5]">
              Shader Lab
            </span>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {mode === 'preview' && (
              <>
                <div
                  className="flex items-center gap-1 bg-[#0E0F12] p-1 rounded-lg border border-[#22242B] flex-wrap"
                  role="group"
                  aria-label="Shader de fundo"
                >
                  <span className="text-[10px] font-mono uppercase text-[#94A3B8] px-1.5">
                    Fundo:
                  </span>
                  {SHADER_PRESETS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      data-shader-preset={item.id}
                      onClick={() => setShaderPreset(item.id)}
                      className={`px-2 py-0.5 rounded-md text-[10.5px] font-mono transition-colors cursor-pointer ${
                        shaderPreset === item.id
                          ? 'bg-[#C85A32] text-white font-semibold'
                          : 'text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <div
                  className="flex items-center gap-1 bg-[#0E0F12] p-1 rounded-lg border border-[#22242B]"
                  role="group"
                  aria-label="Shader do botão CTA"
                >
                  <span className="text-[10px] font-mono uppercase text-[#94A3B8] px-1.5">
                    Botão:
                  </span>
                  {BUTTON_SHADER_OPTIONS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      data-button-shader={item.id}
                      onClick={() => setButtonShader(item.id)}
                      className={`px-2 py-0.5 rounded-md text-[10.5px] font-mono transition-colors cursor-pointer ${
                        buttonShader === item.id
                          ? 'bg-[#C85A32] text-white font-semibold'
                          : 'text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <div
                  className="flex items-center gap-1 bg-[#0E0F12] p-1 rounded-lg border border-[#22242B]"
                  role="group"
                  aria-label="Shader dos cards e pílula"
                >
                  <span className="text-[10px] font-mono uppercase text-[#94A3B8] px-1.5">
                    Cards/Pílula:
                  </span>
                  {SURFACE_SHADER_OPTIONS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      data-surface-shader={item.id}
                      onClick={() => setSurfaceShader(item.id)}
                      className={`px-2 py-0.5 rounded-md text-[10.5px] font-mono transition-colors cursor-pointer ${
                        surfaceShader === item.id
                          ? 'bg-[#C85A32] text-white font-semibold'
                          : 'text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  id="lab-toggle-inspector"
                  onClick={() => setInspectorOpen((v) => !v)}
                  className={`h-8 px-3 rounded-lg border text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${
                    inspectorOpen
                      ? 'bg-[#C85A32] border-[#C85A32] text-white'
                      : 'bg-[#16181D] hover:bg-[#1E2028] border-[#262830] text-[#F1F2F5]'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>Inspector</span>
                </button>
              </>
            )}

            <button
              type="button"
              id="lab-toggle-mode"
              onClick={() => setMode(mode === 'preview' ? 'edit' : 'preview')}
              className="h-8 px-3 rounded-lg bg-[#16181D] hover:bg-[#1E2028] border border-[#262830] text-xs font-medium text-[#F1F2F5] flex items-center gap-1.5 cursor-pointer"
            >
              {mode === 'preview' ? (
                <>
                  <Layers className="w-3.5 h-3.5 text-[#C85A32]" />
                  <span>Editar no Puck</span>
                </>
              ) : (
                <>
                  <Eye className="w-3.5 h-3.5 text-[#C85A32]" />
                  <span>Ver Site Público</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleReset}
              title="Restaurar conteúdo padrão"
              className="h-8 px-2.5 rounded-lg bg-[#16181D] hover:bg-[#1E2028] border border-[#262830] text-xs text-[#94A3B8] hover:text-white flex items-center cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </header>

        {/* Área Principal + Painel Inspector Flutuante (estilo Paper Shaders Leva GUI) */}
        {mode === 'preview' ? (
          <div className="relative flex-1 flex bg-[#0E0F12] overflow-hidden">
            <main className="relative flex-1 bg-[#0E0F12] overflow-hidden">
              <LandingShaderBackdrop
                preset={shaderPreset}
                reducedMotion={effectiveReducedMotion}
                bgSpeed={bgSpeed}
              />
              <div className="relative z-10 pt-4">
                <DynamicIslandNav
                  items={[
                    { id: 'inicio', label: 'Início', href: '#top' },
                    { id: 'demonstracao', label: 'Como Funciona', href: '#demonstracao' },
                    { id: 'vitrine', label: 'Vitrine 90d', href: '#vitrine' },
                    { id: 'faq', label: 'FAQ', href: '#faq' },
                    { id: 'newsletter', label: 'Newsletter', href: '#newsletter' },
                  ]}
                  activeId={activeNav}
                  onSelect={setActiveNav}
                  reducedMotion={effectiveReducedMotion}
                />
                <Render config={fortunatoPuckConfig} data={data} />
              </div>
            </main>

            <AnimatePresence initial={false}>
              {inspectorOpen && (
                <motion.aside
                  key="shader-inspector"
                  initial={effectiveReducedMotion ? false : { opacity: 0, x: 24 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 24 }}
                  transition={
                    effectiveReducedMotion
                      ? { duration: 0 }
                      : { type: 'spring', stiffness: 360, damping: 30 }
                  }
                  aria-label="Paper Shaders Inspector"
                  className="w-80 shrink-0 bg-[#121316]/95 backdrop-blur border-l border-[#22242B] p-4 flex flex-col gap-4 overflow-y-auto z-30"
                >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-bold uppercase tracking-wider text-[#F1F2F5]">
                    Paper Shaders Inspector
                  </span>
                  <button
                    type="button"
                    onClick={() => setInspectorOpen(false)}
                    className="text-[#94A3B8] hover:text-white cursor-pointer"
                    aria-label="Fechar Inspector"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Presets rápidos do Botão */}
                <div className="space-y-1.5">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[#94A3B8] block">
                    Presets (PulsingBorder)
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {BUTTON_TUNING_PRESETS.map((p) => (
                      <button
                        key={p.name}
                        type="button"
                        onClick={() => {
                          setButtonShader('pulsing-cyclic');
                          setButtonTuning(p.tuning);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-[#16181D] hover:bg-[#1E2028] border border-[#262830] text-[10.5px] font-mono text-[#CBD5E1] hover:text-white text-left cursor-pointer"
                      >
                        {p.name}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Cores */}
                <div className="space-y-2 border-t border-[#22242B] pt-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-[#94A3B8]">
                      Cores do Botão
                    </span>
                    <label className="inline-flex items-center gap-1.5 text-[10.5px] font-mono text-[#CBD5E1] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={buttonTuning.useTwoColors}
                        onChange={(e) => updateTuning('useTwoColors', e.target.checked)}
                        className="accent-[#C85A32]"
                      />
                      <span>2 cores</span>
                    </label>
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="flex items-center gap-1.5 flex-1 bg-[#0E0F12] border border-[#262830] rounded-lg px-2 py-1">
                      <input
                        type="color"
                        value={buttonTuning.color1}
                        onChange={(e) => updateTuning('color1', e.target.value)}
                        className="w-5 h-5 rounded bg-transparent border-0 cursor-pointer"
                      />
                      <span className="text-[10.5px] font-mono text-[#F1F2F5]">
                        {buttonTuning.color1}
                      </span>
                    </label>
                    {buttonTuning.useTwoColors && (
                      <label className="flex items-center gap-1.5 flex-1 bg-[#0E0F12] border border-[#262830] rounded-lg px-2 py-1">
                        <input
                          type="color"
                          value={buttonTuning.color2}
                          onChange={(e) => updateTuning('color2', e.target.value)}
                          className="w-5 h-5 rounded bg-transparent border-0 cursor-pointer"
                        />
                        <span className="text-[10.5px] font-mono text-[#F1F2F5]">
                          {buttonTuning.color2}
                        </span>
                      </label>
                    )}
                  </div>
                </div>

                {/* Sliders de Animação & Forma */}
                <div className="space-y-2 border-t border-[#22242B] pt-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-[#94A3B8]">
                      Parâmetros em Tempo Real
                    </span>
                    <label
                      className="inline-flex items-center gap-1 text-[10px] font-mono text-[#CBD5E1] cursor-pointer"
                      title="Mantém animações contínuas no Lab mesmo se o sistema estiver com Reduzir Movimento ativo"
                    >
                      <input
                        type="checkbox"
                        checked={forceAnimateInLab}
                        onChange={(e) => setForceAnimateInLab(e.target.checked)}
                        className="accent-[#C85A32]"
                      />
                      <span>Forçar loop {osReducedMotion ? '(SO: reduzido)' : ''}</span>
                    </label>
                  </div>
                  <SliderRow label="bgSpeed" value={bgSpeed} min={0} max={3} step={0.1} onChange={setBgSpeed} />
                  <SliderRow label="speed" value={buttonTuning.speed} min={0} max={3} step={0.05} onChange={(v) => updateTuning('speed', v)} />
                  <SliderRow label="intensity" value={buttonTuning.intensity} min={0} max={1} step={0.05} onChange={(v) => updateTuning('intensity', v)} />
                  <SliderRow label="bloom" value={buttonTuning.bloom} min={0} max={1} step={0.05} onChange={(v) => updateTuning('bloom', v)} />
                  <SliderRow label="thickness" value={buttonTuning.thickness} min={0} max={1} step={0.02} onChange={(v) => updateTuning('thickness', v)} />
                  <SliderRow label="softness" value={buttonTuning.softness} min={0} max={1} step={0.05} onChange={(v) => updateTuning('softness', v)} />
                  <SliderRow label="roundness" value={buttonTuning.roundness} min={0} max={1} step={0.05} onChange={(v) => updateTuning('roundness', v)} />
                  <SliderRow label="spots" value={buttonTuning.spots} min={1} max={4} step={1} onChange={(v) => updateTuning('spots', v)} />
                  <SliderRow label="spotSize" value={buttonTuning.spotSize} min={0.1} max={1} step={0.05} onChange={(v) => updateTuning('spotSize', v)} />
                  <SliderRow label="pulse" value={buttonTuning.pulse} min={0} max={1} step={0.05} onChange={(v) => updateTuning('pulse', v)} />
                  <SliderRow label="smoke" value={buttonTuning.smoke} min={0} max={1} step={0.05} onChange={(v) => updateTuning('smoke', v)} />
                  <SliderRow label="smokeSize" value={buttonTuning.smokeSize} min={0} max={1} step={0.05} onChange={(v) => updateTuning('smokeSize', v)} />
                </div>

                {/* Exportação JSX & Puck JSON */}
                <div className="space-y-2 border-t border-[#22242B] pt-3 mt-auto">
                  <button
                    type="button"
                    onClick={() => handleCopy('jsx')}
                    className="w-full h-9 rounded-lg bg-[#C85A32] hover:bg-[#B54E28] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {copiedType === 'jsx' ? <Check className="w-3.5 h-3.5" /> : <Code2 className="w-3.5 h-3.5" />}
                    <span>{copiedType === 'jsx' ? 'JSX Copiado!' : 'Copiar JSX do Shader'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopy('json')}
                    className="w-full h-9 rounded-lg bg-[#16181D] hover:bg-[#1E2028] border border-[#262830] text-xs font-medium text-[#CBD5E1] flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {copiedType === 'json' ? <Check className="w-3.5 h-3.5 text-[#10B981]" /> : <Layers className="w-3.5 h-3.5" />}
                    <span>{copiedType === 'json' ? 'JSON Copiado!' : 'Exportar JSON Puck'}</span>
                  </button>
                </div>
                </motion.aside>
              )}
            </AnimatePresence>
          </div>
        ) : (
          <div className="flex-1 bg-white text-slate-900">
            <Puck config={fortunatoPuckConfig} data={data} onPublish={handlePublish} />
          </div>
        )}
        </div>
      </MotionConfig>
    </ShaderLabContext.Provider>
  );
};

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <LandingLabApp />
  </React.StrictMode>
);
