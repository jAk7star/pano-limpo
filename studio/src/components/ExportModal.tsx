import React, { useState } from 'react';
import {
  X,
  Code2,
  FileCode,
  FileJson,
  Copy,
  Download,
  Check,
  Sparkles,
} from 'lucide-react';
import type { Data } from '@measured/puck';
import type { StudioComponentProps } from '../puck/config.tsx';
import type { DesignTokens } from '../tokens/themeStore.ts';
import type { ShaderTuning } from '../shaders/presets.ts';
import { generateReactCode } from '../export/reactExporter.ts';
import { generateStaticHtml } from '../export/htmlExporter.ts';
import { downloadTextFile, downloadJsonFile } from '../export/projectManager.ts';
import { playMicroSound } from '../tokens/themeStore.ts';

type ExportTab = 'react' | 'html' | 'json';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  data: Data<StudioComponentProps>;
  tokens: DesignTokens;
  shader: ShaderTuning;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  isOpen,
  onClose,
  data,
  tokens,
  shader,
}) => {
  const [tab, setTab] = useState<ExportTab>('react');
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const reactCode = generateReactCode(data, tokens);
  const htmlCode = generateStaticHtml(data, tokens, shader);
  const jsonCode = JSON.stringify(data, null, 2);

  const getActiveCode = (): string => {
    switch (tab) {
      case 'react':
        return reactCode;
      case 'html':
        return htmlCode;
      case 'json':
        return jsonCode;
    }
  };

  const handleCopy = () => {
    playMicroSound('generate');
    navigator.clipboard.writeText(getActiveCode());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    playMicroSound('click');
    switch (tab) {
      case 'react':
        downloadTextFile(reactCode, 'LandingPage.tsx', 'text/typescript');
        break;
      case 'html':
        downloadTextFile(htmlCode, 'index.html', 'text/html');
        break;
      case 'json':
        downloadJsonFile(data, 'elite-motion-project.json');
        break;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-md select-none animate-fadeIn">
      <div className="w-full max-w-4xl bg-[#101218] border border-white/10 rounded-2xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
        {/* Header do Modal */}
        <div className="p-4 border-b border-white/10 flex items-center justify-between bg-[#0C0E14]">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-copper-500/20 text-copper-400 flex items-center justify-center">
              <Code2 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-white flex items-center gap-2">
                Exportar Criação do Studio
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-semibold">
                  Zero Lock-in
                </span>
              </h3>
              <p className="text-[11px] text-white/50">
                Escolha o formato ideal para integrar ao seu projeto ou publicar na nuvem
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              playMicroSound('click');
              onClose();
            }}
            className="p-1.5 rounded-lg text-white/40 hover:text-white hover:bg-white/5 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Abas de Formato */}
        <div className="flex border-b border-white/10 bg-[#0E1017] px-4 pt-2 gap-2">
          <button
            onClick={() => setTab('react')}
            className={`py-2 px-4 rounded-t-lg text-xs font-semibold flex items-center gap-2 border-b-2 transition-all ${
              tab === 'react'
                ? 'border-copper-500 text-copper-300 bg-white/[0.03]'
                : 'border-transparent text-white/50 hover:text-white'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            <span>React / Next.js (.tsx)</span>
          </button>

          <button
            onClick={() => setTab('html')}
            className={`py-2 px-4 rounded-t-lg text-xs font-semibold flex items-center gap-2 border-b-2 transition-all ${
              tab === 'html'
                ? 'border-copper-500 text-copper-300 bg-white/[0.03]'
                : 'border-transparent text-white/50 hover:text-white'
            }`}
          >
            <FileCode className="w-3.5 h-3.5" />
            <span>HTML Autocontido (.html)</span>
          </button>

          <button
            onClick={() => setTab('json')}
            className={`py-2 px-4 rounded-t-lg text-xs font-semibold flex items-center gap-2 border-b-2 transition-all ${
              tab === 'json'
                ? 'border-copper-500 text-copper-300 bg-white/[0.03]'
                : 'border-transparent text-white/50 hover:text-white'
            }`}
          >
            <FileJson className="w-3.5 h-3.5" />
            <span>Schema Puck (.json)</span>
          </button>
        </div>

        {/* Área de Visualização do Código */}
        <div className="flex-1 overflow-hidden p-4 bg-[#090A0D]">
          <div className="relative h-full rounded-xl border border-white/5 bg-[#0D0F15] overflow-hidden flex flex-col">
            <div className="p-2.5 border-b border-white/5 flex items-center justify-between text-xs font-mono text-white/40 bg-[#0A0C10]">
              <span>
                {tab === 'react' && 'LandingPage.tsx • React + Tailwind + Motion'}
                {tab === 'html' && 'index.html • Standalone c/ Tailwind CDN & Fonts'}
                {tab === 'json' && 'puck-layout.json • Schema Portável'}
              </span>
              <span>{getActiveCode().split('\n').length} linhas</span>
            </div>

            <pre className="flex-1 overflow-auto p-4 text-xs font-mono text-white/80 leading-relaxed select-text">
              <code>{getActiveCode()}</code>
            </pre>
          </div>
        </div>

        {/* Footer com Ações */}
        <div className="p-4 border-t border-white/10 bg-[#0C0E14] flex items-center justify-between">
          <span className="text-xs text-white/50 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-copper-400" />
            Código otimizado para produção sem dependências proprietárias
          </span>

          <div className="flex items-center gap-2">
            <button
              onClick={handleCopy}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-white/5 hover:bg-white/10 border border-white/10 text-white flex items-center gap-2 transition-all"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-emerald-400">Copiado!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copiar Código</span>
                </>
              )}
            </button>

            <button
              onClick={handleDownload}
              className="px-5 py-2 rounded-xl text-xs font-semibold bg-copper-500 hover:bg-copper-600 text-white flex items-center gap-2 shadow-glow-copper transition-all"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Baixar Arquivo</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
