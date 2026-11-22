import React, { useState } from 'react';
import {
  X,
  Sliders,
  SlidersHorizontal,
  Sparkles,
  Check,
  ShieldCheck,
  AlertOctagon,
} from 'lucide-react';
import {
  DesignDials,
  IndustryNiche,
  INDUSTRY_PROFILES,
} from '../tokens/designDials.ts';
import { playMicroSound } from '../tokens/themeStore.ts';

interface DesignDialsModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeDials: DesignDials;
  onApplyDials: (dials: DesignDials, niche?: IndustryNiche) => void;
}

export const DesignDialsModal: React.FC<DesignDialsModalProps> = ({
  isOpen,
  onClose,
  activeDials,
  onApplyDials,
}) => {
  const [dials, setDials] = useState<DesignDials>(activeDials);
  const [selectedNiche, setSelectedNiche] = useState<IndustryNiche>('luxury-fashion');

  if (!isOpen) return null;

  const handleSelectNiche = (niche: IndustryNiche) => {
    playMicroSound('toggle');
    setSelectedNiche(niche);
    setDials(INDUSTRY_PROFILES[niche].defaultDials);
  };

  const handleApply = () => {
    playMicroSound('generate');
    onApplyDials(dials, selectedNiche);
    onClose();
  };

  const currentProfile = INDUSTRY_PROFILES[selectedNiche];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/85 backdrop-blur-md select-none animate-fadeIn">
      <div className="w-full max-w-2xl bg-[#0F1118] border border-white/10 rounded-2xl shadow-2xl flex flex-col max-h-[88vh] overflow-hidden">
        {/* Header */}
        <div className="p-4 border-b border-white/10 bg-[#0C0E14] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-copper-500/20 text-copper-400 flex items-center justify-center">
              <Sliders className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-white flex items-center gap-2">
                Design Dials & Raciocínio por Indústria
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 font-semibold">
                  UI/UX Pro Max
                </span>
              </h3>
              <p className="text-[11px] text-white/50">
                Calibre a identidade visual através dos 3 eixos fundamentais de design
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

        {/* Conteúdo */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5 bg-[#090A0D]">
          {/* Seletor de Indústria / Nicho */}
          <div className="space-y-2">
            <label className="text-[10px] font-mono uppercase text-white/40 tracking-wider">
              Nicho & Inteligência de Mercado
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(INDUSTRY_PROFILES) as IndustryNiche[]).map((nId) => {
                const prof = INDUSTRY_PROFILES[nId];
                const isSelected = selectedNiche === nId;
                return (
                  <button
                    key={nId}
                    onClick={() => handleSelectNiche(nId)}
                    className={`p-3 rounded-xl border text-left flex flex-col justify-between transition-all ${
                      isSelected
                        ? 'bg-copper-500/15 border-copper-500 text-white shadow-glow-copper'
                        : 'bg-[#14161F] border-white/5 text-white/70 hover:bg-white/5'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full mb-1">
                      <span className="font-bold text-xs text-white">{prof.name}</span>
                      <span className="text-[8px] font-mono px-1 py-0.2 rounded bg-white/10 uppercase">
                        {prof.badge}
                      </span>
                    </div>
                    <p className="text-[10px] text-white/50 leading-relaxed line-clamp-2">
                      {prof.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Os 3 Sliders Analógicos (Design Dials 1 a 10) */}
          <div className="p-4 rounded-xl bg-[#12141C] border border-white/5 space-y-4">
            <label className="text-[11px] font-bold text-white flex items-center gap-1.5">
              <SlidersHorizontal className="w-3.5 h-3.5 text-copper-400" />
              Os 3 Design Dials (Calibração 1 a 10)
            </label>

            {/* Dial 1: Variância */}
            <div className="space-y-1">
              <div className="flex justify-between items-center text-xs text-white/80">
                <span>Variância de Layout (Simetria &rarr; Assimetria Editorial)</span>
                <span className="font-mono text-copper-400 font-bold">{dials.variance} / 10</span>
              </div>
              <input
                type="range"
                min="1"
                max="10"
                value={dials.variance}
                onChange={(e) => setDials({ ...dials, variance: parseInt(e.target.value) })}
                className="w-full accent-copper-500 h-1.5 bg-[#1F222E] rounded-lg cursor-pointer"
              />
              <div className="flex justify-between text-[9px] text-white/40">
                <span>1: Previsível & Centralizado</span>
                <span>10: Assimétrico & Vanguarda</span>
              </div>
            </div>

            {/* Dial 2: Motion */}
            <div className="space-y-1">
              <div className="flex justify-between items-center text-xs text-white/80">
                <span>Intensidade de Motion (Micro-tátil &rarr; Cinemático WebGL)</span>
                <span className="font-mono text-cyan-400 font-bold">{dials.motion} / 10</span>
              </div>
              <input
                type="range"
                min="1"
                max="10"
                value={dials.motion}
                onChange={(e) => setDials({ ...dials, motion: parseInt(e.target.value) })}
                className="w-full accent-cyan-500 h-1.5 bg-[#1F222E] rounded-lg cursor-pointer"
              />
              <div className="flex justify-between text-[9px] text-white/40">
                <span>1: Quase Estático / Papel</span>
                <span>10: Shaders Rápidos & 60 FPS</span>
              </div>
            </div>

            {/* Dial 3: Densidade */}
            <div className="space-y-1">
              <div className="flex justify-between items-center text-xs text-white/80">
                <span>Densidade de Espaço (Respiro Luxury &rarr; Compacto Dashboard)</span>
                <span className="font-mono text-amber-400 font-bold">{dials.density} / 10</span>
              </div>
              <input
                type="range"
                min="1"
                max="10"
                value={dials.density}
                onChange={(e) => setDials({ ...dials, density: parseInt(e.target.value) })}
                className="w-full accent-amber-500 h-1.5 bg-[#1F222E] rounded-lg cursor-pointer"
              />
              <div className="flex justify-between text-[9px] text-white/40">
                <span>1: Respiro Amplo & Minimal</span>
                <span>10: Tabelas & Métricas Densas</span>
              </div>
            </div>
          </div>

          {/* Antipadrões a evitar no nicho */}
          <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/5 space-y-1.5 text-xs">
            <span className="font-semibold text-white/90 flex items-center gap-1.5 text-[11px]">
              <AlertOctagon className="w-3.5 h-3.5 text-amber-400" />
              Antipadrões a Evitar em {currentProfile.name}:
            </span>
            <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-white/60">
              {currentProfile.antiPatterns.map((ap, i) => (
                <li key={i}>{ap}</li>
              ))}
            </ul>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-white/10 bg-[#0C0E14] flex items-center justify-between">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-white/60 hover:text-white"
          >
            Cancelar
          </button>

          <button
            onClick={handleApply}
            className="px-6 py-2.5 rounded-xl text-xs font-semibold bg-copper-500 hover:bg-copper-600 text-white flex items-center gap-2 shadow-glow-copper transition-all"
          >
            <Check className="w-4 h-4" />
            <span>Aplicar Calibração ao Studio</span>
          </button>
        </div>
      </div>
    </div>
  );
};
