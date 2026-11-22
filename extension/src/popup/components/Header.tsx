import React, { useEffect, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { getVerifierEnabled, setVerifierEnabled } from '../../services/storage.ts';

interface HeaderProps {
  isExpandedMode?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  isExpandedMode = false,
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
    <div className="flex items-center gap-1.5 shrink-0">
      <h1 className="sr-only">Fortunato — Radar de Preço Real e Estilo no Mercado Livre</h1>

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
        className="h-7 px-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20 flex items-center gap-1.5 cursor-pointer transition-colors js-animate-btn focus-visible:ring-2 focus-visible:ring-[#3B82F6] focus-visible:outline-none"
        title={
          isVerifierEnabled
            ? 'Radar ativo nas páginas (clique para pausar)'
            : 'Radar pausado (clique para ativar)'
        }
      >
        <span className="text-[10px] font-mono font-semibold tracking-wider text-[#CBD5E1] select-none">
          {isVerifierEnabled ? 'ON' : 'OFF'}
        </span>
        <span
          className={`w-6 h-3.5 rounded-[4px] p-0.5 flex items-center transition-colors ${
            isVerifierEnabled ? 'bg-[#3B82F6]' : 'bg-white/10'
          }`}
        >
          <span
            className={`w-2.5 h-2.5 rounded-[2px] bg-white transition-transform duration-150 ${
              isVerifierEnabled ? 'translate-x-2.5' : 'translate-x-0'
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
          className="w-7 h-7 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20 text-[#CBD5E1] hover:text-white flex items-center justify-center transition-colors cursor-pointer js-animate-btn focus-visible:ring-2 focus-visible:ring-[#3B82F6] focus-visible:outline-none"
          title="Abrir Painel Completo em nova aba"
          aria-label="Abrir Painel Completo em nova aba"
        >
          <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
};

