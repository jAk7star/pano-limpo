import React, { useState } from 'react';
import {
  Sparkles,
  Atom,
  Wand2,
  SlidersHorizontal,
  Brain,
  PanelRightClose,
  PanelRightOpen,
  CheckCircle2,
  Sliders,
  Flame,
  Gauge,
  Activity,
  ArrowRight,
} from 'lucide-react';
import { CopilotPanel } from '../ai/CopilotPanel.tsx';
import { ShaderStudio } from '../shaders/ShaderStudio.tsx';
import { ShaderTuning } from '../shaders/presets.ts';
import { DesignDials } from '../tokens/designDials.ts';
import type { Data } from '@measured/puck';
import type { StudioComponentProps } from '../puck/config.tsx';
import { playMicroSound } from '../tokens/themeStore.ts';

type RightTab = 'copilot' | 'shader-lab' | 'intelligence';

interface SidebarRightProps {
  currentData: Data<StudioComponentProps>;
  onApplyPuckData: (data: Data<StudioComponentProps>) => void;
  activeShader: ShaderTuning;
  onShaderChange: (tuning: ShaderTuning) => void;
  isOpen: boolean;
  onToggleOpen: () => void;
  onOpenUnslop?: () => void;
  onOpenDesignDials?: () => void;
  onOpenCopyLab?: () => void;
  designDials: DesignDials;
  onApplyDials: (dials: DesignDials) => void;
}

