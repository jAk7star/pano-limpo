import React, { useState } from 'react';
import { ProductDetails, formatEditorialCategory } from '../../services/api.ts';
import { PanoLimpoMark } from './icons/CustomIcons.tsx';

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
    <div className="flex gap-3.5 items-start p-3.5 bg-[var(--pl-surface)] border border-[var(--pl-border)] rounded-none transition-colors js-animate-card">
      <div className="w-16 h-16 rounded-none bg-[var(--pl-bg)] border border-[var(--pl-border)] overflow-hidden shrink-0 flex items-center justify-center">
        {product.image_url && !imgError ? (
          <img
            src={product.image_url}
            alt={product.name}
            className="w-full h-full object-cover"
            onError={() => setImgError(true)}
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-2 bg-[var(--pl-bg)]">
            <PanoLimpoMark size={28} />
          </div>
        )}
      </div>

      <div className="flex-1 min-w-0">
        <span className="text-[10px] font-mono uppercase tracking-[0.1em] text-[var(--pl-muted)] block font-medium truncate">
          {categoryLabel}
        </span>

        <h2 className="text-[13px] font-semibold text-[var(--pl-text)] tracking-tight mt-0.5 font-sans leading-snug line-clamp-2">
          {product.name}
        </h2>

        <div className="mt-2 flex items-baseline gap-2 whitespace-nowrap overflow-hidden">
          {hasValidPrice ? (
            <>
              <span className="text-lg font-semibold text-[var(--pl-text)] tracking-tight font-mono tabular-nums whitespace-nowrap">
                R$&nbsp;{currentPriceFormatted}
              </span>
              {hasOriginalPrice && bestOffer?.original_price && (
                <span className="text-xs text-[var(--pl-muted)] line-through font-mono tabular-nums whitespace-nowrap">
                  R$&nbsp;{bestOffer.original_price.toFixed(2).replace('.', ',')}
                </span>
              )}
            </>
          ) : (
            <span className="text-xs font-medium text-[var(--pl-text-secondary)] font-sans">
              Ver preço no anúncio
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
