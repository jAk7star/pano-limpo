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
      <div className="py-12 flex flex-col items-center justify-center gap-2 text-xs text-[var(--pl-muted)] font-sans">
        <Loader2 className="w-4 h-4 animate-spin text-[var(--pl-text)]" aria-hidden="true" />
        <span>Carregando produtos monitorados...</span>
      </div>
    );
  }

  if (savedItems.length === 0) {
    return (
      <div className="p-6 rounded-none bg-[var(--pl-surface)] border border-[var(--pl-border)] text-center space-y-4">
        <div className="w-10 h-10 rounded-none bg-[var(--pl-bg)] border border-[var(--pl-border)] mx-auto flex items-center justify-center text-[var(--pl-text)]">
          <BookmarkCheck className="w-5 h-5" aria-hidden="true" />
        </div>
        <div className="space-y-1">
          <h2 className="text-sm font-semibold text-[var(--pl-text)] font-sans">
            Nenhum produto monitorado
          </h2>
          <p className="text-xs text-[var(--pl-text-secondary)] max-w-[240px] mx-auto leading-relaxed font-sans">
            Defina uma meta de preço em um anúncio do Mercado Livre para acompanhar aqui.
          </p>
        </div>
        {onGoHome && (
          <button
            type="button"
            onClick={onGoHome}
            className="w-full h-9 rounded-none bg-[var(--pl-bg)] hover:bg-[var(--pl-surface-alt)] border border-[var(--pl-border)] hover:border-[var(--pl-border-strong)] focus-visible:ring-2 focus-visible:ring-[#22C55E] focus-visible:outline-none text-[var(--pl-text)] text-xs font-semibold transition-colors cursor-pointer js-animate-btn"
          >
            Voltar ao Início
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
      <div className="p-3.5 rounded-none bg-[var(--pl-surface)] border border-[var(--pl-border)] space-y-2">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-mono font-semibold uppercase tracking-[0.08em] text-[var(--pl-text)]">
            Base Monitorada
          </span>
          <span className="font-mono font-semibold text-[var(--pl-text)] tabular-nums">
            {capsuleCount}/{capsuleGoal} ({capsulePct}%)
          </span>
        </div>
        <div
          role="progressbar"
          aria-valuenow={capsuleCount}
          aria-valuemin={0}
          aria-valuemax={capsuleGoal}
          aria-label="Progresso de itens monitorados"
          className="w-full h-1.5 rounded-none bg-[var(--pl-bg)] overflow-hidden border border-[var(--pl-border)]"
        >
          <div
            style={{ width: `${capsulePct}%` }}
            className="h-full bg-[#22C55E] transition-all duration-300"
          />
        </div>
        <p className="text-[11px] text-[var(--pl-text-secondary)] font-sans leading-snug">
          {capsuleCount < capsuleGoal
            ? `Faltam ${capsuleGoal - capsuleCount} peça(s) para completar suas 5 referências de 90d.`
            : '5 referências monitoradas em tempo real no Mercado Livre.'}
        </p>
      </div>

      <div className="flex items-center justify-between">
        <h2 className="text-[10.5px] font-mono font-semibold uppercase tracking-[0.1em] text-[var(--pl-muted)] flex items-center gap-2">
          <BookmarkCheck className="w-3.5 h-3.5 text-[var(--pl-green)]" aria-hidden="true" />
          <span>Produtos Monitorados ({savedItems.length})</span>
        </h2>
      </div>

      <div className="space-y-2.5">
        {savedItems.map((item) => {
          const isTargetReached =
            Number(item.currentBestPrice) > 0 &&
            Number(item.currentBestPrice) <= Number(item.targetPrice);
          const categoryLabel = formatEditorialCategory(item.categoryName, item.name);

          return (
            <div
              key={item.id}
              className={`p-3.5 rounded-none border transition-colors flex flex-col gap-3.5 bg-[var(--pl-surface)] js-animate-card ${
                isTargetReached ? 'border-[var(--pl-green)]' : 'border-[var(--pl-border)] hover:border-[var(--pl-border-strong)]'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="w-14 h-14 rounded-none bg-[var(--pl-bg)] border border-[var(--pl-border)] overflow-hidden shrink-0 flex items-center justify-center">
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
                  <span className="text-[10px] font-mono font-semibold text-[var(--pl-muted)] uppercase tracking-[0.08em] block truncate">
                    {categoryLabel}
                  </span>
                  <h3 className="text-xs font-semibold text-[var(--pl-text)] truncate font-sans">
                    {item.name}
                  </h3>
                  <p className="text-[11px] text-[var(--pl-text-secondary)] flex items-center gap-2 font-mono whitespace-nowrap overflow-hidden pt-0.5 tabular-nums">
                    <span>
                      Atual:{' '}
                      <strong className="text-[var(--pl-text)] font-semibold">
                        R$&nbsp;{Number(item.currentBestPrice || 0).toFixed(2).replace('.', ',')}
                      </strong>
                    </span>
                    <span className="text-[var(--pl-muted)]">—</span>
                    <span>
                      Meta:{' '}
                      <strong className="text-[var(--pl-green)] font-semibold">
                        R$&nbsp;{Number(item.targetPrice || 0).toFixed(2).replace('.', ',')}
                      </strong>
                    </span>
                  </p>
                  {item.coupon && (
                    <div className="pt-1">
                      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-none text-[10px] font-mono font-semibold text-[var(--pl-green)] bg-[var(--pl-green-soft)] border border-[var(--pl-green)] max-w-full">
                        <CouponTicket size={11} className="shrink-0" aria-hidden="true" />
                        <span className="truncate">{item.coupon}</span>
                      </span>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={(e) => handleRemove(e, item.id)}
                  className="w-8 h-8 rounded-none bg-[var(--pl-bg)] hover:bg-[var(--pl-red-soft)] border border-[var(--pl-border)] hover:border-[#EF4444] focus-visible:ring-2 focus-visible:ring-[#22C55E] focus-visible:outline-none text-[var(--pl-muted)] hover:text-[var(--pl-red)] flex items-center justify-center shrink-0 transition-colors js-animate-btn cursor-pointer"
                  title="Remover produto dos salvos"
                  aria-label="Remover produto dos salvos"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--pl-border)] font-mono">
                {isTargetReached ? (
                  <span className="text-[11px] font-semibold text-[var(--pl-green)] flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Meta atingida</span>
                  </span>
                ) : (
                  <span className="text-[11px] text-[var(--pl-text-secondary)] flex items-center gap-1.5">
                    <PriceRadar size={13} className="text-[var(--pl-green)] shrink-0" aria-hidden="true" />
                    <span>Monitorando</span>
                  </span>
                )}

                <button
                  type="button"
                  onClick={(e) => handleBuyNow(e, item)}
                  aria-label={`Ir à loja Mercado Livre para comprar ${item.name} (abre em nova aba)`}
                  className="h-8 px-3 rounded-none text-xs font-semibold font-sans bg-[var(--pl-cta-bg)] text-[var(--pl-cta-fg)] hover:opacity-90 focus-visible:ring-2 focus-visible:ring-[#22C55E] focus-visible:outline-none transition-opacity flex items-center gap-1.5 cursor-pointer btn-authority-primary js-animate-btn shrink-0"
                >
                  <span>Abrir ML</span>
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
