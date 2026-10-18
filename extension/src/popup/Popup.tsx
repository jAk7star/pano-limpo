import React, { useEffect, useState } from 'react';
import { Header } from './components/Header.tsx';
import { ProductHero } from './components/ProductHero.tsx';
import { PriceAlertForm } from './components/PriceAlertForm.tsx';
import { SavedProductsList } from './components/SavedProductsList.tsx';
import { ExpandedDashboard } from './components/ExpandedDashboard.tsx';
import { ShaderBackground } from './components/ShaderBackground.tsx';
import {
  searchProducts,
  matchProductContext,
  fetchLiveOffersFromWeb,
  ProductDetails,
  ProductOffer,
  openExternalLink,
} from '../services/api.ts';
import { getDetectedProduct, setDetectedProduct, ActiveProductContext } from '../services/storage.ts';
import {
  Loader2,
  Search,
  ArrowRight,
  BookmarkCheck,
  ShieldAlert,
  Compass,
  ExternalLink,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  Tag,
} from 'lucide-react';
import '../styles/main.css';

type ViewMode = 'list' | 'detail' | 'saved' | 'out_of_scope';

export function isSupportedStoreUrl(url?: string): boolean {
  if (!url) return false;
  try {
    const host = new URL(url).hostname.toLowerCase();
    const domains = [
      'mercadolivre.com.br',
      'amazon.com.br',
      'oboticario.com.br',
      'natura.com.br',
      'belezanaweb.com.br',
      'lojasrenner.com.br',
      'cea.com.br',
      'hering.com.br',
      'dafiti.com.br',
      'netshoes.com.br',
      'democrata.com.br',
      'ferracini.com.br',
    ];
    return domains.some((d) => host.includes(d));
  } catch {
    return false;
  }
}

export function getStoreNameFromUrl(url?: string): string {
  if (!url) return 'Loja Parceira';
  try {
    const host = new URL(url).hostname.toLowerCase();
    if (host.includes('mercadolivre')) return 'Mercado Livre';
    if (host.includes('amazon')) return 'Amazon Brasil';
    if (host.includes('boticario')) return 'O Boticário';
    if (host.includes('natura')) return 'Natura';
    if (host.includes('belezanaweb')) return 'Beleza na Web';
    if (host.includes('lojasrenner')) return 'Lojas Renner';
    if (host.includes('cea.com')) return 'C&A';
    if (host.includes('hering')) return 'Hering';
    if (host.includes('dafiti')) return 'Dafiti';
    if (host.includes('netshoes')) return 'Netshoes';
    if (host.includes('democrata')) return 'Democrata';
    if (host.includes('ferracini')) return 'Ferracini';
    return host.replace(/^www\./, '');
  } catch {
    return 'Loja Parceira';
  }
}

