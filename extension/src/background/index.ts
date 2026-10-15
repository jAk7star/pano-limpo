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
  getProductBySlugOrName,
} from '../services/api.ts';

// Mapeamento de notificationId para URL de destino (Mercado Livre)
export const notificationUrlMap = new Map<string, string>();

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
  const priceFormatted = `R$ ${params.promoPrice.toFixed(2).replace('.', ',')}`;

  notificationUrlMap.set(notificationId, params.url);

  if (typeof chrome !== 'undefined' && chrome.notifications && chrome.notifications.create) {
    try {
      chrome.notifications.create(
        notificationId,
        {
          type: 'basic',
          iconUrl: 'assets/editorial_fashion_male.jpg',
          title: `🔥 Alerta de Preço: ${params.title}`,
          message: `Preço atingido: ${priceFormatted}${discountText}${couponText}! Clique para abrir o anúncio no Mercado Livre.`,
          priority: 2,
          requireInteraction: true,
        },
        (createdId) => {
          console.log('[Background] Notificação Chrome disparada com sucesso:', createdId || notificationId);
        }
      );
    } catch (notifErr) {
      console.warn('[Background] Falha ao invocar chrome.notifications.create:', notifErr);
    }
  }

  return notificationId;
}

// Listener para clique em notificações do Chrome — Redireciona diretamente para o anúncio no Mercado Livre
if (typeof chrome !== 'undefined' && chrome.notifications && chrome.notifications.onClicked) {
  chrome.notifications.onClicked.addListener((notificationId: string) => {
    const targetUrl = notificationUrlMap.get(notificationId) || 'https://www.mercadolivre.com.br';
    if (typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.create) {
      chrome.tabs.create({ url: targetUrl });
    }
  });
}

if (typeof chrome !== 'undefined' && chrome.runtime) {
  chrome.runtime.onInstalled.addListener(() => {
    console.log('[Elite Bot Background] Service Worker Instalado com Sucesso!');

    // Configura o Side Panel para abrir ao clicar na ação caso ativado
    if (chrome.sidePanel && chrome.sidePanel.setPanelBehavior) {
      chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch((err) => {
        console.warn('Erro ao definir comportamento do SidePanel:', err);
      });
    }
  });

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    const action = message.action || message.type;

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
      apiLogAffiliateClick(payload)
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
    if (action === 'OPEN_EXPANDED_VIEW') {
      const expandedUrl = chrome.runtime.getURL('index.html?mode=expanded');
      chrome.tabs.create({ url: expandedUrl });
      return;
    }

    if (action === 'OPEN_SIDE_PANEL' && sender.tab?.id) {
      if (chrome.sidePanel && chrome.sidePanel.open) {
        chrome.sidePanel.open({ tabId: sender.tab.id }).catch(() => {
          const popupUrl = chrome.runtime.getURL('index.html');
          chrome.tabs.create({ url: popupUrl });
        });
      } else {
        const popupUrl = chrome.runtime.getURL('index.html');
        chrome.tabs.create({ url: popupUrl });
      }
      return;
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
            chrome.action.setBadgeBackgroundColor({ color: '#10B981' });
          }
        }
      });
    }
  });
}
