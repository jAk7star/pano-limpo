import React, { useEffect, useState } from 'react';
import {
  SavedWatchlistItem,
  getSavedProductsFromCache,
  removeProductFromCache,
} from '../../services/storage.ts';
import { getMonetizedRedirectUrl, openExternalLink } from '../../services/api.ts';
import { BookmarkCheck, Trash2, ExternalLink, Tag, Bell } from 'lucide-react';

interface SavedProductsListProps {
  onSelectProduct?: (productId: string) => void;
}

export const SavedProductsList: React.FC<SavedProductsListProps> = () => {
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
      <div className="p-8 text-center text-xs text-[#94A3B8] animate-pulse">
        Carregando seus produtos salvos...
      </div>
    );
  }

  if (savedItems.length === 0) {
    return (
      <div className="p-8 rounded-2xl bg-[#14151A] border border-[#22242B] text-center space-y-3">
        <div className="w-12 h-12 rounded-full bg-[#1A1C22] border border-[#262833] mx-auto flex items-center justify-center text-[#C85A32]">
          <BookmarkCheck className="w-6 h-6" />
        </div>
        <h4 className="text-sm font-bold text-[#F3F4F6]">Nenhum produto salvo</h4>
        <p className="text-xs text-[#94A3B8] max-w-[240px] mx-auto leading-relaxed">
          Guarde os produtos que deseja monitorar. Notificaremos você assim que atingir seu preço pretendido!
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between px-1">
        <h3 className="text-[11px] font-bold uppercase tracking-widest text-[#94A3B8] flex items-center gap-1.5">
          <BookmarkCheck className="w-3.5 h-3.5 text-[#C85A32]" />
          PRODUTOS SALVOS / MONITORADOS ({savedItems.length})
        </h3>
      </div>

      <div className="space-y-2.5">
        {savedItems.map((item) => {
          const isTargetReached = item.currentBestPrice <= item.targetPrice;

          return (
            <div
              key={item.id}
              className={`p-3.5 rounded-2xl border transition-all flex flex-col gap-3 js-animate-card ${
                isTargetReached
                  ? 'bg-[#14151A]/90 backdrop-blur-sm border-emerald-500/40 shadow-lg shadow-emerald-500/5'
                  : 'bg-[#14151A]/90 backdrop-blur-sm border-[#22242B] shadow-[0_8px_30px_rgb(0,0,0,0.04)]'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 truncate space-y-1">
                  {item.categoryName && (
                    <span className="text-[9px] font-extrabold text-[#C85A32] uppercase tracking-[0.16em] block font-mono">
                      {item.categoryName}
                    </span>
                  )}
                  <h4 className="text-xs font-bold text-[#F3F4F6] truncate font-sans">
                    {item.name}
                  </h4>
                  <p className="text-[11px] text-[#94A3B8] flex items-center gap-2 font-mono">
                    <span>Preço Atual: <strong className="text-white tabular-nums">R$ {Number(item.currentBestPrice || 0).toFixed(2).replace('.', ',')}</strong></span>
                    <span>•</span>
                    <span>Meta: <strong className="text-[#C85A32] tabular-nums">R$ {Number(item.targetPrice || 0).toFixed(2).replace('.', ',')}</strong></span>
                  </p>
                  {item.coupon && (
                    <div className="pt-0.5">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold text-emerald-400 bg-emerald-950/30 border border-emerald-500/30 font-mono">
                        <Tag className="w-2.5 h-2.5" />
                        <span>{item.coupon}</span>
                      </span>
                    </div>
                  )}
                </div>

                <button
                  onClick={(e) => handleRemove(e, item.id)}
                  className="p-1.5 rounded-lg text-[#71717A] hover:text-[#EF4444] hover:bg-[#262833] transition-colors js-animate-btn cursor-pointer"
                  title="Remover produto dos salvos"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-[#22242B]/80 font-mono">
                {isTargetReached ? (
                  <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-emerald-950/40 text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
                    <Bell className="w-3 h-3 text-emerald-400" />
                    PREÇO ALCANÇADO!
                  </span>
                ) : (
                  <span className="text-[10px] text-[#94A3B8] flex items-center gap-1">
                    <Tag className="w-3 h-3 text-[#C85A32]" />
                    Monitorando radar
                  </span>
                )}

                <button
                  onClick={(e) => handleBuyNow(e, item)}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-gradient-to-r from-[#C85A32] to-[#B8522B] text-white transition-all flex items-center gap-1.5 cursor-pointer btn-authority-primary js-animate-btn shadow-sm"
                >
                  <span>Ir à Loja</span>
                  <ExternalLink className="w-3 h-3" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
