import React, { useState } from 'react';
import { ExternalLink, Search, Copy, Check, ArrowRight } from 'lucide-react';
import {
  KeywordSuggestion,
  buildMercadoLivreSearchUrl,
  navigateActiveTabToSearch,
} from '../../services/keywordEngine.ts';

interface KeywordSuggestionsProps {
  title?: string;
  subtitle?: string;
  suggestions: KeywordSuggestion[];
  onSelectKeyword?: (keyword: KeywordSuggestion) => void;
  selectedQuery?: string;
  variant?: 'chips' | 'cards';
  showExternalSearchCta?: boolean;
  showCopyCta?: boolean;
}

export const KeywordSuggestions: React.FC<KeywordSuggestionsProps> = ({
  title = 'O que buscar no Mercado Livre:',
  subtitle,
  suggestions,
  onSelectKeyword,
  selectedQuery,
  variant = 'chips',
  showExternalSearchCta = true,
  showCopyCta = true,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  if (!suggestions || suggestions.length === 0) return null;

  const handleCopy = async (e: React.MouseEvent, item: KeywordSuggestion) => {
    e.stopPropagation();
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(item.query);
        setCopiedId(item.id);
        setTimeout(() => setCopiedId(null), 2000);
      }
    } catch (err) {
      console.warn('[KeywordSuggestions] Falha ao copiar:', err);
    }
  };

  const handleTriggerSearch = async (item: KeywordSuggestion) => {
    if (onSelectKeyword) {
      onSelectKeyword(item);
    }
    // Navega a aba ativa do Mercado Livre para a busca refinada (sem abrir 10 abas)
    await navigateActiveTabToSearch(item.query);
  };

  const handleOpenInNewTab = (e: React.MouseEvent, query: string) => {
    e.stopPropagation();
    const mlUrl = buildMercadoLivreSearchUrl(query);
    if (typeof window !== 'undefined') {
      window.open(mlUrl, '_blank');
    }
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2 px-0.5">
        <div>
          <span className="text-[10px] font-mono font-semibold uppercase tracking-[0.1em] text-[#C85A32] block">
            {title}
          </span>
          {subtitle && (
            <p className="text-[11px] text-[#94A3B8] mt-0.5 font-sans leading-tight">
              {subtitle}
            </p>
          )}
        </div>
      </div>

      {variant === 'chips' ? (
        <div className="flex flex-wrap gap-1.5">
          {suggestions.map((item) => {
            const isSelected =
              selectedQuery &&
              (selectedQuery.toLowerCase() === item.query.toLowerCase() ||
                selectedQuery.toLowerCase() === item.label.toLowerCase());
            const isCopied = copiedId === item.id;

            return (
              <div
                key={item.id}
                className={`inline-flex items-center rounded-lg border transition-colors ${
                  isSelected
                    ? 'bg-[#C85A32]/15 border-[#C85A32] text-[#F1F2F5]'
                    : 'bg-[#16181D] hover:bg-[#1E2028] border-[#262830] hover:border-[#3A3E4B] text-[#D1D5DB]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleTriggerSearch(item)}
                  className="px-2.5 py-1 text-xs font-medium font-sans flex items-center gap-1.5 cursor-pointer text-left focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none rounded-l-lg"
                  title={`Pesquisar "${item.label}" no Mercado Livre`}
                >
                  <Search className="w-3 h-3 text-[#94A3B8] shrink-0" aria-hidden="true" />
                  <span className="truncate max-w-[180px]">{item.label}</span>
                </button>

                {showCopyCta && (
                  <button
                    type="button"
                    onClick={(e) => handleCopy(e, item)}
                    className="p-1 px-1.5 text-[#94A3B8] hover:text-[#C85A32] transition-colors cursor-pointer border-l border-[#262830]/80 focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none"
                    title={isCopied ? 'Termo copiado!' : `Copiar "${item.query}"`}
                    aria-label={`Copiar ${item.label}`}
                  >
                    {isCopied ? (
                      <Check className="w-3 h-3 text-[#D97706]" aria-hidden="true" />
                    ) : (
                      <Copy className="w-3 h-3" aria-hidden="true" />
                    )}
                  </button>
                )}

                {showExternalSearchCta && (
                  <button
                    type="button"
                    onClick={(e) => handleOpenInNewTab(e, item.query)}
                    className="p-1 pr-2 text-[#94A3B8] hover:text-[#C85A32] transition-colors cursor-pointer border-l border-[#262830]/80 focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none rounded-r-lg"
                    title={`Abrir "${item.label}" em nova aba no Mercado Livre`}
                    aria-label={`Abrir "${item.label}" em nova aba no Mercado Livre`}
                  >
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        /* Variante em Cards Contextuais (com dica de consultoria sartorial) */
        <div className="grid grid-cols-1 gap-2">
          {suggestions.map((item) => {
            const isCopied = copiedId === item.id;

            return (
              <div
                key={item.id}
                className="p-3 bg-[#16181D] hover:bg-[#1A1D24] border border-[#262830] hover:border-[#C85A32]/60 rounded-lg transition-colors flex items-start justify-between gap-3 group js-animate-card"
              >
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => handleTriggerSearch(item)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleTriggerSearch(item);
                    }
                  }}
                  aria-label={`Buscar ${item.label} no Mercado Livre`}
                  className="flex-1 min-w-0 cursor-pointer space-y-0.5 focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none rounded"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-[9.5px] font-mono font-semibold uppercase tracking-wider text-[#C85A32]">
                      {item.categoryLabel}
                    </span>
                  </div>
                  <h4 className="text-xs font-semibold text-[#F1F2F5] group-hover:text-[#C85A32] transition-colors truncate font-sans">
                    {item.label}
                  </h4>
                  {item.hint && (
                    <p className="text-[11px] text-[#94A3B8] font-sans leading-tight line-clamp-1">
                      {item.hint}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0 pt-1">
                  <button
                    type="button"
                    onClick={(e) => handleCopy(e, item)}
                    className="h-7 w-7 rounded-[6px] bg-[#121316] hover:bg-[#20232B] border border-[#262830] hover:border-[#C85A32]/60 focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none text-[#94A3B8] hover:text-[#C85A32] flex items-center justify-center transition-colors cursor-pointer"
                    title={isCopied ? 'Termo copiado!' : `Copiar "${item.query}"`}
                    aria-label={`Copiar "${item.query}"`}
                  >
                    {isCopied ? (
                      <Check className="w-3.5 h-3.5 text-[#D97706]" aria-hidden="true" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleTriggerSearch(item)}
                    aria-label={`Buscar ${item.label} no Mercado Livre nesta aba`}
                    className="h-7 px-2.5 rounded-[6px] bg-[#C85A32] hover:bg-[#B54E28] focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none text-[11px] text-[#F1F2F5] font-semibold flex items-center gap-1 transition-colors cursor-pointer"
                    title={`Buscar no Mercado Livre nesta aba`}
                  >
                    <span>Buscar</span>
                    <ArrowRight className="w-3 h-3 text-[#F1F2F5]" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
