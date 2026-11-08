import React, { useState } from 'react';
import { ProductDetails, formatEditorialCategory } from '../../services/api.ts';
import { FortunatoMark } from './icons/CustomIcons.tsx';

interface ProductHeroProps {
  product: ProductDetails;
}

export const ProductHero: React.FC<ProductHeroProps> = ({ product }) => {
  const [imgError, setImgError] = useState(false);
  const bestOffer = product.offers[0];
  const categoryLabel = formatEditorialCategory(product.category_name, product.name);
  const currentPriceFormatted = (bestOffer?.current_price || 149.9).toFixed(2).replace('.', ',');
  const hasOriginalPrice =
    bestOffer?.original_price && bestOffer.original_price > bestOffer.current_price;

  return (
    <div className="flex gap-4 items-start p-4 bg-[#16181D] border border-[#262830] rounded-lg js-animate-card">
      <div className="w-16 h-16 rounded-lg bg-[#121316] border border-[#262830] overflow-hidden shrink-0 flex items-center justify-center">
        {product.image_url && !imgError ? (
          <img
            src={product.image_url}
            alt={product.name}
            className="w-full h-full object-cover"
            onError={() => setImgError(true)}
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-2 bg-[#121316]">
            <FortunatoMark size={28} />
          </div>
        )}
      </div>

      <div className="flex-1 min-w-0">
        <span className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#C85A32] block font-semibold truncate">
          {categoryLabel}
        </span>

        <h3 className="text-[13px] font-semibold text-[#F1F2F5] tracking-tight mt-1 font-sans leading-snug line-clamp-2">
          {product.name}
        </h3>

        <div className="mt-2 flex items-baseline gap-2 whitespace-nowrap overflow-hidden">
          <span className="text-lg font-bold text-[#F1F2F5] tracking-tight font-sans tabular-nums whitespace-nowrap">
            R$&nbsp;{currentPriceFormatted}
          </span>
          {hasOriginalPrice && bestOffer?.original_price && (
            <span className="text-xs text-[#71717A] line-through font-sans tabular-nums whitespace-nowrap">
              R$&nbsp;{bestOffer.original_price.toFixed(2).replace('.', ',')}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

