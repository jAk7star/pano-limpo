import React, { useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { Puck, Render, type Data } from '@measured/puck';
import '@measured/puck/puck.css';
import {
  MeshGradient,
  GrainGradient,
  PaperTexture,
  SmokeRing,
  Swirl,
  Voronoi,
  Waves,
} from '@paper-design/shaders-react';
import {
  Eye,
  Layers,
  RotateCcw,
  SlidersHorizontal,
  Code2,
  Check,
  X,
  Sun,
  Moon,
} from 'lucide-react';
import { fortunatoPuckConfig } from './puck.config.tsx';
import { initialLandingData } from './initialLandingData.ts';
import DynamicIslandNav from './components/DynamicIslandNav.tsx';
import { PanoLimpoMark } from '../popup/components/icons/CustomIcons.tsx';
import {
  getStoredTheme,
  setStoredTheme,
  applyDocumentTheme,
  type PanoLimpoTheme,
} from '../services/theme.ts';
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
  | 'none'
  | 'paper'
  | 'grain'
  | 'mesh'
  | 'smoke'
  | 'swirl'
  | 'voronoi'
  | 'waves';

const SHADER_PRESETS: { id: ShaderPresetId; label: string }[] = [
  { id: 'none', label: 'Sólido' },
  { id: 'paper', label: 'Paper' },
  { id: 'grain', label: 'Grain' },
  { id: 'mesh', label: 'Mesh' },
  { id: 'smoke', label: 'SmokeRing' },
  { id: 'swirl', label: 'Swirl' },
  { id: 'voronoi', label: 'Voronoi' },
  { id: 'waves', label: 'Waves' },
];

const BUTTON_SHADER_OPTIONS: { id: ButtonShaderMode; label: string }[] = [
  { id: 'none', label: 'Sólido' },
  { id: 'pulsing-cyclic', label: 'Pulsing (Cíclico)' },
  { id: 'pulsing-hover', label: 'Pulsing (Hover)' },
  { id: 'liquid-metal', label: 'LiquidMetal' },
  { id: 'grain', label: 'Grain' },
];

const SURFACE_SHADER_OPTIONS: { id: SurfaceShaderMode; label: string }[] = [
  { id: 'none', label: 'Nenhum' },
  { id: 'paper', label: 'Paper' },
  { id: 'grain', label: 'Grain' },
  { id: 'pulsing-hover', label: 'Pulsing (Hover)' },
];

const BUTTON_TUNING_PRESETS: { name: string; tuning: PulsingButtonTuning }[] = [
  {
    name: 'Monocromático + Verde',
    tuning: DEFAULT_PULSING_TUNING,
  },
  {
    name: 'Grafite Sólido',
    tuning: {
      color1: '#F4F4F5',
      color2: '#94A3B8',
      useTwoColors: true,
      roundness: 0.02,
      thickness: 0.08,
      softness: 0.55,
      intensity: 0.16,
      bloom: 0.12,
      spots: 2,
      spotSize: 0.35,
      pulse: 0.2,
      smoke: 0.25,
      smokeSize: 0.4,
      speed: 0.8,
    },
  },
  {
    name: 'Auditado Verde',
    tuning: {
      color1: '#22C55E',
      color2: '#16A34A',
      useTwoColors: true,
      roundness: 0.02,
      thickness: 0.12,
      softness: 0.65,
      intensity: 0.2,
      bloom: 0.2,
      spots: 3,
      spotSize: 0.4,
      pulse: 0.35,
      smoke: 0.4,
      smokeSize: 0.45,
      speed: 0.9,
    },
  },
  {
    name: 'Alerta Sintético',
    tuning: {
      color1: '#EF4444',
      color2: '#F4F4F5',
      useTwoColors: false,
      roundness: 0.02,
      thickness: 0.08,
      softness: 0.65,
      intensity: 0.2,
      bloom: 0.18,
      spots: 2,
      spotSize: 0.38,
      pulse: 0.3,
      smoke: 0.3,
      smokeSize: 0.45,
      speed: 0.95,
    },
  },
];

const LandingShaderBackdrop: React.FC<{
  preset: ShaderPresetId;
  reducedMotion: boolean;
  bgSpeed: number;
  theme: PanoLimpoTheme;
}> = ({ preset, reducedMotion, bgSpeed, theme }) => {
  if (preset === 'none' || theme === 'light') return null;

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
          colors={['#111214', '#17191C', '#1F2329', '#111214']}
          distortion={0.25}
          swirl={0.12}
          speed={effectiveSpeed * 0.3}
          style={commonStyle}
        />
      )}
      {preset === 'grain' && (
        <GrainGradient
          colorBack="#111214"
          colors={['#111214', '#17191C', '#22C55E22', '#111214']}
          softness={0.75}
          intensity={0.25}
          noise={0.22}
          shape="corners"
          speed={effectiveSpeed * 0.5}
          style={commonStyle}
        />
      )}
      {preset === 'smoke' && (
        <SmokeRing
          colorBack="#111214"
          colors={['#22C55E', '#3B3F47', '#17191C']}
          noiseScale={3}
          noiseIterations={8}
          radius={0.35}
          thickness={0.4}
          innerShape={0.7}
          scale={1.1}
          speed={effectiveSpeed * 0.45}
          style={commonStyle}
        />
      )}
      {preset === 'swirl' && (
        <Swirl
          colorBack="#111214"
          colors={['#111214', '#17191C', '#22C55E2A']}
          bandCount={4}
          twist={0.12}
          center={0.25}
          proportion={0.5}
          softness={0.6}
          noiseFrequency={0.4}
          noise={0.2}
          speed={effectiveSpeed * 0.3}
          style={commonStyle}
        />
      )}
      {preset === 'voronoi' && (
        <Voronoi
          colors={['#17191C', '#24262B']}
          stepsPerColor={3}
          colorGlow="#22C55E1E"
          colorGap="#111214"
          distortion={0.35}
          gap={0.04}
          glow={0.1}
          scale={0.7}
          speed={effectiveSpeed * 0.4}
          style={commonStyle}
        />
      )}
      {preset === 'waves' && (
        <Waves
          colorFront="#24262B"
          colorBack="#111214"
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
          colorBack="#111214"
          colorPaper="#17191C"
          colorShadow="#090A0B"
          roughness={0.3}
          fiber={0.3}
          folds={0.2}
          blending={0.6}
          fit="cover"
          scale={1}
          speed={0}
          style={commonStyle}
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[#111214]/45 to-[#111214]" />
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
    <span className="text-[var(--pl-muted)] w-24 shrink-0">{label}</span>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(parseFloat(e.target.value))}
      className="flex-1 accent-[#22C55E] cursor-pointer h-1.5 bg-[var(--pl-border)]"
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
      className="w-14 px-1.5 py-0.5 rounded-none bg-[var(--pl-bg)] border border-[var(--pl-border)] text-right text-[var(--pl-text)] text-[10.5px] tabular-nums"
    />
  </label>
);

const LandingLabApp: React.FC = () => {
  const [data, setData] = useState<Data>(initialLandingData);
  const [mode, setMode] = useState<'preview' | 'edit'>('preview');
  const [theme, setTheme] = useState<PanoLimpoTheme>('dark');
  const [shaderPreset, setShaderPreset] = useState<ShaderPresetId>('none');
  const [buttonShader, setButtonShader] = useState<ButtonShaderMode>('none');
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
    getStoredTheme('dark').then((t) => {
      setTheme(t);
      applyDocumentTheme(t);
    });

    try {
      const raw = localStorage.getItem(PUCK_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Data;
        if (Array.isArray(parsed.content)) {
          parsed.content = parsed.content.map((block: any) => {
            if (block?.props?.badgeText && typeof block.props.badgeText === 'string') {
              if (/FORTUNATO|RADAR MASCULINO|PARCEIRO DO DRIP/i.test(block.props.badgeText)) {
                block.props.badgeText = 'PANO LIMPO — RAIO-X TÊXTIL & PREÇO 90D';
              } else {
                block.props.badgeText = block.props.badgeText.replace(/\s*•\s*/g, ' — ');
              }
            }
            if (block?.type === 'HeroBlock' && block?.props) {
              if (typeof block.props.ctaText === 'string' && /Testar Radar|Instalar Extens/i.test(block.props.ctaText)) {
                block.props.ctaText = 'Adicionar ao Chrome';
              }
              if (!block.props.ctaSubtext) {
                block.props.ctaSubtext = 'Extensão gratuita MV3 — Sem conta obrigatória';
              }
            }
            if (block?.type === 'ProductCard' && block?.props && !block.props.imageUrl) {
              block.props.imageUrl = './products/camisa-linho.svg';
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
      // ignora
    }
  }, []);

  const handleToggleTheme = () => {
    const next: PanoLimpoTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    setStoredTheme(next);
  };

  const handlePublish = (savedData: Data) => {
    setData(savedData);
    try {
      localStorage.setItem(PUCK_STORAGE_KEY, JSON.stringify(savedData));
    } catch {
      // ignora
    }
    setMode('preview');
  };

  const handleReset = () => {
    setData(initialLandingData);
    setButtonTuning(DEFAULT_PULSING_TUNING);
    setShaderPreset('none');
    setButtonShader('none');
    setSurfaceShader('none');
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
  colorBack="#111214"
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
      // ignora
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
        <div
          data-theme={theme}
          className="min-h-screen bg-[var(--pl-bg)] text-[var(--pl-text)] flex flex-col font-sans"
        >
          {/* Barra Superior Visual & Motion Lab Pano Limpo */}
          <header className="px-4 py-2 bg-[var(--pl-surface)] border-b border-[var(--pl-border)] flex items-center justify-between gap-3 flex-wrap sticky top-0 z-40">
            <div className="flex items-center gap-2.5">
              <PanoLimpoMark size={18} aria-hidden="true" />
              <span className="text-[11px] font-mono font-semibold uppercase tracking-wider text-[var(--pl-text)]">
                Pano Limpo · Visual Lab
              </span>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {mode === 'preview' && (
                <>
                  <div
                    className="flex items-center gap-1 bg-[var(--pl-bg)] p-1 rounded-none border border-[var(--pl-border)] flex-wrap"
                    role="group"
                    aria-label="Shader de fundo"
                  >
                    <span className="text-[10px] font-mono uppercase text-[var(--pl-muted)] px-1.5">
                      Fundo:
                    </span>
                    {SHADER_PRESETS.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        data-shader-preset={item.id}
                        onClick={() => setShaderPreset(item.id)}
                        className={`px-2 py-0.5 rounded-none text-[10.5px] font-mono transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22C55E] ${
                          shaderPreset === item.id
                            ? 'bg-[var(--pl-cta-bg)] text-[var(--pl-cta-fg)] font-semibold'
                            : 'text-[var(--pl-muted)] hover:text-[var(--pl-text)]'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>

                  <div
                    className="flex items-center gap-1 bg-[var(--pl-bg)] p-1 rounded-none border border-[var(--pl-border)]"
                    role="group"
                    aria-label="Shader do botão CTA"
                  >
                    <span className="text-[10px] font-mono uppercase text-[var(--pl-muted)] px-1.5">
                      Botão:
                    </span>
                    {BUTTON_SHADER_OPTIONS.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        data-button-shader={item.id}
                        onClick={() => setButtonShader(item.id)}
                        className={`px-2 py-0.5 rounded-none text-[10.5px] font-mono transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22C55E] ${
                          buttonShader === item.id
                            ? 'bg-[var(--pl-cta-bg)] text-[var(--pl-cta-fg)] font-semibold'
                            : 'text-[var(--pl-muted)] hover:text-[var(--pl-text)]'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>

                  <div
                    className="flex items-center gap-1 bg-[var(--pl-bg)] p-1 rounded-none border border-[var(--pl-border)]"
                    role="group"
                    aria-label="Shader de superfícies"
                  >
                    <span className="text-[10px] font-mono uppercase text-[var(--pl-muted)] px-1.5">
                      Cards:
                    </span>
                    {SURFACE_SHADER_OPTIONS.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        data-surface-shader={item.id}
                        onClick={() => setSurfaceShader(item.id)}
                        className={`px-2 py-0.5 rounded-none text-[10.5px] font-mono transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22C55E] ${
                          surfaceShader === item.id
                            ? 'bg-[var(--pl-cta-bg)] text-[var(--pl-cta-fg)] font-semibold'
                            : 'text-[var(--pl-muted)] hover:text-[var(--pl-text)]'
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
                    className={`h-8 px-3 rounded-none border text-xs font-mono font-medium flex items-center gap-1.5 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22C55E] ${
                      inspectorOpen
                        ? 'bg-[var(--pl-cta-bg)] border-[var(--pl-cta-bg)] text-[var(--pl-cta-fg)]'
                        : 'bg-[var(--pl-bg)] hover:bg-[var(--pl-surface-alt)] border-[var(--pl-border)] text-[var(--pl-text)]'
                    }`}
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    <span>Inspector</span>
                  </button>
                </>
              )}

              <button
                type="button"
                id="lab-toggle-theme"
                onClick={handleToggleTheme}
                aria-label={theme === 'dark' ? 'Alternar Lab para tema claro' : 'Alternar Lab para tema escuro'}
                className="h-8 px-2.5 rounded-none bg-[var(--pl-bg)] hover:bg-[var(--pl-surface-alt)] border border-[var(--pl-border)] text-xs font-mono text-[var(--pl-text-secondary)] hover:text-[var(--pl-text)] flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22C55E]"
              >
                {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                <span>{theme === 'dark' ? 'Claro' : 'Escuro'}</span>
              </button>

              <button
                type="button"
                id="lab-toggle-mode"
                onClick={() => setMode(mode === 'preview' ? 'edit' : 'preview')}
                className="h-8 px-3 rounded-none bg-[var(--pl-bg)] hover:bg-[var(--pl-surface-alt)] border border-[var(--pl-border)] text-xs font-mono font-medium text-[var(--pl-text)] flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22C55E]"
              >
                {mode === 'preview' ? (
                  <>
                    <Layers className="w-3.5 h-3.5 text-[var(--pl-green)]" />
                    <span>Editar no Puck</span>
                  </>
                ) : (
                  <>
                    <Eye className="w-3.5 h-3.5 text-[var(--pl-green)]" />
                    <span>Ver Preview</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleReset}
                title="Restaurar conteúdo padrão"
                aria-label="Restaurar conteúdo padrão"
                className="h-8 px-2.5 rounded-none bg-[var(--pl-bg)] hover:bg-[var(--pl-surface-alt)] border border-[var(--pl-border)] text-xs text-[var(--pl-muted)] hover:text-[var(--pl-text)] flex items-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22C55E]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </header>

          {mode === 'preview' ? (
            <div className="relative flex-1 flex bg-[var(--pl-bg)] overflow-hidden">
              <main className="relative flex-1 bg-[var(--pl-bg)] overflow-hidden">
                <LandingShaderBackdrop
                  preset={shaderPreset}
                  reducedMotion={effectiveReducedMotion}
                  bgSpeed={bgSpeed}
                  theme={theme}
                />
                <div className="relative z-10 pt-4">
                  <DynamicIslandNav
                    items={[
                      { id: 'inicio', label: 'Início', href: '#top' },
                      { id: 'demonstracao', label: 'Como Funciona', href: '#demonstracao' },
                      { id: 'vitrine', label: 'Vitrine 90d', href: '#vitrine' },
                      { id: 'faq', label: 'FAQ', href: '#faq' },
                      { id: 'newsletter', label: 'Resumo', href: '#newsletter' },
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
                    className="w-80 shrink-0 bg-[var(--pl-surface)] border-l border-[var(--pl-border)] p-4 flex flex-col gap-4 overflow-y-auto z-30"
                  >
                    <div className="flex items-center justify-between pb-2 border-b border-[var(--pl-border)]">
                      <span className="text-xs font-mono font-semibold uppercase tracking-wider text-[var(--pl-text)]">
                        Shaders Inspector
                      </span>
                      <button
                        type="button"
                        onClick={() => setInspectorOpen(false)}
                        className="text-[var(--pl-muted)] hover:text-[var(--pl-text)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22C55E]"
                        aria-label="Fechar Inspector"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--pl-muted)] block">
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
                            className="px-2.5 py-1.5 rounded-none bg-[var(--pl-bg)] hover:bg-[var(--pl-surface-alt)] border border-[var(--pl-border)] text-[10.5px] font-mono text-[var(--pl-text-secondary)] hover:text-[var(--pl-text)] text-left cursor-pointer"
                          >
                            {p.name}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-2 border-t border-[var(--pl-border)] pt-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--pl-muted)]">
                          Cores do Botão
                        </span>
                        <label className="inline-flex items-center gap-1.5 text-[10.5px] font-mono text-[var(--pl-text-secondary)] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={buttonTuning.useTwoColors}
                            onChange={(e) => updateTuning('useTwoColors', e.target.checked)}
                            className="accent-[#22C55E]"
                          />
                          <span>2 cores</span>
                        </label>
                      </div>
                      <div className="flex items-center gap-2">
                        <label className="flex items-center gap-1.5 flex-1 bg-[var(--pl-bg)] border border-[var(--pl-border)] rounded-none px-2 py-1">
                          <input
                            type="color"
                            value={buttonTuning.color1}
                            onChange={(e) => updateTuning('color1', e.target.value)}
                            className="w-5 h-5 bg-transparent border-0 cursor-pointer"
                          />
                          <span className="text-[10.5px] font-mono text-[var(--pl-text)]">
                            {buttonTuning.color1}
                          </span>
                        </label>
                        {buttonTuning.useTwoColors && (
                          <label className="flex items-center gap-1.5 flex-1 bg-[var(--pl-bg)] border border-[var(--pl-border)] rounded-none px-2 py-1">
                            <input
                              type="color"
                              value={buttonTuning.color2}
                              onChange={(e) => updateTuning('color2', e.target.value)}
                              className="w-5 h-5 bg-transparent border-0 cursor-pointer"
                            />
                            <span className="text-[10.5px] font-mono text-[var(--pl-text)]">
                              {buttonTuning.color2}
                            </span>
                          </label>
                        )}
                      </div>
                    </div>

                    <div className="space-y-2 border-t border-[var(--pl-border)] pt-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--pl-muted)]">
                          Parâmetros
                        </span>
                        <label
                          className="inline-flex items-center gap-1 text-[10px] font-mono text-[var(--pl-text-secondary)] cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={forceAnimateInLab}
                            onChange={(e) => setForceAnimateInLab(e.target.checked)}
                            className="accent-[#22C55E]"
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

                    <div className="space-y-2 border-t border-[var(--pl-border)] pt-3 mt-auto">
                      <button
                        type="button"
                        onClick={() => handleCopy('jsx')}
                        className="w-full h-9 rounded-none bg-[var(--pl-cta-bg)] text-[var(--pl-cta-fg)] hover:opacity-90 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        {copiedType === 'jsx' ? <Check className="w-3.5 h-3.5" /> : <Code2 className="w-3.5 h-3.5" />}
                        <span>{copiedType === 'jsx' ? 'JSX Copiado!' : 'Copiar JSX'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopy('json')}
                        className="w-full h-9 rounded-none bg-[var(--pl-bg)] hover:bg-[var(--pl-surface-alt)] border border-[var(--pl-border)] text-xs font-medium text-[var(--pl-text-secondary)] flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        {copiedType === 'json' ? <Check className="w-3.5 h-3.5 text-[var(--pl-green)]" /> : <Layers className="w-3.5 h-3.5" />}
                        <span>{copiedType === 'json' ? 'JSON Copiado!' : 'Exportar JSON Puck'}</span>
                      </button>
                    </div>
                  </motion.aside>
                )}
              </AnimatePresence>
            </div>
          ) : (
            <div className="flex-1 bg-white text-[#111214]">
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
