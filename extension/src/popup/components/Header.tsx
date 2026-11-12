import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowUpRight, MessageSquare } from 'lucide-react';
import { getVerifierEnabled, setVerifierEnabled } from '../../services/storage.ts';
import { FortunatoMark } from './icons/CustomIcons.tsx';

interface HeaderProps {
  onBack?: () => void;
  onGoHome?: () => void;
  canGoBack?: boolean;
  isExpandedMode?: boolean;
  onToggleChatwoot?: () => void;
  isChatwootOpen?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  onBack,
  onGoHome,
  canGoBack,
  isExpandedMode = false,
  onToggleChatwoot,
  isChatwootOpen = false,
}) => {
  const [isVerifierEnabled, setIsVerifierEnabled] = useState<boolean>(true);

  useEffect(() => {
    // 1. Carrega estado inicial do cache
    getVerifierEnabled().then(setIsVerifierEnabled);

    // 2. Sincronização em tempo real entre Página Principal e Painel Lateral via chrome.storage
    const handleStorageChange = (
      changes: { [key: string]: chrome.storage.StorageChange },
      area: string
    ) => {
      if (area === 'local' && changes.verifierEnabled) {
        setIsVerifierEnabled(changes.verifierEnabled.newValue !== false);
      }
    };

    // 3. Sincronização via mensageria interna do runtime
    const handleRuntimeMessage = (msg: any) => {
      if (msg && msg.action === 'VERIFIER_STATE_CHANGED' && typeof msg.enabled === 'boolean') {
        setIsVerifierEnabled(msg.enabled);
      }
    };

    // 4. Sincronização em ambientes sem chrome.storage (ex: dev browser nativo)
    const handleWindowStorage = (e: StorageEvent) => {
      if (e.key === 'verifierEnabled' && e.newValue !== null) {
        try {
          setIsVerifierEnabled(JSON.parse(e.newValue));
        } catch {
          // ignora
        }
      }
    };

    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
      chrome.storage.onChanged.addListener(handleStorageChange);
    }
    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
      chrome.runtime.onMessage.addListener(handleRuntimeMessage);
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', handleWindowStorage);
    }

    return () => {
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
        chrome.storage.onChanged.removeListener(handleStorageChange);
      }
      if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
        chrome.runtime.onMessage.removeListener(handleRuntimeMessage);
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener('storage', handleWindowStorage);
      }
    };
  }, []);

  const handleToggleVerifier = async () => {
    const nextState = !isVerifierEnabled;
    setIsVerifierEnabled(nextState);
    await setVerifierEnabled(nextState);

    // Notifica em broadcast todas as instâncias abertas (SidePanel, Tabs, ContentScripts)
    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
      chrome.runtime
        .sendMessage({ action: 'VERIFIER_STATE_CHANGED', enabled: nextState })
        .catch(() => {});
    }
  };

  const handleOpenExpanded = () => {
    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
      chrome.runtime.sendMessage({ action: 'OPEN_EXPANDED_VIEW' });
    } else {
      window.open(window.location.href + '?mode=expanded', '_blank');
    }
  };

  const isAlreadyExpanded =
    isExpandedMode ||
    (typeof window !== 'undefined' && window.location.search.includes('mode=expanded'));

  return (
    <header className="h-14 px-4 bg-[#121316] border-b border-[#22242B] flex items-center justify-between gap-2 shrink-0 relative z-20">
      <div className="flex items-center gap-2 min-w-0">
        {canGoBack && onBack ? (
          <button
            type="button"
            id="fortunato-btn-back-home"
            onClick={onBack}
            className="w-8 h-8 rounded-lg bg-[#16181D] hover:bg-[#1E2028] border border-[#262830] hover:border-[#C85A32]/60 text-[#94A3B8] hover:text-[#F1F2F5] flex items-center justify-center shrink-0 transition-colors cursor-pointer js-animate-btn focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none"
            title="Voltar para a Tela Inicial"
            aria-label="Voltar para a Tela Inicial"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          </button>
        ) : null}

        <button
          type="button"
          id="fortunato-brand-home"
          onClick={onGoHome}
          title="Ir para a Tela Inicial"
          aria-label="Ir para a Tela Inicial"
          className="flex items-center gap-2 min-w-0 cursor-pointer hover:opacity-90 transition-opacity text-left rounded-lg focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none"
        >
          <FortunatoMark size={24} className="shrink-0" />
          <span className="text-xs font-bold tracking-[0.16em] text-[#F1F2F5] font-display uppercase truncate">
            FORTUNATO
          </span>
        </button>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {/* Botão de Alternar CRM / Consultor Chatwoot */}
        {onToggleChatwoot && (
          <button
            type="button"
            id="fortunato-btn-toggle-chatwoot"
            onClick={onToggleChatwoot}
            className={`w-8 h-8 rounded-lg border flex items-center justify-center transition-colors cursor-pointer js-animate-btn focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none ${
              isChatwootOpen
                ? 'bg-[#C85A32] border-[#C85A32] text-white shadow-sm'
                : 'bg-[#16181D] hover:bg-[#1E2028] border-[#262830] hover:border-[#C85A32]/60 text-[#94A3B8] hover:text-[#F1F2F5]'
            }`}
            title={isChatwootOpen ? 'Voltar para o Radar de Preços' : 'Abrir Consultor & Suporte Chatwoot'}
            aria-label={isChatwootOpen ? 'Voltar para o Radar de Preços' : 'Abrir Consultor & Suporte Chatwoot'}
          >
            <MessageSquare className="w-4 h-4" aria-hidden="true" />
          </button>
        )}

        {/* Switch Mecânico Sincronizado (SidePanel ↔ Aba Principal) */}
        <button
          type="button"
          role="switch"
          id="fortunato-verifier-switch"
          aria-checked={isVerifierEnabled}
          aria-label={
            isVerifierEnabled
              ? 'Radar ativo nas páginas (clique para pausar)'
              : 'Radar pausado (clique para ativar)'
          }
          onClick={handleToggleVerifier}
          className="h-8 px-2 rounded-lg bg-[#16181D] hover:bg-[#1E2028] border border-[#262830] flex items-center gap-2 cursor-pointer transition-colors js-animate-btn focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none"
          title={
            isVerifierEnabled
              ? 'Radar ativo nas páginas (clique para pausar)'
              : 'Radar pausado (clique para ativar)'
          }
        >
          <span className="text-[10px] font-mono font-semibold tracking-wider text-[#94A3B8] select-none">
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

        {/* Botão de Expandir disponível apenas na aba lateral do SidePanel (evita duplicar abas de si mesmo) */}
        {!isAlreadyExpanded && (
          <button
            type="button"
            id="fortunato-btn-open-expanded"
            onClick={handleOpenExpanded}
            className="w-8 h-8 rounded-lg bg-[#16181D] hover:bg-[#1E2028] border border-[#262830] hover:border-[#C85A32]/60 text-[#94A3B8] hover:text-[#F1F2F5] flex items-center justify-center transition-colors cursor-pointer js-animate-btn focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none"
            title="Abrir Painel Completo em nova aba"
            aria-label="Abrir Painel Completo em nova aba"
          >
            <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </header>
  );
};