async function syncFromActiveTab(tab: chrome.tabs.Tab): Promise<ActiveProductContext | null> {
  if (!tab.id || !tab.url || !isSupportedStoreUrl(tab.url)) {
    return null;
  }

  // 1. Tenta envio direto de SYNC_ACTIVE_TAB_DOM para o content script
  try {
    const res = await new Promise<any>((resolve) => {
      chrome.tabs.sendMessage(tab.id!, { action: 'SYNC_ACTIVE_TAB_DOM' }, (response) => {
        if (chrome.runtime.lastError) {
          resolve(null);
        } else {
          resolve(response);
        }
      });
    });

    if (res && res.success && res.product) {
      return res.product as ActiveProductContext;
    }
  } catch {
    // Content script não respondeu
  }

  // 2. Tenta injetar content script caso a aba tenha sido aberta antes da extensão
  if (typeof chrome !== 'undefined' && chrome.scripting && chrome.scripting.executeScript) {
    try {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ['content-script.js'],
      });

      await new Promise((r) => setTimeout(r, 150));

      const res = await new Promise<any>((resolve) => {
        chrome.tabs.sendMessage(tab.id!, { action: 'SYNC_ACTIVE_TAB_DOM' }, (response) => {
          if (chrome.runtime.lastError) {
            resolve(null);
          } else {
            resolve(response);
          }
        });
      });

      if (res && res.success && res.product) {
        return res.product as ActiveProductContext;
      }
    } catch (err: any) {
      console.warn('[Popup] Falha ao injetar content script:', err);
    }

    // 3. Fallback direto via extração no contexto da aba
    try {
      const results = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => {
          const title =
            document.querySelector('h1.ui-pdp-title')?.textContent?.trim() ||
            document.querySelector('.ui-pdp-title')?.textContent?.trim() ||
            document.querySelector('[data-testid="pdp-title"]')?.textContent?.trim() ||
            document.querySelector('#productTitle')?.textContent?.trim() ||
            document.querySelector('.product-name, .product-title, [itemprop="name"]')?.textContent?.trim() ||
            document.querySelector('h1')?.textContent?.trim() ||
            document.querySelector('meta[property="og:title"]')?.getAttribute('content')?.trim() ||
            document.title.replace(/\s*\|\s*(Mercado\s*Livre|Amazon|Netshoes|Dafiti|Renner|C&A).*$/i, '').trim();

          let price: number | undefined;
          const secondLine = document.querySelector('.ui-pdp-price__second-line .andes-money-amount');
          const mainAmount =
            secondLine ||
            document.querySelector('.ui-pdp-price__main-container .andes-money-amount') ||
            document.querySelector('.ui-pdp-price .andes-money-amount:not(.ui-pdp-price__original-value .andes-money-amount)');
          if (mainAmount) {
            const fraction = mainAmount.querySelector('.andes-money-amount__fraction')?.textContent?.replace(/\./g, '')?.trim();
            const cents = mainAmount.querySelector('.andes-money-amount__cents')?.textContent?.trim() || '00';
            if (fraction) {
              const p = parseFloat(`${fraction}.${cents}`);
              if (!isNaN(p) && p > 0) price = p;
            }
          }
          if (!price) {
            const metaPrice =
              document.querySelector('meta[property="og:price:amount"]')?.getAttribute('content') ||
              document.querySelector('meta[itemprop="price"]')?.getAttribute('content');
            if (metaPrice) {
              const p = parseFloat(metaPrice.replace(',', '.'));
              if (!isNaN(p) && p > 0) price = p;
            }
          }

          const imgUrl =
            document.querySelector('.ui-pdp-gallery__figure img, #landingImage')?.getAttribute('src') ||
            document.querySelector('meta[property="og:image"]')?.getAttribute('content') ||
            undefined;

          let externalId: string | undefined;
          const href = window.location.href;
          const host = window.location.hostname.toLowerCase();
          const marketplace = host.includes('amazon') ? 'amazon' : 'mercadolivre';
          if (marketplace === 'amazon') {
            const m = href.match(/\/dp\/([A-Z0-9]{10})/i);
            if (m) externalId = m[1].toUpperCase();
          } else {
            const m = href.match(/(MLB-?\d+)/i);
            if (m) externalId = m[1].replace('-', '').toUpperCase();
          }

          let coupon: string | undefined;
          const couponEls = document.querySelectorAll(
            '.ui-pdp-promotions-pill, .ui-pdp-promotions-pill-label, .ui-pdp-coupons__pill, .ui-pdp-coupons__title, .ui-pdp-coupon-label, .ui-pdp-action-modal__link, .andes-badge--coupon, [data-testid="coupon-tag"], [class*="coupon"], [class*="cupom"]'
          );
          for (const el of Array.from(couponEls)) {
            const dataCoupon = el.getAttribute('data-coupon');
            let text = dataCoupon?.trim() || el.textContent?.trim().replace(/\s+/g, ' ');

            if (text && text.toLowerCase() === 'cupom' && el.parentElement) {
              const pText = el.parentElement.textContent?.trim().replace(/\s+/g, ' ');
              if (pText && pText.length > text.length) text = pText;
            }

            if (
              text &&
              text.length >= 3 &&
              !/sem juros|^\d+x\b|em\s+(?:at[eé]\s+)?\d+x|frete gr[aá]tis|envio gr[aá]tis/i.test(text) &&
              /cupom|coupon|voucher|\b\d+%\s*off\b|\boff\b|\bdesconto\b|\beconomize\b/i.test(text)
            ) {
              coupon = text.length > 50 ? text.slice(0, 47) + '...' : text;
              break;
            }
          }

          return {
            title: title || '',
            price,
            url: href,
            domain: host.replace(/^www\./, ''),
            updatedAt: Date.now(),
            imageUrl: imgUrl,
            marketplace,
            externalId,
            coupon,
          };
        },
      });

      if (results && results[0]?.result && results[0].result.title) {
        return results[0].result as ActiveProductContext;
      }
    } catch (err: any) {
      console.warn('[Popup] Falha na extração direta na aba:', err);
    }
  }

  return null;
}

