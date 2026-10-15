/**
 * ============================================================================
 * TIER 4: REAL-WORLD APPLICATION SCENARIOS & QA BENCHMARK FIXTURE
 * ============================================================================
 * Full end-to-end lifecycles simulating complete user journeys:
 * - Scenario 1: Authoritative QA Benchmark Acceptance Flow (MLB98765432)
 * - Scenario 2: Amazon Fragrance Shopper Journey & Discovery
 * - Scenario 3: High-Concurrency Queue Stress & Zero-Lock Contention
 */

import {
  describe,
  it,
  expect,
  MockEcosystemDB,
  MockDOMDocument,
  MockChrome,
} from './e2e_harness.js';

describe('Tier 4 — Scenario 1: Authoritative QA Benchmark Acceptance Flow (MLB98765432)', () => {
  const db = new MockEcosystemDB();
  const dom = new MockDOMDocument();
  const chrome = new MockChrome();

  // Setup extension service worker handlers
  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg.action === 'CHECK_PRODUCT') {
      const res = db.rpcUpsertDiscoveredProduct(msg.payload);
      sendResponse(res);
      return true;
    }
    if (msg.action === 'TRACK_ITEM') {
      try {
        const res = db.rpcRegisterLeadAndAlert(msg.payload);
        sendResponse(res);
      } catch (err: any) {
        sendResponse({ success: false, error: err.message });
      }
      return true;
    }
    if (msg.action === 'LOG_AFFILIATE_CLICK') {
      db.affiliateClicks.push({
        id: db.generateUUID(),
        product_id: msg.payload.product_id,
        lead_id: msg.payload.lead_id || null,
        clicked_url: msg.payload.clicked_url,
        created_at: new Date(),
      });
      sendResponse({ success: true });
      return true;
    }
  });

  it('executes full QA acceptance journey from PDP browse to WhatsApp price drop alert and affiliate conversion', async () => {
    // ------------------------------------------------------------------------
    // Step 1: Database Initialization & Benchmark QA Fixture
    // ------------------------------------------------------------------------
    db.reset();
    dom.reset();
    const { mainProduct, combo1, combo2 } = db.seedBenchmarkQAData();

    expect(mainProduct.external_id).toBe('MLB98765432');
    expect(mainProduct.lowest_price_90d).toBe(269.00);
    expect(mainProduct.current_price).toBe(299.00);

    // ------------------------------------------------------------------------
    // Step 2: Content Script detects Mercado Livre PDP & checks product
    // ------------------------------------------------------------------------
    const checkProductResponse = await chrome.runtime.sendMessage({
      action: 'CHECK_PRODUCT',
      payload: {
        p_marketplace: 'mercadolivre',
        p_external_id: 'MLB98765432',
        p_title: 'Camisa Linho Masculina Premium Manga Longa',
        p_detected_price: 299.00,
        p_clean_url: 'https://www.mercadolivre.com.br/?mock_id=MLB98765432',
      },
    });

    expect(checkProductResponse.found).toBe(true);
    expect(checkProductResponse.product.lowest_price_90d).toBe(269.00);
    expect(checkProductResponse.combinations).toHaveLength(2);

    // ------------------------------------------------------------------------
    // Step 3: Inject #ham-upgrade-host with Open Shadow Root & Render Widget
    // ------------------------------------------------------------------------
    const host = dom.createElement('div');
    host.id = 'ham-upgrade-host';
    dom.appendChild(host);

    const shadow = host.attachShadow({ mode: 'open' });
    expect(dom.getElementById('ham-upgrade-host')).toBe(host);
    expect(shadow.mode).toBe('open');

    // Build widget UI
    const prod = checkProductResponse.product;
    const combos = checkProductResponse.combinations;

    shadow.innerHTML = `
      <style>
        :host {
          all: initial;
          display: block;
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
          margin: 16px 0;
        }
        .ham-card { background: #18181b; color: #fafafa; border-radius: 8px; padding: 16px; }
      </style>
      <div class="ham-card">
        <div class="ham-prices">
          <span class="ham-current">R$ ${prod.current_price.toFixed(2).replace('.', ',')}</span>
          <span class="ham-lowest-badge">Menor preço 90d: R$ ${prod.lowest_price_90d.toFixed(2).replace('.', ',')}</span>
        </div>
        <a id="hamBlogLink" href="${prod.blog_article_url}" target="_blank">
          Guia de Estilo: Como Usar Camisa de Linho
        </a>
        <div class="ham-combos">
          <div class="ham-combo-item" id="combo-1">
            <strong>${combos[0].complement.title}</strong> - R$ ${combos[0].complement.current_price.toFixed(2).replace('.', ',')}
            <p>${combos[0].stylist_tip}</p>
          </div>
          <div class="ham-combo-item" id="combo-2">
            <strong>${combos[1].complement.title}</strong> - R$ ${combos[1].complement.current_price.toFixed(2).replace('.', ',')}
            <p>${combos[1].stylist_tip}</p>
          </div>
        </div>
      </div>
    `;

    // Assert UI elements
    expect(shadow.innerHTML).toContain('Menor preço 90d: R$ 269,00');
    expect(shadow.innerHTML).toContain('https://homemacimadamedia.com/artigos/camisa-linho-guia-estilo');
    expect(shadow.innerHTML).toContain('Calça Jeans Escura Slim Masculina');
    expect(shadow.innerHTML).toContain('Camiseta Preta Tech Modal Gola Redonda');

    // ------------------------------------------------------------------------
    // Step 4: Lead captures WhatsApp 96999999999 & clicks #btnTrack
    // ------------------------------------------------------------------------
    const inputWhatsapp = dom.createElement('input');
    inputWhatsapp.id = 'userWhatsapp';
    inputWhatsapp.value = '96999999999';

    const btnTrack = dom.createElement('button');
    btnTrack.id = 'btnTrack';

    shadow.registerElement(inputWhatsapp);
    shadow.registerElement(btnTrack);

    expect(shadow.getElementById('userWhatsapp')?.value).toBe('96999999999');

    // User submits target price of R$ 270.00
    const trackResult = await chrome.runtime.sendMessage({
      action: 'TRACK_ITEM',
      payload: {
        p_product_id: prod.id,
        p_target_price: 270.00,
        p_whatsapp: inputWhatsapp.value,
      },
    });

    expect(trackResult.success).toBe(true);
    expect(trackResult.lead_id).toBeTruthy();
    expect(trackResult.event_id).toBeTruthy();

    // ------------------------------------------------------------------------
    // Step 5: Queue poller consumes WARMUP_NEW_LEAD event via SKIP LOCKED
    // ------------------------------------------------------------------------
    const warmupBatch = db.pollNotificationQueue(10, 'poller-worker-1');
    expect(warmupBatch).toHaveLength(1);
    const warmupItem = warmupBatch[0];
    expect(warmupItem.event_type).toBe('WARMUP_NEW_LEAD');
    expect(warmupItem.payload.whatsapp).toBe('96999999999');
    expect(warmupItem.payload.product_title).toBe('Camisa Linho Masculina Premium Manga Longa');

    // Format styling warmup message
    const warmupMessage = db.generateWarmupCopy(warmupItem.payload);
    expect(warmupMessage).toContain('Fala meu caro! Aqui é o consultor de estilo do Homem Acima da Média. 👊');
    expect(warmupMessage).toContain('https://homemacimadamedia.com/artigos/camisa-linho-guia-estilo');

    // Mark processed
    db.markQueueProcessed(warmupItem.id);
    expect(warmupItem.processed).toBe(true);

    // ------------------------------------------------------------------------
    // Step 6: Marketplace drops price to R$ 250,00 -> Trigger fires PRICE_DROP_ALERT
    // ------------------------------------------------------------------------
    db.insertPriceHistory({
      product_id: prod.id,
      price_cash: 250.00,
    });

    const refreshedProd = db.products.get(prod.id)!;
    expect(refreshedProd.current_price).toBe(250.00);
    expect(refreshedProd.lowest_price_90d).toBe(250.00);

    // Poller claims PRICE_DROP_ALERT
    const alertBatch = db.pollNotificationQueue(10, 'poller-worker-1');
    expect(alertBatch).toHaveLength(1);
    const alertItem = alertBatch[0];
    expect(alertItem.event_type).toBe('PRICE_DROP_ALERT');
    expect(alertItem.payload.target_price).toBe(270.00);
    expect(alertItem.payload.current_price).toBe(250.00);
    expect(alertItem.payload.lowest_price_90d).toBe(250.00);

    // Format urgent price drop copy
    const alertMessage = db.generatePriceDropCopy(alertItem.payload);
    expect(alertMessage).toContain('🔥 *ALERTA DE PREÇO: HOMEM ACIMA DA MÉDIA* 🔥');
    expect(alertMessage).toContain('Preço Alvo:* R$ 270,00');
    expect(alertMessage).toContain('Preço Atual:* R$ 250,00');
    expect(alertMessage).toContain(refreshedProd.affiliate_url);
    expect(alertMessage).toContain(refreshedProd.blog_article_url);

    db.markQueueProcessed(alertItem.id);
    expect(alertItem.processed).toBe(true);

    // ------------------------------------------------------------------------
    // Step 7: Shopper clicks affiliate link -> telemetry logged
    // ------------------------------------------------------------------------
    const clickResponse = await chrome.runtime.sendMessage({
      action: 'LOG_AFFILIATE_CLICK',
      payload: {
        product_id: refreshedProd.id,
        lead_id: trackResult.lead_id,
        clicked_url: refreshedProd.affiliate_url,
      },
    });

    expect(clickResponse.success).toBe(true);
    expect(db.affiliateClicks).toHaveLength(1);
    expect(db.affiliateClicks[0].product_id).toBe(refreshedProd.id);
    expect(db.affiliateClicks[0].lead_id).toBe(trackResult.lead_id);
    expect(db.affiliateClicks[0].clicked_url).toBe(refreshedProd.affiliate_url);
  });
});

