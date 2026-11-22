import React, { useState, useEffect, useCallback } from 'react';
import type { Data } from '@measured/puck';
import { Topbar, ViewportMode } from './components/Topbar.tsx';
import { SidebarLeft } from './components/SidebarLeft.tsx';
import { SidebarRight } from './components/SidebarRight.tsx';
import { ViewportCanvas } from './components/ViewportCanvas.tsx';
import { ExportModal } from './components/ExportModal.tsx';
import { ComponentHubModal } from './components/ComponentHubModal.tsx';
import { UnslopModal } from './components/UnslopModal.tsx';
import { DesignDialsModal } from './components/DesignDialsModal.tsx';
import { CopyIntelligenceModal } from './components/CopyIntelligenceModal.tsx';
import { DesignDials, IndustryNiche, INDUSTRY_PROFILES } from './tokens/designDials.ts';
import { CatalogItem } from './catalog/componentCatalog.tsx';
import { studioPuckConfig, type StudioComponentProps } from './puck/config.tsx';
import { INITIAL_TEMPLATES, StudioTemplate } from './puck/initialTemplates.ts';
import {
  DesignTokens,
  THEME_PRESETS,
  loadSavedTokens,
  saveTokens,
  playMicroSound,
} from './tokens/themeStore.ts';
import {
  ShaderTuning,
  DEFAULT_SHADER_TUNING,
  SHADER_PRESETS,
} from './shaders/presets.ts';
import {
  loadCurrentProject,
  saveCurrentProject,
} from './export/projectManager.ts';

