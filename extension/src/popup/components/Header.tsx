import React, { useEffect, useState } from 'react';
import { ArrowUpRight, Sun, Moon } from 'lucide-react';
import { getVerifierEnabled, setVerifierEnabled } from '../../services/storage.ts';
import { type PanoLimpoTheme } from '../../services/theme.ts';

interface HeaderProps {
  isExpandedMode?: boolean;
  theme?: PanoLimpoTheme;
  onToggleTheme?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  isExpandedMode = false,
  theme = 'dark',
  onToggleTheme,
}) => {
  const [isVerifierEnabled, setIsVerifierEnabled] = useState<boolean>(true);

  useEffect(() => {
    getVerifierEnabled().then(setIsVerifierEnabled);

    const handleStorageChange = (
      changes: { [key: string]: chrome.storage.StorageChange },
      area: string
    ) => {
      if (area === 'local' && changes.verifierEnabled) {
        setIsVerifierEnabled(changes.verifierEnabled.newValue !== false);
      }
    };

    const handleRuntimeMessage = (msg: any) => {
      if (msg && msg.action === 'VERIFIER_STATE_CHANGED' && typeof msg.enabled === 'boolean') {
        setIsVerifierEnabled(msg.enabled);
      }
    };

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
    <div className="flex items-center gap-1 shrink-0">
      <h1 className="sr-only">Pano Limpo — Raio-X Têxtil e Monitor de Preços</h1>

      {/* Alternador Claro / Escuro sincronizado */}
      {onToggleTheme && (
        <button
          type="button"
          id="pano-limpo-theme-toggle"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Alternar para tema claro' : 'Alternar para tema escuro'}
          title={theme === 'dark' ? 'Tema Claro' : 'Tema Escuro'}
          className="h-7 px-2 rounded-none bg-[var(--pl-surface)] hover:bg-[var(--pl-surface-alt)] border border-[var(--pl-border)] hover:border-[var(--pl-border-strong)] text-[var(--pl-text-secondary)] hover:text-[var(--pl-text)] flex items-center gap-1 cursor-pointer transition-colors js-animate-btn focus-visible:ring-2 focus-visible:ring-[#22C55E] focus-visible:outline-none"
        >
          {theme === 'dark' ? (
            <Sun className="w-3 h-3" aria-hidden="true" />
          ) : (
            <Moon className="w-3 h-3" aria-hidden="true" />
          )}
          <span className="text-[10px] font-mono font-medium uppercase">
            {theme === 'dark' ? 'Claro' : 'Escuro'}
          </span>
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
        className="h-7 px-2 rounded-none bg-[var(--pl-surface)] hover:bg-[var(--pl-surface-alt)] border border-[var(--pl-border)] hover:border-[var(--pl-border-strong)] flex items-center gap-1.5 cursor-pointer transition-colors js-animate-btn focus-visible:ring-2 focus-visible:ring-[#22C55E] focus-visible:outline-none"
        title={
          isVerifierEnabled
            ? 'Radar ativo nas páginas (clique para pausar)'
            : 'Radar pausado (clique para ativar)'
        }
      >
        <span className="text-[10px] font-mono font-semibold tracking-wider text-[var(--pl-text-secondary)] select-none tabular-nums">
          {isVerifierEnabled ? 'ON' : 'OFF'}
        </span>
        <span
          className={`w-2 h-2 rounded-none ${
            isVerifierEnabled ? 'bg-[#22C55E]' : 'bg-[var(--pl-muted)]'
          }`}
        />
      </button>

      {/* Botão de Expandir disponível apenas no SidePanel */}
      {!isAlreadyExpanded && (
        <button
          type="button"
          id="fortunato-btn-open-expanded"
          onClick={handleOpenExpanded}
          className="w-7 h-7 rounded-none bg-[var(--pl-surface)] hover:bg-[var(--pl-surface-alt)] border border-[var(--pl-border)] hover:border-[var(--pl-border-strong)] text-[var(--pl-text-secondary)] hover:text-[var(--pl-text)] flex items-center justify-center transition-colors cursor-pointer js-animate-btn focus-visible:ring-2 focus-visible:ring-[#22C55E] focus-visible:outline-none"
          title="Abrir Painel Completo em nova aba"
          aria-label="Abrir Painel Completo em nova aba"
        >
          <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
};