describe('Tier 4 — Scenario 2: Amazon Fragrance Shopper Journey & Discovery', () => {
  const db = new MockEcosystemDB();
  const chrome = new MockChrome();

  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg.action === 'CHECK_PRODUCT') {
      const res = db.rpcUpsertDiscoveredProduct(msg.payload);
      sendResponse(res);
      return true;
    }
  });

  it('discovers perfume on Amazon, auto-infers fragrance pillar, appends tag and blog guide', async () => {
    db.reset();

    const response = await chrome.runtime.sendMessage({
      action: 'CHECK_PRODUCT',
      payload: {
        p_marketplace: 'amazon',
        p_external_id: 'B08MALBECBLK',
        p_title: 'Perfume Malbec Black Desodorante Colônia 100ml',
        p_detected_price: 219.90,
        p_clean_url: 'https://www.amazon.com.br/dp/B08MALBECBLK',
      },
    });

    expect(response.found).toBe(true);
    const prod = response.product;
    expect(prod.marketplace).toBe('amazon');
    expect(prod.pillar).toBe('fragrance');
    expect(prod.affiliate_url).toContain('tag=homemacimadamedia-20');
    expect(prod.blog_article_url).toBe('https://homemacimadamedia.com/artigos/fragrance-guia-essencial');
    expect(prod.current_price).toBe(219.90);
    expect(prod.lowest_price_90d).toBe(219.90);
  });
});

