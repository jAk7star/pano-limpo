import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  X,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  Wand2,
} from 'lucide-react';
import type { Data } from '@measured/puck';
import type { StudioComponentProps } from '../puck/config.tsx';
import { auditSlop, autoUnslopPage } from '../ai/unslopEngine.ts';
import { playMicroSound } from '../tokens/themeStore.ts';

interface UnslopModalProps {
  isOpen: boolean;
  onClose: () => void;
  data: Data<StudioComponentProps>;
  onApplyCleanData: (cleanData: Data<StudioComponentProps>) => void;
}

export const UnslopModal: React.FC<UnslopModalProps> = ({
  isOpen,
  onClose,
  data,
  onApplyCleanData,
}) => {
  const [applied, setApplied] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const primaryBtnRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const issues = auditSlop(data);

  const handleClose = useCallback(() => {
    playMicroSound('click');
    onClose();
  }, [onClose]);

  // Gerenciamento de foco (Focus Trap, Foco Inicial, Retorno de Foco e Tecla Escape — WCAG 2.1.2 / 2.4.3)
  useEffect(() => {
    if (!isOpen) return;

    previousFocusRef.current = document.activeElement as HTMLElement | null;

    const focusTimer = window.setTimeout(() => {
      if (issues.length > 0 && primaryBtnRef.current && !primaryBtnRef.current.disabled) {
        primaryBtnRef.current.focus();
      } else {
        closeBtnRef.current?.focus();
      }
    }, 30);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        handleClose();
        return;
      }

      if (e.key === 'Tab' && dialogRef.current) {
        const focusable = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        );
        if (focusable.length === 0) return;

        const first = focusable[0];
        const last = focusable[focusable.length - 1];

        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKeyDown);
      if (previousFocusRef.current && typeof previousFocusRef.current.focus === 'function') {
        previousFocusRef.current.focus();
      }
    };
  }, [isOpen, issues.length, handleClose]);

  if (!isOpen) return null;

  const handleExecuteUnslop = () => {
    playMicroSound('generate');
    const report = autoUnslopPage(data);
    onApplyCleanData(report.cleanData);
    setApplied(true);
    setTimeout(() => {
      setApplied(false);
      onClose();
    }, 1500);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/85 backdrop-blur-md select-none animate-fadeIn"
      onClick={handleClose}
      role="presentation"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="unslop-modal-title"
        aria-describedby="unslop-modal-description"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl bg-[#0F1118] border border-white/15 rounded-2xl shadow-2xl flex flex-col max-h-[85vh] overflow-hidden"
      >
        {/* Header Minimalista do Modal */}
        <div className="p-4 border-b border-white/10 bg-[#0C0E14] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-9 h-9 rounded-xl bg-copper-500/20 border border-copper-500/30 text-copper-300 flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id="unslop-modal-title"
                className="font-bold text-sm text-[#F8FAFC] flex items-center gap-2 flex-wrap"
              >
                <span>Auto-Unslop Engine (9 Passes)</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-copper-500/20 border border-copper-500/30 text-copper-300 font-semibold">
                  heydamir/unslop
                </span>
              </h2>
              <p id="unslop-modal-description" className="text-xs text-[#CBD5E1] mt-0.5">
                Auditoria minimalista para eliminar excessos visuais e clichês artificiais
              </p>
            </div>
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            onClick={handleClose}
            aria-label="Fechar modal Auto-Unslop (Esc)"
            title="Fechar (Esc)"
            className="w-10 h-10 rounded-xl text-[#CBD5E1] hover:text-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-copper-400 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Diagnóstico de Problemas */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-[#090A0D]">
          <div
            role="status"
            aria-live="polite"
            className="flex items-center justify-between p-3.5 rounded-xl bg-[#14161F] border border-white/10 text-xs"
          >
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-copper-300 shrink-0" aria-hidden="true" />
              <span className="text-[#F8FAFC] font-medium">Status da Auditoria da Página:</span>
            </div>
            <span
              className={`font-mono font-bold px-2.5 py-1 rounded-md text-[11px] ${
                issues.length === 0
                  ? 'bg-emerald-500/20 border border-emerald-500/30 text-emerald-300'
                  : 'bg-amber-500/20 border border-amber-500/30 text-amber-300'
              }`}
            >
              {issues.length === 0 ? '0 Sinais de Slop' : `${issues.length} Problemas Detectados`}
            </span>
          </div>

          {issues.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" aria-hidden="true" />
              <p className="font-semibold text-sm text-[#F8FAFC]">Sua interface está limpa!</p>
              <p className="text-xs text-[#CBD5E1] max-w-md mx-auto leading-relaxed">
                Sem emojis em botões, sem clichês de texto de IA e com boa consistência de proporção.
              </p>
            </div>
          ) : (
            <section aria-labelledby="unslop-violations-heading" className="space-y-2.5">
              <h3
                id="unslop-violations-heading"
                className="text-[11px] font-mono uppercase text-[#CBD5E1] font-semibold tracking-wider"
              >
                Violações Encontradas para Correção Automática ({issues.length}):
              </h3>
              <ul
                tabIndex={0}
                aria-label="Lista de violações detectadas na página"
                className="space-y-2 max-h-60 overflow-y-auto pr-1 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-copper-400"
              >
                {issues.map((iss, i) => (
                  <li
                    key={`${iss.blockType}-${iss.field}-${i}`}
                    className="p-3 rounded-xl bg-[#12141C] border border-white/10 flex items-start gap-3 text-xs"
                  >
                    <AlertTriangle
                      className="w-4 h-4 text-amber-400 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="font-semibold text-[#F8FAFC] truncate">
                          {iss.blockType} &rarr;{' '}
                          <span className="font-mono text-copper-300">{iss.field}</span>
                        </span>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white/10 text-[#E2E8F0] uppercase font-semibold shrink-0">
                          {iss.severity}
                        </span>
                      </div>
                      <p className="text-xs text-[#CBD5E1] leading-relaxed">{iss.issue}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Resumo Retrátil dos 9 Passes para Evitar Poluição Visual */}
          <details className="group rounded-xl bg-[#12141C] border border-white/10 text-xs text-[#CBD5E1]">
            <summary className="px-3.5 py-2.5 font-semibold text-[#F8FAFC] cursor-pointer list-none flex items-center justify-between rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-copper-400">
              <span>O que os 9 Passes fazem na sua página</span>
              <span
                className="text-[11px] font-mono text-[#94A3B8] group-open:rotate-180 transition-transform"
                aria-hidden="true"
              >
                ▼
              </span>
            </summary>
            <ul className="list-disc pl-8 pr-4 pb-3.5 pt-1 space-y-1.5 text-[11px] text-[#CBD5E1]">
              <li>
                <strong className="text-[#F8FAFC]">Pass 3 (Icons):</strong> Remove emojis soltos de botões de CTA e títulos.
              </li>
              <li>
                <strong className="text-[#F8FAFC]">Pass 4 (Copy):</strong> Elimina termos inflados (&ldquo;delve&rdquo;, &ldquo;supercharge&rdquo;, &ldquo;not X but Y&rdquo;).
              </li>
              <li>
                <strong className="text-[#F8FAFC]">Pass 5 (Type):</strong> Normaliza pontuações, exclamações excessivas e títulos.
              </li>
              <li>
                <strong className="text-[#F8FAFC]">Pass 1 &amp; 7 (Spacing &amp; Details):</strong> Harmoniza grids e proporções matemáticas.
              </li>
            </ul>
          </details>
        </div>

        {/* Footer com Botões Acessíveis (Alvos >= 40px) */}
        <div className="p-4 border-t border-white/10 bg-[#0C0E14] flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleClose}
            className="min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold text-[#CBD5E1] hover:text-white hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-copper-400 transition-colors cursor-pointer"
          >
            Cancelar
          </button>

          <button
            ref={primaryBtnRef}
            type="button"
            onClick={handleExecuteUnslop}
            disabled={issues.length === 0 || applied}
            aria-busy={applied}
            className="min-h-[40px] px-5 py-2.5 rounded-xl text-xs font-semibold bg-copper-500 hover:bg-copper-600 disabled:opacity-40 disabled:cursor-not-allowed text-white flex items-center gap-2 shadow-glow-copper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white transition-all cursor-pointer"
          >
            {applied ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-white" aria-hidden="true" />
                <span role="status" aria-live="polite">
                  9 Passes Aplicados com Sucesso!
                </span>
              </>
            ) : (
              <>
                <Wand2 className="w-4 h-4 text-white" aria-hidden="true" />
                <span>Executar Auto-Unslop (Corrigir Tudo)</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
