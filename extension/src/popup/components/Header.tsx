import React, { useEffect, useState } from 'react';
import { getVerifierEnabled, setVerifierEnabled } from '../../services/storage.ts';

interface HeaderProps {
  onBack?: () => void;
  onGoHome?: () => void;
  canGoBack?: boolean;
}

export const Header: React.FC<HeaderProps> = ({ onBack, onGoHome, canGoBack }) => {
  const [isVerifierEnabled, setIsVerifierEnabled] = useState<boolean>(true);

  useEffect(() => {
    getVerifierEnabled().then(setIsVerifierEnabled);
  }, []);

  const handleToggleVerifier = async () => {
    const nextState = !isVerifierEnabled;
    setIsVerifierEnabled(nextState);
    await setVerifierEnabled(nextState);
  };

  const handleOpenExpanded = () => {
    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
      chrome.runtime.sendMessage({ action: 'OPEN_EXPANDED_VIEW' });
    } else {
      window.open(window.location.href + '?mode=expanded', '_blank');
    }
  };

  return (
    <header className="bg-[#0e0f12]/90 backdrop-blur-md px-4 py-3 border-b border-[#22242b]/80 flex items-center justify-between shrink-0 relative z-20">
      <div className="flex items-center gap-3">
        {canGoBack && onBack ? (
          <button
            onClick={onBack}
            className="p-1.5 rounded-lg bg-[#14151a] border border-[#22242b] text-[#71717a] hover:text-white transition-colors text-xs font-mono js-animate-btn"
            title="Voltar"
          >
            ←
          </button>
        ) : null}

        <div
          onClick={onGoHome}
          className="flex items-center gap-2.5 cursor-pointer hover:opacity-95 transition-opacity group"
        >
          <div className="w-6 h-6 rounded bg-[#16181f] border border-[#d97706]/60 flex items-center justify-center text-white font-mono font-bold text-xs shadow-sm">
            <span className="text-[#d97706]">F</span>
          </div>
          <span className="text-xs font-extrabold tracking-[0.2em] text-white font-display uppercase group-hover:text-amber-400 transition-colors">
            FORTUNATO<span className="text-[#d97706] text-[10px] ml-1 font-mono tracking-normal font-semibold">DRIP</span>
          </span>
        </div>
      </div>

      <div className="flex items-center gap-3">
        {/* Toggle Switch de Liga/Desliga do Verificador (Anti-Vibe: sem ponto neon) */}
        <button
          onClick={handleToggleVerifier}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold font-mono transition-all border cursor-pointer js-animate-btn ${
            isVerifierEnabled
              ? 'bg-emerald-950/40 text-emerald-400 border-emerald-500/30 hover:bg-emerald-950/60'
              : 'bg-[#18191f] text-zinc-400 border-zinc-800 hover:bg-zinc-800/80'
          }`}
          title={isVerifierEnabled ? 'Verificador Ativo (Clique para Desativar)' : 'Verificador Desativado (Clique para Ativar)'}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full transition-all ${
              isVerifierEnabled ? 'bg-emerald-400' : 'bg-zinc-500'
            }`}
          />
          <span className="tracking-wider">{isVerifierEnabled ? 'LIGADO' : 'DESLIGADO'}</span>
        </button>

        <button
          onClick={handleOpenExpanded}
          className="text-[10px] font-mono text-[#a1a1aa] hover:text-[#c85a32] transition-colors flex items-center gap-1 font-semibold cursor-pointer uppercase tracking-[0.15em] js-animate-btn"
          title="Abrir análise completa em nova aba"
        >
          <span>Painel</span>
          <span>→</span>
        </button>
      </div>
    </header>
  );
};

