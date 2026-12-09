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
  onSelectProductDetails,
}) => {
  const [selectedPillar, setSelectedPillar] = useState<PillarFilter>('all');
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [liveThumbnails, setLiveThumbnails] = useState<Record<string, string>>({});

  // Estratégia Híbrida Blindada: busca miniatura real (http2.mlstatic.com) quando online
  // e mantém o croqui técnico SVG local como fallback instantâneo se offline/bloqueado.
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

    // Filtro por Pilar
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

    // Filtro de Texto (se o usuário estiver buscando algo específico)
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
    <div className="space-y-3.5">
      {/* Cabeçalho da Vitrine Seed */}
      <div className="flex items-center justify-between gap-2 px-0.5">
        <div>
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-mono font-semibold text-[#E46F45] tracking-[0.12em] uppercase">
              ACERVO SEED • PEÇAS ESSENCIAIS
            </span>
            <span className="text-[9.5px] font-sans text-[#CBD5E1] bg-[#16181D] border border-[#262830] px-1.5 py-0.5 rounded font-semibold">
              Verificadas
            </span>
          </div>
          <p className="text-[11px] text-[#94A3B8] font-sans mt-0.5 leading-tight">
            Base curada com links oficiais, menor preço 90d e Triplo Filtro de Autoridade no Mercado Livre.
          </p>
        </div>
      </div>

      {/* Chips Rápidos de Filtro por Pilar */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none" role="group" aria-label="Filtrar peças do acervo por categoria">
        {[
          { key: 'all', label: 'Todos', count: CURATED_FISHED_PRODUCTS.length },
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
              style={{
                borderRadius: isActive ? '11px 14px 10px 13px' : '9px 12px 8px 11px',
                transition: 'border-radius 0.25s cubic-bezier(0.165, 0.84, 0.44, 1), transform 0.16s ease, box-shadow 0.2s ease, border-color 0.2s ease',
              }}
              className={`h-7 px-2.5 text-xs font-sans font-medium whitespace-nowrap cursor-pointer shrink-0 border js-animate-btn focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none active:scale-[0.965] active:translate-y-[0.8px] ${
                isActive
                  ? 'bg-gradient-to-b from-[#C85A32] via-[#BC522B] to-[#A4431F] border-white/20 text-white font-bold shadow-[0_4px_12px_rgba(200,90,50,0.28),inset_0_1px_1px_rgba(255,255,255,0.3)]'
                  : 'bg-white/[0.03] hover:bg-white/10 border-white/10 text-[#CBD5E1] hover:text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
              }`}
            >
              {pill.label}
            </button>
          );
        })}
      </div>

      {/* Lista de Produtos Seed */}
      {filtered.length === 0 ? (
        <div className="p-6 bg-[#16181D] rounded-lg border border-[#262830] text-center space-y-2">
          <p className="text-xs font-semibold text-[#F1F2F5]">
            Nenhum item do acervo seed para "{searchFilter}"
          </p>
          <p className="text-[11px] text-[#94A3B8]">
            Tente alternar o filtro de categoria acima ou busque por linho, couro ou chino.
          </p>
          <button
            type="button"
            onClick={() => setSelectedPillar('all')}
            className="text-xs text-[#C85A32] hover:text-[#D97706] font-semibold transition-colors mt-2 focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none rounded px-1.5 py-0.5"
          >
            Ver todos os itens seed
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => {
            const monitored = isMonitored(item.id);
            const isSaving = savingProductId === item.id;

            return (
              <div
                key={item.id}
                style={{ borderRadius: '14px 18px 13px 17px' }}
                className="p-3.5 bg-white/[0.03] border border-white/10 hover:border-[#D4AF37]/40 transition-colors flex flex-col gap-3 group js-animate-card shadow-[0_4px_20px_rgba(0,0,0,0.12)]"
              >
                {/* Linha Superior: Foto + Badges + Metadados */}
                <div className="flex gap-3 items-start min-w-0">
                  <div
                    style={{ borderRadius: '11px 14px 10px 13px' }}
                    className="relative w-16 h-16 bg-[#121316] border border-white/10 overflow-hidden shrink-0 flex items-center justify-center"
                  >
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
                          width={64}
                          height={64}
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
                      <span className="text-[9.5px] font-sans font-semibold uppercase tracking-wider text-[#94A3B8]">
                        {item.pieceCategory}
                      </span>
                      {item.sellerType === 'official_store' && (
                        <span className="text-[9px] font-sans text-[#E2E8F0] bg-[#121316] border border-[#262830] px-1.5 py-0.2 rounded font-semibold">
                          OFICIAL
                        </span>
                      )}
                      {item.isFull && (
                        <span className="text-[9px] font-mono font-bold text-[#38BDF8] bg-[#0284C7]/15 px-1 py-0.2 rounded">
                          FULL
                        </span>
                      )}
                      <span className="inline-flex items-center gap-0.5 text-[9px] font-mono text-[#94A3B8] ml-auto">
                        <Star className="w-2.5 h-2.5 text-[#D97706] fill-[#D97706]" />
                        {item.ratingAverage}
                      </span>
                    </div>

                    <h4 className="text-xs font-semibold text-[#F1F2F5] leading-snug line-clamp-2 font-sans transition-colors">
                      {item.name}
                    </h4>

                    <p className="text-[10.5px] text-[#94A3B8] font-sans leading-tight line-clamp-1 italic">
                      "{item.stylistVerdict}"
                    </p>
                  </div>
                </div>

                {/* Linha Inferior: Preço + Botões de Ação */}
                <div className="pt-2 border-t border-[#22242B] flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-xs font-bold text-[#F1F2F5] font-sans tabular-nums">
                        R$&nbsp;{item.price.toFixed(2).replace('.', ',')}
                      </span>
                      <span className="text-[10px] text-[#94A3B8] font-mono line-through">
                        R$&nbsp;{item.originalPrice ? item.originalPrice.toFixed(2).replace('.', ',') : (item.price * 1.15).toFixed(2).replace('.', ',')}
                      </span>
                    </div>
                    <span className="text-[9.5px] text-[#D97706] font-mono block">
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
                      squircle="subtle"
                      aria-label={monitored ? `Monitorando ${item.name}` : `Monitorar menor preço de 90 dias de ${item.name}`}
                      title={monitored ? 'Produto já monitorado' : 'Monitorar menor preço de 90d'}
                      icon={monitored ? <Check className="w-3 h-3 text-[#D4AF37]" aria-hidden="true" /> : <Bell className="w-3 h-3 text-[#CBD5E1]" aria-hidden="true" />}
                      className="h-7 px-2.5 text-[11px] shrink-0 font-semibold"
                    >
                      {monitored ? 'Monitorando' : isSaving ? '...' : 'Monitorar'}
                    </LiquidTactileButton>

                    <a
                      href={item.affiliateUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Ver anúncio de ${item.name} no Mercado Livre (abre em nova aba)`}
                      style={{
                        borderRadius: '10px 13px 9px 12px',
                        transition: 'border-radius 0.25s ease, transform 0.16s ease, box-shadow 0.2s ease',
                      }}
                      className="h-7 px-2.5 bg-gradient-to-b from-[#C85A32] via-[#BC522B] to-[#A4431F] hover:from-[#D4663E] hover:to-[#B54E28] border border-white/20 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer btn-authority-primary js-animate-btn focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none shadow-[0_4px_12px_rgba(200,90,50,0.25),inset_0_1px_1px_rgba(255,255,255,0.32),inset_0_-1px_1px_rgba(0,0,0,0.35)] active:scale-[0.965] active:translate-y-[0.8px]"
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
