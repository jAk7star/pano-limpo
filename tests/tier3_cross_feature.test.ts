/**
 * ============================================================================
 * TIER 3: CROSS-FEATURE INTEGRATION CONTRACTS (PAIRWISE COMBINATORIAL)
 * ============================================================================
 * Tests integration boundaries and contracts between:
 * - Chrome Extension MV3 ↔ Supabase PostgREST
 * - PostgREST RPC ↔ Database Triggers & Tables
 * - Database Triggers ↔ notification_queue
 * - notification_queue ↔ 30s Polling Consumer / n8n
 * - OpenClaw WhatsApp Stylist ↔ Supabase Catalog & Skills
 */

import {
  describe,
  it,
  expect,
  MockEcosystemDB,
  MockChrome,
} from './e2e_harness.js';

describe('Tier 3 — Contract 1: Extension MV3 ↔ PostgREST CHECK_PRODUCT & Upsert', () => {
  const db = new MockEcosystemDB();
  const chrome = new MockChrome();

  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg.action === 'CHECK_PRODUCT') {
      const res = db.rpcUpsertDiscoveredProduct(msg.payload);
      sendResponse(res);
      return true;
    }
  });

  it('validates request/response schema across Extension and PostgREST RPC', async () => {
    db.reset();
    const { mainProduct } = db.seedBenchmarkQAData();

    // Extension detects product in DOM and dispatches CHECK_PRODUCT
    const requestPayload = {
      p_marketplace: 'mercadolivre',
      p_external_id: 'MLB98765432',
      p_title: 'Camisa Linho Masculina Premium Manga Longa',
      p_detected_price: 299.00,
      p_clean_url: 'https://www.mercadolivre.com.br/?mock_id=MLB98765432',
    };

    const response = await chrome.runtime.sendMessage({
      action: 'CHECK_PRODUCT',
      payload: requestPayload,
    });

    // Contract assertions:
    expect(response.found).toBe(true);
    expect(response.product).toBeTruthy();
    expect(response.product.id).toBe(mainProduct.id);
    expect(response.product.title).toBe('Camisa Linho Masculina Premium Manga Longa');
    expect(response.product.lowest_price_90d).toBe(269.00);
    expect(response.product.current_price).toBe(299.00);
    expect(response.product.clean_url).toBe(mainProduct.clean_url);
    expect(response.product.affiliate_url).toBe(mainProduct.affiliate_url);
    expect(response.product.blog_article_url).toBe(mainProduct.blog_article_url);

    // Combinations contract
    expect(Array.isArray(response.combinations)).toBe(true);
    expect(response.combinations).toHaveLength(2);

    for (const combo of response.combinations) {
      expect(typeof combo.stylist_tip).toBe('string');
      expect(combo.complement).toBeTruthy();
      expect(typeof combo.complement.id).toBe('string');
      expect(typeof combo.complement.title).toBe('string');
      expect(typeof combo.complement.current_price).toBe('number');
      expect(typeof combo.complement.lowest_price_90d).toBe('number');
      expect(typeof combo.complement.affiliate_url).toBe('string');
    }
  });
});

describe('Tier 3 — Contract 2: Extension TRACK_ITEM ↔ RPC ↔ Queue ↔ Warmup Dispatch', () => {
  const db = new MockEcosystemDB();
  const chrome = new MockChrome();

  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg.action === 'TRACK_ITEM') {
      try {
        const res = db.rpcRegisterLeadAndAlert(msg.payload);
        sendResponse(res);
      } catch (err: any) {
        sendResponse({ success: false, error: err.message });
      }
      return true;
    }
  });

  it('integrates complete lead capture and warmup copy dispatch contract', async () => {
    db.reset();
    const { mainProduct } = db.seedBenchmarkQAData();

    // 1. User submits WhatsApp on injected extension widget
    const trackResponse = await chrome.runtime.sendMessage({
      action: 'TRACK_ITEM',
      payload: {
        p_product_id: mainProduct.id,
        p_target_price: 270.00,
        p_whatsapp: '(96) 99999-9999',
        p_email: 'afiliado@elitebot.com.br',
      },
    });

    expect(trackResponse.success).toBe(true);
    expect(trackResponse.lead_id).toBeTruthy();
    expect(trackResponse.tracked_item_id).toBeTruthy();
    expect(trackResponse.event_id).toBeTruthy();

    // 2. Verify state inside database
    const lead = db.leads.get(trackResponse.lead_id);
    expect(lead?.whatsapp).toBe('96999999999');
    expect(lead?.email).toBe('afiliado@elitebot.com.br');

    // 3. Queue poller consumes event
    const batch = db.pollNotificationQueue(10, 'n8n-poller');
    expect(batch).toHaveLength(1);
    const item = batch[0];
    expect(item.id).toBe(trackResponse.event_id);
    expect(item.event_type).toBe('WARMUP_NEW_LEAD');

    // 4. Formatter generates WhatsApp message
    const copy = db.generateWarmupCopy(item.payload);
    expect(copy).toContain('Fala meu caro! Aqui é o consultor de estilo do Homem Acima da Média. 👊');
    expect(copy).toContain('Camisa Linho Masculina Premium Manga Longa');
    expect(copy).toContain(mainProduct.blog_article_url);

    // 5. Poller marks event processed
    db.markQueueProcessed(item.id);
    expect(item.processed).toBe(true);
    expect(item.processed_at).toBeTruthy();
  });
});