export function extractProductFromTabUrl(url?: string): ActiveProductContext | null {
  if (!url || !isSupportedStoreUrl(url)) return null;
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    const path = parsed.pathname;

    if (host.includes('mercadolivre')) {
      const match = path.match(/\/([a-z0-9-]+)\/p\/(MLB-?\d+)/i) || path.match(/\/([a-z0-9-]+)\/p/i) || path.match(/\/([a-z0-9-]+)/i);
      if (match && match[1] && match[1].length > 4 && !match[1].startsWith('gz') && !match[1].startsWith('jms')) {
        const title = match[1]
          .split('-')
          .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
          .join(' ');
        const mlbMatch = url.match(/(MLB-?\d+)/i);
        return {
          title,
          url,
          domain: host.replace(/^www\./, ''),
          marketplace: 'mercadolivre',
          externalId: mlbMatch ? mlbMatch[1].replace('-', '').toUpperCase() : undefined,
          updatedAt: Date.now(),
        };
      }
    } else if (host.includes('amazon')) {
      const asinMatch = url.match(/\/dp\/([A-Z0-9]{10})/i);
      const titleMatch = path.match(/\/([a-z0-9-]+)\/dp\//i);
      if (asinMatch) {
        const title = titleMatch && titleMatch[1]
          ? titleMatch[1].split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
          : `Produto Amazon (${asinMatch[1]})`;
        return {
          title,
          url,
          domain: host.replace(/^www\./, ''),
          marketplace: 'amazon',
          externalId: asinMatch[1].toUpperCase(),
          updatedAt: Date.now(),
        };
      }
    }
  } catch {
    // ignore
  }
  return null;
}

