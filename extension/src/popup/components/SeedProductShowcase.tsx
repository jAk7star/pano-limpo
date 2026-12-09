import React, { useEffect, useState } from 'react';
import {
  CURATED_FISHED_PRODUCTS,
  FishedCapsuleProduct,
  resolveProductFallbackSvg,
} from '../../data/curatedCapsuleProducts.ts';
import { resolveAdImage } from '../../data/productImageOverrides.ts';
import { ExternalLink, Bell, Check, Star } from 'lucide-react';
import { LiquidTactileButton } from './LiquidTactileButton.tsx';

interface SeedProductShowcaseProps {
  onMonitorProduct: (product: FishedCapsuleProduct) => Promise<void>;
  isMonitored: (productId: string) => boolean;
  savingProductId?: string | null;
  searchFilter?: string;
  onSelectProductDetails?: (product: FishedCapsuleProduct) => void;
}

type PillarFilter = 'all' | 'tailoring' | 'footwear' | 'basics' | 'fragrance';

export const SeedProductShowcase: React.FC<SeedProductShowcaseProps> = ({
  onMonitorProduct,
  isMonitored,
  savingProductId,
  searchFilter = '',
}) => {
  const [selectedPillar, setSelectedPillar] = useState<PillarFilter>('all');
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [liveThumbnails, setLiveThumbnails] = useState<Record<string, string>>({});

  useEffect(() => {
    let cancelled = false;
    (async () => {
      for (const prod of CURATED_FISHED_PRODUCTS) {
        if (cancelled) break;
        try {
          const q = encodeURIComponent(prod.name);
          const res = await fetch(
            `https://api.mercadolibre.com/sites/MLB/search?q=${q}&limit=1`
          );
          if (!res.ok) continue;
          const json = await res.json();
          const thumb: string | undefined = json?.results?.[0]?.thumbnail;
          if (thumb && !cancelled) {
            const hiRes = thumb.replace(/^http:\/\//i, 'https://').replace(/-I\.jpg$/i, '-V.jpg');
            setLiveThumbnails((prev) => ({ ...prev, [prod.id]: hiRes }));
          }
        } catch {
          // Mantém fallback SVG local silenciosamente
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const filterProducts = () => {
    let list = CURATED_FISHED_PRODUCTS;

    if (selectedPillar === 'tailoring') {
      list = list.filter((p) =>
        /(linho|oxford|blazer|alfaiataria)/i.test(`${p.pieceCategory} ${p.name}`)
      );
    } else if (selectedPillar === 'footwear') {
      list = list.filter((p) =>
        /(t[eê]nis|sapato|loafer|derby|bota|chelsea)/i.test(`${p.pieceCategory} ${p.name}`)
      );
    } else if (selectedPillar === 'basics') {
      list = list.filter((p) =>
        /(camiseta|modal|pima|jeans|bermuda|chino|sarja)/i.test(`${p.pieceCategory} ${p.name}`)
      );
    } else if (selectedPillar === 'fragrance') {
      list = list.filter((p) =>
        /(perfume|fragr[aâ]ncia|edp|parfum)/i.test(`${p.pieceCategory} ${p.name}`)
      );
    }

    if (searchFilter.trim()) {
      const q = searchFilter.toLowerCase().trim();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.pieceCategory.toLowerCase().includes(q) ||
          p.stylistVerdict.toLowerCase().includes(q)
      );
    }

    return list;
  };

  const filtered = filterProducts();

  return (
    <div className="space-y-3">
      {/* Cabeçalho da Vitrine Seed */}
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--pl-border)]">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono font-semibold text-[#22C55E] tracking-[0.12em] uppercase">
              ACERVO SEED • PEÇAS ESSENCIAIS
            </span>
            <span className="text-[9.5px] font-mono text-[var(--pl-text-secondary)] border border-[var(--pl-border)] px-1.5 py-0.5 rounded-none font-medium">
              Auditadas
            </span>
          </div>
          <p className="text-[11px] text-[var(--pl-muted)] font-sans mt-1 leading-tight">
            Peças com fibra verificada, menor preço 90d e vendedor confiável no Mercado Livre.
          </p>
        </div>
      </div>

      {/* Filtros por Categoria */}
      <div className="flex items-center gap-1 overflow-x-auto pb-1 scrollbar-none" role="group" aria-label="Filtrar peças do acervo por categoria">
        {[
          { key: 'all', label: 'Todos' },
          { key: 'tailoring', label: 'Alfaiataria' },
          { key: 'footwear', label: 'Calçados' },
          { key: 'basics', label: 'Básicos' },
          { key: 'fragrance', label: 'Perfumes' },
        ].map((pill) => {
          const isActive = selectedPillar === pill.key;
          return (
            <button
              key={pill.key}
              type="button"
              aria-pressed={isActive}
              onClick={() => setSelectedPillar(pill.key as PillarFilter)}
              className={`h-7 px-2.5 rounded-none text-[11px] font-mono font-medium whitespace-nowrap cursor-pointer shrink-0 border js-animate-btn focus-visible:ring-2 focus-visible:ring-[#22C55E] focus-visible:outline-none ${
                isActive
                  ? 'bg-[var(--pl-cta-bg)] border-[var(--pl-cta-bg)] text-[var(--pl-cta-fg)] font-semibold'
                  : 'bg-[var(--pl-surface)] hover:bg-[var(--pl-surface-alt)] border-[var(--pl-border)] text-[var(--pl-text-secondary)] hover:text-[var(--pl-text)]'
              }`}
            >
              {pill.label}
            </button>
          );
        })}
      </div>

      {/* Lista de Produtos Seed */}
      {filtered.length === 0 ? (
        <div className="p-6 bg-[var(--pl-surface)] rounded-none border border-[var(--pl-border)] text-center space-y-2">
          <p className="text-xs font-semibold text-[var(--pl-text)]">
            Nenhum item do acervo para "{searchFilter}"
          </p>
          <p className="text-[11px] text-[var(--pl-muted)]">
            Alterne a categoria acima ou busque por linho, couro ou sarja.
          </p>
          <button
            type="button"
            onClick={() => setSelectedPillar('all')}
            className="text-xs text-[var(--pl-green)] hover:underline font-semibold transition-colors mt-2 focus-visible:ring-2 focus-visible:ring-[#22C55E] focus-visible:outline-none px-1.5 py-0.5 cursor-pointer"
          >
            Ver todos os itens
          </button>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((item) => {
            const monitored = isMonitored(item.id);
            const isSaving = savingProductId === item.id;

            return (
              <div
                key={item.id}
                className="p-3 bg-[var(--pl-surface)] rounded-none border border-[var(--pl-border)] hover:border-[var(--pl-border-strong)] transition-colors flex flex-col gap-2.5 group js-animate-card"
              >
                <div className="flex gap-3 items-start min-w-0">
                  <div className="relative w-14 h-14 rounded-none bg-[var(--pl-bg)] border border-[var(--pl-border)] overflow-hidden shrink-0 flex items-center justify-center">
                    {(() => {
                      const fallbackSvg = item.imageUrl || resolveProductFallbackSvg(item.name);
                      const overrideImg = resolveAdImage(item.id);
                      const activeSrc =
                        !brokenImages[item.id] && (overrideImg || liveThumbnails[item.id])
                          ? overrideImg || liveThumbnails[item.id]
                          : fallbackSvg;
                      return (
                        <img
                          src={activeSrc}
                          alt={item.name}
                          width={56}
                          height={56}
                          className="w-full h-full object-cover"
                          loading="lazy"
                          decoding="async"
                          onError={(e) => {
                            const img = e.currentTarget;
                            if (img.src !== fallbackSvg && !img.src.endsWith(fallbackSvg.replace(/^\.?\//, ''))) {
                              setBrokenImages((prev) => ({ ...prev, [item.id]: true }));
                            }
                          }}
                        />
                      );
                    })()}
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[9.5px] font-mono font-medium uppercase tracking-wider text-[var(--pl-muted)]">
                        {item.pieceCategory}
                      </span>
                      {item.sellerType === 'official_store' && (
                        <span className="text-[9px] font-mono text-[var(--pl-text-secondary)] border border-[var(--pl-border)] px-1 py-0.2 rounded-none">
                          OFICIAL
                        </span>
                      )}
                      {item.isFull && (
                        <span className="text-[9px] font-mono font-semibold text-[var(--pl-green)]">
                          FULL
                        </span>
                      )}
                      <span className="inline-flex items-center gap-0.5 text-[9.5px] font-mono text-[var(--pl-muted)] ml-auto tabular-nums">
                        <Star className="w-2.5 h-2.5 text-[var(--pl-text)]" aria-hidden="true" />
                        {item.ratingAverage}
                      </span>
                    </div>

                    <h4 className="text-xs font-semibold text-[var(--pl-text)] leading-snug line-clamp-2 font-sans">
                      {item.name}
                    </h4>

                    <p className="text-[10.5px] text-[var(--pl-muted)] font-sans leading-tight line-clamp-1">
                      {item.stylistVerdict}
                    </p>
                  </div>
                </div>

                <div className="pt-2 border-t border-[var(--pl-border)] flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-xs font-semibold text-[var(--pl-text)] font-mono tabular-nums">
                        R$&nbsp;{item.price.toFixed(2).replace('.', ',')}
                      </span>
                      <span className="text-[10px] text-[var(--pl-muted)] font-mono line-through tabular-nums">
                        R$&nbsp;{item.originalPrice ? item.originalPrice.toFixed(2).replace('.', ',') : (item.price * 1.15).toFixed(2).replace('.', ',')}
                      </span>
                    </div>
                    <span className="text-[9.5px] text-[var(--pl-green)] font-mono block tabular-nums">
                      Menor 90d: R$&nbsp;{item.lowestPrice90d.toFixed(2).replace('.', ',')}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <LiquidTactileButton
                      type="button"
                      onClick={() => onMonitorProduct(item)}
                      disabled={isSaving}
                      variant={monitored ? 'matte' : 'ghost'}
                      active={monitored}
                      size="xs"
                      aria-label={monitored ? `Monitorando ${item.name}` : `Monitorar menor preço de 90 dias de ${item.name}`}
                      title={monitored ? 'Produto já monitorado' : 'Monitorar menor preço de 90d'}
                      icon={monitored ? <Check className="w-3 h-3 text-[var(--pl-green)]" aria-hidden="true" /> : <Bell className="w-3 h-3" aria-hidden="true" />}
                      className="h-7 px-2.5 text-[11px] shrink-0"
                    >
                      {monitored ? 'Monitorando' : isSaving ? '...' : 'Monitorar'}
                    </LiquidTactileButton>

                    <a
                      href={item.affiliateUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Ver anúncio de ${item.name} no Mercado Livre (abre em nova aba)`}
                      className="h-7 px-2.5 rounded-none bg-[var(--pl-cta-bg)] text-[var(--pl-cta-fg)] hover:opacity-90 border border-[var(--pl-cta-bg)] text-[11px] font-semibold flex items-center gap-1 cursor-pointer btn-authority-primary js-animate-btn focus-visible:ring-2 focus-visible:ring-[#22C55E] focus-visible:outline-none"
                      title="Abrir anúncio oficial no Mercado Livre"
                    >
                      <span>Ver no ML</span>
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