describe('Tier 3 — Contract 3: Price Ingestion ↔ Trigger ↔ PRICE_DROP_ALERT ↔ Alert Dispatch', () => {
  const db = new MockEcosystemDB();

  it('integrates price history insertion, lowest 90d recalculation, and urgent alert copy generation', () => {
    db.reset();
    const { mainProduct } = db.seedBenchmarkQAData();

    // Lead registers price alert for target R$ 270.00
    const leadRes = db.rpcRegisterLeadAndAlert({
      p_product_id: mainProduct.id,
      p_target_price: 270.00,
      p_whatsapp: '11999998888',
    });

    // Mark initial warmup processed so queue has 0 pending items
    db.markQueueProcessed(leadRes.event_id);
    expect(db.notificationQueue.filter(q => !q.processed)).toHaveLength(0);

    // Store crawler records price drop to R$ 250.00
    db.insertPriceHistory({
      product_id: mainProduct.id,
      price_cash: 250.00,
    });

    // Products table is automatically updated by trigger
    const updatedProd = db.products.get(mainProduct.id)!;
    expect(updatedProd.current_price).toBe(250.00);
    expect(updatedProd.lowest_price_90d).toBe(250.00);

    // Trigger enqueued PRICE_DROP_ALERT
    const batch = db.pollNotificationQueue(10, 'n8n-poller');
    expect(batch).toHaveLength(1);
    const alertItem = batch[0];
    expect(alertItem.event_type).toBe('PRICE_DROP_ALERT');
    expect(alertItem.payload.target_price).toBe(270.00);
    expect(alertItem.payload.current_price).toBe(250.00);
    expect(alertItem.payload.lowest_price_90d).toBe(250.00);

    // WhatsApp Alert Copy validation
    const alertCopy = db.generatePriceDropCopy(alertItem.payload);
    expect(alertCopy).toContain('🔥 *ALERTA DE PREÇO: HOMEM ACIMA DA MÉDIA* 🔥');
    expect(alertCopy).toContain('Preço Alvo:* R$ 270,00');
    expect(alertCopy).toContain('Preço Atual:* R$ 250,00');
    expect(alertCopy).toContain(mainProduct.affiliate_url);
    expect(alertCopy).toContain(mainProduct.blog_article_url);

    // Mark alert processed
    db.markQueueProcessed(alertItem.id);
    expect(alertItem.processed).toBe(true);
  });
});

