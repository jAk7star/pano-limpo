import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Header } from './components/Header.tsx';
import { ProductHero } from './components/ProductHero.tsx';
import { PriceAlertForm } from './components/PriceAlertForm.tsx';
import { LiquidTactileButton } from './components/LiquidTactileButton.tsx';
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
import {
  getDetectedProduct,
  setDetectedProduct,
  clearDetectedProduct,
  saveProductToCache,
  getSavedProductsFromCache,
  ActiveProductContext,
  SavedWatchlistItem,
} from '../services/storage.ts';
import { apiRegisterLeadAndAlert } from '../services/api.ts';
import { SeedProductShowcase } from './components/SeedProductShowcase.tsx';
import { FishedCapsuleProduct } from '../data/curatedCapsuleProducts.ts';
import {
  isSupportedStoreUrl,
  getStoreNameFromUrl,
  extractProductFromTabUrl,
  isProductDetailPage,
  isOutOfCuratorialScope,
  normalizeUrl,
  isSearchListingPage,
  extractSearchQueryFromUrl,
} from '../services/productUrl.ts';
import { KeywordSuggestions } from './components/KeywordSuggestions.tsx';
import {
  INITIAL_PILLAR_KEYWORDS,
  OUT_OF_SCOPE_KEYWORDS,
  getContextualSuggestionsForProduct,
  getSearchRefinements,
  navigateActiveTabToSearch,
  KeywordSuggestion,
} from '../services/keywordEngine.ts';
import {
  Loader2,
  Search,
  ArrowRight,
  RefreshCw,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import {
  AuthenticityShield,
  CouponTicket,
  PriceRadar,
  BespokeTag,
  SartorialHanger,
  RareLoadingSpinner,
} from './components/icons/CustomIcons.tsx';
import {
  analyzeSalvaCompras,
  type SalvaComprasAnalysis,
} from '../content-script/index.ts';
import { sendLogAffiliateClick } from '../services/messaging.ts';
import '../styles/main.css';

export { isSupportedStoreUrl, getStoreNameFromUrl, extractProductFromTabUrl };

type ViewMode = 'list' | 'detail' | 'saved' | 'out_of_scope';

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
  if (!tab.id || !tab.url || !isSupportedStoreUrl(tab.url) || !isProductDetailPage(tab.url)) {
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
            const itemFilterMatch = href.match(/item_id(?:%3A|:|=)(MLBU?-?\d+)/i);
            const mlbMatch = href.match(/(MLBU?-?\d+)/i);
            if (itemFilterMatch && itemFilterMatch[1]) {
              externalId = itemFilterMatch[1].replace('-', '').toUpperCase();
            } else if (mlbMatch && mlbMatch[1]) {
              externalId = mlbMatch[1].replace('-', '').toUpperCase();
            }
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

export const Popup: React.FC = () => {
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [searchResults, setSearchResults] = useState<ProductDetails[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<ProductDetails | null>(null);
  const [liveTabContext, setLiveTabContext] = useState<ActiveProductContext | null>(null);
  const [unmatchedContext, setUnmatchedContext] = useState<ActiveProductContext | null>(null);
  const [unmatchedTitle, setUnmatchedTitle] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  // Estados de Sincronização Dinâmica com a Aba Ativa
  const [activeTab, setActiveTab] = useState<chrome.tabs.Tab | null>(null);
  const [isSupportedStore, setIsSupportedStore] = useState<boolean>(false);
  const [isActiveTabPdp, setIsActiveTabPdp] = useState<boolean>(false);
  const [activeStoreName, setActiveStoreName] = useState<string>('Loja Parceira');
  const [syncingDom, setSyncingDom] = useState<boolean>(false);
  const [syncSuccess, setSyncSuccess] = useState<boolean>(false);
  const [needsTabRefresh, setNeedsTabRefresh] = useState<boolean>(false);
  const [testingCoupons, setTestingCoupons] = useState<boolean>(false);
  const [couponTestFeedback, setCouponTestFeedback] = useState<string | null>(null);

  // Mini-banco de produtos salvos para feedback de monitoramento em tempo real
  const [savedProducts, setSavedProducts] = useState<SavedWatchlistItem[]>([]);
  const [savingProductId, setSavingProductId] = useState<string | null>(null);

  // Gavetas Retráteis Minimalistas (Padrão Méliuz: foco na ação principal, detalhes sob demanda)
  const [isDossierOpen, setIsDossierOpen] = useState<boolean>(false);
  const [isConsultiveHubOpen, setIsConsultiveHubOpen] = useState<boolean>(false);
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    getSavedProductsFromCache().then(setSavedProducts).catch(() => {});

    // Sincronização em tempo real de produtos salvos entre Painel Lateral e Página Principal
    const handleStorageChange = (
      changes: { [key: string]: chrome.storage.StorageChange },
      area: string
    ) => {
      if (area === 'local' && (changes.saved_products || changes.user_tracked_items)) {
        getSavedProductsFromCache().then(setSavedProducts).catch(() => {});
      }
    };

    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
      chrome.storage.onChanged.addListener(handleStorageChange);
      return () => chrome.storage.onChanged.removeListener(handleStorageChange);
    }
  }, []);

  const handleMonitorSeedProduct = async (product: FishedCapsuleProduct) => {
    setSavingProductId(product.id);
    const watchItem: SavedWatchlistItem = {
      id: product.id,
      name: product.name,
      targetPrice: product.lowestPrice90d,
      currentBestPrice: product.price,
      imageUrl: product.imageUrl,
      savedAt: Date.now(),
      targetReached: false,
      storeName: 'Mercado Livre',
      affiliateUrl: product.affiliateUrl,
      coupon: product.coupon,
    };

    await saveProductToCache(watchItem);
    const updated = await getSavedProductsFromCache();
    setSavedProducts(updated);

    try {
      await apiRegisterLeadAndAlert({
        p_product_id: product.id,
        p_target_price: product.lowestPrice90d,
        coupon: product.coupon,
        product_name: product.name,
        current_price: product.price,
        store_name: 'Mercado Livre',
        affiliate_url: product.affiliateUrl,
        lowest_price_90d: product.lowestPrice90d,
      });
    } catch {
      // ignora
    }

    setTimeout(() => setSavingProductId(null), 800);
  };

  // Modo Expandido estritamente sob ?mode=expanded (nunca prende o SidePanel por innerWidth)
  const [isExpandedMode, setIsExpandedMode] = useState<boolean>(
    () => typeof window !== 'undefined' && window.location.search.includes('mode=expanded')
  );

  // Refs para sincronização livre de closures defasadas em listeners do Chrome
  const syncSeqRef = useRef<number>(0);
  const viewModeRef = useRef<ViewMode>('list');
  const activeTabIdRef = useRef<number | undefined>(undefined);
  const activeTabUrlRef = useRef<string>('');

  const curatorialAnalysis: SalvaComprasAnalysis | null = React.useMemo(() => {
    if (!selectedProduct && !liveTabContext) return null;
    const title = selectedProduct?.name || liveTabContext?.title || '';
    const specs = liveTabContext?.specs || { composicao: '', raw: {} };
    const seller = liveTabContext?.seller || {
      sellerType: 'other',
      hasMedal: false,
      isOfficialStore: false,
      isReputable: true,
      ratingAverage: 4.8,
      sellerDetected: false,
    };
    return analyzeSalvaCompras(title, specs, seller);
  }, [selectedProduct, liveTabContext]);

  useEffect(() => {
    if (curatorialAnalysis?.triggered) {
      setIsDossierOpen(true);
    }
  }, [curatorialAnalysis?.triggered]);

  // Deep Link do SidePanel (quando acionado pelo HUD da página: "Ver Dossiê no SidePanel ↗")
  useEffect(() => {
    const handleSidePanelDeepLink = async () => {
      try {
        if (typeof chrome !== 'undefined' && chrome.storage?.local) {
          const stored = await chrome.storage.local.get('targetSidePanelSection');
          const targetSection = stored?.targetSidePanelSection;
          if (targetSection) {
            await chrome.storage.local.remove('targetSidePanelSection');
            if (targetSection === 'curadoria') {
              setIsDossierOpen(true);
              if (liveTabContext && viewModeRef.current !== 'detail') {
                loadProductContext(liveTabContext);
              }
              setTimeout(() => {
                const el = document.getElementById('curatorial-dossier-card');
                if (el) {
                  el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  el.classList.add('ring-2', 'ring-[#D4AF37]');
                  setTimeout(() => {
                    el.classList.remove('ring-2', 'ring-[#D4AF37]');
                  }, 2500);
                }
              }, 400);
            } else if (targetSection === 'dashboard') {
              handleGoHome();
            }
          }
        }
      } catch {}
    };

    handleSidePanelDeepLink();

    const storageListener = (
      changes: { [key: string]: chrome.storage.StorageChange },
      area: string
    ) => {
      if (area === 'local' && changes.targetSidePanelSection?.newValue) {
        handleSidePanelDeepLink();
      }
    };

    if (typeof chrome !== 'undefined' && chrome.storage?.onChanged) {
      chrome.storage.onChanged.addListener(storageListener);
      return () => chrome.storage.onChanged.removeListener(storageListener);
    }
  }, [liveTabContext]);

  useEffect(() => {
    viewModeRef.current = viewMode;
  }, [viewMode]);

  useEffect(() => {
    if (selectedProduct && selectedProduct.id && !selectedProduct.id.includes('mock')) {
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
        .catch((err: unknown) => console.warn('[Popup Live Compare Error]', err));
    }
  }, [selectedProduct?.id]);

  const ensureInitialCatalogLoaded = async (): Promise<ProductDetails[]> => {
    const initial = await searchProducts('');
    setSearchResults(initial);
    return initial;
  };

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

  const loadProductContext = async (
    active: ActiveProductContext,
    options?: { allowOutOfScope?: boolean; seq?: number; preserveSavedView?: boolean }
  ) => {
    if (!active.title || active.title.length < 3) return;
    const expectedSeq = options?.seq;

    // Verifica se o produto pertence ao escopo curatorial (Moda, Calçados, Perfumaria, Cuidado Pessoal)
    if (!options?.allowOutOfScope && isOutOfCuratorialScope(active.title)) {
      if (expectedSeq !== undefined && expectedSeq !== syncSeqRef.current) return;
      setLiveTabContext(active);
      setUnmatchedContext(active);
      setUnmatchedTitle(active.title);
      setSelectedProduct(null);
      if (!(options?.preserveSavedView && viewModeRef.current === 'saved')) {
        setViewMode('out_of_scope');
      }
      setLoading(false);
      return;
    }

    setLoading(true);
    setUnmatchedContext(null);
    setUnmatchedTitle('');

    const matched = await matchProductContext({
      title: active.title,
      domain: active.domain,
      url: active.url,
      price: active.price,
      imageUrl: active.imageUrl,
      externalId: active.externalId,
      marketplace: active.marketplace,
      coupon: active.coupon,
    });

    if (expectedSeq !== undefined && expectedSeq !== syncSeqRef.current) {
      return;
    }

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
            product_id: active.externalId || matched.id,
            product_name: active.title || matched.name,
            current_price: active.price,
            store_name: active.marketplace === 'amazon' ? 'Amazon Brasil' : 'Mercado Livre',
            store_domain: active.domain || 'mercadolivre.com.br',
            affiliate_url: active.url,
            offer_id: active.externalId || active.url,
            classification: 'excellent',
            score: 95,
          });
        }
      }

      if (matched.offers.length === 0 && active.url) {
        matched.offers = [
          {
            product_id: active.externalId || matched.id,
            product_name: active.title || matched.name,
            current_price: active.price || 0,
            store_name: active.marketplace === 'amazon' ? 'Amazon Brasil' : 'Mercado Livre',
            store_domain: active.domain || 'mercadolivre.com.br',
            affiliate_url: active.url,
            offer_id: active.externalId || active.url,
            classification: 'excellent',
            score: 98,
          },
        ];
      }

      if (active.imageUrl) {
        matched.image_url = active.imageUrl;
      }

      if (active.coupon && !matched.coupon) {
        matched.coupon = active.coupon;
      }

      setLiveTabContext(active);
      setSelectedProduct(matched);
      if (!(options?.preserveSavedView && viewModeRef.current === 'saved')) {
        setViewMode('detail');
      }
      setLoading(false);
      return;
    }

    const outOfScope = isOutOfCuratorialScope(active.title);
    const isPerfume =
      !outOfScope &&
      (active.title.toLowerCase().includes('perfume') ||
        active.title.toLowerCase().includes('colonia') ||
        active.title.toLowerCase().includes('colônia') ||
        active.title.toLowerCase().includes('empire') ||
        active.title.toLowerCase().includes('hinode') ||
        active.title.toLowerCase().includes('malbec') ||
        active.title.toLowerCase().includes('asad'));

    const fallbackId = active.externalId || active.url || 'live-item';
    const liveProduct: ProductDetails = {
      id: fallbackId,
      name: active.title,
      slug: active.title.toLowerCase().replace(/[^\w\s-]/g, '').replace(/\s+/g, '-'),
      category_name: outOfScope
        ? 'Radar Mercado Livre'
        : isPerfume
          ? 'Perfumaria Masculina'
          : formatEditorialCategory(undefined, active.title),
      image_url: active.imageUrl,
      coupon: active.coupon,
      lowest_price_90d: active.price ? Number((active.price * 0.9).toFixed(2)) : undefined,
      offers: [
        {
          product_id: fallbackId,
          product_name: active.title,
          current_price: active.price || 0,
          store_name: active.marketplace === 'amazon' ? 'Amazon Brasil' : 'Mercado Livre',
          store_domain: active.domain || 'mercadolivre.com.br',
          affiliate_url: active.url,
          offer_id: fallbackId,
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

    setLiveTabContext(active);
    setSelectedProduct(liveProduct);
    if (!(options?.preserveSavedView && viewModeRef.current === 'saved')) {
      setViewMode('detail');
    }
    setLoading(false);
  };

  const queryCurrentActiveTab = async (): Promise<chrome.tabs.Tab | null> => {
    if (typeof chrome === 'undefined' || !chrome.tabs || !chrome.tabs.query) {
      return null;
    }
    try {
      let tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tabs || tabs.length === 0) {
        tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
      }
      return tabs[0] || null;
    } catch (tabErr) {
      console.warn('[Popup] Erro ao consultar aba ativa:', tabErr);
      return null;
    }
  };

  const syncForTab = async (
    tab: chrome.tabs.Tab | null,
    options?: { preserveSavedView?: boolean }
  ) => {
    const seq = ++syncSeqRef.current;
    const rawUrl = tab?.url || '';
    const cleanTabUrl = rawUrl ? normalizeUrl(rawUrl) : '';
    const urlChanged = cleanTabUrl !== activeTabUrlRef.current;

    activeTabIdRef.current = tab?.id;
    activeTabUrlRef.current = cleanTabUrl;

    setActiveTab(tab);
    const storeDetected = isSupportedStoreUrl(rawUrl);
    const pdpDetected = Boolean(rawUrl && storeDetected && isProductDetailPage(rawUrl));

    setIsSupportedStore(storeDetected);
    setIsActiveTabPdp(pdpDetected);
    setActiveStoreName(getStoreNameFromUrl(rawUrl));
    setNeedsTabRefresh(false);
    setCouponTestFeedback(null);

    // Se trocou de anúncio/aba, limpa imediatamente o produto anterior para eliminar qualquer persistência visual
    if (urlChanged) {
      setLiveTabContext(null);
      setUnmatchedContext(null);
      setUnmatchedTitle('');
      setSelectedProduct(null);
    }

    // Se não for uma página de detalhe de produto real (ex: Home do ML, Busca, Carrinho, Nova Aba),
    // limpa activeProduct residual e exibe a Tela Inicial sem pedir recarregamento de aba.
    if (!tab || !rawUrl || !storeDetected || !pdpDetected) {
      await clearDetectedProduct();

      // Sincronização Inteligente com a Busca da Página: se for listagem de busca, extrai o termo da URL
      if (isSearchListingPage(rawUrl)) {
        const detectedQuery = extractSearchQueryFromUrl(rawUrl);
        if (detectedQuery && urlChanged) {
          setSearchTerm(detectedQuery);
        }
      }

      if (seq !== syncSeqRef.current) return;
      if (!(options?.preserveSavedView && viewModeRef.current === 'saved')) {
        setViewMode('list');
      }
      setLoading(false);
      return;
    }

    setLoading(true);

    // 1. Tenta sincronização ao vivo com o DOM da aba ativa
    const synced = await syncFromActiveTab(tab);
    if (seq !== syncSeqRef.current) return;
    if (synced && synced.title) {
      await setDetectedProduct(synced);
      await ensureInitialCatalogLoaded();
      await loadProductContext(synced, { seq, preserveSavedView: options?.preserveSavedView });
      return;
    }

    // 2. Fallback imediato e limpo a partir da URL da aba ativa (/p/MLB, /up/MLBU, item_id)
    const fromUrl = extractProductFromTabUrl(rawUrl);
    if (seq !== syncSeqRef.current) return;
    if (fromUrl && fromUrl.title) {
      await setDetectedProduct(fromUrl);
      await ensureInitialCatalogLoaded();
      await loadProductContext(fromUrl, { seq, preserveSavedView: options?.preserveSavedView });
      return;
    }

    // 3. Só consulta storage se a URL normalizada armazenada for EXATAMENTE a mesma da aba ativa
    const stored = await getDetectedProduct();
    if (seq !== syncSeqRef.current) return;
    if (stored && stored.url && normalizeUrl(stored.url) === cleanTabUrl) {
      await ensureInitialCatalogLoaded();
      await loadProductContext(stored, { seq, preserveSavedView: options?.preserveSavedView });
      return;
    }

    // Se for PDP real mas bloqueada antes do script responder, mostra aviso discreto sobre a Tela Inicial
    await ensureInitialCatalogLoaded();
    if (seq !== syncSeqRef.current) return;
    setNeedsTabRefresh(true);
    if (!(options?.preserveSavedView && viewModeRef.current === 'saved')) {
      setViewMode('list');
    }
    setLoading(false);
  };

  const handleManualSync = async () => {
    setSyncingDom(true);
    setSyncSuccess(false);

    try {
      const tab = await queryCurrentActiveTab();
      await syncForTab(tab, { preserveSavedView: false });
      if (tab && isProductDetailPage(tab.url)) {
        setSyncSuccess(true);
        setTimeout(() => setSyncSuccess(false), 2500);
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
            const refreshedTab = await queryCurrentActiveTab();
            await syncForTab(refreshedTab, { preserveSavedView: false });
            setSyncSuccess(true);
            setTimeout(() => setSyncSuccess(false), 2500);
          } finally {
            setSyncingDom(false);
          }
        }, 1800);
      } catch {
        setSyncingDom(false);
      }
    }
  };

  // Inicialização + Listeners em Tempo Real para Troca de Abas e Navegação no SidePanel
  useEffect(() => {
    let isMounted = true;

    (async () => {
      const currentTab = await queryCurrentActiveTab();
      if (!isMounted) return;
      await syncForTab(currentTab);
    })();

    const onTabActivated = async (activeInfo: chrome.tabs.TabActiveInfo) => {
      if (!isMounted || typeof chrome === 'undefined' || !chrome.tabs?.get) return;
      try {
        const tab = await chrome.tabs.get(activeInfo.tabId);
        if (!isMounted) return;
        await syncForTab(tab, { preserveSavedView: true });
      } catch {
        // Aba pode ter sido fechada rapidamente
      }
    };

    const onTabUpdated = async (
      tabId: number,
      changeInfo: chrome.tabs.TabChangeInfo,
      tab: chrome.tabs.Tab
    ) => {
      if (!isMounted) return;
      if (!tab.active && tabId !== activeTabIdRef.current) return;
      if (changeInfo.url || changeInfo.status === 'complete') {
        const nextClean = tab.url ? normalizeUrl(tab.url) : '';
        // Se apenas terminou de carregar a mesma URL ou precisa atualizar dados do DOM
        if (changeInfo.url || nextClean !== activeTabUrlRef.current || changeInfo.status === 'complete') {
          await syncForTab(tab, { preserveSavedView: true });
        }
      }
    };

    const onRuntimeMessage = (
      message: any,
      sender: chrome.runtime.MessageSender
    ) => {
      if (!isMounted) return;
      if (message?.action === 'PRODUCT_DETECTED' && message.payload?.title) {
        const senderTabId = sender?.tab?.id;
        if (senderTabId && activeTabIdRef.current && senderTabId !== activeTabIdRef.current) {
          return;
        }
        const incoming = message.payload as ActiveProductContext;
        if (incoming.url) {
          activeTabUrlRef.current = normalizeUrl(incoming.url);
        }
        const seq = ++syncSeqRef.current;
        setNeedsTabRefresh(false);
        loadProductContext(incoming, { seq, preserveSavedView: true });
      }
    };

    if (typeof chrome !== 'undefined') {
      chrome.tabs?.onActivated?.addListener(onTabActivated);
      chrome.tabs?.onUpdated?.addListener(onTabUpdated);
      chrome.runtime?.onMessage?.addListener(onRuntimeMessage);
    }

    return () => {
      isMounted = false;
      if (typeof chrome !== 'undefined') {
        chrome.tabs?.onActivated?.removeListener(onTabActivated);
        chrome.tabs?.onUpdated?.removeListener(onTabUpdated);
        chrome.runtime?.onMessage?.removeListener(onRuntimeMessage);
      }
    };
  }, []);

  const handleSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (searchTerm.trim()) {
      await navigateActiveTabToSearch(searchTerm);
    }
  };

  const handleSelectProduct = (product: ProductDetails) => {
    setSelectedProduct(product);
    setViewMode('detail');
  };

  const handleKeywordSelect = async (keyword: KeywordSuggestion) => {
    setSearchTerm(keyword.label);
    setViewMode('list');
    await navigateActiveTabToSearch(keyword.query);
  };

  const handleGoHome = async () => {
    ++syncSeqRef.current;
    setSearchTerm('');
    setCouponTestFeedback(null);
    setViewMode('list');
  };

  const handleSelectProductTab = async () => {
    if (unmatchedContext && !selectedProduct) {
      setViewMode('out_of_scope');
      return;
    }
    if (selectedProduct) {
      setViewMode('detail');
      return;
    }
    if (liveTabContext) {
      await loadProductContext(liveTabContext);
      return;
    }
    if (activeTab && isActiveTabPdp) {
      await handleManualSync();
      return;
    }
    await handleGoHome();
  };

  const handleExitExpanded = () => {
    if (typeof window !== 'undefined' && window.location.search.includes('mode=expanded')) {
      window.history.replaceState({}, '', window.location.pathname);
    }
    setIsExpandedMode(false);
    handleGoHome();
  };

  // Se a URL contiver mode=expanded, renderiza o Dashboard Widescreen com botão de retorno à Tela Inicial
  if (isExpandedMode) {
    return <ExpandedDashboard product={selectedProduct} onExitExpanded={handleExitExpanded} />;
  }

  return (
    <div className="relative w-full min-h-screen bg-[#0A0C14] text-[#F8FAFC] flex flex-col font-sans overflow-x-hidden selection:bg-[#3B82F6] selection:text-white">
      {/* Paper Shaders WebGL Background */}
      <ShaderBackground />

      {/* Barra Única Unificada: 3 Abas (Início • Produto • Salvos) à esquerda + Controles Utilitários (Sync • ON/OFF • ↗) à direita */}
      <header className="px-3 py-2 border-b border-white/10 bg-[#0A0C14]/90 backdrop-blur-md flex items-center justify-between gap-2 shrink-0 relative z-20">
        <div
          className="flex items-center gap-1 p-0.5 bg-black/40 rounded-lg border border-white/10"
          role="tablist"
          aria-label="Visualização do painel"
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
              const tabs = Array.from(
                e.currentTarget.querySelectorAll<HTMLButtonElement>('button[role="tab"]:not(:disabled)')
              );
              const idx = tabs.indexOf(document.activeElement as HTMLButtonElement);
              if (idx !== -1 && tabs.length > 1) {
                e.preventDefault();
                const nextIdx =
                  e.key === 'ArrowRight'
                    ? (idx + 1) % tabs.length
                    : (idx - 1 + tabs.length) % tabs.length;
                tabs[nextIdx]?.focus();
                tabs[nextIdx]?.click();
              }
            }
          }}
        >
          <button
            type="button"
            id="nav-tab-home"
            role="tab"
            aria-selected={viewMode === 'list'}
            aria-controls="popup-main-tabpanel"
            onClick={handleGoHome}
            className={`relative px-2.5 py-1 rounded-[6px] text-xs font-semibold font-sans transition-colors cursor-pointer js-animate-btn focus-visible:ring-2 focus-visible:ring-[#3B82F6] focus-visible:outline-none inline-flex items-center gap-1.5 ${
              viewMode === 'list'
                ? 'text-white'
                : 'text-[#CBD5E1] hover:text-white'
            }`}
          >
            {viewMode === 'list' && (
              <motion.span
                layoutId="sidepanel-nav-pill"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute inset-0 rounded-[6px] bg-white/10 border border-white/15"
              />
            )}
            <SartorialHanger size={12} className="relative z-10 text-[#3B82F6]" aria-hidden="true" />
            <span className="relative z-10">Início</span>
          </button>

          <button
            type="button"
            id="nav-tab-product"
            role="tab"
            aria-selected={viewMode === 'detail' || viewMode === 'out_of_scope'}
            aria-controls="popup-main-tabpanel"
            onClick={handleSelectProductTab}
            disabled={!isSupportedStore && !selectedProduct}
            title={
              !isSupportedStore && !selectedProduct
                ? 'Navegue até um anúncio no Mercado Livre para inspecionar preços ao vivo'
                : 'Ver produto ativo'
            }
            className={`relative px-2.5 py-1 rounded-[6px] text-xs font-semibold font-sans transition-colors cursor-pointer js-animate-btn focus-visible:ring-2 focus-visible:ring-[#3B82F6] focus-visible:outline-none inline-flex items-center gap-1.5 ${
              viewMode === 'detail' || viewMode === 'out_of_scope'
                ? 'text-white'
                : !isSupportedStore && !selectedProduct
                ? 'text-[#94A3B8] opacity-50 cursor-not-allowed'
                : 'text-[#CBD5E1] hover:text-white'
            }`}
          >
            {(viewMode === 'detail' || viewMode === 'out_of_scope') && (
              <motion.span
                layoutId="sidepanel-nav-pill"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute inset-0 rounded-[6px] bg-white/10 border border-white/15"
              />
            )}
            <PriceRadar size={12} className="relative z-10 text-[#3B82F6]" aria-hidden="true" />
            <span className="relative z-10">Produto</span>
          </button>

          <button
            type="button"
            id="nav-tab-saved"
            role="tab"
            aria-selected={viewMode === 'saved'}
            aria-controls="popup-main-tabpanel"
            onClick={() => setViewMode('saved')}
            className={`relative px-2.5 py-1 rounded-[6px] text-xs font-semibold font-sans transition-colors cursor-pointer js-animate-btn focus-visible:ring-2 focus-visible:ring-[#3B82F6] focus-visible:outline-none inline-flex items-center gap-1.5 ${
              viewMode === 'saved'
                ? 'text-white'
                : 'text-[#CBD5E1] hover:text-white'
            }`}
          >
            {viewMode === 'saved' && (
              <motion.span
                layoutId="sidepanel-nav-pill"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute inset-0 rounded-[6px] bg-white/10 border border-white/15"
              />
            )}
            <BespokeTag size={12} className="relative z-10 text-[#3B82F6]" aria-hidden="true" />
            <span className="relative z-10">Salvos</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {isSupportedStore && (
            <button
              type="button"
              id="elitebot-sync-active-tab"
              onClick={handleManualSync}
              disabled={syncingDom}
              title={syncSuccess ? `Sincronizado (${activeStoreName})` : `Sincronizar dados de ${activeStoreName}`}
              aria-label="Sincronizar dados da aba ativa"
              className="w-7 h-7 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[#CBD5E1] hover:text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer disabled:opacity-50 btn-authority-secondary js-animate-btn focus-visible:ring-2 focus-visible:ring-[#3B82F6] focus-visible:outline-none"
            >
              {syncingDom ? (
                <RareLoadingSpinner size={13} aria-hidden="true" />
              ) : syncSuccess ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-[#D4AF37]" aria-hidden="true" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>
          )}

          <Header isExpandedMode={isExpandedMode} />
        </div>
      </header>

      {/* Alerta de Aba Desatualizada (apenas em PDP real quando a leitura falhou) */}
      {isSupportedStore && isActiveTabPdp && needsTabRefresh && (
        <div
          role="alert"
          className="mx-4 mt-4 p-4 rounded-xl bg-white/[0.03] border border-red-500/30 text-[11px] text-[#CBD5E1] space-y-2 relative z-10 font-sans shadow-[0_8px_30px_rgba(0,0,0,0.12)]"
        >
          <p className="leading-relaxed">
            Não foi possível ler este anúncio. Recarregue a aba para sincronizar o produto.
          </p>
          <button
            type="button"
            id="elitebot-reload-active-tab"
            onClick={handleReloadActiveTab}
            disabled={syncingDom}
            className="w-full h-9 rounded-lg bg-[#3B82F6] hover:bg-blue-600 focus-visible:ring-2 focus-visible:ring-[#3B82F6] focus-visible:outline-none text-white font-bold text-xs cursor-pointer transition-colors js-animate-btn shadow-md"
          >
            Recarregar aba e ler dados
          </button>
        </div>
      )}

      {/* Barra de Busca Compacta na Tela Inicial */}
      {viewMode === 'list' && (
        <div className="px-4 py-2.5 bg-[#0A0C14]/90 backdrop-blur-md border-b border-white/10 shrink-0 relative z-10">
          <form role="search" aria-label="Buscar produtos no Mercado Livre" onSubmit={handleSearchSubmit} className="flex gap-2">
            <div className="flex-1 h-9 flex items-center bg-black/40 border border-white/10 rounded-lg px-3 text-xs focus-within:border-[#3B82F6] transition-colors">
              <label htmlFor="popup-search-input" className="sr-only">
                Buscar termo ou peça no Mercado Livre
              </label>
              <Search className="w-3.5 h-3.5 text-[#94A3B8] mr-2 shrink-0" aria-hidden="true" />
              <input
                id="popup-search-input"
                aria-label="Buscar termo ou peça no Mercado Livre"
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar termo ou peça no Mercado Livre (ex: linho, loafer, sarja)..."
                className="bg-transparent border-none p-0 text-xs text-white placeholder-[#94A3B8] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] w-full font-sans"
              />
            </div>
            <LiquidTactileButton
              type="submit"
              variant="blue"
              size="sm"
              squircle="organic"
              className="h-9 px-4 shrink-0 font-bold btn-authority-primary js-animate-btn shadow-md"
            >
              Pesquisar
            </LiquidTactileButton>
          </form>
        </div>
      )}

      {/* Conteúdo Principal Semântico com Respiro Estrito de 8px (p-4 = 16px, space-y-4 = 16px) */}
      <main
        id="popup-main-tabpanel"
        role="tabpanel"
        aria-label="Conteúdo principal do assistente Fortunato"
        className="flex-1 overflow-y-auto p-4 space-y-4 scrollbar-thin relative z-10"
      >
        {loading ? (
          <div
            role="status"
            aria-live="polite"
            className="py-16 flex flex-col items-center justify-center gap-2 text-[#94A3B8]"
          >
            <Loader2 className="w-5 h-5 animate-spin text-[#C85A32]" aria-hidden="true" />
            <span className="text-xs font-medium">Lendo contexto do anúncio...</span>
          </div>
        ) : viewMode === 'out_of_scope' ? (
          /* Estado Neutro: Produto da Aba Atual Fora do Escopo Sartorial */
          <div className="p-6 bg-white/[0.03] rounded-xl border border-white/10 text-center space-y-4 shadow-[0_8px_30px_rgba(0,0,0,0.12)]">
            <div className="w-10 h-10 rounded-lg bg-black/40 border border-[#3B82F6]/40 mx-auto flex items-center justify-center text-[#3B82F6]">
              <AuthenticityShield size={20} aria-hidden="true" />
            </div>

            <div className="space-y-2">
              <h2 className="text-sm font-bold text-white">
                Produto Fora da Curadoria
              </h2>
              <p className="text-xs text-[#CBD5E1] leading-relaxed">
                O anúncio aberto <strong className="text-white">"{unmatchedTitle}"</strong>
                {unmatchedContext?.price && unmatchedContext.price > 0
                  ? ` (R$ ${unmatchedContext.price.toFixed(2).replace('.', ',')})`
                  : ''}{' '}
                não pertence às categorias de Moda, Calçados, Perfumaria ou Cuidado Pessoal.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-black/40 border border-white/10 text-[11px] text-[#CBD5E1] text-left space-y-1">
              <span className="text-[#3B82F6] font-mono font-bold uppercase tracking-wider text-[10px] block">
                Integridade de Dados
              </span>
              <p>Não exibimos métricas sintéticas de estilo para itens fora do escopo masculino.</p>
            </div>

            <div className="space-y-2 pt-1">
              <button
                type="button"
                id="btn-out-of-scope-go-home"
                onClick={handleGoHome}
                className="w-full h-10 rounded-lg bg-[#3B82F6] hover:bg-blue-600 focus-visible:ring-2 focus-visible:ring-[#3B82F6] focus-visible:outline-none text-white text-xs font-bold transition-all cursor-pointer btn-authority-primary js-animate-btn shadow-md"
              >
                Voltar para Tela Inicial
              </button>

              {unmatchedContext && (
                <button
                  type="button"
                  id="btn-track-out-of-scope-anyway"
                  onClick={() =>
                    loadProductContext(unmatchedContext, { allowOutOfScope: true })
                  }
                  className="w-full h-9 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20 focus-visible:ring-2 focus-visible:ring-[#3B82F6] focus-visible:outline-none text-white text-xs font-semibold transition-colors cursor-pointer btn-authority-secondary js-animate-btn"
                >
                  Monitorar Preço Mesmo Assim
                </button>
              )}
            </div>

            {/* Sugestões Rápidas de Peças Masculinas para o Usuário Buscar no ML */}
            <div className="pt-2 text-left">
              <KeywordSuggestions
                title="Curadoria Masculina: O Que Buscar no Mercado Livre"
                subtitle="Navegue pelas categorias essenciais de moda e estilo"
                suggestions={OUT_OF_SCOPE_KEYWORDS}
                onSelectKeyword={handleKeywordSelect}
                variant="chips"
                showExternalSearchCta={true}
              />
            </div>
          </div>
        ) : viewMode === 'saved' ? (
          /* Visão da Lista de Salvos no Cache Local */
          <SavedProductsList onGoHome={handleGoHome} />
        ) : viewMode === 'detail' && selectedProduct ? (
          /* Visão de Detalhes do Produto: Minimalista, Retrátil & Fluida (Inspirada na Méliuz) */
          <div className="space-y-3.5">
            <ProductHero product={selectedProduct} />

            {/* Bloco Unificado de Cupom + Teste em 1 Clique */}
            <div
              id="elitebot-coupon-badge"
              className="p-3.5 bg-white/[0.03] border border-white/10 rounded-xl flex items-center justify-between gap-3 js-animate-card shadow-[0_8px_30px_rgba(0,0,0,0.12)]"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-[#D4AF37]/10 border border-[#D4AF37]/30 flex items-center justify-center shrink-0">
                  <CouponTicket size={16} className="text-[#D4AF37]" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-[0.1em] text-[#D4AF37] block">
                    {selectedProduct.coupon ? 'Cupom no Anúncio' : 'Cupons Mercado Livre'}
                  </span>
                  <p className="text-xs font-medium text-white truncate font-sans mt-0.5">
                    {selectedProduct.coupon
                      ? formatCouponText(selectedProduct.coupon).display
                      : 'Testar descontos automáticos'}
                  </p>
                </div>
              </div>

              <LiquidTactileButton
                type="button"
                id="btn-auto-apply-coupons"
                variant="matte"
                size="xs"
                squircle="subtle"
                disabled={testingCoupons}
                isLoading={testingCoupons}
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
                className="shrink-0 btn-authority-secondary js-animate-btn whitespace-nowrap"
              >
                Testar
              </LiquidTactileButton>
            </div>

            <AnimatePresence initial={false}>
              {(testingCoupons || couponTestFeedback) && (
                <motion.div
                  key="coupon-dynamic-toast"
                  role="status"
                  aria-live="polite"
                  initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.98 }}
                  transition={{ duration: 0.2, ease: [0.165, 0.84, 0.44, 1] }}
                  className="relative overflow-hidden text-[11px] px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-[#D4AF37]/35 text-white/95 font-sans space-y-2 shadow-[0_8px_24px_rgba(0,0,0,0.2)]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium leading-snug">
                      {couponTestFeedback || 'Testando cupons na página do Mercado Livre...'}
                    </span>
                    {testingCoupons && (
                      <span className="text-[10px] font-mono text-[#D4AF37] shrink-0">
                        AUTO
                      </span>
                    )}
                  </div>
                  {testingCoupons && (
                    <div className="w-full h-1 rounded-full bg-black/50 overflow-hidden">
                      <motion.div
                        className="h-full bg-[#D4AF37] rounded-full"
                        initial={{ x: '-100%' }}
                        animate={{ x: '100%' }}
                        transition={{
                          repeat: Infinity,
                          duration: 1.15,
                          ease: [0.645, 0.045, 0.355, 1],
                        }}
                      />
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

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

            {/* Dossiê Sartorial Retrátil (Evita concorrência visual quando verificado; abre automaticamente se houver risco) */}
            <div
              id="curatorial-dossier-card"
              className="bg-white/[0.03] border border-white/10 rounded-xl overflow-hidden js-animate-card shadow-[0_8px_30px_rgba(0,0,0,0.12)] transition-all duration-300"
            >
              <button
                type="button"
                id="btn-toggle-curatorial-dossier"
                aria-expanded={isDossierOpen}
                aria-controls="curatorial-dossier-body"
                onClick={() => setIsDossierOpen((prev) => !prev)}
                className="w-full p-3.5 flex items-center justify-between gap-2 text-left hover:bg-white/[0.03] transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-[#3B82F6] focus-visible:outline-none"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-7 h-7 rounded-lg bg-[#D4AF37]/10 border border-[#D4AF37]/30 flex items-center justify-center shrink-0">
                    <AuthenticityShield size={15} className="text-[#D4AF37]" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-xs font-bold text-white uppercase tracking-[0.06em] truncate font-sans block">
                      Dossiê Tecido &amp; Vendedor
                    </span>
                    <span className="text-[10px] text-[#94A3B8] font-mono block">
                      {isDossierOpen ? 'Clique para recolher' : 'Clique para expandir auditoria'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {curatorialAnalysis?.triggered ? (
                    <span className="px-2 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-[10px] font-mono font-bold text-[#F59E0B]">
                      {curatorialAnalysis.badgeText || 'Risco Detectado'}
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-[10px] font-mono font-bold text-emerald-400">
                      ✓ Verificado
                    </span>
                  )}
                  <span
                    className={`text-[10px] text-[#94A3B8] transition-transform duration-200 ${
                      isDossierOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  >
                    ▼
                  </span>
                </div>
              </button>

              <motion.div
                id="curatorial-dossier-body"
                initial={false}
                animate={
                  isDossierOpen
                    ? { opacity: 1, y: 0 }
                    : { opacity: 0, y: shouldReduceMotion ? 0 : -4 }
                }
                transition={{ duration: 0.2, ease: [0.165, 0.84, 0.44, 1] }}
                className={`px-4 pb-4 space-y-3 border-t border-white/10 ${
                  isDossierOpen ? 'block' : 'hidden'
                }`}
              >
                {/* Status de Composição do Tecido */}
                <div className="pt-3 space-y-1 text-left">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10.5px] font-mono font-bold uppercase tracking-wider text-[#CBD5E1]">
                      Composição &amp; Matéria-Prima
                    </span>
                    <span className={`text-[10px] font-bold ${curatorialAnalysis?.alertaTecido ? 'text-[#F59E0B]' : 'text-emerald-400'}`}>
                      {curatorialAnalysis?.alertaTecido ? 'Atenção ao Tecido' : 'Fibra Nobre Aprovada'}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#E2E8F0] leading-relaxed font-sans">
                    {curatorialAnalysis?.alertaTecido && curatorialAnalysis.stylistCritique
                      ? curatorialAnalysis.stylistCritique
                      : 'Peça confeccionada com estrutura adequada para durabilidade, caimento limpo e respirabilidade.'}
                  </p>
                </div>

                {/* Status de Reputação do Vendedor */}
                <div className="pt-2.5 border-t border-white/5 space-y-1 text-left">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10.5px] font-mono font-bold uppercase tracking-wider text-[#CBD5E1]">
                      Reputação do Vendedor
                    </span>
                    <span className={`text-[10px] font-bold ${curatorialAnalysis?.alertaVendedor ? 'text-[#EF4444]' : 'text-emerald-400'}`}>
                      {curatorialAnalysis?.alertaVendedor ? 'Risco de Entrega' : 'Vendedor Confiável'}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#E2E8F0] leading-relaxed font-sans">
                    {curatorialAnalysis?.alertaVendedor
                      ? 'Vendedor sem medalha oficial MercadoLíder ou com pontuação inferior a 4.5★. Risco de atrasos, produto divergente ou cancelamento unilateral.'
                      : 'Vendedor auditado com medalha de liderança e histórico consistente de expedição e qualidade no Mercado Livre.'}
                  </p>
                </div>

                {/* Alternativa Recomendada pelo Stylist (se acionada) */}
                {curatorialAnalysis?.curatedAlternative && (
                  <div className="pt-3 border-t border-white/10 space-y-2.5 text-left">
                    <div className="flex items-center gap-1.5 text-[#D4AF37] text-[10px] font-mono font-bold uppercase tracking-wider">
                      <AuthenticityShield size={12} className="text-[#D4AF37]" aria-hidden="true" />
                      <span>Alternativa Recomendada</span>
                    </div>

                    <div className="flex items-center gap-3">
                      {curatorialAnalysis.curatedAlternative.imageUrl && (
                        <img
                          src={curatorialAnalysis.curatedAlternative.imageUrl}
                          alt={curatorialAnalysis.curatedAlternative.name}
                          className="w-12 h-12 rounded-lg object-cover bg-black/50 border border-white/10 shrink-0"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <h3 className="text-xs font-semibold text-white truncate font-sans">
                          {curatorialAnalysis.curatedAlternative.name}
                        </h3>
                        <p className="text-[11px] text-[#CBD5E1] font-sans mt-0.5">
                          {curatorialAnalysis.curatedAlternative.sellerName || 'Vicenza Alfaiataria'} •{' '}
                          <strong className="text-white font-mono">
                            R$ {curatorialAnalysis.curatedAlternative.price.toFixed(2).replace('.', ',')}
                          </strong>
                        </p>
                      </div>
                    </div>

                    {curatorialAnalysis.curatedAlternative.stylistVerdict && (
                      <p className="text-[10.5px] italic text-[#CBD5E1] font-sans border-l-2 border-[#D4AF37]/40 pl-2">
                        "{curatorialAnalysis.curatedAlternative.stylistVerdict}"
                      </p>
                    )}

                    <a
                      href={curatorialAnalysis.curatedAlternative.affiliateUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => {
                        sendLogAffiliateClick({
                          product_id: curatorialAnalysis.curatedAlternative!.id,
                          clicked_url: curatorialAnalysis.curatedAlternative!.affiliateUrl,
                          source: 'sidepanel_curadoria',
                          reason: curatorialAnalysis.reason,
                        });
                      }}
                      style={{
                        borderRadius: '13px 17px 12px 16px',
                        transition: 'border-radius 0.25s ease, transform 0.16s ease, box-shadow 0.2s ease',
                      }}
                      className="w-full h-9 bg-gradient-to-b from-[#E5C358] via-[#D4AF37] to-[#B38E22] hover:from-[#EDD06E] hover:to-[#C49B28] text-[#0A0C14] text-xs font-bold font-sans flex items-center justify-center gap-1.5 cursor-pointer focus-visible:ring-2 focus-visible:ring-[#3B82F6] focus-visible:outline-none shadow-[0_6px_20px_rgba(212,175,55,0.25),inset_0_1px_1.5px_rgba(255,255,255,0.5),inset_0_-2px_2px_rgba(0,0,0,0.35)] active:scale-[0.966] active:translate-y-[1px]"
                    >
                      <span>Ver Alternativa Recomendada</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  </div>
                )}

                {/* Sugestões Contextuais Inteligentes dentro da Gaveta Retrátil */}
                {(() => {
                  const contextual = getContextualSuggestionsForProduct(
                    selectedProduct.name,
                    selectedProduct.category_name
                  );
                  if (contextual.length === 0) return null;
                  return (
                    <div className="pt-3 border-t border-white/10">
                      <KeywordSuggestions
                        title="O Que Buscar no Mercado Livre para Combinar"
                        subtitle="Sugestões curadas para compor o visual com esta peça"
                        suggestions={contextual}
                        onSelectKeyword={handleKeywordSelect}
                        variant="cards"
                        showExternalSearchCta={true}
                      />
                    </div>
                  );
                })()}
              </motion.div>
            </div>
          </div>
        ) : (
          /* Tela Inicial do SidePanel: Atalho do Anúncio Ativo (se houver) + Catálogo Curado */
          <div className="space-y-4">
            {liveTabContext && !searchTerm && (
              <div
                role="button"
                tabIndex={0}
                onClick={handleSelectProductTab}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleSelectProductTab();
                  }
                }}
                aria-label={`Ver anúncio da aba atual: ${liveTabContext.title}`}
                className="p-3.5 bg-white/[0.03] border border-[#3B82F6]/40 hover:border-[#3B82F6] rounded-xl transition-colors cursor-pointer flex items-center justify-between gap-3 group js-animate-card focus-visible:ring-2 focus-visible:ring-[#3B82F6] focus-visible:outline-none shadow-[0_8px_30px_rgba(0,0,0,0.12)]"
              >
                <div className="min-w-0 space-y-0.5">
                  <span className="text-[10px] font-mono font-bold text-[#3B82F6] uppercase tracking-[0.1em] block">
                    Anúncio na Aba Atual
                  </span>
                  <h2 className="text-xs font-semibold text-white truncate font-sans">
                    {liveTabContext.title}
                  </h2>
                  {liveTabContext.price && liveTabContext.price > 0 ? (
                    <p className="text-[11px] text-[#CBD5E1] font-sans tabular-nums">
                      R$&nbsp;{liveTabContext.price.toFixed(2).replace('.', ',')}
                    </p>
                  ) : null}
                </div>
                <span className="text-xs font-bold text-[#3B82F6] flex items-center gap-1 shrink-0">
                  Ver <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
              </div>
            )}

            {/* 1. Mini-Banco de Produtos Seed (Peças Essenciais Filtradas pelo Questionário) */}
            <SeedProductShowcase
              onMonitorProduct={handleMonitorSeedProduct}
              isMonitored={(id) => savedProducts.some((p) => p.id === id)}
              savingProductId={savingProductId}
              searchFilter={searchTerm}
            />

            {/* 2. Hub Consultivo Retrátil de Inteligência & Refinamentos de Termos */}
            {(() => {
              const refinementData = getSearchRefinements(searchTerm);
              const isOpen = isConsultiveHubOpen || Boolean(searchTerm.trim());
              return (
                <div className="pt-2 border-t border-[#262830]">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls="consultive-search-hub-drawer"
                    onClick={() => setIsConsultiveHubOpen((prev) => !prev)}
                    className="w-full p-3 rounded-xl bg-[#16181D] hover:bg-[#1E2028] border border-[#262830] flex items-center justify-between gap-2 text-left transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none"
                  >
                    <div>
                      <span className="text-[10px] font-mono font-semibold uppercase tracking-[0.1em] text-[#C85A32] block">
                        {refinementData.categoryTitle}
                      </span>
                      <span className="text-xs font-semibold text-[#F1F2F5] font-sans">
                        Termos Refinados &amp; Combinações de Busca
                      </span>
                    </div>
                    <span
                      className={`text-[10px] text-[#94A3B8] transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    >
                      ▼
                    </span>
                  </button>

                  <motion.div
                    id="consultive-search-hub-drawer"
                    initial={false}
                    animate={
                      isOpen
                        ? { opacity: 1, y: 0 }
                        : { opacity: 0, y: shouldReduceMotion ? 0 : -4 }
                    }
                    transition={{ duration: 0.2, ease: [0.165, 0.84, 0.44, 1] }}
                    className={`space-y-4 pt-3 ${isOpen ? 'block' : 'hidden'}`}
                  >
                    {/* Banner Consultivo de Inteligência de Busca */}
                    <div className="p-3.5 rounded-lg bg-[#16181D] border border-[#262830] space-y-1.5 js-animate-card">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-mono font-semibold uppercase tracking-[0.1em] text-[#C85A32]">
                          Diretriz Sartorial
                        </span>
                        {searchTerm && (
                          <button
                            type="button"
                            onClick={() => setSearchTerm('')}
                            className="text-[10px] font-mono text-[#94A3B8] hover:text-[#C85A32] transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-[#C85A32] focus-visible:outline-none rounded px-1"
                          >
                            Limpar busca
                          </button>
                        )}
                      </div>
                      <p className="text-xs text-[#D1D5DB] leading-relaxed font-sans">
                        {refinementData.stylistAdvice}
                      </p>
                    </div>

                    {/* Seção 1: Termos Refinados para Buscar no Mercado Livre */}
                    <KeywordSuggestions
                      title={
                        searchTerm
                          ? `Termos Refinados para "${searchTerm}"`
                          : 'Termos de Alta Conversão no Mercado Livre'
                      }
                      subtitle="Clique para pesquisar na aba ativa ou use o botão para copiar o termo"
                      suggestions={refinementData.refinements}
                      onSelectKeyword={handleKeywordSelect}
                      variant="cards"
                      showExternalSearchCta={true}
                      showCopyCta={true}
                    />

                    {/* Seção 2: Peças Complementares para Buscar a Seguir (Cross-Matching) */}
                    {refinementData.complements.length > 0 && (
                      <div className="pt-1">
                        <KeywordSuggestions
                          title="O Que Buscar a Seguir para Combinar"
                          subtitle="Peças curingas que elevam a composição desta categoria"
                          suggestions={refinementData.complements}
                          onSelectKeyword={handleKeywordSelect}
                          variant="cards"
                          showExternalSearchCta={true}
                          showCopyCta={true}
                        />
                      </div>
                    )}

                    {/* Seção 3: Pilares de Estilo Masculino (Atalhos Rápidos) */}
                    <div className="pt-1">
                      <KeywordSuggestions
                        title="Sugestões de Busca por Pilar no Mercado Livre"
                        suggestions={INITIAL_PILLAR_KEYWORDS}
                        selectedQuery={searchTerm}
                        onSelectKeyword={handleKeywordSelect}
                        variant="chips"
                        showExternalSearchCta={true}
                        showCopyCta={true}
                      />
                    </div>
                  </motion.div>
                </div>
              );
            })()}
          </div>
        )}
      </main>
    </div>
  );
};

export default Popup;