export const SidebarRight: React.FC<SidebarRightProps> = ({
  currentData,
  onApplyPuckData,
  activeShader,
  onShaderChange,
  isOpen,
  onToggleOpen,
  onOpenUnslop,
  onOpenDesignDials,
  onOpenCopyLab,
  designDials,
  onApplyDials,
}) => {
  const [activeTab, setActiveTab] = useState<RightTab>('copilot');

  // Strip recolhido slim (36px)
  if (!isOpen) {
    return (
      <aside className="w-10 border-l border-white/10 bg-[#0C0E14] flex flex-col items-center py-3 select-none z-20 h-full transition-all">
        <button
          onClick={() => {
            playMicroSound('click');
            onToggleOpen();
          }}
          title="Expandir Painel Direito (Atalho: ])"
          className="p-2 rounded-lg text-copper-400 hover:text-white hover:bg-copper-500/20 transition-all mb-4"
        >
          <PanelRightOpen className="w-4 h-4" />
        </button>

        <div className="flex flex-col gap-4 text-white/40">
          <button
            onClick={() => {
              setActiveTab('copilot');
              onToggleOpen();
            }}
            title="Elite Copilot (IA)"
            className="p-1 hover:text-copper-400 transition-colors"
          >
            <Sparkles className="w-4 h-4" />
          </button>
          <button
            onClick={() => {
              setActiveTab('shader-lab');
              onToggleOpen();
            }}
            title="Shader WebGL Lab"
            className="p-1 hover:text-copper-400 transition-colors"
          >
            <Atom className="w-4 h-4" />
          </button>
          <button
            onClick={() => {
              setActiveTab('intelligence');
              onToggleOpen();
            }}
            title="Inteligência & Otimização"
            className="p-1 hover:text-copper-400 transition-colors"
          >
            <Wand2 className="w-4 h-4" />
          </button>
        </div>
      </aside>
    );
  }

  return (
    <aside className="w-[360px] max-w-[360px] shrink-0 border-l border-white/10 bg-[#0E1017] flex flex-col h-full select-none z-20 transition-all">
      {/* Abas Superiores com Botão de Recolher */}
      <div className="flex items-center border-b border-white/10 bg-[#0C0E14]">
        <div className="flex flex-1">
          <button
            onClick={() => {
              playMicroSound('click');
              setActiveTab('copilot');
            }}
            title="Elite Copilot (IA)"
            className={`flex-1 py-3 text-xs font-semibold flex items-center justify-center gap-1.5 border-b-2 transition-all ${
              activeTab === 'copilot'
                ? 'border-copper-500 text-copper-300 bg-white/[0.02]'
                : 'border-transparent text-white/50 hover:text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span className="truncate">Copilot</span>
          </button>

          <button
            onClick={() => {
              playMicroSound('click');
              setActiveTab('shader-lab');
            }}
            title="Shader WebGL Lab"
            className={`flex-1 py-3 text-xs font-semibold flex items-center justify-center gap-1.5 border-b-2 transition-all ${
              activeTab === 'shader-lab'
                ? 'border-copper-500 text-copper-300 bg-white/[0.02]'
                : 'border-transparent text-white/50 hover:text-white'
            }`}
          >
            <Atom className="w-3.5 h-3.5" />
            <span className="truncate">Shaders</span>
          </button>

          <button
            onClick={() => {
              playMicroSound('click');
              setActiveTab('intelligence');
            }}
            title="Inteligência de Design, Unslop & Copy"
            className={`flex-1 py-3 text-xs font-semibold flex items-center justify-center gap-1.5 border-b-2 transition-all ${
              activeTab === 'intelligence'
                ? 'border-copper-500 text-copper-300 bg-white/[0.02]'
                : 'border-transparent text-white/50 hover:text-white'
            }`}
          >
            <Wand2 className="w-3.5 h-3.5" />
            <span className="truncate">Design & IA</span>
          </button>
        </div>

        {/* Botão Recolher Painel Direito */}
        <button
          onClick={() => {
            playMicroSound('click');
            onToggleOpen();
          }}
          title="Recolher Painel Direito (Atalho: ])"
          className="p-2 mr-1.5 text-white/40 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
        >
          <PanelRightClose className="w-4 h-4" />
        </button>
      </div>

      {/* Conteúdo da Aba */}
      <div className="flex-1 overflow-y-auto">
        {activeTab === 'copilot' && (
          <CopilotPanel
            currentData={currentData}
            onApplyPuckData={onApplyPuckData}
          />
        )}

        {activeTab === 'shader-lab' && (
          <div className="p-4">
            <ShaderStudio
              activeTuning={activeShader}
              onChange={onShaderChange}
            />
          </div>
        )}

        {activeTab === 'intelligence' && (
          <div className="p-4 space-y-4">
            {/* Card 1: Auto-Unslop (heydamir/unslop) */}
            <div className="p-4 rounded-xl bg-white/[0.03] border border-white/10 hover:border-amber-500/30 transition-all space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                    <Wand2 className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-white tracking-wide">
                      Auto-Unslop Engine
                    </h3>
                    <p className="text-[10px] text-white/40">heydamir/unslop</p>
                  </div>
                </div>
                <span className="text-[9px] font-mono px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-300 border border-amber-500/20 font-semibold">
                  9 PASSES
                </span>
              </div>

              <p className="text-xs text-white/60 leading-relaxed">
                Remove emojis desnecessários de CTAs, elimina clichês de IA
                ("Unlock your potential"), neutraliza bordas excessivas e
                restaura contraste natural.
              </p>

              {onOpenUnslop && (
                <button
                  onClick={() => {
                    playMicroSound('click');
                    onOpenUnslop();
                  }}
                  className="w-full py-2 px-3 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-200 text-xs font-semibold flex items-center justify-center gap-2 transition-all shadow-glow-amber"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  <span>Auditar & Despoluir Landing Page</span>
                </button>
              )}
            </div>

            {/* Card 2: Design Dials (UI/UX Pro Max) */}
            <div className="p-4 rounded-xl bg-white/[0.03] border border-white/10 hover:border-cyan-500/30 transition-all space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400">
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-white tracking-wide">
                      Design Dials
                    </h3>
                    <p className="text-[10px] text-white/40">UI/UX Pro Max</p>
                  </div>
                </div>
                <span className="text-[9px] font-mono px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-300 border border-cyan-500/20 font-semibold">
                  DIALS 1-10
                </span>
              </div>

              {/* Sliders Rápidos Inline */}
              <div className="space-y-2.5 pt-1">
                <div>
                  <div className="flex justify-between text-[11px] mb-1">
                    <span className="text-white/60">Variância Visual</span>
                    <span className="font-mono text-cyan-300 font-bold">
                      {designDials.variance}/10
                    </span>
                  </div>
                  <input
                    type="range"
                    min="1"
                    max="10"
                    value={designDials.variance}
                    onChange={(e) =>
                      onApplyDials({
                        ...designDials,
                        variance: parseInt(e.target.value),
                      })
                    }
                    className="w-full accent-cyan-400 h-1 bg-white/10 rounded cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[11px] mb-1">
                    <span className="text-white/60">Motion & Física</span>
                    <span className="font-mono text-cyan-300 font-bold">
                      {designDials.motion}/10
                    </span>
                  </div>
                  <input
                    type="range"
                    min="1"
                    max="10"
                    value={designDials.motion}
                    onChange={(e) =>
                      onApplyDials({
                        ...designDials,
                        motion: parseInt(e.target.value),
                      })
                    }
                    className="w-full accent-cyan-400 h-1 bg-white/10 rounded cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[11px] mb-1">
                    <span className="text-white/60">Densidade de Conteúdo</span>
                    <span className="font-mono text-cyan-300 font-bold">
                      {designDials.density}/10
                    </span>
                  </div>
                  <input
                    type="range"
                    min="1"
                    max="10"
                    value={designDials.density}
                    onChange={(e) =>
                      onApplyDials({
                        ...designDials,
                        density: parseInt(e.target.value),
                      })
                    }
                    className="w-full accent-cyan-400 h-1 bg-white/10 rounded cursor-pointer"
                  />
                </div>
              </div>

              {onOpenDesignDials && (
                <button
                  onClick={() => {
                    playMicroSound('click');
                    onOpenDesignDials();
                  }}
                  className="w-full py-2 px-3 rounded-lg bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 text-cyan-200 text-xs font-semibold flex items-center justify-center gap-2 transition-all shadow-glow-cyan"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>Configurar Perfis por Nicho</span>
                </button>
              )}
            </div>

            {/* Card 3: Copywriting Intelligence & Psicomarketing */}
            <div className="p-4 rounded-xl bg-white/[0.03] border border-white/10 hover:border-copper-500/30 transition-all space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-copper-500/10 border border-copper-500/20 flex items-center justify-center text-copper-400">
                    <Brain className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-white tracking-wide">
                      Copywriting Lab
                    </h3>
                    <p className="text-[10px] text-white/40">
                      Psico + SEO + Humanizer
                    </p>
                  </div>
                </div>
                <span className="text-[9px] font-mono px-2 py-0.5 rounded-full bg-copper-500/10 text-copper-300 border border-copper-500/20 font-semibold">
                  AIDA • PAS
                </span>
              </div>

              <p className="text-xs text-white/60 leading-relaxed">
                Filtra as 26 marcas linguísticas de IA (blader/humanizer),
                otimiza headlines com Gatilhos de Aversão à Perda e gera
                previews para snippets do Google e IA.
              </p>

              {onOpenCopyLab && (
                <button
                  onClick={() => {
                    playMicroSound('click');
                    onOpenCopyLab();
                  }}
                  className="w-full py-2 px-3 rounded-lg bg-copper-500/10 hover:bg-copper-500/20 border border-copper-500/30 text-copper-200 text-xs font-semibold flex items-center justify-center gap-2 transition-all shadow-glow-copper"
                >
                  <Brain className="w-3.5 h-3.5" />
                  <span>Abrir Copy Lab & Auditoria</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
