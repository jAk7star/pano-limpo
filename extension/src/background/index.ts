/**
 * Background Service Worker — Gerenciador de eventos, Side Panel, Badge e RPCs MV3
 *
 * Implemeta os contratos de mensageria:
 * 1. CHECK_PRODUCT: upsert_discovered_product via Supabase RPC
 * 2. TRACK_ITEM: register_lead_and_alert via Supabase RPC
 * 3. GET_CHECKLIST: consulta itens de checklist essencial
 * 4. LOG_AFFILIATE_CLICK: registra cliques em links de afiliados
 * 5. DISPATCH_CHROME_NOTIFICATION: dispara notificação nativa do Chrome com link direto
 */

import {
  apiUpsertDiscoveredProduct,
  apiRegisterLeadAndAlert,
  apiGetChecklist,
  apiLogAffiliateClick,
  syncCuratedCatalogWithSupabase,
  getProductBySlugOrName,
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
} from '../services/api.ts';
import { getCuratedCatalogCache } from '../services/storage.ts';
import { flushEvents, FLUSH_EVENTS_ALARM } from '../services/tracking.ts';

// Trava em memória contra flush concorrente (alarm + mensagem). Estado persistente fica no storage.
let flushInFlight: Promise<number> | null = null;
function flushFunnelEvents(): Promise<number> {
  if (!flushInFlight) {
    flushInFlight = flushEvents(SUPABASE_URL, SUPABASE_ANON_KEY)
      .catch((err) => {
        console.warn('[Background] flushEvents error:', err);
        return 0;
      })
      .finally(() => {
        flushInFlight = null;
      });
  }
  return flushInFlight;
}

// Mapeamento de notificationId para URL de destino (Mercado Livre)
export const notificationUrlMap = new Map<string, string>();

const DEFAULT_FALLBACK_URL = 'https://www.mercadolivre.com.br';

/**
 * Garante que apenas URLs HTTPS válidas sejam abertas por notificações ou redirecionamentos.
 */
export function sanitizeHttpsUrl(
  rawUrl?: string | null,
  fallback: string = DEFAULT_FALLBACK_URL
): string {
  if (!rawUrl || typeof rawUrl !== 'string') return fallback;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    // URL inválida — retorna fallback seguro
  }
  return fallback;
}

// Garante que o clique no ícone da extensão abra o Side Panel lateral no Chrome MV3
if (typeof chrome !== 'undefined' && chrome.sidePanel && chrome.sidePanel.setPanelBehavior) {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});
}

/**
 * Dispara uma notificação nativa no navegador via Chrome Notifications API
 */
