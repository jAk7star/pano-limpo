import React, { useEffect, useState } from 'react';
import {
  SavedWatchlistItem,
  getSavedProductsFromCache,
  removeProductFromCache,
} from '../../services/storage.ts';
import {
  getMonetizedRedirectUrl,
  openExternalLink,
  formatEditorialCategory,
} from '../../services/api.ts';
import { BookmarkCheck, Trash2, ExternalLink, Loader2, CheckCircle2 } from 'lucide-react';
import { CouponTicket, PriceRadar } from './icons/CustomIcons.tsx';

interface SavedProductsListProps {
  onSelectProduct?: (productId: string) => void;
  onGoHome?: () => void;
}

export const SavedProductsList: React.FC<SavedProductsListProps> = ({ onGoHome }) => {
  const [savedItems, setSavedItems] = useState<SavedWatchlistItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadSaved = async () => {
    setLoading(true);
    const items = await getSavedProductsFromCache();
    setSavedItems(items);
    setLoading(false);
  };

  useEffect(() => {
    loadSaved();
  }, []);

  const handleRemove = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    await removeProductFromCache(id);
    loadSaved();
  };

  const handleBuyNow = (e: React.MouseEvent, item: SavedWatchlistItem) => {
    e.stopPropagation();
    const redirectUrl = getMonetizedRedirectUrl(item.id, 'saved_watchlist', item.affiliateUrl);
    openExternalLink(redirectUrl);
  };

  if (loading) {
    return (
      <div className="py-12 flex flex-col items-center justify-center gap-2 text-xs text-[#94A3B8] font-sans">
        <Loader2 className="w-4 h-4 animate-spin text-[#C85A32]" aria-hidden="true" />
        <span>Carregando produtos monitorados...</span>
      </div>
    );
  }

  if (savedItems.length === 0) {
    return (
      <div className="p-6 rounded-lg bg-[#16181D] border border-[#262830] text-center space-y-4">
        <div className="w-10 h-10 rounded-lg bg-[#121316] border border-[#262830] mx-auto flex items-center justify-center text-[#C85A32]">
          <BookmarkCheck className="w-5 h-5" aria-hidden="true" />
        </div>
        <div className="space-y-1">
          <h4 className="text-sm font-semibold text-[#F1F2F5] font-sans">
            Nenhum produto salvo
          </h4>
          <p className="text-xs text-[#94A3B8] max-w-[240px] mx-auto leading-relaxed font-sans">
            Defina uma meta de preço em um produto do Mercado Livre para acompanhá-lo aqui.
          </p>
        </div>
        {onGoHome && (
          <button
            type="button"
            onClick={onGoHome}
            className="w-full h-9 rounded-lg bg-[#1E2028] hover:bg-[#262934] border border-[#2E323D] hover:border-[#C85A32]/60 focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none text-[#F1F2F5] text-xs font-semibold transition-colors cursor-pointer js-animate-btn"
          >
            Voltar para Tela Inicial
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-[10px] font-mono font-semibold uppercase tracking-[0.12em] text-[#94A3B8] flex items-center gap-2">
          <BookmarkCheck className="w-3.5 h-3.5 text-[#C85A32]" aria-hidden="true" />
          <span>Produtos Monitorados ({savedItems.length})</span>
        </h3>
      </div>

      <div className="space-y-2">
        {savedItems.map((item) => {
          const isTargetReached =
            Number(item.currentBestPrice) > 0 &&
            Number(item.currentBestPrice) <= Number(item.targetPrice);
          const categoryLabel = formatEditorialCategory(item.categoryName, item.name);

          return (
            <div
              key={item.id}
              className={`p-4 rounded-lg border transition-colors flex flex-col gap-4 bg-[#16181D] shadow-[0_8px_30px_rgb(0,0,0,0.04)] js-animate-card ${
                isTargetReached ? 'border-[#C85A32]/50' : 'border-[#262830]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1 min-w-0 space-y-1">
                  <span className="text-[10px] font-mono font-semibold text-[#C85A32] uppercase tracking-[0.12em] block truncate">
                    {categoryLabel}
                  </span>
                  <h4 className="text-xs font-semibold text-[#F1F2F5] truncate font-sans">
                    {item.name}
                  </h4>
                  <p className="text-[11px] text-[#94A3B8] flex items-center gap-2 font-sans whitespace-nowrap overflow-hidden pt-0.5">
                    <span>
                      Atual:{' '}
                      <strong className="text-[#F1F2F5] font-bold tabular-nums">
                        R$&nbsp;{Number(item.currentBestPrice || 0).toFixed(2).replace('.', ',')}
                      </strong>
                    </span>
                    <span className="text-[#94A3B8]">•</span>
                    <span>
                      Meta:{' '}
                      <strong className="text-[#C85A32] font-bold tabular-nums">
                        R$&nbsp;{Number(item.targetPrice || 0).toFixed(2).replace('.', ',')}
                      </strong>
                    </span>
                  </p>
                  {item.coupon && (
                    <div className="pt-1">
                      <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-[6px] text-[10px] font-mono font-semibold text-[#D97706] bg-[#121316] border border-[#D97706]/30 max-w-full">
                        <CouponTicket size={12} className="text-[#D97706] shrink-0" aria-hidden="true" />
                        <span className="truncate">{item.coupon}</span>
                      </span>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={(e) => handleRemove(e, item.id)}
                  className="w-8 h-8 rounded-lg bg-[#121316] hover:bg-[#2A1618] border border-[#262830] hover:border-[#EF4444]/50 focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none text-[#94A3B8] hover:text-[#EF4444] flex items-center justify-center shrink-0 transition-colors js-animate-btn cursor-pointer"
                  title="Remover produto dos salvos"
                  aria-label="Remover produto dos salvos"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#262830] font-mono">
                {isTargetReached ? (
                  <span className="text-[11px] font-semibold text-[#D97706] flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#D97706] shrink-0" aria-hidden="true" />
                    <span>Meta atingida</span>
                  </span>
                ) : (
                  <span className="text-[11px] text-[#94A3B8] flex items-center gap-1.5">
                    <PriceRadar size={13} className="text-[#C85A32] shrink-0" aria-hidden="true" />
                    <span>Monitorando</span>
                  </span>
                )}

                <button
                  type="button"
                  onClick={(e) => handleBuyNow(e, item)}
                  aria-label={`Ir à loja Mercado Livre para comprar ${item.name} (abre em nova aba)`}
                  className="h-8 px-3 rounded-lg text-xs font-semibold font-sans bg-[#C85A32] hover:bg-[#B54E28] focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none text-[#F1F2F5] transition-colors flex items-center gap-1.5 cursor-pointer btn-authority-primary js-animate-btn shrink-0"
                >
                  <span>Ir à Loja</span>
                  <ExternalLink className="w-3 h-3" aria-hidden="true" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