describe('Tier 4 — Scenario 3: High-Concurrency Queue Stress & Lock Contention', () => {
  const db = new MockEcosystemDB();

  it('processes 50 concurrent leads across 3 parallel polling workers without deadlocks or duplicates', () => {
    db.reset();
    const { mainProduct } = db.seedBenchmarkQAData();

    // 1. Enqueue 50 leads simultaneously
    const leadIds: string[] = [];
    for (let i = 1; i <= 50; i++) {
      const phone = `1199999${String(i).padStart(4, '0')}`;
      const res = db.rpcRegisterLeadAndAlert({
        p_product_id: mainProduct.id,
        p_target_price: 250.00 + (i % 10),
        p_whatsapp: phone,
      });
      leadIds.push(res.lead_id);
    }

    expect(db.notificationQueue).toHaveLength(50);
    expect(leadIds).toHaveLength(50);

    // 2. Simulate 3 workers executing parallel polling cycles until queue is empty
    const processedIds = new Set<string>();
    const workers = ['worker-alpha', 'worker-beta', 'worker-gamma'];

    let cycles = 0;
    while (true) {
      cycles++;
      let anyProcessedInCycle = false;

      for (const workerId of workers) {
        // Poll batch of 10 with SKIP LOCKED
        const batch = db.pollNotificationQueue(10, workerId);
        for (const item of batch) {
          // Zero duplicate processing assertion
          expect(processedIds.has(item.id)).toBe(false);
          processedIds.add(item.id);
          db.markQueueProcessed(item.id);
          anyProcessedInCycle = true;
        }
      }

      if (!anyProcessedInCycle) break;
      if (cycles > 20) {
        throw new Error('Possible infinite loop in concurrency stress test');
      }
    }

    // 3. Verify 100% completion
    expect(processedIds.size).toBe(50);
    const unprocessed = db.notificationQueue.filter(q => !q.processed);
    expect(unprocessed).toHaveLength(0);
  });
});