export const App: React.FC = () => {
  // Estado da Página do Puck com histórico para Undo/Redo
  const [data, setData] = useState<Data<StudioComponentProps>>(() =>
    loadCurrentProject()
  );
  const [history, setHistory] = useState<Data<StudioComponentProps>[]>([data]);
  const [historyIndex, setHistoryIndex] = useState(0);

  // Painéis laterais retráteis
  const [isLeftSidebarOpen, setIsLeftSidebarOpen] = useState(true);
  const [isRightSidebarOpen, setIsRightSidebarOpen] = useState(true);

  // Viewport e Modos
  const [viewport, setViewport] = useState<ViewportMode>('desktop');
  const [isPreview, setIsPreview] = useState(false);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isComponentHubOpen, setIsComponentHubOpen] = useState(false);
  const [isUnslopOpen, setIsUnslopOpen] = useState(false);
  const [isDesignDialsOpen, setIsDesignDialsOpen] = useState(false);
  const [isCopyLabOpen, setIsCopyLabOpen] = useState(false);
  const [selectedBlockIndex, setSelectedBlockIndex] = useState<number | null>(0);
  const [designDials, setDesignDials] = useState<DesignDials>({
    variance: 6,
    motion: 4,
    density: 3,
  });

  // Tokens de Design System
  const [tokens, setTokens] = useState<DesignTokens>(() => loadSavedTokens());

  // Tuning de WebGL Shader
  const [shaderTuning, setShaderTuning] = useState<ShaderTuning>(
    DEFAULT_SHADER_TUNING
  );

  // Som sutil de feedback
  const [soundEnabled, setSoundEnabled] = useState(tokens.soundFeedback);

  // Sincronização e auto-save
  const updateDataWithHistory = useCallback(
    (newData: Data<StudioComponentProps>) => {
      setData(newData);
      saveCurrentProject(newData);

      setHistory((prev) => {
        const sliced = prev.slice(0, historyIndex + 1);
        return [...sliced, newData];
      });
      setHistoryIndex((prev) => prev + 1);
    },
    [historyIndex]
  );

  const handleUndo = useCallback(() => {
    if (historyIndex > 0) {
      const prevData = history[historyIndex - 1];
      setHistoryIndex((idx) => idx - 1);
      setData(prevData);
      saveCurrentProject(prevData);
    }
  }, [history, historyIndex]);

  const handleRedo = useCallback(() => {
    if (historyIndex < history.length - 1) {
      const nextData = history[historyIndex + 1];
      setHistoryIndex((idx) => idx + 1);
      setData(nextData);
      saveCurrentProject(nextData);
    }
  }, [history, historyIndex]);

  // Manipulação de Camadas (Layers)
  const handleMoveBlockUp = useCallback(
    (index: number) => {
      if (index <= 0 || !data.content) return;
      const newContent = [...data.content];
      const temp = newContent[index];
      newContent[index] = newContent[index - 1];
      newContent[index - 1] = temp;
      updateDataWithHistory({ ...data, content: newContent });
      setSelectedBlockIndex(index - 1);
    },
    [data, updateDataWithHistory]
  );

  const handleMoveBlockDown = useCallback(
    (index: number) => {
      if (!data.content || index >= data.content.length - 1) return;
      const newContent = [...data.content];
      const temp = newContent[index];
      newContent[index] = newContent[index + 1];
      newContent[index + 1] = temp;
      updateDataWithHistory({ ...data, content: newContent });
      setSelectedBlockIndex(index + 1);
    },
    [data, updateDataWithHistory]
  );

  const handleDuplicateBlock = useCallback(
    (index: number) => {
      if (!data.content || !data.content[index]) return;
      const blockToCopy = data.content[index];
      const clonedBlock: any = {
        ...blockToCopy,
        props: {
          ...blockToCopy.props,
          id: `${blockToCopy.type.toLowerCase()}-${Date.now()}`,
        },
      };
      const newContent = [...data.content];
      newContent.splice(index + 1, 0, clonedBlock);
      updateDataWithHistory({ ...data, content: newContent as any });
      setSelectedBlockIndex(index + 1);
    },
    [data, updateDataWithHistory]
  );

  const handleDeleteBlock = useCallback(
    (index: number) => {
      if (!data.content || !data.content[index]) return;
      const newContent = data.content.filter((_, i) => i !== index);
      updateDataWithHistory({ ...data, content: newContent });
      setSelectedBlockIndex(newContent.length > 0 ? Math.max(0, index - 1) : null);
    },
    [data, updateDataWithHistory]
  );

  // Modo Zen: Alterna ambos os painéis
  const handleToggleZenMode = useCallback(() => {
    if (isLeftSidebarOpen || isRightSidebarOpen) {
      setIsLeftSidebarOpen(false);
      setIsRightSidebarOpen(false);
    } else {
      setIsLeftSidebarOpen(true);
      setIsRightSidebarOpen(true);
    }
  }, [isLeftSidebarOpen, isRightSidebarOpen]);

  // Adicionar novo bloco ao final da página
  const handleAddBlock = useCallback(
    (type: keyof StudioComponentProps) => {
      const newBlock: any = {
        type,
        props: {
          id: `${type.toLowerCase()}-${Date.now()}`,
          ...(type === 'HeroBlock'
            ? {
                title: 'Nova Seção de Destaque',
                subtitle: 'Descreva a proposição única de valor com foco no seu cliente ideal.',
                ctaText: 'Ação Principal',
                ctaLink: '#',
                align: 'center',
              }
            : type === 'BentoGridBlock'
            ? {
                heading: 'Recursos Inovadores',
                subheading: 'Destaques modulares com performance acelerada.',
                items: [
                  {
                    id: '1',
                    colSpan: '2',
                    tag: 'CORE',
                    title: 'Diferencial Central',
                    description: 'Explique o motivo pelo qual sua solução supera concorrentes.',
                  },
                ],
              }
            : type === 'ComparisonBlock'
            ? {
                heading: 'Tabela de Comparação',
                subheading: 'Destaque o valor superior entregue.',
                rows: [
                  { feature: 'Qualidade Técnica', eliteMotion: true, traditional: false },
                ],
              }
            : type === 'FaqAccordionBlock'
            ? {
                heading: 'Dúvidas Comuns',
                items: [
                  { question: 'Como começar?', answer: 'Entre em contato ou clique no botão de compra.' },
                ],
              }
            : type === 'SocialProofTickerBlock'
            ? {
                label: 'MARCAS VERIFICADAS',
                ratingText: '5.0 Estrelas',
                starsCount: 5,
                tags: ['Qualidade Premium', 'Entrega Rápida'],
              }
            : {
                headline: 'Pronto para Avançar?',
                buttonText: 'Garantir Agora',
                buttonLink: '#',
              }),
        },
      };

      const nextData: Data<StudioComponentProps> = {
        ...data,
        content: [...(data.content || []), newBlock],
      };
      updateDataWithHistory(nextData);
      setSelectedBlockIndex(nextData.content.length - 1);
    },
    [data, updateDataWithHistory]
  );

  // Carregar Template Completo
  const handleLoadTemplate = useCallback(
    (tmpl: StudioTemplate) => {
      updateDataWithHistory(tmpl.data);
      if (THEME_PRESETS[tmpl.themeId]) {
        const nextTokens = THEME_PRESETS[tmpl.themeId];
        setTokens(nextTokens);
        saveTokens(nextTokens);
      }
      // Ajusta o shader para combinar com o tema
      if (tmpl.themeId === 'cyber') {
        setShaderTuning(SHADER_PRESETS[1]);
      } else if (tmpl.themeId === 'minimalist') {
        setShaderTuning(SHADER_PRESETS[4]);
      } else {
        setShaderTuning(SHADER_PRESETS[0]);
      }
    },
    [updateDataWithHistory]
  );

  // Atualizar Tokens de Design System
  const handleTokensChange = useCallback((nextTokens: DesignTokens) => {
    setTokens(nextTokens);
    saveTokens(nextTokens);
  }, []);

  const handleToggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      setTokens((t) => {
        const updated = { ...t, soundFeedback: next };
        saveTokens(updated);
        return updated;
      });
      return next;
    });
  }, []);

  // Aplica os Design Dials e Raciocínio por Indústria
  const handleApplyDials = useCallback(
    (newDials: DesignDials, niche?: IndustryNiche) => {
      setDesignDials(newDials);
      if (niche && INDUSTRY_PROFILES[niche]) {
        const profile = INDUSTRY_PROFILES[niche];
        if (THEME_PRESETS[profile.recommendedTheme as any]) {
          const nextTokens = {
            ...THEME_PRESETS[profile.recommendedTheme as any],
            fontHeading: profile.typography.heading,
            fontBody: profile.typography.body,
          };
          setTokens(nextTokens);
          saveTokens(nextTokens);
        }
        if (niche === 'tech-saas') {
          setShaderTuning(SHADER_PRESETS[1]);
        } else if (niche === 'swiss-minimalism') {
          setShaderTuning(SHADER_PRESETS[4]);
        } else {
          setShaderTuning(SHADER_PRESETS[0]);
        }
      }
    },
    []
  );

  // Aplica o texto transformado no Copy Lab diretamente ao bloco ativo
  const handleApplyCopyFromLab = useCallback(
    (transformedText: string) => {
      if (selectedBlockIndex === null || !data.content?.[selectedBlockIndex]) return;
      const targetBlock = data.content[selectedBlockIndex];
      const targetProps = { ...targetBlock.props } as any;

      if ('title' in targetProps) targetProps.title = transformedText;
      else if ('heading' in targetProps) targetProps.heading = transformedText;
      else if ('headline' in targetProps) targetProps.headline = transformedText;
      else if ('subtitle' in targetProps) targetProps.subtitle = transformedText;

      const nextContent = [...data.content];
      nextContent[selectedBlockIndex] = {
        ...targetBlock,
        props: targetProps,
      };

      updateDataWithHistory({
        ...data,
        content: nextContent,
      });
    },
    [data, selectedBlockIndex, updateDataWithHistory]
  );

  // Inserir componente a partir do Hub de Pesquisa
  const handleInsertFromHub = useCallback(
    (item: CatalogItem) => {
      if (item.puckBlockType) {
        const newBlock: any = {
          type: item.puckBlockType,
          props: {
            id: `${item.puckBlockType.toLowerCase()}-${Date.now()}`,
            ...(item.defaultPuckProps || {}),
          },
        };
        const nextData: Data<StudioComponentProps> = {
          ...data,
          content: [...(data.content || []), newBlock],
        };
        updateDataWithHistory(nextData);
        setSelectedBlockIndex(nextData.content.length - 1);
      } else {
        const newBlock: any = {
          type: 'HeroBlock',
          props: {
            id: `hero-${Date.now()}`,
            badge: item.badge,
            title: item.name,
            subtitle: item.description,
            ctaText: 'Ver Componente',
            ctaLink: '#',
            align: 'center',
          },
        };
        const nextData: Data<StudioComponentProps> = {
          ...data,
          content: [...(data.content || []), newBlock],
        };
        updateDataWithHistory(nextData);
        setSelectedBlockIndex(nextData.content.length - 1);
      }
    },
    [data, updateDataWithHistory]
  );

  // Atalhos de Teclado
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignora se estiver digitando em campos de texto
      const activeTag = document.activeElement?.tagName?.toLowerCase();
      const isInput =
        activeTag === 'input' ||
        activeTag === 'textarea' ||
        (document.activeElement as HTMLElement)?.isContentEditable;

      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        setIsComponentHubOpen((prev) => !prev);
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
        if (e.shiftKey) {
          e.preventDefault();
          handleRedo();
        } else {
          e.preventDefault();
          handleUndo();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'y') {
        e.preventDefault();
        handleRedo();
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'e') {
        e.preventDefault();
        setIsExportOpen((prev) => !prev);
      } else if (!isInput && e.key === '[') {
        e.preventDefault();
        setIsLeftSidebarOpen((prev) => !prev);
      } else if (!isInput && e.key === ']') {
        e.preventDefault();
        setIsRightSidebarOpen((prev) => !prev);
      } else if (!isInput && e.key === '\\') {
        e.preventDefault();
        handleToggleZenMode();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleUndo, handleRedo, handleToggleZenMode]);

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-[#090A0D] text-[#EDEDED]">
      {/* Topbar Pro */}
      <Topbar
        viewport={viewport}
        onViewportChange={setViewport}
        isPreview={isPreview}
        onTogglePreview={() => setIsPreview((prev) => !prev)}
        onOpenExport={() => setIsExportOpen(true)}
        onOpenComponentHub={() => setIsComponentHubOpen(true)}
        soundEnabled={soundEnabled}
        onToggleSound={handleToggleSound}
        canUndo={historyIndex > 0}
        canRedo={historyIndex < history.length - 1}
        onUndo={handleUndo}
        onRedo={handleRedo}
        pageTitle={data.root?.props?.title || 'Elite Landing Page'}
        isLeftSidebarOpen={isLeftSidebarOpen}
        onToggleLeftSidebar={() => setIsLeftSidebarOpen((prev) => !prev)}
        isRightSidebarOpen={isRightSidebarOpen}
        onToggleRightSidebar={() => setIsRightSidebarOpen((prev) => !prev)}
        onToggleZenMode={handleToggleZenMode}
      />

      {/* Área Principal de 3 Colunas */}
      <div className="flex-1 flex overflow-hidden">
        {/* Coluna Esquerda: Camadas, Blocos, Temas e Templates */}
        {!isPreview && (
          <SidebarLeft
            tokens={tokens}
            onTokensChange={handleTokensChange}
            onAddBlock={handleAddBlock}
            onLoadTemplate={handleLoadTemplate}
            currentData={data}
            onImportData={updateDataWithHistory}
            onOpenComponentHub={() => setIsComponentHubOpen(true)}
            isOpen={isLeftSidebarOpen}
            onToggleOpen={() => setIsLeftSidebarOpen((prev) => !prev)}
            selectedBlockIndex={selectedBlockIndex}
            onSelectBlock={setSelectedBlockIndex}
            onMoveBlockUp={handleMoveBlockUp}
            onMoveBlockDown={handleMoveBlockDown}
            onDuplicateBlock={handleDuplicateBlock}
            onDeleteBlock={handleDeleteBlock}
          />
        )}

        {/* Coluna Central: Canvas Visual Responsivo Fluido com Shader WebGL & Inspector Inline */}
        <ViewportCanvas
          data={data}
          onChange={updateDataWithHistory}
          viewport={viewport}
          isPreview={isPreview}
          shaderTuning={shaderTuning}
          tokens={tokens}
          selectedBlockIndex={selectedBlockIndex}
          selectedBlockType={data.content?.[selectedBlockIndex ?? 0]?.type || null}
          onCloseInspector={() => setSelectedBlockIndex(null)}
          onOpenCopyLab={() => setIsCopyLabOpen(true)}
        />

        {/* Coluna Direita: Elite Copilot (IA), Shader Studio e Inteligência */}
        {!isPreview && (
          <SidebarRight
            currentData={data}
            onApplyPuckData={updateDataWithHistory}
            activeShader={shaderTuning}
            onShaderChange={setShaderTuning}
            isOpen={isRightSidebarOpen}
            onToggleOpen={() => setIsRightSidebarOpen((prev) => !prev)}
            onOpenUnslop={() => setIsUnslopOpen(true)}
            onOpenDesignDials={() => setIsDesignDialsOpen(true)}
            onOpenCopyLab={() => setIsCopyLabOpen(true)}
            designDials={designDials}
            onApplyDials={handleApplyDials}
          />
        )}
      </div>

      {/* Modal de Exportação */}
      <ExportModal
        isOpen={isExportOpen}
        onClose={() => setIsExportOpen(false)}
        data={data}
        tokens={tokens}
        shader={shaderTuning}
      />

      {/* Modal Hub de Pesquisa de Componentes (Ctrl+K) */}
      <ComponentHubModal
        isOpen={isComponentHubOpen}
        onClose={() => setIsComponentHubOpen(false)}
        onInsertToCanvas={handleInsertFromHub}
      />

      {/* Modal Auto-Unslop (heydamir/unslop) */}
      <UnslopModal
        isOpen={isUnslopOpen}
        onClose={() => setIsUnslopOpen(false)}
        data={data}
        onApplyCleanData={updateDataWithHistory}
      />

      {/* Modal Design Dials & Raciocínio por Indústria (UI/UX Pro Max) */}
      <DesignDialsModal
        isOpen={isDesignDialsOpen}
        onClose={() => setIsDesignDialsOpen(false)}
        activeDials={designDials}
        onApplyDials={handleApplyDials}
      />

      {/* Modal Copywriting Intelligence Lab (Psico + SEO + Humanizer) */}
      <CopyIntelligenceModal
        isOpen={isCopyLabOpen}
        onClose={() => setIsCopyLabOpen(false)}
        currentText={
          selectedBlockIndex !== null && data.content?.[selectedBlockIndex]
            ? (data.content[selectedBlockIndex].props as any)?.title ||
              (data.content[selectedBlockIndex].props as any)?.heading ||
              (data.content[selectedBlockIndex].props as any)?.headline ||
              'A Nova Dimensão do Design e Estética Digital'
            : 'A Nova Dimensão do Design e Estética Digital'
        }
        onApplyToCanvas={handleApplyCopyFromLab}
      />
    </div>
  );
};
export default App;
