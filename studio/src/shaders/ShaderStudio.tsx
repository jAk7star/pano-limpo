import React, { useEffect, useRef, useState } from 'react';
import {
  MeshGradient,
  GrainGradient,
  Waves,
  Swirl,
  SmokeRing,
  Voronoi,
  GodRays,
  PaperTexture,
} from '@paper-design/shaders-react';
import {
  Sparkles,
  Sliders,
  Palette,
  MousePointer,
  RotateCcw,
  Save,
  Check,
} from 'lucide-react';
import {
  ShaderTuning,
  SHADER_PRESETS,
  DEFAULT_SHADER_TUNING,
  ShaderType,
} from './presets.ts';
import { playMicroSound } from '../tokens/themeStore.ts';

interface ShaderStudioProps {
  activeTuning: ShaderTuning;
  onChange: (tuning: ShaderTuning) => void;
}

export const ShaderStudio: React.FC<ShaderStudioProps> = ({
  activeTuning,
  onChange,
}) => {
  const [savedSuccess, setSavedSuccess] = useState(false);

  const handleUpdate = (partial: Partial<ShaderTuning>) => {
    onChange({ ...activeTuning, ...partial });
  };

  const handleApplyPreset = (preset: ShaderTuning) => {
    playMicroSound('toggle');
    onChange(preset);
  };

  const handleSavePreset = () => {
    playMicroSound('generate');
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 2000);
  };

  return (
    <div className="space-y-6 text-sm">
      {/* Mini Preview do Shader */}
      <div className="relative h-32 rounded-xl overflow-hidden border border-white/10 shadow-glass-panel">
        <div className="absolute inset-0">
          <RenderShaderLayer tuning={activeTuning} />
        </div>
        <div className="absolute inset-0 bg-gradient-to-t from-[#090A0D]/80 via-transparent to-transparent pointer-events-none" />
        <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-xs font-mono text-white/90">
          <span className="font-semibold flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-copper-400" />
            {activeTuning.name}
          </span>
          <span className="text-white/60 uppercase">{activeTuning.type}</span>
        </div>
      </div>

      {/* Preset Library Buttons */}
      <div className="space-y-2">
        <label className="text-xs font-semibold uppercase tracking-wider text-white/50 flex items-center gap-1.5">
          <Palette className="w-3.5 h-3.5 text-copper-400" />
          Biblioteca de Presets WebGL
        </label>
        <div className="grid grid-cols-2 gap-2">
          {SHADER_PRESETS.map((p) => {
            const isSelected = activeTuning.id === p.id;
            return (
              <button
                key={p.id}
                onClick={() => handleApplyPreset(p)}
                className={`p-2.5 rounded-lg text-left text-xs font-medium border transition-all flex flex-col gap-1 ${
                  isSelected
                    ? 'bg-copper-500/20 border-copper-500 text-white shadow-glow-copper'
                    : 'bg-[#14161F] border-white/5 text-white/70 hover:bg-white/5 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: p.color1 }}
                  />
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: p.color2 }}
                  />
                  {p.color4 && (
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: p.color4 }}
                    />
                  )}
                </div>
                <span className="truncate">{p.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tipo de Motor Shader */}
      <div className="space-y-2">
        <label className="text-xs font-semibold uppercase tracking-wider text-white/50">
          Tipo de Superfície WebGL
        </label>
        <select
          value={activeTuning.type}
          onChange={(e) =>
            handleUpdate({ type: e.target.value as ShaderType })
          }
          className="w-full glass-input rounded-lg px-3 py-2 text-xs font-mono"
        >
          <option value="mesh">MeshGradient (Gradiente Dinâmico)</option>
          <option value="grain">GrainGradient (Gradiente Granulado)</option>
          <option value="waves">Waves (Ondas Quânticas)</option>
          <option value="swirl">Swirl (Vórtice Fluido)</option>
          <option value="smoke">SmokeRing (Fumaça & Névoa)</option>
          <option value="voronoi">Voronoi (Células Orgânicas)</option>
          <option value="godrays">GodRays (Raios de Luz Volumétricos)</option>
          <option value="paper">PaperTexture (Textura Editorial)</option>
          <option value="none">Nenhum (Só Cor Sólida)</option>
        </select>
      </div>

      {/* Paleta de Cores do Shader */}
      <div className="space-y-2">
        <label className="text-xs font-semibold uppercase tracking-wider text-white/50">
          Paradas de Cor (Multi-Stop Ramps)
        </label>
        <div className="grid grid-cols-2 gap-3">
          <ColorPickerInput
            label="Cor Primária"
            value={activeTuning.color1}
            onChange={(c) => handleUpdate({ color1: c })}
          />
          <ColorPickerInput
            label="Cor Secundária"
            value={activeTuning.color2}
            onChange={(c) => handleUpdate({ color2: c })}
          />
          <ColorPickerInput
            label="Cor Terciária"
            value={activeTuning.color3 || '#181A20'}
            onChange={(c) => handleUpdate({ color3: c })}
          />
          <ColorPickerInput
            label="Acento / Brilho"
            value={activeTuning.color4 || '#FFB59C'}
            onChange={(c) => handleUpdate({ color4: c })}
          />
        </div>
      </div>

      {/* Sliders Granulares */}
      <div className="space-y-3 pt-2 border-t border-white/5">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold uppercase tracking-wider text-white/50 flex items-center gap-1.5">
            <Sliders className="w-3.5 h-3.5 text-copper-400" />
            Parâmetros Físicos
          </label>
          <button
            onClick={() => handleApplyPreset(DEFAULT_SHADER_TUNING)}
            title="Resetar para o padrão"
            className="text-[11px] text-white/40 hover:text-white flex items-center gap-1"
          >
            <RotateCcw className="w-3 h-3" />
            Reset
          </button>
        </div>

        <SliderControl
          label="Velocidade da Animação"
          value={activeTuning.speed}
          min={0.1}
          max={3.0}
          step={0.1}
          unit="x"
          onChange={(v) => handleUpdate({ speed: v })}
        />

        <SliderControl
          label="Frequência do Ruído"
          value={activeTuning.noiseScale}
          min={0.2}
          max={3.5}
          step={0.1}
          unit=""
          onChange={(v) => handleUpdate({ noiseScale: v })}
        />

        <SliderControl
          label="Distorção / Turbulência"
          value={activeTuning.distortion}
          min={0.0}
          max={1.5}
          step={0.05}
          unit=""
          onChange={(v) => handleUpdate({ distortion: v })}
        />

        <SliderControl
          label="Intensidade do Grain"
          value={activeTuning.grain}
          min={0.0}
          max={0.8}
          step={0.02}
          unit=""
          onChange={(v) => handleUpdate({ grain: v })}
        />

        <SliderControl
          label="Bloom / Glow"
          value={activeTuning.bloom}
          min={0.0}
          max={1.0}
          step={0.05}
          unit=""
          onChange={(v) => handleUpdate({ bloom: v })}
        />

        <SliderControl
          label="Opacidade da Camada"
          value={activeTuning.opacity}
          min={0.1}
          max={1.0}
          step={0.05}
          unit=""
          onChange={(v) => handleUpdate({ opacity: v })}
        />

        {/* Toggle Mouse Reactivo */}
        <div className="flex items-center justify-between p-2.5 rounded-lg bg-[#14161F] border border-white/5">
          <div className="flex items-center gap-2">
            <MousePointer className="w-4 h-4 text-cyan-400" />
            <div>
              <div className="text-xs font-medium text-white">Reatividade ao Mouse</div>
              <div className="text-[10px] text-white/50">Distorce a malha com o ponteiro</div>
            </div>
          </div>
          <button
            onClick={() =>
              handleUpdate({ reactiveMouse: !activeTuning.reactiveMouse })
            }
            className={`w-9 h-5 rounded-full p-0.5 transition-colors ${
              activeTuning.reactiveMouse ? 'bg-cyan-500' : 'bg-white/20'
            }`}
          >
            <div
              className={`w-4 h-4 rounded-full bg-white transition-transform ${
                activeTuning.reactiveMouse ? 'translate-x-4' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </div>

      {/* Salvar Preset */}
      <button
        onClick={handleSavePreset}
        className="w-full py-2.5 px-4 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-white/90 hover:text-white flex items-center justify-center gap-2 transition-all"
      >
        {savedSuccess ? (
          <>
            <Check className="w-3.5 h-3.5 text-emerald-400" />
            <span className="text-emerald-400">Preset Salvo no Studio!</span>
          </>
        ) : (
          <>
            <Save className="w-3.5 h-3.5 text-copper-400" />
            Salvar Configuração Atual
          </>
        )}
      </button>
    </div>
  );
};

export const RenderShaderLayer: React.FC<{ tuning: ShaderTuning }> = ({
  tuning,
}) => {
  const { type, color1, color2, color3, color4, speed, distortion } = tuning;
  const containerRef = useRef<HTMLDivElement>(null);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [isVisible, setIsVisible] = useState(true);
  const [isTabActive, setIsTabActive] = useState(
    typeof document === 'undefined' ? true : !document.hidden
  );
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onVisibility = () => setIsTabActive(!document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]) setIsVisible(entries[0].isIntersecting);
      },
      { threshold: 0.01 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onRestored = () => setContextLost(false);
    el.addEventListener('webglcontextlost', onLost, true);
    el.addEventListener('webglcontextrestored', onRestored, true);
    return () => {
      el.removeEventListener('webglcontextlost', onLost, true);
      el.removeEventListener('webglcontextrestored', onRestored, true);
    };
  }, []);

  const effectiveSpeed =
    prefersReducedMotion || !isVisible || !isTabActive ? 0 : speed;
  const effectiveDistortion = prefersReducedMotion ? 0 : distortion;

  if (type === 'none' || contextLost) {
    return (
      <div
        ref={containerRef}
        aria-hidden="true"
        className="w-full h-full"
        style={{
          background: `linear-gradient(135deg, ${color1} 0%, ${color3 || color2} 100%)`,
          opacity: tuning.opacity,
        }}
      />
    );
  }

  const wrapperStyle: React.CSSProperties = {
    width: '100%',
    height: '100%',
    position: 'absolute',
    inset: 0,
    opacity: tuning.opacity,
  };

  const shaderStyle: React.CSSProperties = {
    width: '100%',
    height: '100%',
    position: 'absolute',
    inset: 0,
    display: 'block',
  };

  const colors = [color1, color2, color3 || '#181A20', color4 || '#FFB59C'];

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="w-full h-full absolute inset-0 pointer-events-none overflow-hidden"
      style={wrapperStyle}
    >
      {type === 'mesh' && (
        <MeshGradient
          colors={colors}
          speed={effectiveSpeed}
          distortion={effectiveDistortion}
          style={shaderStyle}
          className="w-full h-full absolute inset-0"
        />
      )}
      {type === 'grain' && (
        <GrainGradient
          colorBack={color3 || '#0E0F12'}
          colors={[color1, color2, color4 || '#C85A32']}
          speed={effectiveSpeed}
          intensity={0.35}
          noise={tuning.grain}
          style={shaderStyle}
          className="w-full h-full absolute inset-0"
        />
      )}
      {type === 'waves' && (
        <Waves
          colorFront={color1}
          colorBack={color2}
          shape={0.4}
          frequency={0.5 * (effectiveSpeed || 0.4)}
          amplitude={0.45}
          style={shaderStyle}
          className="w-full h-full absolute inset-0"
        />
      )}
      {type === 'swirl' && (
        <Swirl
          colorBack={color3 || '#0E0F12'}
          colors={[color1, color2, color4 || '#C85A32']}
          speed={effectiveSpeed}
          style={shaderStyle}
          className="w-full h-full absolute inset-0"
        />
      )}
      {type === 'smoke' && (
        <SmokeRing
          colorBack={color3 || '#0E0F12'}
          colors={[color1, color2, color4 || '#C85A32']}
          speed={effectiveSpeed}
          style={shaderStyle}
          className="w-full h-full absolute inset-0"
        />
      )}
      {type === 'voronoi' && (
        <Voronoi
          colors={[color1, color2]}
          colorGlow={color4 || `${color1}33`}
          colorGap={color3 || '#0E0F12'}
          distortion={effectiveDistortion}
          speed={effectiveSpeed}
          style={shaderStyle}
          className="w-full h-full absolute inset-0"
        />
      )}
      {type === 'godrays' && (
        <GodRays
          colorBack={color3 || '#0E0F12'}
          colorBloom={color1}
          colors={[color1, color2, color4 || '#FFB59C']}
          speed={effectiveSpeed}
          style={shaderStyle}
          className="w-full h-full absolute inset-0"
        />
      )}
      {type === 'paper' && (
        <PaperTexture
          colorBack={color3 || '#0E0F12'}
          colorPaper={color1}
          colorShadow={color2}
          speed={effectiveSpeed}
          style={shaderStyle}
          className="w-full h-full absolute inset-0"
        />
      )}
    </div>
  );
};

const ColorPickerInput: React.FC<{
  label: string;
  value: string;
  onChange: (val: string) => void;
}> = ({ label, value, onChange }) => {
  return (
    <div className="p-2 rounded-lg bg-[#14161F] border border-white/5 space-y-1">
      <div className="text-[10px] text-white/50">{label}</div>
      <div className="flex items-center gap-2">
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-5 h-5 rounded cursor-pointer border-0 bg-transparent p-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-copper-400"
        />
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full text-xs font-mono bg-transparent text-white rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-copper-400 uppercase"
        />
      </div>
    </div>
  );
};

const SliderControl: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  onChange: (val: number) => void;
}> = ({ label, value, min, max, step, unit, onChange }) => {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs text-white/70">
        <span>{label}</span>
        <span className="font-mono text-white/40">
          {value.toFixed(1)}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full accent-copper-500 h-1.5 bg-[#1F222E] rounded-lg cursor-pointer"
      />
    </div>
  );
};
