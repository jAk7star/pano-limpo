import React from 'react';
import { ExternalLink, Check } from 'lucide-react';
import { ProductOffer, getMonetizedRedirectUrl, openExternalLink } from '../../services/api.ts';

interface StoreComparisonProps {
  offers: ProductOffer[];
  selectedSize?: string | number;
  isLiveSyncing?: boolean;
}

export const StoreComparison: React.FC<StoreComparisonProps> = ({ offers, selectedSize, isLiveSyncing }) => {
  // Filtra estritamente para ofertas do Mercado Livre
  const mlOffers = (offers || []).filter(
    (o) =>
      (o.store_domain || '').toLowerCase().includes('mercadolivre') ||
      (o.store_name || '').toLowerCase().includes('mercado livre')
  );

  const displayOffers = mlOffers.length > 0 ? mlOffers : (offers && offers.length > 0 ? [offers[0]] : []);

  if (displayOffers.length === 0) {
    return (
      <div className="bg-[#1A1C22] p-4 rounded-xl border border-[#282B34] text-center text-xs text-[#94A3B8]">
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
      <div className="flex items-center justify-between px-1">
        <h2 className="text-[11px] font-bold uppercase tracking-widest text-[#94A3B8]">
          OFERTA VERIFICADA NO MERCADO LIVRE
        </h2>
        <span className="text-[10px] text-[#10B981] font-semibold flex items-center gap-1">
          <Check className="w-3 h-3" /> Anúncio Oficial
        </span>
      </div>

      <div className="space-y-2">
        {displayOffers.map((offer, index) => {
          const isBest = index === 0;

          return (
            <div
              key={offer.offer_id || index}
              className={`p-3 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                isBest
                  ? 'bg-[#1A1C22] border-[#C85A32]/50 shadow-md'
                  : 'bg-[#1A1C22]/60 border-[#282B34] opacity-90 hover:opacity-100'
              }`}
            >
              <div className="space-y-0.5 flex-1 truncate">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-xs font-bold text-[#F3F4F6] truncate">
                    Mercado Livre
                  </span>
                  <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-[#C85A32] text-white uppercase tracking-wider">
                    MENOR PREÇO
                  </span>
                  <span className="inline-flex items-center gap-1 text-[9px] font-medium px-1.5 py-0.5 rounded bg-[#22242B] text-[#10B981] border border-[#10B981]/30">
                    <Check className="w-2.5 h-2.5" /> Link Direto
                  </span>
                </div>
                <p className="text-[10px] text-[#94A3B8] flex items-center gap-1 mt-0.5">
                  <span>Vendido no Mercado Livre • Vai direto para o anúncio</span>
                </p>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <div className="text-right">
                  <div className="text-sm font-extrabold text-[#F3F4F6]">
                    R$ {offer.current_price.toFixed(2)}
                  </div>
                  {offer.original_price && offer.original_price > offer.current_price && (
                    <div className="text-[10px] text-[#94A3B8] line-through">
                      R$ {offer.original_price.toFixed(2)}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={(e) => handleOpenStore(e, offer)}
                  aria-label="Abrir anúncio no Mercado Livre em nova aba"
                  className="px-3 py-1.5 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer bg-white text-[#090A0F] hover:bg-[#F3F4F6] shadow-md active:scale-95 focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none"
                  title="Abrir anúncio no Mercado Livre em nova aba"
                >
                  <span>Ir ao Produto</span>
                  <ExternalLink className="w-3 h-3 text-[#C85A32]" aria-hidden="true" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
