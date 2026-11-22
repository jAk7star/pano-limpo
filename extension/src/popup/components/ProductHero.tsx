import React, { useState } from 'react';
import { ProductDetails, formatEditorialCategory } from '../../services/api.ts';
import { FortunatoMark } from './icons/CustomIcons.tsx';

interface ProductHeroProps {
  product: ProductDetails;
}

export const ProductHero: React.FC<ProductHeroProps> = ({ product }) => {
  const [imgError, setImgError] = useState(false);
  const bestOffer = product.offers[0];
  const categoryLabel =
    product.category_name === 'Radar Mercado Livre'
      ? 'Radar Mercado Livre'
      : formatEditorialCategory(product.category_name, product.name);
  const numericPrice = Number(bestOffer?.current_price || 0);
  const hasValidPrice = numericPrice > 0;
  const currentPriceFormatted = hasValidPrice
    ? numericPrice.toFixed(2).replace('.', ',')
    : '';
  const hasOriginalPrice =
    hasValidPrice &&
    Boolean(bestOffer?.original_price && bestOffer.original_price > numericPrice);

  return (
    <div className="flex gap-4 items-start p-4 bg-white/[0.03] border border-white/10 rounded-xl backdrop-blur-sm hover:border-white/20 transition-all js-animate-card shadow-[0_8px_30px_rgba(0,0,0,0.12)]">
      <div className="w-16 h-16 rounded-lg bg-black/40 border border-white/10 overflow-hidden shrink-0 flex items-center justify-center">
        {product.image_url && !imgError ? (
          <img
            src={product.image_url}
            alt={product.name}
            className="w-full h-full object-cover"
            onError={() => setImgError(true)}
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-2 bg-black/30">
            <FortunatoMark size={28} />
          </div>
        )}
      </div>

      <div className="flex-1 min-w-0">
        <span className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#3B82F6] block font-bold truncate">
          {categoryLabel}
        </span>

        <h2 className="text-[13px] font-semibold text-white tracking-tight mt-1 font-sans leading-snug line-clamp-2">
          {product.name}
        </h2>

        <div className="mt-2 flex items-baseline gap-2 whitespace-nowrap overflow-hidden">
          {hasValidPrice ? (
            <>
              <span className="text-xl font-bold text-white tracking-tight font-sans tabular-nums whitespace-nowrap">
                R$&nbsp;{currentPriceFormatted}
              </span>
              {hasOriginalPrice && bestOffer?.original_price && (
                <span className="text-xs text-[#94A3B8] line-through font-sans tabular-nums whitespace-nowrap">
                  R$&nbsp;{bestOffer.original_price.toFixed(2).replace('.', ',')}
                </span>
              )}
            </>
          ) : (
            <span className="text-xs font-medium text-[#CBD5E1] font-sans">
              Ver preço no anúncio
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

