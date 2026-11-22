import React from 'react';
import { Puck, Render, type Data } from '@measured/puck';
import '@measured/puck/puck.css';
import { ViewportMode } from './Topbar.tsx';
import { studioPuckConfig, type StudioComponentProps } from '../puck/config.tsx';
import { RenderShaderLayer } from '../shaders/ShaderStudio.tsx';
import { ShaderTuning } from '../shaders/presets.ts';
import { DesignTokens } from '../tokens/themeStore.ts';
import { InlineInspector } from './InlineInspector.tsx';

interface ViewportCanvasProps {
  data: Data<StudioComponentProps>;
  onChange: (data: Data<StudioComponentProps>) => void;
  viewport: ViewportMode;
  isPreview: boolean;
  shaderTuning: ShaderTuning;
  tokens: DesignTokens;
  selectedBlockIndex?: number | null;
  selectedBlockType?: string | null;
  onCloseInspector?: () => void;
  onOpenCopyLab?: () => void;
}

export const ViewportCanvas: React.FC<ViewportCanvasProps> = ({
  data,
  onChange,
  viewport,
  isPreview,
  shaderTuning,
  tokens,
  selectedBlockIndex = null,
  selectedBlockType = null,
  onCloseInspector,
  onOpenCopyLab,
}) => {
  const [puckVersion, setPuckVersion] = React.useState(0);

  const getViewportWidth = (): string => {
    switch (viewport) {
      case 'desktop':
        return 'max-w-[1440px]';
      case 'tablet':
        return 'max-w-[768px]';
      case 'mobile':
        return 'max-w-[375px]';
      case 'fluid':
      default:
        return 'w-full';
    }
  };

  const getResolutionLabel = (): string => {
    switch (viewport) {
      case 'desktop':
        return '1440 × 900 • Desktop HD';
      case 'tablet':
        return '768 × 1024 • iPad / Tablet';
      case 'mobile':
        return '375 × 812 • iPhone / Mobile';
      case 'fluid':
      default:
        return '100% Fluido • Full Canvas';
    }
  };

  const handleUpdateBlockStyle = (styles: any) => {
    if (selectedBlockIndex === null || !data.content?.[selectedBlockIndex]) return;
    const targetBlock = data.content[selectedBlockIndex];
    const nextProps = {
      ...targetBlock.props,
      ...styles,
    };
    const nextContent = [...data.content];
    nextContent[selectedBlockIndex] = {
      ...targetBlock,
      props: nextProps,
    };
    setPuckVersion((v) => v + 1);
    onChange({
      ...data,
      content: nextContent,
    });
  };

  const handleApplyCopyTransform = (transformedText: string) => {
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
    setPuckVersion((v) => v + 1);
    onChange({
      ...data,
      content: nextContent,
    });
  };

  return (
    <div className="flex-1 h-full overflow-hidden flex flex-col bg-[#07080A] relative canvas-dots">
      {/* Barra de Dimensões e Régua */}
      <div className="h-7 border-b border-white/5 bg-[#0A0C10] px-4 flex items-center justify-between text-[11px] font-mono text-white/40 select-none z-10">
        <span className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-copper-500 animate-pulse" />
          {getResolutionLabel()}
        </span>
        <span>
          Tema: <strong className="text-white/70">{tokens.name}</strong> • Shaders:{' '}
          <strong className="text-copper-400">{shaderTuning.name}</strong>
        </span>
      </div>

      {/* Container de Rolagem do Canvas */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-8 flex justify-center items-start relative">
        {/* Inspector Inline Flutuante (Figma-Style) */}
        {!isPreview && selectedBlockIndex !== null && selectedBlockType && (
          <InlineInspector
            selectedBlockIndex={selectedBlockIndex}
            selectedBlockType={selectedBlockType}
            currentBlockProps={
              selectedBlockIndex !== null ? data.content?.[selectedBlockIndex]?.props : undefined
            }
            onClose={() => onCloseInspector?.()}
            onOpenCopyLab={onOpenCopyLab}
            onUpdateBlockStyle={handleUpdateBlockStyle}
            onApplyCopyTransform={handleApplyCopyTransform}
          />
        )}

        <div
          className={`w-full ${getViewportWidth()} transition-all duration-300 min-h-[85vh] rounded-2xl shadow-glass-panel border border-white/10 overflow-hidden relative puck-custom-host`}
          style={{
            backgroundColor: tokens.backgroundColor,
            color: tokens.textColor,
            fontFamily: tokens.fontBody,
            borderRadius: `${tokens.borderRadius}px`,
          }}
        >
          {/* Camada de Fundo com WebGL Shader */}
          <div className="absolute inset-0 pointer-events-none z-0 overflow-hidden">
            <RenderShaderLayer tuning={shaderTuning} />
          </div>

          {/* Camada de Conteúdo do Puck */}
          <div className="relative z-10 w-full min-h-full">
            {isPreview ? (
              <Render config={studioPuckConfig} data={data} />
            ) : (
              <Puck
                key={`puck-${puckVersion}-${tokens.themeId}-${data.content?.length || 0}`}
                config={studioPuckConfig}
                data={data}
                onPublish={onChange}
                onChange={onChange}
                iframe={{ enabled: false }}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
