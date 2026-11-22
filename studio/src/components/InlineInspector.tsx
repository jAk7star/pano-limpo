import React, { useState } from 'react';
import {
  Type,
  Atom,
  Layers,
  Wand2,
  X,
  Sparkles,
  Sliders,
  Palette,
  Check,
  Brain,
} from 'lucide-react';
import { playMicroSound } from '../tokens/themeStore.ts';
import { applyCopyMagic, CopyTone } from '../ai/magicActions.ts';
import { humanizeText } from '../ai/humanizerEngine.ts';

export type InlineTab = 'typo' | 'shader' | 'surface' | 'ai';

interface InlineInspectorProps {
  selectedBlockIndex: number | null;
  selectedBlockType: string | null;
  currentBlockProps?: any;
  onClose: () => void;
  onUpdateBlockStyle?: (styles: any) => void;
  onApplyCopyTransform?: (transformedText: string) => void;
  onOpenCopyLab?: () => void;
}

export const InlineInspector: React.FC<InlineInspectorProps> = ({
  selectedBlockIndex,
  selectedBlockType,
  currentBlockProps,
  onClose,
  onUpdateBlockStyle,
  onApplyCopyTransform,
  onOpenCopyLab,
}) => {
  const [activeTab, setActiveTab] = useState<InlineTab>('typo');
  const [activeGradient, setActiveGradient] = useState<string>(
    currentBlockProps?.textGradient || 'none'
  );
  const [selectedFont, setSelectedFont] = useState(
    currentBlockProps?.fontFamily || 'Syne, sans-serif'
  );
  const [textGlow, setTextGlow] = useState(false);
  const [activeLocalShader, setActiveLocalShader] = useState(
    currentBlockProps?.localShader || 'none'
  );
  const [magicFeedback, setMagicFeedback] = useState<string | null>(null);

  if (selectedBlockIndex === null || !selectedBlockType) return null;

  const activeText =
    currentBlockProps?.title ||
    currentBlockProps?.heading ||
    currentBlockProps?.headline ||
    currentBlockProps?.subtitle ||
    '';

  const handleApplyGradient = (gradClass: string) => {
    playMicroSound('toggle');
    setActiveGradient(gradClass);
    onUpdateBlockStyle?.({ textGradient: gradClass });
  };

  const handleApplyFont = (font: string) => {
    playMicroSound('toggle');
    setSelectedFont(font);
    onUpdateBlockStyle?.({ fontFamily: font });
  };

  const handleApplyLocalShader = (shaderId: string) => {
    playMicroSound('toggle');
    setActiveLocalShader(shaderId);
    onUpdateBlockStyle?.({ localShader: shaderId });
  };

  const handleMagicTone = (tone: CopyTone) => {
    playMicroSound('generate');
    const textToTransform = activeText || 'A Nova Dimensão do Design e Estética Digital';
    const transformed = applyCopyMagic(textToTransform, tone);
    onApplyCopyTransform?.(transformed);
    setMagicFeedback(`Tom "${tone}" aplicado!`);
    setTimeout(() => setMagicFeedback(null), 2000);
  };

  const handleHumanize = () => {
    playMicroSound('generate');
    const textToClean = activeText || 'Não é apenas um produto, é uma experiência única!';
    const result = humanizeText(textToClean);
    onApplyCopyTransform?.(result.humanized);
    const tellsMsg =
      result.detectedTells.length > 0
        ? `${result.detectedTells.length} tells removidos!`
        : 'Texto já humanizado!';
    setMagicFeedback(tellsMsg);
    setTimeout(() => setMagicFeedback(null), 2500);
  };

  return (
    <div className="absolute top-4 left-1/2 -translate-x-1/2 z-40 bg-[#12141C]/95 backdrop-blur-2xl border border-white/15 rounded-2xl shadow-2xl p-2.5 flex flex-col gap-2 min-w-[340px] max-w-[460px] animate-fadeIn text-xs select-none">
      {/* Top Header do Inspector Inline */}
      <div className="flex items-center justify-between pb-2 border-b border-white/10 px-1">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-copper-400 animate-ping" />
          <span className="font-bold text-white tracking-tight flex items-center gap-1.5">
            Inspector: <span className="text-copper-300 font-mono text-[11px]">{selectedBlockType}</span>
          </span>
        </div>

        {/* Abas Rápidas */}
        <div className="flex items-center gap-1 glass-pill p-0.5 rounded-lg">
          <button
            onClick={() => {
              playMicroSound('click');
              setActiveTab('typo');
            }}
            title="Tipografia & Gradientes nas Letras"
            className={`p-1.5 rounded-md transition-all ${
              activeTab === 'typo'
                ? 'bg-copper-500 text-white shadow-glow-copper'
                : 'text-white/50 hover:text-white'
            }`}
          >
            <Type className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={() => {
              playMicroSound('click');
              setActiveTab('shader');
            }}
            title="Superfície & Shaders WebGL"
            className={`p-1.5 rounded-md transition-all ${
              activeTab === 'shader'
                ? 'bg-copper-500 text-white shadow-glow-copper'
                : 'text-white/50 hover:text-white'
            }`}
          >
            <Atom className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={() => {
              playMicroSound('click');
              setActiveTab('surface');
            }}
            title="Vidro & Bordas"
            className={`p-1.5 rounded-md transition-all ${
              activeTab === 'surface'
                ? 'bg-copper-500 text-white shadow-glow-copper'
                : 'text-white/50 hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={() => {
              playMicroSound('click');
              setActiveTab('ai');
            }}
            title="IA Magic Wand"
            className={`p-1.5 rounded-md transition-all ${
              activeTab === 'ai'
                ? 'bg-copper-500 text-white shadow-glow-copper'
                : 'text-white/50 hover:text-white'
            }`}
          >
            <Wand2 className="w-3.5 h-3.5" />
          </button>
        </div>

        <button
          onClick={() => {
            playMicroSound('click');
            onClose();
          }}
          className="p-1 rounded-md text-white/40 hover:text-white hover:bg-white/5"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Conteúdo Dinâmico por Aba */}
      <div className="p-1">
        {/* ABA: TIPOGRAFIA */}
        {activeTab === 'typo' && (
          <div className="space-y-2.5">
            {/* Seletor de Fonte */}
            <div className="space-y-1">
              <label className="text-[10px] font-mono text-white/40 uppercase">Fonte Tipográfica</label>
              <select
                value={selectedFont}
                onChange={(e) => handleApplyFont(e.target.value)}
                className="w-full glass-input px-2.5 py-1.5 rounded-lg text-xs font-mono"
              >
                <option value="Syne, sans-serif">Syne (Luxo & Impacto)</option>
                <option value='"Space Grotesk", sans-serif'>Space Grotesk (Tech / Cyber)</option>
                <option value='"Plus Jakarta Sans", sans-serif'>Plus Jakarta Sans (SaaS Pro)</option>
                <option value="Inter, sans-serif">Inter (Editorial Neutro)</option>
                <option value='"JetBrains Mono", monospace'>JetBrains Mono (Código)</option>
              </select>
            </div>

            {/* Gradientes Metálicos para Texto */}
            <div className="space-y-1">
              <label className="text-[10px] font-mono text-white/40 uppercase">Gradiente Metálico</label>
              <div className="grid grid-cols-4 gap-1.5">
                {[
                  { id: 'none', label: 'Sólido', bg: 'bg-white' },
                  { id: 'gold', label: 'Ouro', bg: 'bg-gradient-to-r from-[#F7E7CE] to-[#D4AF37]' },
                  { id: 'copper', label: 'Cobre', bg: 'bg-gradient-to-r from-[#FFB59C] to-[#C85A32]' },
                  { id: 'cyan', label: 'Ciano', bg: 'bg-gradient-to-r from-[#22D3EE] to-[#10B981]' },
                ].map((g) => (
                  <button
                    key={g.id}
                    onClick={() => handleApplyGradient(g.id)}
                    className={`py-1.5 px-2 rounded-lg border text-center transition-all ${
                      activeGradient === g.id
                        ? 'border-copper-500 bg-copper-500/20'
                        : 'border-white/5 bg-white/5 hover:bg-white/10'
                    }`}
                  >
                    <div className={`w-full h-2 rounded-sm ${g.bg} mb-1`} />
                    <span className="text-[9px] font-medium text-white/80">{g.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Glow de Texto */}
            <div className="flex items-center justify-between pt-1">
              <span className="text-white/70 text-[11px]">Text Glow & Drop Shadow</span>
              <button
                onClick={() => {
                  playMicroSound('toggle');
                  setTextGlow(!textGlow);
                }}
                className={`w-8 h-4.5 rounded-full p-0.5 transition-colors ${
                  textGlow ? 'bg-copper-500' : 'bg-white/20'
                }`}
              >
                <div
                  className={`w-3.5 h-3.5 rounded-full bg-white transition-transform ${
                    textGlow ? 'translate-x-3.5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>
        )}

        {/* ABA: SHADER LOCAL */}
        {activeTab === 'shader' && (
          <div className="space-y-2.5">
            <label className="text-[10px] font-mono text-white/40 uppercase">Anexar Shader Local a Este Bloco</label>
            <div className="grid grid-cols-3 gap-1.5">
              {[
                { id: 'none', label: 'Nenhum' },
                { id: 'mesh', label: 'Mesh WebGL' },
                { id: 'waves', label: 'Ondas' },
                { id: 'pulsing', label: 'Borda Pulsante' },
                { id: 'paper', label: 'Textura Paper' },
                { id: 'grain', label: 'Granulação' },
              ].map((s) => (
                <button
                  key={s.id}
                  onClick={() => {
                    handleApplyLocalShader(s.id);
                  }}
                  className={`p-2 rounded-lg border text-center transition-all ${
                    activeLocalShader === s.id
                      ? 'bg-copper-500/20 border-copper-500 text-white'
                      : 'bg-white/5 border-white/5 text-white/60 hover:text-white'
                  }`}
                >
                  <span className="text-[10px] font-medium">{s.label}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* ABA: SUPERFÍCIE & VIDRO */}
        {activeTab === 'surface' && (
          <div className="space-y-2">
            <div className="flex justify-between items-center text-white/70">
              <span>Arredondamento dos Cantos</span>
              <span className="font-mono text-white/40">16px</span>
            </div>
            <div className="grid grid-cols-4 gap-1">
              {['0px', '8px', '16px', '24px'].map((r) => (
                <button
                  key={r}
                  onClick={() => playMicroSound('toggle')}
                  className="py-1 rounded bg-white/5 hover:bg-white/10 text-white/70 text-[10px] font-mono"
                >
                  {r}
                </button>
              ))}
            </div>

            <div className="flex justify-between items-center pt-2 text-white/70">
              <span>Desfoque de Vidro (Backdrop Blur)</span>
              <span className="font-mono text-copper-400">16px</span>
            </div>
          </div>
        )}

        {/* ABA: IA MAGIC WAND */}
        {activeTab === 'ai' && (
          <div className="space-y-2.5">
            {/* Botão de Humanização (Blader 26 Rules) */}
            <button
              onClick={handleHumanize}
              className="w-full p-2 rounded-lg bg-gradient-to-r from-copper-500/20 via-amber-500/15 to-copper-500/10 border border-copper-500/30 hover:border-copper-500/60 text-left flex items-center justify-between transition-all group"
            >
              <div className="flex items-center gap-2">
                <Sparkles className="w-3.5 h-3.5 text-copper-400 group-hover:rotate-12 transition-transform" />
                <div>
                  <div className="font-bold text-[11px] text-white">✨ Humanizar Texto (26 Regras)</div>
                  <div className="text-[9px] text-white/50">Corta "Not X but Y", clichês e tom robótico</div>
                </div>
              </div>
              <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-copper-500/20 text-copper-300">
                BLADER
              </span>
            </button>

            <label className="text-[10px] font-mono text-white/40 uppercase flex items-center gap-1">
              Tom de Redação & Posicionamento
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                onClick={() => handleMagicTone('luxury')}
                className="p-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/5 text-left text-white/80 hover:text-white transition-all"
              >
                <div className="font-semibold text-[10px] text-amber-300">✨ Obsidian Luxury</div>
                <div className="text-[9px] text-white/40">Tom exclusivo e refinado</div>
              </button>

              <button
                onClick={() => handleMagicTone('urgent')}
                className="p-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/5 text-left text-white/80 hover:text-white transition-all"
              >
                <div className="font-semibold text-[10px] text-copper-400">⚡ Alta Conversão</div>
                <div className="text-[9px] text-white/40">Urgência e clareza</div>
              </button>

              <button
                onClick={() => handleMagicTone('minimal')}
                className="p-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/5 text-left text-white/80 hover:text-white transition-all"
              >
                <div className="font-semibold text-[10px] text-cyan-300">⚪ Minimalista</div>
                <div className="text-[9px] text-white/40">Editorial direto ao ponto</div>
              </button>

              <button
                onClick={() => handleMagicTone('technical')}
                className="p-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/5 text-left text-white/80 hover:text-white transition-all"
              >
                <div className="font-semibold text-[10px] text-emerald-300">⚙️ Técnico & GPU</div>
                <div className="text-[9px] text-white/40">Foco em métricas e 60 FPS</div>
              </button>
            </div>

            {onOpenCopyLab && (
              <button
                onClick={() => {
                  playMicroSound('click');
                  onOpenCopyLab();
                }}
                className="w-full py-1.5 px-2.5 rounded-lg bg-copper-500/10 hover:bg-copper-500/20 border border-copper-500/20 text-copper-300 font-semibold text-[10px] flex items-center justify-center gap-1.5 transition-all"
              >
                <Brain className="w-3.5 h-3.5" />
                <span>Abrir Copy Lab Completo (Psico + SEO + PAS/AIDA)</span>
              </button>
            )}

            {magicFeedback && (
              <div className="p-1.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-mono text-center flex items-center justify-center gap-1 animate-fadeIn">
                <Check className="w-3 h-3" />
                {magicFeedback}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
