import React, { useState } from 'react';
import {
  Layers,
  Palette,
  FolderKanban,
  Plus,
  Sparkles,
  Download,
  Upload,
  Check,
  Type,
  LayoutGrid,
  ListOrdered,
  ArrowUp,
  ArrowDown,
  Copy,
  Trash2,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import {
  DesignTokens,
  AestheticThemeId,
  THEME_PRESETS,
  playMicroSound,
} from '../tokens/themeStore.ts';
import { INITIAL_TEMPLATES, StudioTemplate } from '../puck/initialTemplates.ts';
import { downloadJsonFile, parseJsonFile } from '../export/projectManager.ts';
import type { Data } from '@measured/puck';
import type { StudioComponentProps } from '../puck/config.tsx';

type SidebarTab = 'layers' | 'blocks' | 'themes' | 'templates';

interface SidebarLeftProps {
  tokens: DesignTokens;
  onTokensChange: (tokens: DesignTokens) => void;
  onAddBlock: (type: keyof StudioComponentProps) => void;
  onLoadTemplate: (template: StudioTemplate) => void;
  currentData: Data<StudioComponentProps>;
  onImportData: (data: Data<StudioComponentProps>) => void;
  onOpenComponentHub?: () => void;
  isOpen: boolean;
  onToggleOpen: () => void;
  onSelectBlock?: (index: number) => void;
  selectedBlockIndex?: number | null;
  onMoveBlockUp?: (index: number) => void;
  onMoveBlockDown?: (index: number) => void;
  onDuplicateBlock?: (index: number) => void;
  onDeleteBlock?: (index: number) => void;
}

export const SidebarLeft: React.FC<SidebarLeftProps> = ({
  tokens,
  onTokensChange,
  onAddBlock,
  onLoadTemplate,
  currentData,
  onImportData,
  onOpenComponentHub,
  isOpen,
  onToggleOpen,
  onSelectBlock,
  selectedBlockIndex = null,
  onMoveBlockUp,
  onMoveBlockDown,
  onDuplicateBlock,
  onDeleteBlock,
}) => {
  const [activeTab, setActiveTab] = useState<SidebarTab>('layers');

  const BLOCKS_CATALOG: {
    type: keyof StudioComponentProps;
    name: string;
    description: string;
    badge: string;
  }[] = [
    {
      type: 'HeroBlock',
      name: 'Hero Principal',
      description: 'Chamada de impacto com badge holográfico, CTAs e prova social.',
      badge: 'TOP CONVERT',
    },
    {
      type: 'BentoGridBlock',
      name: 'Bento Grid',
      description: 'Grid modular 1x1 e 2x1 com métricas, tags e efeitos de vidro.',
      badge: 'MODERNO',
    },
    {
      type: 'ComparisonBlock',
      name: 'Matriz Comparativa',
      description: 'Tabela elegante de comparação destacando diferenciais únicos.',
      badge: 'AUTORIDADE',
    },
    {
      type: 'FaqAccordionBlock',
      name: 'Acordeom de FAQ',
      description: 'Perguntas e respostas expansíveis com animação suave de mola.',
      badge: 'ESSENCIAL',
    },
    {
      type: 'SocialProofTickerBlock',
      name: 'Ticker de Prova Social',
      description: 'Marquee infinito de avaliações, notas e selos de autenticidade.',
      badge: 'PROVA SOCIAL',
    },
    {
      type: 'CtaBannerBlock',
      name: 'Banner Final (CTA)',
      description: 'Chamada persuasiva de encerramento com fundo radial de luxo.',
      badge: 'CONVERSÃO',
    },
  ];

  const getBlockLabel = (type: string): string => {
    switch (type) {
      case 'HeroBlock':
        return 'Hero Principal';
      case 'BentoGridBlock':
        return 'Bento Grid';
      case 'ComparisonBlock':
        return 'Matriz Comparativa';
      case 'FaqAccordionBlock':
        return 'Acordeom FAQ';
      case 'SocialProofTickerBlock':
        return 'Ticker Social';
      case 'CtaBannerBlock':
        return 'Banner CTA';
      default:
        return type;
    }
  };

  const getBlockPreview = (props: any): string => {
    if (!props) return '';
    return (
      props.title ||
      props.heading ||
      props.headline ||
      props.badge ||
      props.label ||
      ''
    );
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      try {
        const data = await parseJsonFile(file);
        onImportData(data);
        playMicroSound('generate');
      } catch (err: any) {
        alert(err.message || 'Erro ao importar');
      }
    }
  };

  // Strip recolhido slim (36px)
  if (!isOpen) {
    return (
      <aside className="w-10 border-r border-white/10 bg-[#0C0E14] flex flex-col items-center py-3 select-none z-20 h-full transition-all">
        <button
          onClick={() => {
            playMicroSound('click');
            onToggleOpen();
          }}
          title="Expandir Painel Esquerdo (Atalho: [)"
          className="p-2 rounded-lg text-copper-400 hover:text-white hover:bg-copper-500/20 transition-all mb-4"
        >
          <PanelLeftOpen className="w-4 h-4" />
        </button>

        <div className="flex flex-col gap-4 text-white/40">
          <button
            onClick={() => {
              setActiveTab('layers');
              onToggleOpen();
            }}
            title="Camadas da Página"
            className="p-1 hover:text-copper-400 transition-colors"
          >
            <ListOrdered className="w-4 h-4" />
          </button>
          <button
            onClick={() => {
              setActiveTab('blocks');
              onToggleOpen();
            }}
            title="Biblioteca de Blocos"
            className="p-1 hover:text-copper-400 transition-colors"
          >
            <LayoutGrid className="w-4 h-4" />
          </button>
          <button
            onClick={() => {
              setActiveTab('themes');
              onToggleOpen();
            }}
            title="Temas & Tokens"
            className="p-1 hover:text-copper-400 transition-colors"
          >
            <Palette className="w-4 h-4" />
          </button>
          <button
            onClick={() => {
              setActiveTab('templates');
              onToggleOpen();
            }}
            title="Templates Prontos"
            className="p-1 hover:text-copper-400 transition-colors"
          >
            <FolderKanban className="w-4 h-4" />
          </button>
        </div>
      </aside>
    );
  }

  const contentItems = currentData.content || [];

  return (
    <aside className="w-80 shrink-0 border-r border-white/10 bg-[#0E1017] flex flex-col h-full select-none z-20 transition-all">
      {/* Abas Superiores com Botão de Recolher */}
      <div className="flex items-center border-b border-white/10 bg-[#0C0E14]">
        <div className="flex flex-1">
          <button
            onClick={() => {
              playMicroSound('click');
              setActiveTab('layers');
            }}
            title="Camadas & Estrutura da Página"
            className={`flex-1 py-3 text-xs font-semibold flex items-center justify-center gap-1 border-b-2 transition-all ${
              activeTab === 'layers'
                ? 'border-copper-500 text-copper-300 bg-white/[0.02]'
                : 'border-transparent text-white/50 hover:text-white'
            }`}
          >
            <ListOrdered className="w-3.5 h-3.5" />
            <span className="truncate">Camadas</span>
          </button>

          <button
            onClick={() => {
              playMicroSound('click');
              setActiveTab('blocks');
            }}
            title="Adicionar Blocos"
            className={`flex-1 py-3 text-xs font-semibold flex items-center justify-center gap-1 border-b-2 transition-all ${
              activeTab === 'blocks'
                ? 'border-copper-500 text-copper-300 bg-white/[0.02]'
                : 'border-transparent text-white/50 hover:text-white'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span className="truncate">Blocos</span>
          </button>

          <button
            onClick={() => {
              playMicroSound('click');
              setActiveTab('themes');
            }}
            title="Temas & Estilos"
            className={`flex-1 py-3 text-xs font-semibold flex items-center justify-center gap-1 border-b-2 transition-all ${
              activeTab === 'themes'
                ? 'border-copper-500 text-copper-300 bg-white/[0.02]'
                : 'border-transparent text-white/50 hover:text-white'
            }`}
          >
            <Palette className="w-3.5 h-3.5" />
            <span className="truncate">Temas</span>
          </button>

          <button
            onClick={() => {
              playMicroSound('click');
              setActiveTab('templates');
            }}
            title="Templates Prontos"
            className={`flex-1 py-3 text-xs font-semibold flex items-center justify-center gap-1 border-b-2 transition-all ${
              activeTab === 'templates'
                ? 'border-copper-500 text-copper-300 bg-white/[0.02]'
                : 'border-transparent text-white/50 hover:text-white'
            }`}
          >
            <FolderKanban className="w-3.5 h-3.5" />
            <span className="truncate">Modelos</span>
          </button>
        </div>

        {/* Botão Recolher Painel Esquerdo */}
        <button
          onClick={() => {
            playMicroSound('click');
            onToggleOpen();
          }}
          title="Recolher Painel Esquerdo (Atalho: [)"
          className="p-2 mr-1.5 text-white/40 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
        >
          <PanelLeftClose className="w-4 h-4" />
        </button>
      </div>

      {/* Conteúdo da Aba */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* ABA: CAMADAS (LAYERS & OUTLINE) */}
        {activeTab === 'layers' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between pb-1">
              <span className="text-[11px] font-mono text-white/40 uppercase tracking-wider">
                Estrutura ({contentItems.length} {contentItems.length === 1 ? 'seção' : 'seções'})
              </span>
              <button
                onClick={() => {
                  playMicroSound('click');
                  setActiveTab('blocks');
                }}
                className="text-[11px] text-copper-400 hover:text-copper-300 font-semibold flex items-center gap-1"
              >
                <Plus className="w-3 h-3" />
                <span>Adicionar</span>
              </button>
            </div>

            {contentItems.length === 0 ? (
              <div className="p-6 rounded-xl bg-white/[0.02] border border-white/5 text-center space-y-2">
                <p className="text-xs text-white/40">
                  Nenhuma seção no canvas.
                </p>
                <button
                  onClick={() => setActiveTab('blocks')}
                  className="px-3 py-1.5 rounded-lg bg-copper-500/20 text-copper-300 text-xs font-semibold hover:bg-copper-500/30 transition-all"
                >
                  Adicionar Primeiro Bloco
                </button>
              </div>
            ) : (
              <div className="space-y-1.5">
                {contentItems.map((block: any, idx: number) => {
                  const isSelected = selectedBlockIndex === idx;
                  const label = getBlockLabel(block.type);
                  const preview = getBlockPreview(block.props);
                  const blockId = block.props?.id;

                  return (
                    <div
                      key={blockId || idx}
                      onClick={() => {
                        playMicroSound('click');
                        onSelectBlock?.(idx);
                        if (blockId) {
                          const el =
                            document.getElementById(blockId) ||
                            document.querySelector(`[data-block-id="${blockId}"]`);
                          el?.scrollIntoView({
                            behavior: 'smooth',
                            block: 'center',
                          });
                        }
                      }}
                      className={`group p-2.5 rounded-xl border flex items-center justify-between transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-copper-500/15 border-copper-500 text-white shadow-glow-copper'
                          : 'bg-[#14161F] border-white/5 hover:border-white/20 text-white/80'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 pr-2">
                        <span className="font-mono text-[10px] text-white/30 font-bold">
                          #{idx + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate group-hover:text-copper-300 transition-colors">
                            {label}
                          </div>
                          {preview && (
                            <div className="text-[10px] text-white/40 truncate max-w-[150px]">
                              {preview}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Ações da Camada: Mover Cima/Baixo, Duplicar, Excluir */}
                      <div
                        className="flex items-center gap-1 opacity-70 group-hover:opacity-100 transition-opacity"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          onClick={() => {
                            playMicroSound('click');
                            onMoveBlockUp?.(idx);
                          }}
                          disabled={idx === 0}
                          title="Mover para cima"
                          className="p-1 rounded hover:bg-white/10 text-white/50 hover:text-white disabled:opacity-20 transition-colors"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>

                        <button
                          onClick={() => {
                            playMicroSound('click');
                            onMoveBlockDown?.(idx);
                          }}
                          disabled={idx === contentItems.length - 1}
                          title="Mover para baixo"
                          className="p-1 rounded hover:bg-white/10 text-white/50 hover:text-white disabled:opacity-20 transition-colors"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>

                        <button
                          onClick={() => {
                            playMicroSound('generate');
                            onDuplicateBlock?.(idx);
                          }}
                          title="Duplicar seção"
                          className="p-1 rounded hover:bg-white/10 text-white/50 hover:text-copper-300 transition-colors"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>

                        <button
                          onClick={() => {
                            playMicroSound('click');
                            if (confirm(`Excluir a seção "${label}"?`)) {
                              onDeleteBlock?.(idx);
                            }
                          }}
                          title="Excluir seção"
                          className="p-1 rounded hover:bg-rose-500/20 text-white/40 hover:text-rose-400 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ABA: BLOCOS */}
        {activeTab === 'blocks' && (
          <div className="space-y-3">
            {/* Banner de Acesso Rápido ao Hub de Componentes */}
            {onOpenComponentHub && (
              <button
                onClick={() => {
                  playMicroSound('click');
                  onOpenComponentHub();
                }}
                className="w-full p-2.5 rounded-xl bg-gradient-to-r from-copper-500/15 to-amber-500/10 border border-copper-500/30 hover:border-copper-500/60 text-left flex items-center justify-between transition-all group"
              >
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-lg bg-copper-500/20 text-copper-400 flex items-center justify-center">
                    <Sparkles className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-white group-hover:text-copper-300">
                      Pesquisar Biblioteca
                    </div>
                    <div className="text-[10px] text-white/50">Astryx, Shaders & Headings</div>
                  </div>
                </div>
                <kbd className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 font-mono text-white/60">
                  Ctrl+K
                </kbd>
              </button>
            )}

            <div className="text-[11px] font-mono text-white/40 uppercase tracking-wider">
              Clique para adicionar ao canvas
            </div>
            {BLOCKS_CATALOG.map((block) => (
              <div
                key={block.type}
                onClick={() => {
                  playMicroSound('generate');
                  onAddBlock(block.type);
                }}
                className="p-3.5 rounded-xl bg-[#14161F] border border-white/5 hover:border-copper-500/50 hover:bg-copper-500/[0.04] transition-all cursor-pointer group"
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="font-semibold text-xs text-white group-hover:text-copper-300 transition-colors">
                    {block.name}
                  </span>
                  <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-white/5 text-white/60 uppercase">
                    {block.badge}
                  </span>
                </div>
                <p className="text-[11px] text-white/50 leading-relaxed mb-3">
                  {block.description}
                </p>
                <div className="flex items-center gap-1 text-[11px] font-semibold text-copper-400 group-hover:translate-x-1 transition-transform">
                  <Plus className="w-3.5 h-3.5" />
                  <span>Adicionar Seção</span>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ABA: TEMAS & TOKENS */}
        {activeTab === 'themes' && (
          <div className="space-y-5 text-xs">
            {/* Presets Estéticos */}
            <div className="space-y-2">
              <label className="text-[11px] font-mono uppercase text-white/40 tracking-wider">
                Estética do Projeto
              </label>
              <div className="space-y-2">
                {(Object.keys(THEME_PRESETS) as AestheticThemeId[]).map((tid) => {
                  const t = THEME_PRESETS[tid];
                  const isSelected = tokens.themeId === tid;
                  return (
                    <button
                      key={tid}
                      onClick={() => {
                        playMicroSound('toggle');
                        onTokensChange(t);
                      }}
                      className={`w-full p-3 rounded-xl border text-left flex items-center justify-between transition-all ${
                        isSelected
                          ? 'bg-copper-500/15 border-copper-500 text-white shadow-glow-copper'
                          : 'bg-[#14161F] border-white/5 text-white/70 hover:bg-white/5'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-3.5 h-3.5 rounded-full"
                          style={{ backgroundColor: t.primaryColor }}
                        />
                        <div>
                          <div className="font-semibold text-white">{t.name}</div>
                          <div className="text-[10px] text-white/40">
                            {t.fontHeading.replace(/,.*$/, '')}
                          </div>
                        </div>
                      </div>
                      {isSelected && <Check className="w-4 h-4 text-copper-400" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Tipografia */}
            <div className="space-y-2 pt-3 border-t border-white/5">
              <label className="text-[11px] font-mono uppercase text-white/40 tracking-wider flex items-center gap-1.5">
                <Type className="w-3.5 h-3.5 text-copper-400" />
                Fonte dos Títulos
              </label>
              <select
                value={tokens.fontHeading}
                onChange={(e) =>
                  onTokensChange({ ...tokens, fontHeading: e.target.value })
                }
                className="w-full glass-input px-3 py-2 rounded-lg text-xs font-mono"
              >
                <option value="Syne, sans-serif">Syne (Luxo Vanguardista)</option>
                <option value='"Space Grotesk", sans-serif'>Space Grotesk (Tech / Cyber)</option>
                <option value='"Plus Jakarta Sans", sans-serif'>Plus Jakarta Sans (SaaS Pro)</option>
                <option value="Inter, sans-serif">Inter (Editorial Neutro)</option>
                <option value='"JetBrains Mono", monospace'>JetBrains Mono (Código & Precisão)</option>
              </select>
            </div>

            {/* Sliders de Superfície */}
            <div className="space-y-3 pt-3 border-t border-white/5">
              <div className="space-y-1">
                <div className="flex justify-between text-white/70">
                  <span>Raio de Borda (Corner Radius)</span>
                  <span className="font-mono text-white/40">{tokens.borderRadius}px</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="28"
                  value={tokens.borderRadius}
                  onChange={(e) =>
                    onTokensChange({
                      ...tokens,
                      borderRadius: parseInt(e.target.value),
                    })
                  }
                  className="w-full accent-copper-500 h-1.5 bg-[#1F222E] rounded-lg cursor-pointer"
                />
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-white/70">
                  <span>Desfoque de Vidro (Backdrop Blur)</span>
                  <span className="font-mono text-white/40">{tokens.backdropBlur}px</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="32"
                  value={tokens.backdropBlur}
                  onChange={(e) =>
                    onTokensChange({
                      ...tokens,
                      backdropBlur: parseInt(e.target.value),
                    })
                  }
                  className="w-full accent-copper-500 h-1.5 bg-[#1F222E] rounded-lg cursor-pointer"
                />
              </div>
            </div>
          </div>
        )}

        {/* ABA: TEMPLATES & PROJETOS */}
        {activeTab === 'templates' && (
          <div className="space-y-4 text-xs">
            <div className="space-y-2">
              <label className="text-[11px] font-mono uppercase text-white/40 tracking-wider">
                Templates de Alta Conversão
              </label>
              <div className="space-y-2.5">
                {INITIAL_TEMPLATES.map((tmpl) => (
                  <div
                    key={tmpl.id}
                    onClick={() => {
                      playMicroSound('generate');
                      onLoadTemplate(tmpl);
                    }}
                    className="p-3 rounded-xl bg-[#14161F] border border-white/5 hover:border-copper-500/50 transition-all cursor-pointer group"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-semibold text-white group-hover:text-copper-300">
                        {tmpl.name}
                      </span>
                      <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-copper-500/20 text-copper-300">
                        {tmpl.badge}
                      </span>
                    </div>
                    <p className="text-[10px] text-white/50 leading-relaxed mb-2">
                      {tmpl.description}
                    </p>
                    <span className="text-[10px] text-copper-400 font-semibold flex items-center gap-1">
                      Carregar Template &rarr;
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Gerenciamento de Arquivos */}
            <div className="pt-4 border-t border-white/5 space-y-2">
              <label className="text-[11px] font-mono uppercase text-white/40 tracking-wider">
                Backup & Portabilidade
              </label>

              <button
                onClick={() => {
                  playMicroSound('click');
                  downloadJsonFile(currentData);
                }}
                className="w-full py-2 px-3 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-white font-medium flex items-center justify-center gap-2 transition-all"
              >
                <Download className="w-3.5 h-3.5 text-copper-400" />
                <span>Baixar Projeto (.json)</span>
              </button>

              <label className="w-full py-2 px-3 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-white font-medium flex items-center justify-center gap-2 transition-all cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-cyan-400" />
                <span>Importar Projeto (.json)</span>
                <input
                  type="file"
                  accept=".json"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
