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
import { resolveProductFallbackSvg } from '../../data/curatedCapsuleProducts.ts';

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
      <div className="p-6 rounded-xl bg-white/[0.03] border border-white/10 text-center space-y-4 shadow-[0_8px_30px_rgba(0,0,0,0.12)]">
        <div className="w-10 h-10 rounded-lg bg-black/40 border border-white/10 mx-auto flex items-center justify-center text-[#3B82F6]">
          <BookmarkCheck className="w-5 h-5" aria-hidden="true" />
        </div>
        <div className="space-y-1">
          <h2 className="text-sm font-semibold text-white font-sans">
            Nenhum produto salvo
          </h2>
          <p className="text-xs text-[#CBD5E1] max-w-[240px] mx-auto leading-relaxed font-sans">
            Defina uma meta de preço em um produto do Mercado Livre para acompanhá-lo aqui.
          </p>
        </div>
        {onGoHome && (
          <button
            type="button"
            onClick={onGoHome}
            className="w-full h-9 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20 focus-visible:ring-2 focus-visible:ring-[#3B82F6] focus-visible:outline-none text-white text-xs font-semibold transition-colors cursor-pointer js-animate-btn"
          >
            Voltar para Tela Inicial
          </button>
        )}
      </div>
    );
  }

  const capsuleGoal = 5;
  const capsuleCount = Math.min(capsuleGoal, savedItems.length);
  const capsulePct = Math.round((capsuleCount / capsuleGoal) * 100);

  return (
    <div className="space-y-4">
      {/* Progresso do Guarda-Roupa Cápsula */}
      <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10 space-y-2 shadow-[0_8px_30px_rgba(0,0,0,0.12)]">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-sans font-semibold uppercase tracking-[0.08em] text-[#F1F2F5]">
            Guarda-Roupa Cápsula
          </span>
          <span className="font-mono font-bold text-white tabular-nums">
            {capsuleCount}/{capsuleGoal} peças essenciais ({capsulePct}%)
          </span>
        </div>
        <div
          role="progressbar"
          aria-valuenow={capsuleCount}
          aria-valuemin={0}
          aria-valuemax={capsuleGoal}
          aria-label="Progresso do Guarda-Roupa Cápsula monitorado"
          className="w-full h-1.5 rounded-full bg-black/40 overflow-hidden border border-white/10"
        >
          <div
            style={{ width: `${capsulePct}%` }}
            className="h-full bg-[#3B82F6] transition-all duration-300"
          />
        </div>
        <p className="text-[11px] text-[#CBD5E1] font-sans leading-snug">
          {capsuleCount < capsuleGoal
            ? `Faltam ${capsuleGoal - capsuleCount} peça(s) para blindar seus 5 pilares de estilo no menor preço de 90d.`
            : '✓ Seus 5 pilares essenciais estão monitorados em tempo real no Mercado Livre.'}
        </p>
      </div>

      <div className="flex items-center justify-between">
        <h2 className="text-[10px] font-mono font-semibold uppercase tracking-[0.12em] text-[#94A3B8] flex items-center gap-2">
          <BookmarkCheck className="w-3.5 h-3.5 text-[#C85A32]" aria-hidden="true" />
          <span>Produtos Monitorados ({savedItems.length})</span>
        </h2>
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
              className={`p-4 rounded-xl border transition-colors flex flex-col gap-4 bg-white/[0.03] shadow-[0_8px_30px_rgba(0,0,0,0.12)] js-animate-card ${
                isTargetReached ? 'border-[#D4AF37]/60' : 'border-white/10 hover:border-white/20'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="w-14 h-14 rounded-lg bg-black/40 border border-white/10 overflow-hidden shrink-0 flex items-center justify-center">
                  <img
                    src={item.imageUrl || resolveProductFallbackSvg(`${item.categoryName || ''} ${item.name}`)}
                    alt={item.name}
                    width={56}
                    height={56}
                    loading="lazy"
                    decoding="async"
                    onError={(e) => {
                      const fallback = resolveProductFallbackSvg(`${item.categoryName || ''} ${item.name}`);
                      if (!e.currentTarget.src.endsWith(fallback.replace(/^\.?\//, ''))) {
                        e.currentTarget.src = fallback;
                      }
                    }}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 min-w-0 space-y-1">
                  <span className="text-[10px] font-mono font-bold text-[#3B82F6] uppercase tracking-[0.08em] block truncate">
                    {categoryLabel}
                  </span>
                  <h3 className="text-xs font-semibold text-white truncate font-sans">
                    {item.name}
                  </h3>
                  <p className="text-[11px] text-[#CBD5E1] flex items-center gap-2 font-sans whitespace-nowrap overflow-hidden pt-0.5">
                    <span>
                      Atual:{' '}
                      <strong className="text-white font-bold tabular-nums">
                        R$&nbsp;{Number(item.currentBestPrice || 0).toFixed(2).replace('.', ',')}
                      </strong>
                    </span>
                    <span className="text-[#94A3B8]">—</span>
                    <span>
                      Meta:{' '}
                      <strong className="text-[#D4AF37] font-bold tabular-nums">
                        R$&nbsp;{Number(item.targetPrice || 0).toFixed(2).replace('.', ',')}
                      </strong>
                    </span>
                  </p>
                  {item.coupon && (
                    <div className="pt-1">
                      <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-[6px] text-[10px] font-mono font-semibold text-[#D4AF37] bg-[#D4AF37]/10 border border-[#D4AF37]/30 max-w-full">
                        <CouponTicket size={12} className="text-[#D4AF37] shrink-0" aria-hidden="true" />
                        <span className="truncate">{item.coupon}</span>
                      </span>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={(e) => handleRemove(e, item.id)}
                  className="w-8 h-8 rounded-lg bg-white/5 hover:bg-red-500/10 border border-white/10 hover:border-red-500/40 focus-visible:ring-2 focus-visible:ring-red-500 focus-visible:outline-none text-[#94A3B8] hover:text-red-400 flex items-center justify-center shrink-0 transition-colors js-animate-btn cursor-pointer"
                  title="Remover produto dos salvos"
                  aria-label="Remover produto dos salvos"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10 font-mono">
                {isTargetReached ? (
                  <span className="text-[11px] font-semibold text-emerald-400 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
                    <span>Meta atingida</span>
                  </span>
                ) : (
                  <span className="text-[11px] text-[#CBD5E1] flex items-center gap-1.5">
                    <PriceRadar size={13} className="text-[#3B82F6] shrink-0" aria-hidden="true" />
                    <span>Monitorando</span>
                  </span>
                )}

                <button
                  type="button"
                  onClick={(e) => handleBuyNow(e, item)}
                  aria-label={`Ir à loja Mercado Livre para comprar ${item.name} (abre em nova aba)`}
                  className="h-8 px-3 rounded-lg text-xs font-bold font-sans bg-[#3B82F6] hover:bg-blue-600 focus-visible:ring-2 focus-visible:ring-[#3B82F6] focus-visible:outline-none text-white transition-all flex items-center gap-1.5 cursor-pointer btn-authority-primary js-animate-btn shrink-0 shadow-md"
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

