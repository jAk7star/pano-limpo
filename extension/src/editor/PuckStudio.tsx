import React, { useEffect, useState } from 'react';
import { Puck, Render, type Data } from '@measured/puck';
import '@measured/puck/puck.css';
import { fortunatoPuckConfig } from './puck.config.tsx';
import { initialLandingData } from './initialLandingData.ts';
import { ArrowLeft, Code2, Eye, Layers, RotateCcw, Check } from 'lucide-react';

const PUCK_STORAGE_KEY = 'fortunato_puck_landing_data';

interface PuckStudioProps {
  onBack: () => void;
}

export const PuckStudio: React.FC<PuckStudioProps> = ({ onBack }) => {
  // Bloqueio estrito: o editor visual Puck nunca pode ser renderizado dentro do contexto chrome-extension://
  if (typeof window !== 'undefined' && window.location?.protocol === 'chrome-extension:') {
    return null;
  }

  const [data, setData] = useState<Data>(initialLandingData);
  const [mode, setMode] = useState<'edit' | 'preview'>('edit');
  const [copied, setCopied] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    async function loadSaved() {
      if (typeof chrome !== 'undefined' && chrome.storage?.local) {
        const res = await chrome.storage.local.get(PUCK_STORAGE_KEY);
        if (res[PUCK_STORAGE_KEY]) {
          setData(res[PUCK_STORAGE_KEY] as Data);
        }
      } else if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem(PUCK_STORAGE_KEY);
        if (raw) {
          try {
            setData(JSON.parse(raw) as Data);
          } catch {
            // fallback inicial
          }
        }
      }
    }
    loadSaved();
  }, []);

  const handlePublish = async (savedData: Data) => {
    setData(savedData);
    if (typeof chrome !== 'undefined' && chrome.storage?.local) {
      await chrome.storage.local.set({ [PUCK_STORAGE_KEY]: savedData });
    } else if (typeof localStorage !== 'undefined') {
      localStorage.setItem(PUCK_STORAGE_KEY, JSON.stringify(savedData));
    }
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleReset = async () => {
    setData(initialLandingData);
    if (typeof chrome !== 'undefined' && chrome.storage?.local) {
      await chrome.storage.local.remove(PUCK_STORAGE_KEY);
    } else if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(PUCK_STORAGE_KEY);
    }
  };

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(data, null, 2));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignora em ambiente sem clipboard
    }
  };

  return (
    <div className="min-h-screen bg-[#0E0F12] text-[#F1F2F5] flex flex-col font-sans">
      {/* Barra Superior do Construtor Visual Puck */}
      <div className="h-14 px-4 bg-[#121316] border-b border-[#22242B] flex items-center justify-between gap-3 shrink-0 z-30">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="h-8 px-3 rounded-lg bg-[#16181D] hover:bg-[#1E2028] border border-[#262830] text-xs text-[#CBD5E1] hover:text-white flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Voltar ao Painel</span>
          </button>
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#C85A32]" />
            <span className="text-xs font-bold tracking-wider uppercase font-display">
              Puck Visual Editor • Construtor de Vitrine
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {savedNotice && (
            <span className="text-[11px] font-mono text-[#10B981] px-2.5 py-1 rounded bg-[#10B981]/10 border border-[#10B981]/30">
              JSON salvo!
            </span>
          )}

          <button
            type="button"
            onClick={() => setMode(mode === 'edit' ? 'preview' : 'edit')}
            className="h-8 px-3 rounded-lg bg-[#16181D] hover:bg-[#1E2028] border border-[#262830] text-xs font-medium text-[#F1F2F5] flex items-center gap-1.5 cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5 text-[#C85A32]" />
            <span>{mode === 'edit' ? 'Preview Estático (<Render />)' : 'Voltar ao Editor'}</span>
          </button>

          <button
            type="button"
            onClick={handleCopyJson}
            className="h-8 px-3 rounded-lg bg-[#16181D] hover:bg-[#1E2028] border border-[#262830] text-xs font-medium text-[#CBD5E1] flex items-center gap-1.5 cursor-pointer"
            title="Copiar payload JSON puro do Puck"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#10B981]" /> : <Code2 className="w-3.5 h-3.5" />}
            <span>{copied ? 'JSON Copiado' : 'Exportar JSON'}</span>
          </button>

          <button
            type="button"
            onClick={handleReset}
            className="h-8 px-2.5 rounded-lg bg-[#16181D] hover:bg-[#1E2028] border border-[#262830] text-xs text-[#94A3B8] hover:text-white flex items-center gap-1 cursor-pointer"
            title="Restaurar layout padrão"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Área do Puck Editor ou Render Estático */}
      <div className="flex-1 bg-white text-slate-900">
        {mode === 'edit' ? (
          <Puck
            config={fortunatoPuckConfig}
            data={data}
            onPublish={handlePublish}
          />
        ) : (
          <div className="min-h-screen bg-[#0E0F12]">
            <Render config={fortunatoPuckConfig} data={data} />
          </div>
        )}
      </div>
    </div>
  );
};