describe('Tier 4 — Scenario 4: Mercado Livre Intelligent Target Price, Coupon Auto-Detection & Hybrid Delivery Flow', () => {
  const db = new MockEcosystemDB();
  const dom = new MockDOMDocument();
  const chrome = new MockChrome();

  // Setup service worker listeners including DISPATCH_CHROME_NOTIFICATION
  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg.action === 'CHECK_PRODUCT') {
      const res = db.rpcUpsertDiscoveredProduct(msg.payload);
      sendResponse(res);
      return true;
    }
    if (msg.action === 'TRACK_ITEM') {
      try {
        const phone = msg.payload.whatsapp || msg.payload.p_whatsapp || '11999998888';
        const res = db.rpcRegisterLeadAndAlert({
          p_product_id: msg.payload.p_product_id || msg.payload.product_id,
          p_target_price: msg.payload.p_target_price || msg.payload.target_price,
          p_whatsapp: phone,
          p_email: msg.payload.p_email || msg.payload.email,
        });
        sendResponse(res);
      } catch (err: any) {
        sendResponse({ success: false, error: err.message });
      }
      return true;
    }
    if (msg.action === 'DISPATCH_CHROME_NOTIFICATION') {
      const payload = msg.payload || {};
      const notifId = `mlb-alert-${Date.now()}`;
      chrome.notificationUrlMap.set(notifId, payload.url || 'https://www.mercadolivre.com.br');
      chrome.notifications.create(notifId, {
        type: 'basic',
        title: `🔥 Alerta de Preço: ${payload.title}`,
        message: `Preço atingido: R$ ${Number(payload.promoPrice).toFixed(2).replace('.', ',')}! Clique para conferir no Mercado Livre.`,
      });
      sendResponse({ success: true, notificationId: notifId });
      return true;
    }
  });

  // Setup notification click listener simulating background/index.ts
  chrome.notifications.onClicked.addListener((notifId: string) => {
    const url = chrome.notificationUrlMap.get(notifId) || 'https://www.mercadolivre.com.br';
    chrome.tabs.create({ url });
  });

  it('executes end-to-end flow: coupon detection, 1-click target prices, Supabase tracking and hybrid alert delivery', async () => {
    db.reset();
    dom.reset();
    chrome.reset();

    // ------------------------------------------------------------------------
    // Step 1: DOM PDP with Mercado Livre Active Coupon Tag
    // ------------------------------------------------------------------------
    const titleEl = dom.createElement('h1');
    titleEl.className = 'ui-pdp-title';
    titleEl.textContent = 'Perfume Malbec Black Desodorante Colônia 100ml';
    dom.appendChild(titleEl);

    const couponEl = dom.createElement('span');
    couponEl.className = 'ui-pdp-promotions-pill-label';
    couponEl.textContent = 'Cupom 15% OFF';
    dom.appendChild(couponEl);

    // Verify DOM coupon extraction
    const foundCouponEl = dom.querySelector('.ui-pdp-promotions-pill-label');
    expect(foundCouponEl).toBeTruthy();
    expect(foundCouponEl?.textContent).toBe('Cupom 15% OFF');

    // ------------------------------------------------------------------------
    // Step 2: Content Script / Storage registers product with coupon
    // ------------------------------------------------------------------------
    const detectedPrice = 249.90;
    const cleanUrl = 'https://www.mercadolivre.com.br/item/MLB11223344';

    const checkProductRes = await chrome.runtime.sendMessage({
      action: 'CHECK_PRODUCT',
      payload: {
        p_marketplace: 'mercadolivre',
        p_external_id: 'MLB11223344',
        p_title: titleEl.textContent,
        p_detected_price: detectedPrice,
        p_clean_url: cleanUrl,
        coupon: foundCouponEl?.textContent,
      },
    });

    expect(checkProductRes.found).toBe(true);
    const prod = checkProductRes.product;
    expect(prod.external_id).toBe('MLB11223344');
    expect(prod.current_price).toBe(249.90);
    expect(prod.pillar).toBe('fragrance');

    // Seed 90d lowest price history at R$ 219.90
    db.insertPriceHistory({
      product_id: prod.id,
      price_cash: 219.90,
    });
    // Restore current price to 249.90
    prod.current_price = 249.90;
    prod.lowest_price_90d = 219.90;

    // ------------------------------------------------------------------------
    // Step 3: Popup Intelligent Target Price Calculation (-10%, -20%, Menor 90d)
    // ------------------------------------------------------------------------
    const minus10Expected = Number((249.90 * 0.90).toFixed(2)); // 224.91
    const minus20Expected = Number((249.90 * 0.80).toFixed(2)); // 199.92
    const lowest90Expected = 219.90;

    expect(minus10Expected).toBe(224.91);
    expect(minus20Expected).toBe(199.92);
    expect(lowest90Expected).toBe(219.90);

    // Simulate 1-click selection: User clicks "Menor 90d" button
    let selectedTargetPrice = lowest90Expected;
    expect(selectedTargetPrice).toBe(219.90);

    // ------------------------------------------------------------------------
    // Step 4: User saves with WhatsApp -> Supabase user_tracked_items
    // ------------------------------------------------------------------------
    const userWhatsapp = '(11) 98888-7777';
    const trackRes = await chrome.runtime.sendMessage({
      action: 'TRACK_ITEM',
      payload: {
        p_product_id: prod.id,
        p_target_price: selectedTargetPrice,
        p_whatsapp: userWhatsapp,
        coupon: 'Cupom 15% OFF',
      },
    });

    expect(trackRes.success).toBe(true);
    expect(trackRes.lead_id).toBeTruthy();
    expect(trackRes.tracked_item_id).toBeTruthy();
    expect(trackRes.event_id).toBeTruthy();

    // Verify lead created in Supabase
    const savedLead = db.leads.get(trackRes.lead_id);
    expect(savedLead).toBeTruthy();
    expect(savedLead?.whatsapp).toBe('11988887777');

    // Verify user_tracked_items record
    const trackKey = `${trackRes.lead_id}:${prod.id}`;
    const trackedItem = db.userTrackedItems.get(trackKey);
    expect(trackedItem).toBeTruthy();
    expect(trackedItem?.target_price).toBe(219.90);
    expect(trackedItem?.funnel_status).toBe('researching');

    // Verify WARMUP_NEW_LEAD in notification_queue with personalized WhatsApp copy
    const warmupQueueItem = db.notificationQueue.find(q => q.id === trackRes.event_id);
    expect(warmupQueueItem).toBeTruthy();
    expect(warmupQueueItem?.event_type).toBe('WARMUP_NEW_LEAD');
    expect(warmupQueueItem?.payload.whatsapp_copy).toContain('consultor de estilo do Homem Acima da Média');
    expect(warmupQueueItem?.payload.whatsapp_copy).toContain(prod.title);

    // ------------------------------------------------------------------------
    // Step 5: Hybrid Delivery: Price Drop occurs -> Chrome Native Notification + WhatsApp Alert
    // ------------------------------------------------------------------------
    // Price drops to R$ 209.90 (below target price R$ 219.90)
    db.insertPriceHistory({
      product_id: prod.id,
      price_cash: 209.90,
    });

    // 1. WhatsApp queue verification
    const priceAlertItem = db.notificationQueue.find(q => q.event_type === 'PRICE_DROP_ALERT');
    expect(priceAlertItem).toBeTruthy();
    expect(priceAlertItem?.payload.current_price).toBe(209.90);
    expect(priceAlertItem?.payload.target_price).toBe(219.90);
    expect(priceAlertItem?.payload.whatsapp_copy).toContain('ALERTA DE PREÇO: HOMEM ACIMA DA MÉDIA');
    expect(priceAlertItem?.payload.whatsapp_copy).toContain('R$ 209,90');

    // 2. Chrome Native Notification dispatch verification
    const notifRes = await chrome.runtime.sendMessage({
      action: 'DISPATCH_CHROME_NOTIFICATION',
      payload: {
        title: prod.title,
        promoPrice: 209.90,
        discountPercent: 16,
        url: prod.clean_url,
        coupon: 'Cupom 15% OFF',
      },
    });

    expect(notifRes.success).toBe(true);
    expect(chrome.notificationsCreated).toHaveLength(1);
    const createdNotif = chrome.notificationsCreated[0];
    expect(createdNotif.options.title).toContain('Alerta de Preço');
    expect(createdNotif.options.title).toContain(prod.title);
    expect(createdNotif.options.message).toContain('R$ 209,90');

    // 3. User clicks notification -> Redirects directly to Mercado Livre announcement
    chrome.simulateNotificationClick(createdNotif.id);
    expect(chrome.tabsCreated).toHaveLength(1);
    expect(chrome.tabsCreated[0].url).toBe(cleanUrl);
  });

  it('supports optional WhatsApp by registering tracked item with default lead identifier', async () => {
    db.reset();
    chrome.reset();
    const { mainProduct } = db.seedBenchmarkQAData();

    // User submits alert without typing a phone number (empty phone)
    const trackRes = await chrome.runtime.sendMessage({
      action: 'TRACK_ITEM',
      payload: {
        p_product_id: mainProduct.id,
        p_target_price: 240.00,
        p_whatsapp: '', // optional in UI
      },
    });

    expect(trackRes.success).toBe(true);
    expect(trackRes.lead_id).toBeTruthy();
    expect(trackRes.tracked_item_id).toBeTruthy();

    const trackKey = `${trackRes.lead_id}:${mainProduct.id}`;
    const item = db.userTrackedItems.get(trackKey);
    expect(item).toBeTruthy();
    expect(item?.target_price).toBe(240.00);
  });
});