export function dispatchChromeNotification(params: {
  id?: string;
  title: string;
  promoPrice: number;
  discountPercent?: number;
  url: string;
  coupon?: string;
}): string {
  const notificationId = params.id || `mlb-alert-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const discountText =
    params.discountPercent && params.discountPercent > 0
      ? ` (-${params.discountPercent}% OFF)`
      : '';
  const couponText = params.coupon ? ` • Cupom: ${params.coupon}` : '';
  const promoNum = Number(params.promoPrice || 0);
  const priceFormatted = `R$ ${promoNum.toFixed(2).replace('.', ',')}`;
  const finalTargetUrl = sanitizeHttpsUrl(params.url);

  notificationUrlMap.set(notificationId, finalTargetUrl);

  // Persiste no storage.local para sobreviver ao ciclo de vida efêmero do Service Worker MV3
  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    chrome.storage.local.set({ [`notif_url_${notificationId}`]: finalTargetUrl }).catch(() => {});
  }

  if (typeof chrome !== 'undefined' && chrome.notifications && chrome.notifications.create) {
    try {
      const iconUrl =
        typeof chrome.runtime !== 'undefined' && chrome.runtime.getURL
          ? chrome.runtime.getURL('assets/editorial_fashion_male.jpg')
          : 'assets/editorial_fashion_male.jpg';

      chrome.notifications.create(
        notificationId,
        {
          type: 'basic',
          iconUrl,
          title: `Alerta de Preço: ${params.title}`,
          message: `Preço atingido: ${priceFormatted}${discountText}${couponText}! Clique para abrir o anúncio no Mercado Livre.`,
          priority: 2,
          requireInteraction: true,
        },
        (createdId) => {
          if (chrome.runtime?.lastError) {
            console.warn('[Background] chrome.notifications.create erro:', chrome.runtime.lastError.message);
          } else {
            console.log('[Background] Notificação Chrome disparada com sucesso:', createdId || notificationId);
          }
        }
      );
    } catch (notifErr) {
      console.warn('[Background] Falha ao invocar chrome.notifications.create:', notifErr);
    }
  }

  return notificationId;
}

/**
 * Manipulador de clique em notificações do Chrome — Redireciona diretamente para o anúncio no Mercado Livre
 */
export async function handleNotificationClick(notificationId: string): Promise<string> {
  let targetUrl = notificationUrlMap.get(notificationId);

  // Se o Service Worker foi reiniciado e a memória zerou, recupera do storage.local
  if (!targetUrl && typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    try {
      const stored = await chrome.storage.local.get(`notif_url_${notificationId}`);
      targetUrl = stored[`notif_url_${notificationId}`];
    } catch {
      // ignora erro de storage
    }
  }

  // Limpa a chave do storage e do mapa de memória para evitar retenção desnecessária
  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    chrome.storage.local.remove(`notif_url_${notificationId}`).catch(() => {});
  }
  notificationUrlMap.delete(notificationId);

  const finalUrl = sanitizeHttpsUrl(targetUrl);
  if (typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.create) {
    chrome.tabs.create({ url: finalUrl });
  }
  return finalUrl;
}

/**
 * Manipulador de fechamento de notificação — Limpa chave persistida do storage.local
 */
export async function handleNotificationClosed(notificationId: string): Promise<void> {
  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    chrome.storage.local.remove(`notif_url_${notificationId}`).catch(() => {});
  }
  notificationUrlMap.delete(notificationId);
}

// Listener para clique em notificações do Chrome
if (typeof chrome !== 'undefined' && chrome.notifications && chrome.notifications.onClicked) {
  chrome.notifications.onClicked.addListener(handleNotificationClick);
}

// Listener para fechamento de notificação
if (typeof chrome !== 'undefined' && chrome.notifications && chrome.notifications.onClosed) {
  chrome.notifications.onClosed.addListener(handleNotificationClosed);
}

// ----------------------------------------------------------------------------
// Alarme e Sincronização Periódica de Catálogo Curado (6 horas)
// ----------------------------------------------------------------------------
export const SYNC_CATALOG_ALARM = 'sync_curated_catalog_6h';

if (typeof chrome !== 'undefined' && chrome.alarms) {
  chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === SYNC_CATALOG_ALARM) {
      syncCuratedCatalogWithSupabase().catch((err) => {
        console.warn('[Background] sync_curated_catalog_6h alarm error:', err);
      });
    } else if (alarm.name === FLUSH_EVENTS_ALARM) {
      void flushFunnelEvents();
    }
  });
  // Garante o alarm de flush mesmo após update/restart do Service Worker
  chrome.alarms.get?.(FLUSH_EVENTS_ALARM, (existing) => {
    if (!existing) chrome.alarms.create(FLUSH_EVENTS_ALARM, { periodInMinutes: 1 });
  });
}

if (typeof chrome !== 'undefined' && chrome.runtime) {
  chrome.runtime.onInstalled.addListener(() => {
    console.log('[Elite Bot Background] Service Worker Instalado com Sucesso!');

    if (typeof chrome !== 'undefined' && chrome.alarms && chrome.alarms.create) {
      chrome.alarms.create(SYNC_CATALOG_ALARM, { periodInMinutes: 360 });
    }

    syncCuratedCatalogWithSupabase().catch((err) => {
      console.warn('[Background] syncCuratedCatalogWithSupabase initial onInstalled error:', err);
    });
  });

  if (chrome.runtime.onStartup) {
    chrome.runtime.onStartup.addListener(async () => {
      try {
        const cache = await getCuratedCatalogCache();
        const isStale = !cache || !cache.lastSyncedAt || (Date.now() - cache.lastSyncedAt > 21_600_000);
        if (isStale) {
          await syncCuratedCatalogWithSupabase();
        }
      } catch (err) {
        console.warn('[Background] onStartup syncCuratedCatalogWithSupabase error:', err);
      }
    });
  }

  // Ao clicar no ícone da extensão, abre prioritariamente o Side Panel lateral (aba lateral)
  // Sem abrir abas duplicadas ou janelas soltas na página principal
  if (typeof chrome !== 'undefined' && chrome.action && chrome.action.onClicked) {
    chrome.action.onClicked.addListener((tab) => {
      if (chrome.sidePanel && chrome.sidePanel.open && tab?.id) {
        chrome.sidePanel.open({ tabId: tab.id }).catch(() => {
          const fullUrl = chrome.runtime.getURL('index.html');
          chrome.tabs.create({ url: fullUrl });
        });
      } else if (!chrome.sidePanel) {
        const fullUrl = chrome.runtime.getURL('index.html');
        chrome.tabs.create({ url: fullUrl });
      }
    });
  }

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    // Segurança MV3: aceita apenas mensagens originadas da própria extensão
    if (chrome.runtime?.id && sender?.id !== chrome.runtime.id) {
      return;
    }

    if (!message || typeof message !== 'object') {
      return;
    }

    const action = message.action || message.type;

    if (action === 'FLUSH_EVENTS') {
      flushFunnelEvents().then((sent) => sendResponse({ success: true, sent }));
      return true;
    }

    // ------------------------------------------------------------------------
    // Contrato 1: CHECK_PRODUCT
    // ------------------------------------------------------------------------
    if (action === 'CHECK_PRODUCT') {
      const payload = message.payload || {};
      apiUpsertDiscoveredProduct(payload)
        .then((result) => {
          // Persiste contexto do produto ativo no storage local
          if (chrome.storage && chrome.storage.local && result.product) {
            chrome.storage.local.set({ activeDiscoveredProduct: result.product });
          }
          sendResponse(result);
        })
        .catch((err) => {
          console.error('[Background] CHECK_PRODUCT erro:', err);
          sendResponse({
            found: false,
            error: err.message || String(err),
            product: null,
            combinations: [],
            style_combinations: [],
          });
        });
      return true; // Mantém o canal aberto para resposta assíncrona
    }

    // ------------------------------------------------------------------------
    // Contrato 2: TRACK_ITEM
    // ------------------------------------------------------------------------
    if (action === 'TRACK_ITEM') {
      const payload = message.payload || {};
      apiRegisterLeadAndAlert(payload)
        .then((result) => {
          sendResponse(result);
        })
        .catch((err) => {
          console.error('[Background] TRACK_ITEM erro:', err);
          sendResponse({
            success: false,
            error: err.message || String(err),
          });
        });
      return true; // Mantém o canal aberto para resposta assíncrona
    }

    // ------------------------------------------------------------------------
    // Contrato 3: GET_CHECKLIST
    // ------------------------------------------------------------------------
    if (action === 'GET_CHECKLIST') {
      const payload = message.payload || {};
      apiGetChecklist(payload)
        .then((result) => {
          sendResponse(result);
        })
        .catch((err) => {
          console.error('[Background] GET_CHECKLIST erro:', err);
          sendResponse({
            success: false,
            items: [],
            error: err.message || String(err),
          });
        });
      return true; // Mantém o canal aberto para resposta assíncrona
    }

    // ------------------------------------------------------------------------
    // Contrato 4: LOG_AFFILIATE_CLICK
    // ------------------------------------------------------------------------
    if (action === 'LOG_AFFILIATE_CLICK') {
      const payload = message.payload || {};
      apiLogAffiliateClick({
        product_id: payload.product_id,
        lead_id: payload.lead_id || null,
        clicked_url: payload.clicked_url || null,
        source: payload.source || 'extension',
        reason: payload.reason || null,
        offer_id: payload.offer_id || null,
      })
        .then((result) => {
          sendResponse(result);
        })
        .catch((err) => {
          console.error('[Background] LOG_AFFILIATE_CLICK erro:', err);
          sendResponse({
            success: false,
            error: err.message || String(err),
          });
        });
      return true; // Mantém o canal aberto para resposta assíncrona
    }

    // ------------------------------------------------------------------------
    // Contrato SWR: SYNC_CURATED_CATALOG
    // ------------------------------------------------------------------------
    if (action === 'SYNC_CURATED_CATALOG') {
      syncCuratedCatalogWithSupabase()
        .then((items) => sendResponse({ success: true, items }))
        .catch((err) =>
          sendResponse({
            success: false,
            error: err?.message || String(err),
            items: null,
          })
        );
      return true; // Mantém o canal aberto para resposta assíncrona
    }

    // ------------------------------------------------------------------------
    // Contrato 5: DISPATCH_CHROME_NOTIFICATION (Entrega Híbrida)
    // ------------------------------------------------------------------------
    if (action === 'DISPATCH_CHROME_NOTIFICATION') {
      const payload = message.payload || {};
      const notifId = dispatchChromeNotification({
        title: payload.title || 'Mercado Livre',
        promoPrice: Number(payload.promoPrice || 0),
        discountPercent: payload.discountPercent,
        url: payload.url || 'https://www.mercadolivre.com.br',
        coupon: payload.coupon,
      });
      sendResponse({ success: true, notificationId: notifId });
      return true;
    }

    // ------------------------------------------------------------------------
    // Ações de UI e Navegação da Extensão
    // ------------------------------------------------------------------------
    if (action === 'OPEN_FULL_DASHBOARD' || action === 'OPEN_EXPANDED_VIEW') {
      const fullUrl = chrome.runtime.getURL('index.html?mode=expanded');
      chrome.tabs.create({ url: fullUrl });
      sendResponse({ success: true });
      return true;
    }

    if (action === 'OPEN_SIDE_PANEL') {
      const tabId = sender.tab?.id;
      if (message.payload?.section) {
        chrome.storage.local.set({ targetSidePanelSection: message.payload.section }).catch(() => {});
      }
      if (tabId && chrome.sidePanel && chrome.sidePanel.open) {
        chrome.sidePanel.open({ tabId }).catch(() => {
          const popupUrl = chrome.runtime.getURL('index.html');
          chrome.tabs.create({ url: popupUrl });
        });
      } else {
        const popupUrl = chrome.runtime.getURL('index.html');
        chrome.tabs.create({ url: popupUrl });
      }
      sendResponse?.({ success: true });
      return true;
    }

    if (action === 'PRODUCT_DETECTED' && message.payload) {
      const { title } = message.payload;

      // Consulta a API para verificar se existe um desconto maior no Elite Bot
      getProductBySlugOrName(title).then((product) => {
        if (product && product.offers.length > 0) {
          const bestPrice = product.offers[0].current_price;
          const currentPrice = message.payload.price || bestPrice;

          if (bestPrice < currentPrice) {
            const savingsPercent = Math.round(((currentPrice - bestPrice) / currentPrice) * 100);
            chrome.action.setBadgeText({ text: `-${savingsPercent}%` });
            chrome.action.setBadgeBackgroundColor({ color: '#C85A32' }); // Terracota Aramis
          } else {
            chrome.action.setBadgeText({ text: 'TOP' });
            chrome.action.setBadgeBackgroundColor({ color: '#1E2028' }); // Carvão Sartorial Matte
          }
        }
      });
    }
  });
}