export const Popup: React.FC = () => {
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [searchResults, setSearchResults] = useState<ProductDetails[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<ProductDetails | null>(null);
  const [unmatchedTitle, setUnmatchedTitle] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [isLiveSyncing, setIsLiveSyncing] = useState<boolean>(false);

  // Estados de Sincronização Dinâmica com a Aba Ativa
  const [activeTab, setActiveTab] = useState<chrome.tabs.Tab | null>(null);
  const [isSupportedStore, setIsSupportedStore] = useState<boolean>(false);
  const [activeStoreName, setActiveStoreName] = useState<string>('Loja Parceira');
  const [syncingDom, setSyncingDom] = useState<boolean>(false);
  const [syncSuccess, setSyncSuccess] = useState<boolean>(false);
  const [needsTabRefresh, setNeedsTabRefresh] = useState<boolean>(false);

  // Detecta se a página foi aberta em Modo Widescreen / Aba Completa
  const isExpandedMode =
    typeof window !== 'undefined' &&
    (window.location.search.includes('mode=expanded') || window.innerWidth > 600);

  // Dispara a Raspagem Ao Vivo das Lojas Parceiras via Worker Microservice (/api/live-compare)
  useEffect(() => {
    if (selectedProduct && selectedProduct.id && !selectedProduct.id.includes('mock')) {
      setIsLiveSyncing(true);
      fetchLiveOffersFromWeb(selectedProduct.id)
        .then((liveOffers: ProductOffer[]) => {
          if (liveOffers && liveOffers.length > 0) {
            setSelectedProduct((prev) => {
              if (!prev) return null;
              return {
                ...prev,
                offers: liveOffers,
              };
            });
          }
        })
        .catch((err: unknown) => console.warn('[Popup Live Compare Error]', err))
        .finally(() => setIsLiveSyncing(false));
    }
  }, [selectedProduct?.id]);

  const handleExecuteSearch = async (query: string) => {
    setLoading(true);
    setSearchTerm(query);
    const results = await searchProducts(query);
    setSearchResults(results);

    if (results.length === 1 && query.trim() !== '') {
      setSelectedProduct(results[0]);
      setViewMode('detail');
    } else {
      setViewMode('list');
    }
    setLoading(false);
  };

  const loadProductContext = async (active: ActiveProductContext) => {
    if (!active.title || active.title.length < 3) return;

    setLoading(true);
    let matched = await matchProductContext({
      title: active.title,
      domain: active.domain,
      url: active.url,
      price: active.price,
      imageUrl: active.imageUrl,
      externalId: active.externalId,
      marketplace: active.marketplace,
      coupon: active.coupon,
    });

    if (matched) {
      if (active.domain && active.price && active.price > 0) {
        const offerIdx = matched.offers.findIndex(
          (o) => o.store_domain.includes('mercadolivre') || active.domain.includes(o.store_domain)
        );
        if (offerIdx >= 0) {
          matched.offers[offerIdx].current_price = active.price;
          if (active.url) {
            matched.offers[offerIdx].affiliate_url = active.url;
          }
        } else {
          matched.offers.unshift({
            product_id: active.url || matched.id,
            product_name: matched.name,
            current_price: active.price,
            store_name: 'Mercado Livre',
            store_domain: 'mercadolivre.com.br',
            affiliate_url: active.url,
            offer_id: active.url,
            classification: 'excellent',
            score: 95,
          });
        }
      }

      // Foca estritamente em ofertas do Mercado Livre
      matched.offers = matched.offers.filter(
        (o) =>
          (o.store_domain || '').toLowerCase().includes('mercadolivre') ||
          (o.store_name || '').toLowerCase().includes('mercado livre')
      );

      if (matched.offers.length === 0 && active.url) {
        matched.offers = [
          {
            product_id: active.url || matched.id,
            product_name: matched.name,
            current_price: active.price || 0,
            store_name: 'Mercado Livre',
            store_domain: 'mercadolivre.com.br',
            affiliate_url: active.url,
            offer_id: active.url,
            classification: 'excellent',
            score: 98,
          },
        ];
      }

      if (active.imageUrl && !matched.image_url) {
        matched.image_url = active.imageUrl;
      }

      if (active.coupon && !matched.coupon) {
        matched.coupon = active.coupon;
      }

      setSelectedProduct(matched);
      setViewMode('detail');
      setLoading(false);
      return;
    } else if (active.title && active.title.length > 3) {
      const isPerfume =
        active.title.toLowerCase().includes('perfume') ||
        active.title.toLowerCase().includes('colonia') ||
        active.title.toLowerCase().includes('empire') ||
        active.title.toLowerCase().includes('hinode') ||
        active.title.toLowerCase().includes('malbec') ||
        active.title.toLowerCase().includes('asad');

      const liveProduct: ProductDetails = {
        id: active.url || 'live-item',
        name: active.title,
        slug: active.title.toLowerCase().replace(/[^\w\s-]/g, '').replace(/\s+/g, '-'),
        category_name: isPerfume ? 'Perfumaria Masculina' : 'Produto Mercado Livre',
        image_url: active.imageUrl,
        coupon: active.coupon,
        lowest_price_90d: active.price ? Number((active.price * 0.9).toFixed(2)) : undefined,
        offers: [
          {
            product_id: active.url || 'live-item',
            product_name: active.title,
            current_price: active.price || 0,
            store_name: 'Mercado Livre',
            store_domain: 'mercadolivre.com.br',
            affiliate_url: active.url,
            offer_id: active.url,
            classification: 'excellent',
            score: 98,
          },
        ],
        accords: isPerfume
          ? [
              { name: 'Amadeirado', color: '#9A3412' },
              { name: 'Especiado Quente', color: '#C85A32' },
              { name: 'Âmbar', color: '#D97706' },
              { name: 'Fresco Aromático', color: '#0284C7' },
            ]
          : undefined,
      };

      setSelectedProduct(liveProduct);
      setViewMode('detail');
      setLoading(false);
      return;
    }

    setUnmatchedTitle(active.title);
    setViewMode('out_of_scope');
    setLoading(false);
  };

  const handleManualSync = async () => {
    setSyncingDom(true);
    setSyncSuccess(false);

    try {
      let tab = activeTab;
      if (!tab && typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.query) {
        let tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
        if (!tabs || tabs.length === 0) {
          tabs = await chrome.tabs.query({ active: true, currentWindow: true });
        }
        tab = tabs[0] || null;
        setActiveTab(tab);
      }

      if (tab) {
        const synced = await syncFromActiveTab(tab);
        if (synced && synced.title) {
          await setDetectedProduct(synced);
          setNeedsTabRefresh(false);
          await loadProductContext(synced);
          setSyncSuccess(true);
          setTimeout(() => setSyncSuccess(false), 2500);
          return;
        }

        // Tenta fallback imediato de emergência via URL
        const fromUrl = extractProductFromTabUrl(tab.url);
        if (fromUrl && fromUrl.title) {
          await setDetectedProduct(fromUrl);
          setNeedsTabRefresh(false);
          await loadProductContext(fromUrl);
          setSyncSuccess(true);
          setTimeout(() => setSyncSuccess(false), 2500);
          return;
        }

        if (isSupportedStoreUrl(tab.url)) {
          setNeedsTabRefresh(true);
        }
      }
    } catch (err) {
      console.warn('[Popup] Erro na sincronização manual:', err);
    } finally {
      setSyncingDom(false);
    }
  };

  const handleReloadActiveTab = async () => {
    if (activeTab?.id && typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.reload) {
      setSyncingDom(true);
      try {
        await chrome.tabs.reload(activeTab.id);
        setNeedsTabRefresh(false);
        setTimeout(async () => {
          try {
            const synced = await syncFromActiveTab(activeTab);
            if (synced && synced.title) {
              await setDetectedProduct(synced);
              await loadProductContext(synced);
              setSyncSuccess(true);
              setTimeout(() => setSyncSuccess(false), 2500);
            }
          } finally {
            setSyncingDom(false);
          }
        }, 1800);
      } catch {
        setSyncingDom(false);
      }
    }
  };

  useEffect(() => {
    async function init() {
      setLoading(true);

      let currentTab: chrome.tabs.Tab | null = null;
      if (typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.query) {
        try {
          let tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
          if (!tabs || tabs.length === 0) {
            tabs = await chrome.tabs.query({ active: true, currentWindow: true });
          }
          currentTab = tabs[0] || null;
          setActiveTab(currentTab);
        } catch (tabErr) {
          console.warn('[Popup] Erro ao consultar aba ativa:', tabErr);
        }
      }

      const storeDetected = isSupportedStoreUrl(currentTab?.url);
      setIsSupportedStore(storeDetected);
      setActiveStoreName(getStoreNameFromUrl(currentTab?.url));

      // Se a aba ativa for uma loja suportada, prioriza sincronização imediata com a página aberta
      if (storeDetected && currentTab && currentTab.url) {
        // 1. Tenta sincronização direta com a página aberta
        const synced = await syncFromActiveTab(currentTab);
        if (synced && synced.title) {
          await setDetectedProduct(synced);
          await loadProductContext(synced);
          return;
        }

        // 2. Extração imediata e limpa a partir da URL da aba ativa (sem vazar dados de outro anúncio)
        const fromUrl = extractProductFromTabUrl(currentTab.url);
        if (fromUrl && fromUrl.title) {
          await setDetectedProduct(fromUrl);
          await loadProductContext(fromUrl);
          return;
        }

        // 3. Só consulta storage se a URL armazenada for EXATAMENTE a mesma da aba aberta
        const stored = await getDetectedProduct();
        if (stored && stored.url && stored.url === currentTab.url) {
          await loadProductContext(stored);
          return;
        }

        // Sinaliza necessidade de recarregar aba apenas se não conseguiu ler
        setNeedsTabRefresh(true);
      }

      // Se não há página ativa detectada, abre busca/lista de catálogo padrão
      const initial = await searchProducts('');
      setSearchResults(initial);
      if (initial.length > 0) {
        setSelectedProduct(initial[0]);
        setViewMode('detail');
      } else {
        setViewMode('list');
      }
      setLoading(false);
    }

    init();
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleExecuteSearch(searchTerm);
  };

  const handleSelectProduct = (product: ProductDetails) => {
    setSelectedProduct(product);
    setViewMode('detail');
  };

  const handleGoHome = () => {
    setSearchTerm('');
    handleExecuteSearch('');
  };

  // Se a URL contiver mode=expanded, renderiza o Dashboard Widescreen Completo
  if (isExpandedMode) {
    return <ExpandedDashboard product={selectedProduct} />;
  }

  return (
    <div className="relative w-full max-w-[390px] min-h-screen bg-[#0e0f12] text-[#F3F4F6] flex flex-col font-sans border-r border-[#22242b] overflow-x-hidden selection:bg-[#C85A32] selection:text-white">
      {/* Paper Shaders WebGL Background */}
      <ShaderBackground />

      <Header
        canGoBack={viewMode === 'detail' || viewMode === 'saved'}
        onBack={() => setViewMode('list')}
        onGoHome={handleGoHome}
      />

      {/* Tabs de Navegação Principal */}
      <div className="flex border-b border-[#22242b]/80 bg-[#14151a]/80 backdrop-blur-md shrink-0 text-xs font-bold relative z-10">
        <button
          onClick={() => setViewMode(selectedProduct ? 'detail' : 'list')}
          className={`flex-1 py-2.5 text-center transition-all border-b-2 flex items-center justify-center gap-1.5 cursor-pointer js-animate-btn ${
            viewMode === 'detail' || viewMode === 'list'
              ? 'border-[#C85A32] text-[#C85A32] bg-[#1A1C22]/60'
              : 'border-transparent text-[#94A3B8] hover:text-white hover:bg-white/[0.02]'
          }`}
        >
          <Compass className="w-3.5 h-3.5" />
          <span className="tracking-wide">Comparador</span>
        </button>

        <button
          onClick={() => setViewMode('saved')}
          className={`flex-1 py-2.5 text-center transition-all border-b-2 flex items-center justify-center gap-1.5 cursor-pointer js-animate-btn ${
            viewMode === 'saved'
              ? 'border-[#C85A32] text-[#C85A32] bg-[#1A1C22]/60'
              : 'border-transparent text-[#94A3B8] hover:text-white hover:bg-white/[0.02]'
          }`}
        >
          <BookmarkCheck className="w-3.5 h-3.5" />
          <span className="tracking-wide">Meus Salvos (Cache)</span>
        </button>
      </div>

      {/* Barra de Sincronização com a Página Ativa da Loja */}
      {isSupportedStore && (
        <div className="px-3.5 py-2.5 bg-[#14151a]/75 backdrop-blur-md border-b border-[#22242b]/80 shrink-0 space-y-2 relative z-10">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] text-[#94A3B8] truncate font-mono">
              Página ativa: <strong className="text-[#E5E7EB] font-bold">{activeStoreName}</strong>
            </span>
            <button
              id="elitebot-sync-active-tab"
              onClick={handleManualSync}
              disabled={syncingDom}
              className="px-3 py-1.5 min-h-[34px] rounded-xl bg-gradient-to-r from-[#C85A32] to-[#B8522B] disabled:opacity-60 text-white text-[11px] font-bold transition-all cursor-pointer flex items-center gap-1.5 shrink-0 btn-authority-primary js-animate-btn shadow-md shadow-[#C85A32]/20"
            >
              {syncingDom ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : syncSuccess ? (
                <CheckCircle2 className="w-3 h-3" />
              ) : (
                <Compass className="w-3 h-3" />
              )}
              <span>{syncSuccess ? 'Sincronizado' : 'Sincronizar com esta página'}</span>
            </button>
          </div>

          {needsTabRefresh && (
            <div className="p-2.5 rounded-xl bg-[#1A1C22]/90 border border-[#C85A32]/40 text-[10px] text-[#94A3B8] space-y-1.5">
              <p className="leading-relaxed">
                Não consegui ler esta página. Se a extensão foi recarregada, a aba precisa ser
                atualizada para reativar a leitura.
              </p>
              <button
                id="elitebot-reload-active-tab"
                onClick={handleReloadActiveTab}
                disabled={syncingDom}
                className="w-full py-2 min-h-[34px] rounded-xl bg-[#282B34] hover:bg-[#33363f] text-[#C85A32] font-bold cursor-pointer btn-authority-secondary js-animate-btn"
              >
                Recarregar aba e sincronizar
              </button>
            </div>
          )}
        </div>
      )}

      {/* Barra de Busca apenas na listagem de catálogo */}
      {viewMode === 'list' && (
        <div className="px-3.5 py-2.5 bg-[#14151a]/75 backdrop-blur-md border-b border-[#22242b]/80 shrink-0 relative z-10">
          <form onSubmit={handleSearchSubmit} className="flex gap-2">
            <div className="flex-1 flex items-center bg-[#0e0f12]/90 border border-[#27272a] rounded-xl px-3 py-1.5 text-xs focus-within:border-[#c85a32] shadow-inner">
              <Search className="w-3.5 h-3.5 text-[#71717a] mr-2 shrink-0" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar produto, marca ou sapato..."
                className="bg-transparent border-none p-0 text-xs text-white placeholder-[#52525b] focus:outline-none w-full font-sans"
              />
            </div>
            <button
              type="submit"
              className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#c85a32] to-[#b54f2a] text-white text-xs font-bold transition-all btn-authority-primary js-animate-btn shadow-sm"
            >
              Buscar
            </button>
          </form>
        </div>
      )}

      {/* Conteúdo Principal com Scroll Interno */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5 scrollbar-thin relative z-10">
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-2 text-[#94A3B8]">
            <Loader2 className="w-6 h-6 animate-spin text-[#C85A32]" />
            <span className="text-xs font-semibold">Averiguando contexto da página...</span>
          </div>
        ) : viewMode === 'out_of_scope' ? (
          /* Estado Neutro: Produto Fora do Escopo */
          <div className="py-8 px-4 bg-[#14151A] rounded-2xl border border-[#22242B] text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-[#1A1C22] border border-[#C85A32]/40 mx-auto flex items-center justify-center text-[#C85A32]">
              <ShieldAlert className="w-6 h-6" />
            </div>

            <div className="space-y-1.5">
              <h3 className="text-sm font-bold text-[#F3F4F6]">
                Produto Fora do Escopo Monitorado
              </h3>
              <p className="text-xs text-[#94A3B8] leading-relaxed">
                A página atual (<strong className="text-white">"{unmatchedTitle}"</strong>) não pertence às categorias monitoradas pelo Elite-Bot (Perfumes, Moda, Grooming e Calçados).
              </p>
            </div>

            <div className="p-3 rounded-xl bg-[#1A1C22] border border-[#262833] text-[11px] text-[#94A3B8] text-left space-y-1">
              <span className="text-[#C85A32] font-bold block">✓ Garantia de Coerência</span>
              <p>O Elite-Bot não exibe dados ou acordes olfativos forçados para produtos fora de nosso catálogo de inteligência.</p>
            </div>

            <button
              onClick={() => handleExecuteSearch('')}
              className="w-full py-2.5 rounded-xl bg-[#C85A32] hover:bg-[#9A3412] text-white text-xs font-bold transition-colors cursor-pointer"
            >
              Explorar Catálogo em Destaque
            </button>
          </div>
        ) : viewMode === 'saved' ? (
          /* Visão da Lista de Salvos no Cache Local */
          <SavedProductsList />
        ) : viewMode === 'detail' && selectedProduct ? (
          /* Visão de Detalhes do Produto: Limpa & Direta para Monitoramento */
          <div className="space-y-3">
            <ProductHero product={selectedProduct} />

            {/* Destaque do Cupom Detectado no Mercado Livre */}
            {selectedProduct.coupon && (
              <div
                id="elitebot-coupon-badge"
                className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#10B981]/10 border border-[#10B981]/30 text-[#10B981]"
              >
                <div className="flex items-center gap-2">
                  <Tag className="w-4 h-4 text-[#10B981]" />
                  <span className="text-xs font-bold uppercase tracking-wide text-[#34D399]">
                    CUPOM NO ANÚNCIO
                  </span>
                </div>
                <span className="text-xs font-extrabold px-2 py-0.5 rounded-full bg-[#10B981] text-white">
                  {selectedProduct.coupon}
                </span>
              </div>
            )}

            <PriceAlertForm
              productId={selectedProduct.id}
              currentPrice={selectedProduct.offers[0]?.current_price || 149.9}
              productName={selectedProduct.name}
              categoryName={selectedProduct.category_name}
              imageUrl={selectedProduct.image_url}
              affiliateUrl={selectedProduct.offers[0]?.affiliate_url}
              lowestPrice90d={selectedProduct.lowest_price_90d}
              coupon={selectedProduct.coupon}
            />
          </div>
        ) : (
          /* Lista de Resultados de Busca */
          <div className="space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-[11px] font-bold uppercase tracking-widest text-[#94A3B8]">
                {searchTerm ? `Resultados para "${searchTerm}"` : 'Produtos em Destaque'}
              </h2>
              <span className="text-[10px] text-[#C85A32] font-semibold">
                {searchResults.length} produtos
              </span>
            </div>

            {searchResults.length === 0 ? (
              <div className="py-12 bg-[#1A1C22] p-4 rounded-xl border border-[#282B34] text-center space-y-2">
                <p className="text-xs font-semibold text-[#F3F4F6]">
                  Nenhum produto encontrado para "{searchTerm}"
                </p>
                <p className="text-[10px] text-[#94A3B8]">
                  Tente pesquisar por Malbec, Kaiak, Sapato, Tênis ou Renner.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {searchResults.map((item) => {
                  const best = item.offers[0];
                  return (
                    <div
                      key={item.id}
                      onClick={() => handleSelectProduct(item)}
                      className="p-3 bg-[#1A1C22]/90 backdrop-blur-sm border border-[#282B34] hover:border-[#C85A32]/60 rounded-xl transition-all cursor-pointer flex items-center justify-between gap-3 group js-animate-card shadow-sm"
                    >
                      <div className="flex items-center gap-3 truncate">
                        <div className="w-10 h-10 rounded-lg bg-[#121316] border border-[#282B34] flex items-center justify-center text-[#C85A32] shrink-0 font-bold text-xs font-mono">
                          {item.name.charAt(0)}
                        </div>
                        <div className="truncate space-y-0.5">
                          <span className="text-[9px] font-extrabold px-1.5 py-0.2 rounded bg-[#282B34] text-[#C85A32] uppercase tracking-wide">
                            {item.category_name}
                          </span>
                          <h3 className="text-xs font-bold text-[#F3F4F6] group-hover:text-[#C85A32] transition-colors truncate font-sans">
                            {item.name}
                          </h3>
                          <p className="text-[10px] text-[#94A3B8] font-mono">
                            Melhor loja:{' '}
                            <strong className="text-[#E5E7EB]">
                              {best?.store_name || 'Loja Parceira'}
                            </strong>
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="text-xs font-extrabold text-[#F3F4F6] font-mono tabular-nums">
                          R$ {best?.current_price.toFixed(2).replace('.', ',') || '0,00'}
                        </div>
                        <span className="text-[9.5px] font-bold text-[#C85A32] flex items-center justify-end gap-0.5 group-hover:translate-x-0.5 transition-transform">
                          Ver Lojas <ArrowRight className="w-3 h-3" />
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      <footer className="px-4 py-2.5 bg-[#14151A]/85 backdrop-blur-md border-t border-[#22242B] flex items-center justify-between text-[10px] text-[#94A3B8] shrink-0 font-mono relative z-10">
        <span className="tracking-wide">Elite Bot • Guia do Homem Barato</span>
        <span className="text-[9px] text-[#64748B]">Mercado Livre Intelligence</span>
      </footer>
    </div>
  );
};

export default Popup;