describe('Tier 3 — Contract 4: OpenClaw Tools ↔ Supabase Database (host.docker.internal)', () => {
  const db = new MockEcosystemDB();

  // Simulated OpenClaw tools from supabase_stylist_skill.js
  const openClawTools = {
    search_catalog_and_combos: async (params: { query: string; pillar?: string }) => {
      const q = params.query.toLowerCase();
      const results = Array.from(db.products.values()).filter(p => {
        const matchesQuery = p.title.toLowerCase().includes(q) || p.name.toLowerCase().includes(q);
        const matchesPillar = params.pillar ? p.pillar === params.pillar : true;
        return matchesQuery && matchesPillar;
      });

      return results.map(p => {
        const combos = db.styleCombinations
          .filter(sc => sc.main_product_id === p.id)
          .map(sc => {
            const comp = db.products.get(sc.complement_product_id);
            return {
              stylist_tip: sc.stylist_tip,
              complement: comp
                ? { title: comp.title, current_price: comp.current_price, affiliate_url: comp.affiliate_url }
                : null,
            };
          });

        return {
          id: p.id,
          title: p.title,
          current_price: p.current_price,
          lowest_price_90d: p.lowest_price_90d,
          affiliate_url: p.affiliate_url,
          blog_article_url: p.blog_article_url,
          combinations: combos,
        };
      });
    },

    get_essential_checklist: async (params: { pillar: string }) => {
      const items = Array.from(db.products.values()).filter(
        p => p.pillar === params.pillar && p.is_essential_checklist
      );
      return items.map(p => ({
        id: p.id,
        title: p.title,
        current_price: p.current_price,
        affiliate_url: p.affiliate_url,
      }));
    },

    register_alert_from_chat: async (params: {
      product_id: string;
      target_price: number;
      whatsapp: string;
      email?: string;
    }) => {
      return db.rpcRegisterLeadAndAlert({
        p_product_id: params.product_id,
        p_target_price: params.target_price,
        p_whatsapp: params.whatsapp,
        p_email: params.email,
      });
    },

    check_price_history: async (params: { product_id: string }) => {
      const prod = db.products.get(params.product_id);
      if (!prod) throw new Error('Product not found');
      return {
        product_id: prod.id,
        title: prod.title,
        current_price: prod.current_price,
        lowest_price_90d: prod.lowest_price_90d,
        is_at_lowest: prod.current_price <= prod.lowest_price_90d,
      };
    },
  };

  it('search_catalog_and_combos tool returns product with complementary style recommendations', async () => {
    db.reset();
    db.seedBenchmarkQAData();

    const results = await openClawTools.search_catalog_and_combos({
      query: 'Linho',
      pillar: 'wardrobe_basics',
    });

    expect(results).toHaveLength(1);
    const item = results[0];
    expect(item.title).toBe('Camisa Linho Masculina Premium Manga Longa');
    expect(item.combinations).toHaveLength(2);
    expect(item.combinations[0].complement?.title).toBe('Calça Jeans Escura Slim Masculina');
    expect(item.combinations[1].complement?.title).toBe('Camiseta Preta Tech Modal Gola Redonda');
  });

  it('get_essential_checklist tool retrieves capsule wardrobe essentials by pillar', async () => {
    db.reset();
    db.seedBenchmarkQAData();

    const checklist = await openClawTools.get_essential_checklist({
      pillar: 'wardrobe_basics',
    });

    expect(checklist.length).toBeGreaterThanOrEqual(2);
    const titles = checklist.map(c => c.title);
    expect(titles).toContain('Calça Jeans Escura Slim Masculina');
  });

  it('register_alert_from_chat tool enables WhatsApp chatbot to register user price alerts', async () => {
    db.reset();
    const { mainProduct } = db.seedBenchmarkQAData();

    const res = await openClawTools.register_alert_from_chat({
      product_id: mainProduct.id,
      target_price: 260.00,
      whatsapp: '11988887777',
    });

    expect(res.success).toBe(true);
    expect(res.lead_id).toBeTruthy();

    const queueEvent = db.notificationQueue.find(q => q.id === res.event_id);
    expect(queueEvent?.event_type).toBe('WARMUP_NEW_LEAD');
    expect(queueEvent?.payload.target_price).toBe(260.00);
  });

  it('check_price_history tool accurately determines if current price is at 90-day low', async () => {
    db.reset();
    const { mainProduct } = db.seedBenchmarkQAData();

    // Initially current is 299.00 and 90d low is 269.00 -> not at lowest
    let history = await openClawTools.check_price_history({ product_id: mainProduct.id });
    expect(history.current_price).toBe(299.00);
    expect(history.lowest_price_90d).toBe(269.00);
    expect(history.is_at_lowest).toBe(false);

    // Price drops to 260.00 -> is at lowest
    db.insertPriceHistory({ product_id: mainProduct.id, price_cash: 260.00 });
    history = await openClawTools.check_price_history({ product_id: mainProduct.id });
    expect(history.current_price).toBe(260.00);
    expect(history.lowest_price_90d).toBe(260.00);
    expect(history.is_at_lowest).toBe(true);
  });
});
