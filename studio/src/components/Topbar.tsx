import React from 'react';
import {
  Monitor,
  Tablet,
  Smartphone,
  Maximize2,
  Eye,
  Sliders,
  Download,
  Sparkles,
  Volume2,
  VolumeX,
  Undo2,
  Redo2,
  Compass,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
} from 'lucide-react';
import { playMicroSound } from '../tokens/themeStore.ts';

export type ViewportMode = 'desktop' | 'tablet' | 'mobile' | 'fluid';

export interface TopbarProps {
  viewport: ViewportMode;
  onViewportChange: (mode: ViewportMode) => void;
  isPreview: boolean;
  onTogglePreview: () => void;
  onOpenExport: () => void;
  onOpenComponentHub: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  canUndo?: boolean;
  canRedo?: boolean;
  onUndo?: () => void;
  onRedo?: () => void;
  pageTitle?: string;
  isLeftSidebarOpen: boolean;
  onToggleLeftSidebar: () => void;
  isRightSidebarOpen: boolean;
  onToggleRightSidebar: () => void;
  onToggleZenMode?: () => void;
}

export const Topbar: React.FC<TopbarProps> = ({
  viewport,
  onViewportChange,
  isPreview,
  onTogglePreview,
  onOpenExport,
  onOpenComponentHub,
  soundEnabled,
  onToggleSound,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  pageTitle = 'Obsidian Luxury Drop',
  isLeftSidebarOpen,
  onToggleLeftSidebar,
  isRightSidebarOpen,
  onToggleRightSidebar,
  onToggleZenMode,
}) => {
  return (
    <header className="h-14 border-b border-white/10 bg-[#0C0E14] px-3 sm:px-4 flex items-center justify-between select-none z-30 relative">
      {/* Esquerda: Toggle Sidebar Esquerda + Identidade do Studio */}
      <div className="flex items-center gap-3">
        {!isPreview && (
          <button
            onClick={() => {
              playMicroSound('click');
              onToggleLeftSidebar();
            }}
            title={
              isLeftSidebarOpen
                ? 'Recolher Painel Esquerdo (Atalho: [)'
                : 'Expandir Painel Esquerdo (Atalho: [)'
            }
            className={`p-1.5 rounded-lg border transition-all ${
              isLeftSidebarOpen
                ? 'bg-white/5 border-white/10 text-copper-300 hover:text-white hover:bg-white/10'
                : 'bg-copper-500/10 border-copper-500/30 text-copper-400 hover:bg-copper-500/20'
            }`}
          >
            {isLeftSidebarOpen ? (
              <PanelLeftClose className="w-4 h-4" />
            ) : (
              <PanelLeftOpen className="w-4 h-4" />
            )}
          </button>
        )}

        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-copper-500 to-amber-600 flex items-center justify-center shadow-glow-copper">
            <Sparkles className="w-4 h-4 text-white" />
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <span className="font-bold text-sm tracking-tight text-white font-syne">
                Elite Motion Studio
              </span>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-copper-500/20 text-copper-300 font-semibold hidden sm:inline">
                PRO
              </span>
            </div>
            <span className="text-[10px] text-white/40 truncate max-w-[140px] sm:max-w-[200px]">
              {pageTitle}
            </span>
          </div>
        </div>
      </div>

      {/* Centro: Undo/Redo & Viewport Selectors */}
      <div className="flex items-center gap-1.5 glass-pill px-2 py-1 rounded-xl">
        {/* Undo/Redo */}
        <button
          onClick={() => {
            playMicroSound('click');
            onUndo?.();
          }}
          disabled={!canUndo}
          title="Desfazer (Ctrl+Z)"
          className="p-1.5 rounded-lg text-white/40 hover:text-white disabled:opacity-30 transition-colors"
        >
          <Undo2 className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => {
            playMicroSound('click');
            onRedo?.();
          }}
          disabled={!canRedo}
          title="Refazer (Ctrl+Y)"
          className="p-1.5 rounded-lg text-white/40 hover:text-white disabled:opacity-30 transition-colors"
        >
          <Redo2 className="w-3.5 h-3.5" />
        </button>

        <div className="w-px h-4 bg-white/10 mx-1" />

        {/* Viewport Selectors */}
        <button
          onClick={() => {
            playMicroSound('toggle');
            onViewportChange('desktop');
          }}
          title="Desktop (1440px)"
          className={`p-1.5 rounded-lg transition-all ${
            viewport === 'desktop'
              ? 'bg-copper-500 text-white shadow-glow-copper'
              : 'text-white/50 hover:text-white hover:bg-white/5'
          }`}
        >
          <Monitor className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={() => {
            playMicroSound('toggle');
            onViewportChange('tablet');
          }}
          title="Tablet (768px)"
          className={`p-1.5 rounded-lg transition-all ${
            viewport === 'tablet'
              ? 'bg-copper-500 text-white shadow-glow-copper'
              : 'text-white/50 hover:text-white hover:bg-white/5'
          }`}
        >
          <Tablet className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={() => {
            playMicroSound('toggle');
            onViewportChange('mobile');
          }}
          title="Mobile (375px)"
          className={`p-1.5 rounded-lg transition-all ${
            viewport === 'mobile'
              ? 'bg-copper-500 text-white shadow-glow-copper'
              : 'text-white/50 hover:text-white hover:bg-white/5'
          }`}
        >
          <Smartphone className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={() => {
            playMicroSound('toggle');
            onViewportChange('fluid');
          }}
          title="Fluido (100%)"
          className={`p-1.5 rounded-lg transition-all ${
            viewport === 'fluid'
              ? 'bg-copper-500 text-white shadow-glow-copper'
              : 'text-white/50 hover:text-white hover:bg-white/5'
          }`}
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Direita: Som, Modo Preview, Componentes, Exportar e Toggle Sidebar Direita */}
      <div className="flex items-center gap-2">
        {/* Toggle Modo Zen (Atalho \) */}
        {onToggleZenMode && (
          <button
            onClick={() => {
              playMicroSound('toggle');
              onToggleZenMode();
            }}
            title="Modo Zen (Atalho: \ - Ocultar/Exibir ambos os painéis)"
            className="p-1.5 rounded-lg border border-white/10 bg-white/5 text-white/50 hover:text-white hover:bg-white/10 transition-colors hidden md:flex items-center justify-center"
          >
            <span className="text-[11px] font-mono px-1 font-bold">Zen</span>
          </button>
        )}

        {/* Toggle Som */}
        <button
          onClick={() => {
            playMicroSound('toggle');
            onToggleSound();
          }}
          title={soundEnabled ? 'Micro-feedback sonoro ativo' : 'Som desativado'}
          className={`p-2 rounded-lg border transition-colors ${
            soundEnabled
              ? 'bg-white/5 border-white/10 text-copper-300'
              : 'bg-transparent border-transparent text-white/30'
          }`}
        >
          {soundEnabled ? (
            <Volume2 className="w-4 h-4" />
          ) : (
            <VolumeX className="w-4 h-4" />
          )}
        </button>

        {/* Toggle Modo Preview / Editor */}
        <button
          onClick={() => {
            playMicroSound('click');
            onTogglePreview();
          }}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 border transition-all ${
            isPreview
              ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
              : 'bg-white/5 border-white/10 text-white/80 hover:text-white hover:bg-white/10'
          }`}
        >
          {isPreview ? (
            <>
              <Sliders className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Voltar ao Editor</span>
            </>
          ) : (
            <>
              <Eye className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Preview Ao Vivo</span>
            </>
          )}
        </button>

        {/* Botão de Pesquisa de Componentes (Ctrl+K) */}
        <button
          onClick={() => {
            playMicroSound('click');
            onOpenComponentHub();
          }}
          className="px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold bg-white/5 hover:bg-white/10 border border-white/10 text-white/90 hover:text-white flex items-center gap-1.5 transition-all"
          title="Pesquisar componentes, shaders e padrões Astryx (Ctrl+K)"
        >
          <Compass className="w-3.5 h-3.5 text-copper-400" />
          <span className="hidden md:inline">Componentes</span>
          <kbd className="hidden lg:inline text-[9px] px-1 py-0.2 rounded bg-white/10 font-mono text-white/50">
            Ctrl+K
          </kbd>
        </button>

        {/* Botão de Exportação */}
        <button
          onClick={() => {
            playMicroSound('generate');
            onOpenExport();
          }}
          className="px-3 sm:px-4 py-1.5 rounded-lg text-xs font-semibold bg-copper-500 hover:bg-copper-600 text-white flex items-center gap-1.5 shadow-glow-copper transition-all"
        >
          <Download className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Exportar Código</span>
          <span className="sm:hidden">Exportar</span>
        </button>

        {/* Toggle Sidebar Direita */}
        {!isPreview && (
          <button
            onClick={() => {
              playMicroSound('click');
              onToggleRightSidebar();
            }}
            title={
              isRightSidebarOpen
                ? 'Recolher Painel Direito (Atalho: ])'
                : 'Expandir Painel Direito (Atalho: ])'
            }
            className={`p-1.5 rounded-lg border transition-all ${
              isRightSidebarOpen
                ? 'bg-white/5 border-white/10 text-copper-300 hover:text-white hover:bg-white/10'
                : 'bg-copper-500/10 border-copper-500/30 text-copper-400 hover:bg-copper-500/20'
            }`}
          >
            {isRightSidebarOpen ? (
              <PanelRightClose className="w-4 h-4" />
            ) : (
              <PanelRightOpen className="w-4 h-4" />
            )}
          </button>
        )}
      </div>
    </header>
  );
};
