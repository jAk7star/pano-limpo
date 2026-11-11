/**
 * Messaging Service — Typed contracts and client wrappers for Chrome Extension MV3
 *
 * Implements the 4 core contracts connecting Content Script, SidePanel/Popup,
 * and the MV3 Service Worker:
 * 1. CHECK_PRODUCT: Upserts discovered item, fetches lowest 90d price & style combos
 * 2. TRACK_ITEM: Registers lead WhatsApp and starts price drop monitoring
 * 3. GET_CHECKLIST: Retrieves essential wardrobe/pillar checklist items
 * 4. LOG_AFFILIATE_CLICK: Asynchronously logs monetization clicks for telemetry
 */

export type ExtensionAction =
  | 'CHECK_PRODUCT'
  | 'TRACK_ITEM'
  | 'GET_CHECKLIST'
  | 'LOG_AFFILIATE_CLICK'
  | 'SYNC_CURATED_CATALOG'
  | 'OPEN_EXPANDED_VIEW'
  | 'OPEN_SIDE_PANEL'
  | 'PRODUCT_DETECTED'
  | 'SYNC_ACTIVE_TAB_DOM'
  | 'DISPATCH_CHROME_NOTIFICATION'
  | 'START_AUTO_COUPON_TEST'
  | 'GET_AVAILABLE_COUPONS';

// ============================================================================
// Contract 1: CHECK_PRODUCT
// ============================================================================

export interface CheckProductPayload {
  p_marketplace?: string;
  marketplace?: string;
  p_external_id?: string;
  external_id?: string;
  p_title?: string;
  title?: string;
  p_detected_price?: number;
  detected_price?: number;
  p_clean_url?: string;
  clean_url?: string;
  coupon?: string;
}

export interface DiscoveredProductData {
  id: string;
  marketplace?: string;
  external_id?: string;
  title: string;
  name?: string;
  slug?: string;
  pillar?: string;
  current_price: number;
  lowest_price_90d: number;
  clean_url?: string;
  affiliate_url?: string;
  blog_article_url?: string;
  is_essential_checklist?: boolean;
  image_url?: string;
  coupon?: string;
}

export interface StyleCombinationItem {
  stylist_tip: string;
  complement: {
    id: string;
    title: string;
    name?: string;
    current_price: number;
    lowest_price_90d: number;
    affiliate_url: string;
    image_url?: string;
    clean_url?: string;
    blog_article_url?: string;
    pillar?: string;
  };
}

export interface CheckProductResponse {
  found: boolean;
  product: DiscoveredProductData;
  combinations: StyleCombinationItem[];
  style_combinations?: StyleCombinationItem[];
  error?: string;
}

// ============================================================================
// Contract 2: TRACK_ITEM
// ============================================================================

export interface TrackItemPayload {
  p_product_id?: string;
  product_id?: string;
  p_target_price?: number;
  target_price?: number;
  p_whatsapp?: string;
  whatsapp?: string;
  p_email?: string | null;
  email?: string | null;
  coupon?: string;
  product_name?: string;
  current_price?: number;
  category_name?: string;
  store_name?: string;
  affiliate_url?: string;
  lowest_price_90d?: number;
}

export interface TrackItemResponse {
  success: boolean;
  lead_id?: string;
  tracked_item_id?: string;
  event_id?: string;
  error?: string;
}

// ============================================================================
// Contract 3: GET_CHECKLIST
// ============================================================================

export interface GetChecklistPayload {
  pillar?: string;
}

export interface ChecklistProductItem {
  id: string;
  title: string;
  name?: string;
  pillar: string;
  current_price: number;
  lowest_price_90d?: number;
  affiliate_url?: string;
  blog_article_url?: string;
  image_url?: string;
  is_essential_checklist?: boolean;
}

export interface GetChecklistResponse {
  success?: boolean;
  items: ChecklistProductItem[];
  error?: string;
}

// ============================================================================
// Contract 4: LOG_AFFILIATE_CLICK
// ============================================================================

export interface LogAffiliateClickPayload {
  product_id: string;
  lead_id?: string | null;
  clicked_url?: string;
  source?: string;
  reason?: string;
  offer_id?: string | null;
}

export interface LogAffiliateClickResponse {
  success: boolean;
  error?: string;
}

// ============================================================================
// Generic Extension Message Envelope
// ============================================================================

export interface ExtensionMessage<T = any> {
  action?: ExtensionAction;
  type?: ExtensionAction;
  payload?: T;
}

// ============================================================================
// Client Helper Functions (Promises)
// ============================================================================

/**
 * Sends CHECK_PRODUCT message to the MV3 service worker
 */
