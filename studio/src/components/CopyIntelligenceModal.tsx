import React, { useState } from 'react';
import {
  X,
  Sparkles,
  Search,
  Brain,
  TrendingUp,
  Check,
  Copy,
  ArrowRight,
  ShieldCheck,
  Globe,
} from 'lucide-react';
import {
  applyCopyIntelligence,
  generateSeoMetadata,
  CopyFramework,
  FRAMEWORK_METADATA,
  CopyTransformationResult,
} from '../ai/copyIntelligenceEngine.ts';
import { playMicroSound } from '../tokens/themeStore.ts';

interface CopyIntelligenceModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentText: string;
  onApplyToCanvas: (newText: string) => void;
}

export const CopyIntelligenceModal: React.FC<CopyIntelligenceModalProps> = ({
  isOpen,
  onClose,
  currentText,
  onApplyToCanvas,
}) => {
  const [selectedFramework, setSelectedFramework] = useState<CopyFramework>('loss_aversion');
  const [copied, setCopied] = useState(false);
  const [applied, setApplied] = useState(false);

  const sampleText = currentText || 'A Nova Dimensão do Design e Estética Digital';
  const result: CopyTransformationResult = applyCopyIntelligence(sampleText, selectedFramework);
  const seoSnippet = generateSeoMetadata(result.transformed, result.psychologicalTrigger);

  if (!isOpen) return null;

  const handleCopy = () => {
    playMicroSound('generate');
    navigator.clipboard.writeText(result.transformed);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleApply = () => {
    playMicroSound('generate');
    onApplyToCanvas(result.transformed);
    setApplied(true);
    setTimeout(() => {
      setApplied(false);
      onClose();
    }, 1500);
  };

  const FRAMEWORKS: CopyFramework[] = [
    'loss_aversion',
    'pas',
    'aida',
    'seo_intent',
    'social_proof',
    'fogg_frictionless',
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/85 backdrop-blur-md select-none animate-fadeIn">
      <div className="w-full max-w-3xl bg-[#0F1118] border border-white/10 rounded-2xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="p-4 border-b border-white/10 bg-[#0C0E14] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-copper-500 to-amber-600 flex items-center justify-center text-white">
              <Brain className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-white flex items-center gap-2">
                Copywriting Intelligence Lab
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-copper-500/20 text-copper-300 font-semibold">
                  Psico-Marketing + SEO + Humanizer
                </span>
              </h3>
              <p className="text-[11px] text-white/50">
                Gere redações persuasivas que convertem visitantes, ranqueiam no Google e soam 100% humanas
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

        {/* Corpo do Lab */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5 bg-[#090A0D]">
          {/* Seletor de Frameworks */}
          <div className="space-y-2">
            <label className="text-[10px] font-mono uppercase text-white/40 tracking-wider">
              Escolha a Lente Psicológica & Estratégica:
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {FRAMEWORKS.map((fw) => {
                const meta = FRAMEWORK_METADATA[fw];
                const isSelected = selectedFramework === fw;
                return (
                  <button
                    key={fw}
                    onClick={() => {
                      playMicroSound('toggle');
                      setSelectedFramework(fw);
                    }}
                    className={`p-2.5 rounded-xl border text-left transition-all flex flex-col justify-between ${
                      isSelected
                        ? 'bg-copper-500/15 border-copper-500 text-white shadow-glow-copper'
                        : 'bg-[#14161F] border-white/5 text-white/70 hover:bg-white/5'
                    }`}
                  >
                    <span className="font-bold text-xs">{meta.name}</span>
                    <span className="text-[9px] font-mono text-copper-300/80 mt-1 uppercase">
                      {fw.replace('_', ' ')}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Comparativo de Copy (Antes & Depois) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="p-3.5 rounded-xl bg-[#12141C] border border-white/5 space-y-1.5">
              <span className="text-[10px] font-mono text-white/40 uppercase">Texto Atual do Canvas</span>
              <p className="text-white/60 leading-relaxed italic">{sampleText}</p>
            </div>

            <div className="p-3.5 rounded-xl bg-copper-500/[0.08] border border-copper-500/30 space-y-1.5">
              <span className="text-[10px] font-mono text-copper-300 uppercase flex items-center gap-1">
                <Sparkles className="w-3 h-3" />
                Redação Otimizada & Humanizada
              </span>
              <p className="text-white font-medium leading-relaxed">{result.transformed}</p>
            </div>
          </div>

          {/* Raciocínio Psicológico e Benefício SEO */}
          <div className="p-3.5 rounded-xl bg-[#14161F] border border-white/5 space-y-2 text-xs">
            <div className="flex items-start gap-2">
              <Brain className="w-4 h-4 text-copper-400 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold text-white text-[11px]">Gatilho Psicológico Aplicado:</span>
                <p className="text-[11px] text-white/70 mt-0.5 leading-relaxed">
                  {result.psychologicalTrigger}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2 pt-2 border-t border-white/5">
              <TrendingUp className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold text-white text-[11px]">Impacto no SEO & Respostas de IA:</span>
                <p className="text-[11px] text-white/70 mt-0.5 leading-relaxed">
                  {result.seoBenefit}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-2 border-t border-white/5 text-[10px] text-emerald-400 font-mono">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Camada Humanizer: 26 AI tells filtrados. Zero termos inflados ou robóticos.</span>
            </div>
          </div>

          {/* Prévia de Snippet no Google & AI Search (AEO) */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-mono uppercase text-white/40 tracking-wider flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 text-copper-400" />
              Prévia do Snippet no Google & Buscas de IA
            </label>
            <div className="p-4 rounded-xl bg-[#0D0E14] border border-white/10 space-y-1 font-sans">
              <div className="text-[11px] text-white/40 truncate font-mono">{seoSnippet.slug}</div>
              <div className="text-sm font-semibold text-[#8AB4F8] hover:underline cursor-pointer truncate">
                {seoSnippet.metaTitle}
              </div>
              <div className="text-xs text-[#BDC1C6] line-clamp-2 leading-relaxed">
                {seoSnippet.metaDescription}
              </div>
            </div>
          </div>
        </div>

        {/* Footer com Ações */}
        <div className="p-4 border-t border-white/10 bg-[#0C0E14] flex items-center justify-between">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-white/60 hover:text-white"
          >
            Fechar
          </button>

          <div className="flex items-center gap-2">
            <button
              onClick={handleCopy}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-white/5 hover:bg-white/10 border border-white/10 text-white flex items-center gap-1.5 transition-all"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-emerald-400">Copiado!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-copper-400" />
                  <span>Copiar Texto</span>
                </>
              )}
            </button>

            <button
              onClick={handleApply}
              className="px-5 py-2 rounded-xl text-xs font-semibold bg-copper-500 hover:bg-copper-600 text-white flex items-center gap-1.5 shadow-glow-copper transition-all"
            >
              {applied ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Aplicado ao Bloco!</span>
                </>
              ) : (
                <>
                  <ArrowRight className="w-3.5 h-3.5" />
                  <span>Aplicar ao Bloco Ativo</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
