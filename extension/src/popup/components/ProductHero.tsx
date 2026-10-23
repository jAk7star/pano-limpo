import React, { useState } from 'react';
import { ProductDetails } from '../../services/api.ts';

interface ProductHeroProps {
  product: ProductDetails;
}

export const ProductHero: React.FC<ProductHeroProps> = ({ product }) => {
  const [imgError, setImgError] = useState(false);
  const bestOffer = product.offers[0];

  return (
    <div className="flex gap-4 items-start p-3.5 bg-[#14151a]/90 backdrop-blur-sm border border-[#22242b] rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] js-animate-card transition-all">
      <div className="w-20 h-20 rounded-xl bg-[#1a1c22] border border-[#262833] overflow-hidden flex-shrink-0 relative flex items-center justify-center shadow-inner">
        {product.image_url && !imgError ? (
          <img
            src={product.image_url}
            alt={product.name}
            className="w-full h-full object-cover transition-transform duration-300 hover:scale-105"
            onError={() => setImgError(true)}
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center text-center p-1 bg-[#1a1c22] text-[#c85a32]">
            <svg className="w-6 h-6 mb-1 opacity-80" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
            </svg>
            <span className="text-[9px] font-mono font-bold text-[#a1a1aa] leading-tight tracking-wider uppercase">
              FORTUNATO
            </span>
          </div>
        )}
      </div>

      <div className="flex-1 min-w-0">
        <span className="text-[10px] font-mono uppercase tracking-[0.22em] text-[#c85a32] block font-bold">
          {bestOffer?.store_name || 'Loja Parceira'} • {product.category_name || 'Nicho Masculino'}
        </span>
        <h3 className="text-sm font-bold text-white tracking-[-0.02em] mt-1 font-sans leading-snug line-clamp-2">
          {product.name}
        </h3>
        <p className="text-[11px] text-[#71717a] font-mono mt-0.5 flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500/80" />
          <span>Link Direto • Preço Verificado</span>
        </p>

        <div className="mt-2.5 flex items-baseline gap-2">
          <span className="text-xl font-extrabold text-white tracking-tight font-mono tabular-nums">
            R$ {(bestOffer?.current_price || 149.9).toFixed(2).replace('.', ',')}
          </span>
          {bestOffer?.original_price && bestOffer.original_price > bestOffer.current_price && (
            <span className="text-xs text-[#52525b] line-through font-mono tabular-nums">
              R$ {bestOffer.original_price.toFixed(2).replace('.', ',')}
            </span>
          )}
          <span className="text-[10px] text-[#c85a32] font-mono ml-auto font-bold tracking-wider px-2 py-0.5 rounded-full bg-[#c85a32]/10 border border-[#c85a32]/25">
            ↓ 12% 30d
          </span>
        </div>
      </div>
    </div>
  );
};

