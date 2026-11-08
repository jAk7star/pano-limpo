import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowUpRight } from 'lucide-react';
import { getVerifierEnabled, setVerifierEnabled } from '../../services/storage.ts';
import { FortunatoMark } from './icons/CustomIcons.tsx';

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
    <header className="h-14 px-4 bg-[#121316] border-b border-[#22242B] flex items-center justify-between gap-2 shrink-0 relative z-20">
      <div className="flex items-center gap-2 min-w-0">
        {canGoBack && onBack ? (
          <button
            type="button"
            onClick={onBack}
            className="w-8 h-8 rounded-lg bg-[#16181D] hover:bg-[#1E2028] border border-[#262830] text-[#8E929F] hover:text-[#F1F2F5] flex items-center justify-center shrink-0 transition-colors cursor-pointer js-animate-btn"
            title="Voltar"
            aria-label="Voltar"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
        ) : null}

        <button
          type="button"
          onClick={onGoHome}
          className="flex items-center gap-2 min-w-0 cursor-pointer hover:opacity-90 transition-opacity text-left"
        >
          <FortunatoMark size={24} className="shrink-0" />
          <span className="text-xs font-bold tracking-[0.16em] text-[#F1F2F5] font-display uppercase truncate">
            FORTUNATO
          </span>
        </button>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {/* Switch Mecânico Arquitetural (R_ext=4px, R_int=2px — Zero Pontos Luminosos) */}
        <button
          type="button"
          role="switch"
          aria-checked={isVerifierEnabled}
          onClick={handleToggleVerifier}
          className="h-8 px-2 rounded-lg bg-[#16181D] hover:bg-[#1E2028] border border-[#262830] flex items-center gap-2 cursor-pointer transition-colors js-animate-btn"
          title={
            isVerifierEnabled
              ? 'Radar ativo nas páginas (clique para pausar)'
              : 'Radar pausado (clique para ativar)'
          }
        >
          <span className="text-[10px] font-mono font-semibold tracking-wider text-[#8E929F] select-none">
            {isVerifierEnabled ? 'ON' : 'OFF'}
          </span>
          <span
            className={`w-7 h-4 rounded-[4px] p-0.5 flex items-center transition-colors ${
              isVerifierEnabled ? 'bg-[#C85A32]' : 'bg-[#262830]'
            }`}
          >
            <span
              className={`w-3 h-3 rounded-[2px] bg-[#F1F2F5] transition-transform duration-150 ${
                isVerifierEnabled ? 'translate-x-3' : 'translate-x-0'
              }`}
            />
          </span>
        </button>

        <button
          type="button"
          onClick={handleOpenExpanded}
          className="w-8 h-8 rounded-lg bg-[#16181D] hover:bg-[#1E2028] border border-[#262830] hover:border-[#C85A32]/60 text-[#8E929F] hover:text-[#F1F2F5] flex items-center justify-center transition-colors cursor-pointer js-animate-btn"
          title="Abrir Painel Completo em nova aba"
          aria-label="Abrir Painel Completo em nova aba"
        >
          <ArrowUpRight className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};

