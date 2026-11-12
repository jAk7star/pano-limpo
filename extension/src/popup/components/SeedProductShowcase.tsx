import React, { useState } from 'react';
import {
  CURATED_FISHED_PRODUCTS,
  FishedCapsuleProduct,
} from '../../data/curatedCapsuleProducts.ts';
import { ExternalLink, Bell, Check, Sparkles, Filter } from 'lucide-react';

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
            <span className="text-[9.5px] font-mono text-[#D97706] bg-[#D97706]/10 border border-[#D97706]/30 px-1.5 py-0.2 rounded font-semibold">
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
              className={`h-7 px-2.5 rounded-lg text-xs font-sans font-medium whitespace-nowrap transition-colors cursor-pointer shrink-0 border js-animate-btn focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none ${
                isActive
                  ? 'bg-[#C85A32] border-[#C85A32] text-[#F1F2F5] font-semibold'
                  : 'bg-[#16181D] hover:bg-[#1E2028] border-[#262830] text-[#94A3B8] hover:text-[#F1F2F5]'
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
                className="p-3.5 bg-[#16181D] border border-[#262830] hover:border-[#C85A32]/60 rounded-lg transition-colors flex flex-col gap-3 group js-animate-card shadow-[0_4px_20px_rgba(0,0,0,0.03)]"
              >
                {/* Linha Superior: Foto + Badges + Metadados */}
                <div className="flex gap-3 items-start min-w-0">
                  <div className="relative w-16 h-16 rounded-lg bg-[#121316] border border-[#262830] overflow-hidden shrink-0 flex items-center justify-center">
                    {item.imageUrl && !brokenImages[item.id] ? (
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        width={64}
                        height={64}
                        className="w-full h-full object-cover"
                        loading="lazy"
                        decoding="async"
                        onError={() =>
                          setBrokenImages((prev) => ({ ...prev, [item.id]: true }))
                        }
                      />
                    ) : (
                      <div className="text-xs font-mono font-bold text-[#C85A32]">
                        {item.name.charAt(0)}
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[9px] font-mono font-semibold uppercase tracking-wider text-[#C85A32]">
                        {item.pieceCategory}
                      </span>
                      {item.sellerType === 'official_store' && (
                        <span className="text-[9px] font-mono text-[#D97706] bg-[#D97706]/10 px-1 py-0.2 rounded font-semibold">
                          OFICIAL
                        </span>
                      )}
                      {item.isFull && (
                        <span className="text-[9px] font-mono font-bold text-[#38BDF8] bg-[#0284C7]/15 px-1 py-0.2 rounded">
                          FULL
                        </span>
                      )}
                      <span className="text-[9px] font-mono text-[#94A3B8] ml-auto">
                        ★ {item.ratingAverage}
                      </span>
                    </div>

                    <h4 className="text-xs font-semibold text-[#F1F2F5] leading-snug line-clamp-2 font-sans group-hover:text-[#C85A32] transition-colors">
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
                    <button
                      type="button"
                      onClick={() => onMonitorProduct(item)}
                      disabled={isSaving}
                      aria-label={monitored ? `Monitorando ${item.name}` : `Monitorar menor preço de 90 dias de ${item.name}`}
                      className={`h-7 px-2 rounded-[6px] border text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer js-animate-btn focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none ${
                        monitored
                          ? 'bg-[#242731] border-[#3A3E4B] text-[#D1D5DB]'
                          : 'bg-[#1E2028] hover:bg-[#262934] border-[#2E323D] hover:border-[#C85A32]/60 text-[#F1F2F5]'
                      }`}
                      title={monitored ? 'Produto já monitorado' : 'Monitorar menor preço de 90d'}
                    >
                      {monitored ? (
                        <>
                          <Check className="w-3 h-3 text-[#D97706]" aria-hidden="true" />
                          <span>Monitorando</span>
                        </>
                      ) : (
                        <>
                          <Bell className="w-3 h-3" aria-hidden="true" />
                          <span>{isSaving ? '...' : 'Monitorar'}</span>
                        </>
                      )}
                    </button>

                    <a
                      href={item.affiliateUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Ver anúncio de ${item.name} no Mercado Livre (abre em nova aba)`}
                      className="h-7 px-2.5 rounded-[6px] bg-[#C85A32] hover:bg-[#B54E28] text-[#F1F2F5] text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer btn-authority-primary js-animate-btn focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none"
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