export async function sendCheckProduct(
  payload: CheckProductPayload
): Promise<CheckProductResponse> {
  if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
    try {
      const response = await chrome.runtime.sendMessage({
        action: 'CHECK_PRODUCT',
        payload,
      });
      return response as CheckProductResponse;
    } catch (err: any) {
      console.warn('[Messaging] sendCheckProduct runtime error:', err);
      return {
        found: false,
        product: {
          id: 'offline-fallback',
          title: payload.title || payload.p_title || 'Produto Detectado',
          current_price: payload.detected_price || payload.p_detected_price || 0,
          lowest_price_90d: payload.detected_price || payload.p_detected_price || 0,
        },
        combinations: [],
        style_combinations: [],
        error: err?.message || String(err),
      };
    }
  }
  return {
    found: false,
    product: {
      id: 'no-runtime',
      title: payload.title || payload.p_title || 'Produto Detectado',
      current_price: payload.detected_price || payload.p_detected_price || 0,
      lowest_price_90d: payload.detected_price || payload.p_detected_price || 0,
    },
    combinations: [],
    style_combinations: [],
  };
}

/**
 * Sends TRACK_ITEM message to the MV3 service worker
 */
export async function sendTrackItem(
  payload: TrackItemPayload
): Promise<TrackItemResponse> {
  if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
    try {
      const response = await chrome.runtime.sendMessage({
        action: 'TRACK_ITEM',
        payload,
      });
      return response as TrackItemResponse;
    } catch (err: any) {
      console.warn('[Messaging] sendTrackItem runtime error:', err);
      return { success: false, error: err?.message || String(err) };
    }
  }
  return { success: false, error: 'Chrome runtime not available' };
}

/**
 * Sends GET_CHECKLIST message to the MV3 service worker
 */
export async function sendGetChecklist(
  payload?: GetChecklistPayload
): Promise<GetChecklistResponse> {
  if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
    try {
      const response = await chrome.runtime.sendMessage({
        action: 'GET_CHECKLIST',
        payload: payload || {},
      });
      return response as GetChecklistResponse;
    } catch (err: any) {
      console.warn('[Messaging] sendGetChecklist runtime error:', err);
      return { success: false, items: [], error: err?.message || String(err) };
    }
  }
  return { success: false, items: [] };
}

/**
 * Sends LOG_AFFILIATE_CLICK message to the MV3 service worker
 */
export async function sendLogAffiliateClick(
  payload: LogAffiliateClickPayload
): Promise<LogAffiliateClickResponse> {
  if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
    try {
      const response = await chrome.runtime.sendMessage({
        action: 'LOG_AFFILIATE_CLICK',
        payload,
      });
      return response as LogAffiliateClickResponse;
    } catch (err: any) {
      console.warn('[Messaging] sendLogAffiliateClick runtime error:', err);
      return { success: false, error: err?.message || String(err) };
    }
  }
  return { success: false, error: 'Chrome runtime not available' };
}

// ============================================================================
// Chrome Native Notification
// ============================================================================

export interface DispatchNotificationPayload {
  title: string;
  promoPrice: number;
  discountPercent?: number;
  url: string;
  coupon?: string;
}

export interface DispatchNotificationResponse {
  success: boolean;
  notificationId?: string;
  error?: string;
}

export async function sendDispatchNotification(
  payload: DispatchNotificationPayload
): Promise<DispatchNotificationResponse> {
  if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
    try {
      const response = await chrome.runtime.sendMessage({
        action: 'DISPATCH_CHROME_NOTIFICATION',
        payload,
      });
      return response as DispatchNotificationResponse;
    } catch (err: any) {
      console.warn('[Messaging] sendDispatchNotification runtime error:', err);
      return { success: false, error: err?.message || String(err) };
    }
  }
  return { success: true };
}

// ============================================================================
// Contract: AUTO_COUPON_TEST
// ============================================================================

export interface AutoCouponTestResponse {
  success: boolean;
  savedAmount?: number;
  bestCoupon?: string;
  testedCount?: number;
  message?: string;
}

export async function sendStartAutoCouponTest(tabId?: number): Promise<AutoCouponTestResponse> {
  if (typeof chrome !== 'undefined' && chrome.tabs && tabId) {
    try {
      const response = await chrome.tabs.sendMessage(tabId, {
        action: 'START_AUTO_COUPON_TEST',
      });
      return response as AutoCouponTestResponse;
    } catch (err: any) {
      return { success: false, message: err?.message || 'Aba não respondeu ao teste de cupons' };
    }
  }
  return { success: false, message: 'Contexto de abas indisponível' };
}

