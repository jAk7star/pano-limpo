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
  formatEditorialCategory,
} from '../services/api.ts';
import { getDetectedProduct, setDetectedProduct, ActiveProductContext } from '../services/storage.ts';
import {
  Loader2,
  Search,
  ArrowRight,
  RefreshCw,
  CheckCircle2,
} from 'lucide-react';
import {
  AuthenticityShield,
  CouponTicket,
} from './components/icons/CustomIcons.tsx';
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

export function formatCouponText(raw?: string): { isShortCode: boolean; display: string } {
  if (!raw) return { isShortCode: false, display: '' };
  // Limpa ruídos de concatenação comuns no Mercado Livre (ex: "lojaR$109,55" -> "loja • R$ 109,55")
  const clean = raw
    .replace(/([a-zA-ZÀ-ÿ])(R\$)/g, '$1 • $2')
    .replace(/\s+/g, ' ')
    .trim();
  const isShortCode = clean.length <= 16 && !clean.includes(' ') && !clean.includes('•');
  return { isShortCode, display: clean };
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
  const [testingCoupons, setTestingCoupons] = useState<boolean>(false);
  const [couponTestFeedback, setCouponTestFeedback] = useState<string | null>(null);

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
        category_name: isPerfume
          ? 'Perfumaria Masculina'
          : formatEditorialCategory(undefined, active.title),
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
    <div className="relative w-full min-h-screen bg-[#0E0F12] text-[#F1F2F5] flex flex-col font-sans overflow-x-hidden selection:bg-[#C85A32] selection:text-white">
      {/* Paper Shaders WebGL Background */}
      <ShaderBackground />

      <Header
        canGoBack={
          viewMode === 'saved' ||
          (!isSupportedStore && viewMode === 'detail' && searchResults.length > 0)
        }
        onBack={() => setViewMode(selectedProduct && isSupportedStore ? 'detail' : 'list')}
        onGoHome={handleGoHome}
      />

      {/* Barra de Navegação & Contexto da Loja (Grid 8px — Zero Pontos Luminosos) */}
      <div className="px-4 py-2 border-b border-[#22242B] bg-[#121316] flex items-center justify-between gap-2 shrink-0 relative z-10">
        <div className="flex items-center gap-1 p-0.5 bg-[#16181D] rounded-lg border border-[#262830]">
          <button
            type="button"
            onClick={() => setViewMode(selectedProduct ? 'detail' : 'list')}
            className={`px-3 py-1 rounded-[6px] text-xs font-semibold font-sans transition-colors cursor-pointer js-animate-btn ${
              viewMode === 'detail' || viewMode === 'list'
                ? 'bg-[#242731] text-[#F1F2F5]'
                : 'text-[#8E929F] hover:text-[#F1F2F5]'
            }`}
          >
            Produto
          </button>
          <button
            type="button"
            onClick={() => setViewMode('saved')}
            className={`px-3 py-1 rounded-[6px] text-xs font-semibold font-sans transition-colors cursor-pointer js-animate-btn ${
              viewMode === 'saved'
                ? 'bg-[#242731] text-[#F1F2F5]'
                : 'text-[#8E929F] hover:text-[#F1F2F5]'
            }`}
          >
            Salvos
          </button>
        </div>

        {isSupportedStore && (
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[11px] font-mono text-[#8E929F] truncate max-w-[112px]">
              {activeStoreName}
            </span>
            <button
              type="button"
              id="elitebot-sync-active-tab"
              onClick={handleManualSync}
              disabled={syncingDom}
              title={syncSuccess ? 'Sincronizado com a página' : 'Sincronizar dados da página ativa'}
              className="w-8 h-8 rounded-lg bg-[#16181D] hover:bg-[#1E2028] border border-[#262830] text-[#8E929F] hover:text-[#F1F2F5] flex items-center justify-center shrink-0 transition-colors cursor-pointer disabled:opacity-50 btn-authority-secondary js-animate-btn"
            >
              {syncingDom ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C85A32]" />
              ) : syncSuccess ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-[#D97706]" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        )}
      </div>

      {/* Alerta de Aba Desatualizada (apenas sob demanda real) */}
      {isSupportedStore && needsTabRefresh && (
        <div className="mx-4 mt-4 p-4 rounded-lg bg-[#16181D] border border-[#C85A32]/40 text-[11px] text-[#8E929F] space-y-2 relative z-10 font-sans">
          <p className="leading-relaxed">
            Não foi possível ler esta página. Recarregue a aba para sincronizar o produto.
          </p>
          <button
            type="button"
            id="elitebot-reload-active-tab"
            onClick={handleReloadActiveTab}
            disabled={syncingDom}
            className="w-full h-9 rounded-lg bg-[#C85A32] hover:bg-[#B54E28] text-[#F1F2F5] font-semibold text-xs cursor-pointer transition-colors js-animate-btn"
          >
            Recarregar aba e ler dados
          </button>
        </div>
      )}

      {/* Barra de Busca apenas na listagem de catálogo */}
      {viewMode === 'list' && (
        <div className="px-4 py-2 bg-[#121316] border-b border-[#22242B] shrink-0 relative z-10">
          <form onSubmit={handleSearchSubmit} className="flex gap-2">
            <div className="flex-1 h-9 flex items-center bg-[#16181D] border border-[#262830] rounded-lg px-3 text-xs focus-within:border-[#C85A32] transition-colors">
              <Search className="w-3.5 h-3.5 text-[#8E929F] mr-2 shrink-0" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar produto, marca ou calçado..."
                className="bg-transparent border-none p-0 text-xs text-[#F1F2F5] placeholder-[#646876] focus:outline-none w-full font-sans"
              />
            </div>
            <button
              type="submit"
              className="h-9 px-4 rounded-lg bg-[#C85A32] hover:bg-[#B54E28] text-[#F1F2F5] text-xs font-semibold transition-colors btn-authority-primary js-animate-btn cursor-pointer"
            >
              Buscar
            </button>
          </form>
        </div>
      )}

      {/* Conteúdo Principal com Respiro Estrito de 8px (p-4 = 16px, space-y-4 = 16px) */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 scrollbar-thin relative z-10">
        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center gap-2 text-[#8E929F]">
            <Loader2 className="w-5 h-5 animate-spin text-[#C85A32]" />
            <span className="text-xs font-medium">Lendo contexto do anúncio...</span>
          </div>
        ) : viewMode === 'out_of_scope' ? (
          /* Estado Neutro: Produto Fora do Escopo */
          <div className="p-6 bg-[#16181D] rounded-lg border border-[#262830] text-center space-y-4">
            <div className="w-10 h-10 rounded-lg bg-[#121316] border border-[#C85A32]/40 mx-auto flex items-center justify-center text-[#C85A32]">
              <AuthenticityShield size={20} />
            </div>

            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-[#F1F2F5]">
                Produto Fora da Curadoria
              </h3>
              <p className="text-xs text-[#8E929F] leading-relaxed">
                O item <strong className="text-[#F1F2F5]">"{unmatchedTitle}"</strong> não pertence às categorias monitoradas (Moda, Calçados, Perfumaria e Cuidado Pessoal).
              </p>
            </div>

            <div className="p-4 rounded-lg bg-[#121316] border border-[#262830] text-[11px] text-[#8E929F] text-left space-y-1">
              <span className="text-[#C85A32] font-mono font-semibold uppercase tracking-wider text-[10px] block">
                Integridade de Dados
              </span>
              <p>Não exibimos métricas sintéticas para itens fora do escopo masculino.</p>
            </div>

            <button
              type="button"
              onClick={() => handleExecuteSearch('')}
              className="w-full h-10 rounded-lg bg-[#C85A32] hover:bg-[#B54E28] text-[#F1F2F5] text-xs font-semibold transition-colors cursor-pointer"
            >
              Explorar Catálogo
            </button>
          </div>
        ) : viewMode === 'saved' ? (
          /* Visão da Lista de Salvos no Cache Local */
          <SavedProductsList />
        ) : viewMode === 'detail' && selectedProduct ? (
          /* Visão de Detalhes do Produto: Limpa, Coesa & Sartorial Matte */
          <div className="space-y-4">
            <ProductHero product={selectedProduct} />

            {/* Bloco Unificado de Cupom (Âmbar Discreto + Botão Secundário Sóbrio sem Raio ⚡) */}
            <div
              id="elitebot-coupon-badge"
              className="p-4 bg-[#16181D] border border-[#262830] rounded-lg flex items-center justify-between gap-3 js-animate-card"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-[#121316] border border-[#D97706]/30 flex items-center justify-center shrink-0">
                  <CouponTicket size={16} className="text-[#D97706]" />
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] font-mono font-semibold uppercase tracking-[0.1em] text-[#D97706] block">
                    {selectedProduct.coupon ? 'Cupom no Anúncio' : 'Cupons Mercado Livre'}
                  </span>
                  <p className="text-xs font-medium text-[#F1F2F5] truncate font-sans mt-0.5">
                    {selectedProduct.coupon
                      ? formatCouponText(selectedProduct.coupon).display
                      : 'Testar descontos automáticos'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                id="btn-auto-apply-coupons"
                disabled={testingCoupons}
                onClick={async () => {
                  if (!activeTab?.id) return;
                  setTestingCoupons(true);
                  setCouponTestFeedback('Testando cupons na página do Mercado Livre...');
                  try {
                    const res = await new Promise<any>((resolve) => {
                      chrome.tabs.sendMessage(activeTab.id!, { action: 'START_AUTO_COUPON_TEST' }, (response) => {
                        if (chrome.runtime.lastError) {
                          resolve({ success: false, message: 'Navegue até o carrinho/produto do ML para testar.' });
                        } else {
                          resolve(response);
                        }
                      });
                    });

                    if (res && res.savedAmount > 0) {
                      setCouponTestFeedback(`Economia de R$ ${res.savedAmount.toFixed(2).replace('.', ',')} com o cupom ${res.bestCoupon}.`);
                    } else if (res && res.message) {
                      setCouponTestFeedback(res.message);
                    } else {
                      setCouponTestFeedback('Nenhum cupom gerou desconto extra no momento.');
                    }
                  } catch (e: any) {
                    setCouponTestFeedback(`Erro: ${e?.message || 'Falha ao testar'}`);
                  } finally {
                    setTestingCoupons(false);
                  }
                }}
                className="h-8 px-3 rounded-lg bg-[#1E2028] hover:bg-[#262934] border border-[#2E323D] hover:border-[#C85A32]/60 disabled:opacity-60 text-[#F1F2F5] text-xs font-semibold font-sans transition-colors cursor-pointer flex items-center gap-1.5 shrink-0 btn-authority-secondary js-animate-btn"
              >
                {testingCoupons ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#D97706]" />
                    <span>Testando...</span>
                  </>
                ) : (
                  <span>Testar</span>
                )}
              </button>
            </div>

            {couponTestFeedback && (
              <div className="text-[11px] px-3 py-2 rounded-lg bg-[#16181D] border border-[#D97706]/30 text-[#E5E7EB] font-sans">
                {couponTestFeedback}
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
          <div className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-[10px] font-mono font-semibold uppercase tracking-[0.12em] text-[#8E929F]">
                {searchTerm ? `Resultados para "${searchTerm}"` : 'Catálogo em Destaque'}
              </h2>
              <span className="text-[10px] font-mono text-[#C85A32] font-semibold">
                {searchResults.length} itens
              </span>
            </div>

            {searchResults.length === 0 ? (
              <div className="p-6 bg-[#16181D] rounded-lg border border-[#262830] text-center space-y-2">
                <p className="text-xs font-semibold text-[#F1F2F5]">
                  Nenhum produto encontrado para "{searchTerm}"
                </p>
                <p className="text-[11px] text-[#8E929F]">
                  Pesquise por camisa de linho, sapato couro, tênis ou perfumaria.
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
                      className="p-4 bg-[#16181D] border border-[#262830] hover:border-[#C85A32]/60 rounded-lg transition-colors cursor-pointer flex items-center justify-between gap-4 group js-animate-card"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-lg bg-[#121316] border border-[#262830] flex items-center justify-center text-[#C85A32] shrink-0 font-bold text-xs font-mono">
                          {item.name.charAt(0)}
                        </div>
                        <div className="min-w-0 space-y-0.5">
                          <span className="text-[10px] font-mono font-semibold text-[#C85A32] uppercase tracking-[0.1em] block truncate">
                            {formatEditorialCategory(item.category_name, item.name)}
                          </span>
                          <h3 className="text-xs font-semibold text-[#F1F2F5] group-hover:text-[#C85A32] transition-colors truncate font-sans">
                            {item.name}
                          </h3>
                          <p className="text-[11px] text-[#8E929F] font-sans truncate">
                            {best?.store_name || 'Mercado Livre'}
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0 whitespace-nowrap">
                        <div className="text-xs font-bold text-[#F1F2F5] font-sans tabular-nums">
                          R$&nbsp;{best?.current_price.toFixed(2).replace('.', ',') || '0,00'}
                        </div>
                        <span className="text-[10px] font-medium text-[#8E929F] group-hover:text-[#C85A32] flex items-center justify-end gap-1 mt-0.5 transition-colors">
                          Abrir <ArrowRight className="w-3 h-3" />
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

      <footer className="h-10 px-4 bg-[#121316] border-t border-[#22242B] flex items-center justify-between text-[10px] text-[#71717A] shrink-0 font-mono relative z-10">
        <span className="tracking-[0.12em] uppercase text-[#8E929F]">FORTUNATO</span>
        <span>Radar Mercado Livre</span>
      </footer>
    </div>
  );
};

export default Popup;
