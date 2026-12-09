import React from 'react';
import { ExternalLink, Check } from 'lucide-react';
import { ProductOffer, openExternalLink } from '../../services/api.ts';

interface StoreComparisonProps {
  offers: ProductOffer[];
  selectedSize?: string | number;
  isLiveSyncing?: boolean;
}

export const StoreComparison: React.FC<StoreComparisonProps> = ({ offers }) => {
  const mlOffers = (offers || []).filter(
    (o) =>
      (o.store_domain || '').toLowerCase().includes('mercadolivre') ||
      (o.store_name || '').toLowerCase().includes('mercado livre')
  );

  const displayOffers = mlOffers.length > 0 ? mlOffers : (offers && offers.length > 0 ? [offers[0]] : []);

  if (displayOffers.length === 0) {
    return (
      <div className="bg-[var(--pl-surface)] p-4 rounded-none border border-[var(--pl-border)] text-center text-xs text-[var(--pl-muted)]">
        Nenhuma oferta do Mercado Livre encontrada no momento.
      </div>
    );
  }

  const handleOpenStore = (e: React.MouseEvent, offer: ProductOffer) => {
    e.preventDefault();
    let targetUrl = offer.affiliate_url || (typeof window !== 'undefined' ? window.location?.href || '' : '');
    if (!targetUrl || targetUrl.includes('localhost:3002')) {
      targetUrl = 'https://www.mercadolivre.com.br';
    }
    openExternalLink(targetUrl);
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between px-0.5">
        <h2 className="text-[10px] font-mono font-semibold uppercase tracking-[0.12em] text-[var(--pl-muted)]">
          Oferta Verificada • Mercado Livre
        </h2>
        <span className="text-[10px] text-[var(--pl-green)] font-mono font-semibold flex items-center gap-1">
          <Check className="w-3 h-3" aria-hidden="true" /> Anúncio Direto
        </span>
      </div>

      <div className="space-y-2">
        {displayOffers.map((offer, index) => {
          const isBest = index === 0;

          return (
            <div
              key={offer.offer_id || index}
              className={`p-3 rounded-none border transition-colors flex items-center justify-between gap-3 ${
                isBest
                  ? 'bg-[var(--pl-surface)] border-[var(--pl-border-strong)]'
                  : 'bg-[var(--pl-surface)] border-[var(--pl-border)]'
              }`}
            >
              <div className="space-y-0.5 flex-1 truncate">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-semibold text-[var(--pl-text)] truncate">
                    Mercado Livre
                  </span>
                  <span className="text-[9.5px] font-mono font-semibold text-[var(--pl-green)] uppercase tracking-wider">
                    Menor Preço
                  </span>
                </div>
                <p className="text-[10.5px] text-[var(--pl-muted)] truncate">
                  Link direto sem redirecionamento externo
                </p>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <div className="text-right">
                  <div className="text-sm font-semibold text-[var(--pl-text)] font-mono tabular-nums">
                    R$&nbsp;{offer.current_price.toFixed(2).replace('.', ',')}
                  </div>
                  {offer.original_price && offer.original_price > offer.current_price && (
                    <div className="text-[10px] text-[var(--pl-muted)] line-through font-mono tabular-nums">
                      R$&nbsp;{offer.original_price.toFixed(2).replace('.', ',')}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={(e) => handleOpenStore(e, offer)}
                  aria-label="Abrir anúncio no Mercado Livre em nova aba"
                  className="px-3 py-1.5 rounded-none text-xs font-semibold transition-opacity flex items-center gap-1.5 cursor-pointer bg-[var(--pl-cta-bg)] text-[var(--pl-cta-fg)] hover:opacity-90 focus-visible:ring-2 focus-visible:ring-[#22C55E] focus-visible:outline-none"
                  title="Abrir anúncio no Mercado Livre em nova aba"
                >
                  <span>Abrir</span>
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
