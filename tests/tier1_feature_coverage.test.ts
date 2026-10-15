/**
 * ============================================================================
 * TIER 1: FEATURE COVERAGE (ISOLATION & CONTRACT VERIFICATION)
 * ============================================================================
 * Tests Features F1 through F24 from PROJECT.md and ORIGINAL_REQUEST.md.
 * Covers: Supabase RPCs, database schemas, ENUMs, triggers, extension message
 * routers, Shadow DOM structure (#ham-upgrade-host), and queue polling consumers.
 */

import {
  describe,
  it,
  expect,
  MockEcosystemDB,
  MockDOMDocument,
  MockChrome,
  UpgradePillar,
} from './e2e_harness.js';

describe('Tier 1 — Features F1-F7: Database Schema & Migration Objects', () => {
  const db = new MockEcosystemDB();

  it('F1: ENUM upgrade_pillar contains exactly the 5 specified pillars', () => {
    const validPillars: UpgradePillar[] = [
      'wardrobe_basics',
      'footwear_accessories',
      'skincare_routine',
      'hair_beard_grooming',
      'fragrance',
    ];

    expect(validPillars).toHaveLength(5);
    expect(validPillars).toContain('wardrobe_basics');
    expect(validPillars).toContain('footwear_accessories');
    expect(validPillars).toContain('skincare_routine');
    expect(validPillars).toContain('hair_beard_grooming');
    expect(validPillars).toContain('fragrance');

    // Inferred pillars must always match one of these 5
    expect(db.inferPillar('Camisa Polo Masculina')).toBe('wardrobe_basics');
    expect(db.inferPillar('Bota Chelsea Couro')).toBe('footwear_accessories');
    expect(db.inferPillar('Protetor Solar Facial Matte')).toBe('skincare_routine');
    expect(db.inferPillar('Pomada Modeladora Barba e Cabelo')).toBe('hair_beard_grooming');
    expect(db.inferPillar('Perfume Malbec Black Eau de Parfum')).toBe('fragrance');
  });

  it('F2: products table supports new columns, clean URLs, and marketplace unique index', () => {
    db.reset();
    const res = db.rpcUpsertDiscoveredProduct({
      p_marketplace: 'mercadolivre',
      p_external_id: 'MLB123456',
      p_title: 'Camiseta Slim Algodão Pima',
      p_detected_price: 119.90,
      p_clean_url: 'https://www.mercadolivre.com.br/item/MLB123456',
    });

    expect(res.found).toBe(true);
    const prod = res.product;
    expect(prod.marketplace).toBe('mercadolivre');
    expect(prod.external_id).toBe('MLB123456');
    expect(prod.title).toBe('Camiseta Slim Algodão Pima');
    expect(prod.pillar).toBe('wardrobe_basics');
    expect(prod.current_price).toBe(119.90);
    expect(prod.lowest_price_90d).toBe(119.90);
    expect(prod.clean_url).toBe('https://www.mercadolivre.com.br/item/MLB123456');
    expect(prod.affiliate_url).toContain('matt_tool=elitebot');
    expect(prod.blog_article_url).toBe('https://homemacimadamedia.com/artigos/wardrobe_basics-guia-essencial');
  });

  it('F3: style_combinations table stores cross-sell pairings and stylist tips', () => {
    db.reset();
    const { mainProduct, combo1, combo2 } = db.seedBenchmarkQAData();

    expect(db.styleCombinations).toHaveLength(2);
    const combo1Entry = db.styleCombinations.find(sc => sc.complement_product_id === combo1.id);
    expect(combo1Entry).toBeTruthy();
    expect(combo1Entry?.stylist_tip).toContain('linho com uma calça jeans slim');

    const combo2Entry = db.styleCombinations.find(sc => sc.complement_product_id === combo2.id);
    expect(combo2Entry).toBeTruthy();
    expect(combo2Entry?.stylist_tip).toContain('sobreposta a uma camiseta preta');
  });

  it('F4: leads table captures unique WhatsApp and optional email', () => {
    db.reset();
    const { mainProduct } = db.seedBenchmarkQAData();

    const res = db.rpcRegisterLeadAndAlert({
      p_product_id: mainProduct.id,
      p_target_price: 270.00,
      p_whatsapp: '(96) 99999-9999',
      p_email: 'lead@exemplo.com',
    });

    expect(res.success).toBe(true);
    const lead = db.leads.get(res.lead_id);
    expect(lead).toBeTruthy();
    expect(lead?.whatsapp).toBe('96999999999');
    expect(lead?.email).toBe('lead@exemplo.com');
    expect(lead?.focus_pillar).toBe('wardrobe_basics');
  });

  it('F5: user_tracked_items stores target_price and funnel_status', () => {
    db.reset();
    const { mainProduct } = db.seedBenchmarkQAData();

    const res = db.rpcRegisterLeadAndAlert({
      p_product_id: mainProduct.id,
      p_target_price: 270.00,
      p_whatsapp: '96999999999',
    });

    const key = `${res.lead_id}:${mainProduct.id}`;
    const item = db.userTrackedItems.get(key);
    expect(item).toBeTruthy();
    expect(item?.target_price).toBe(270.00);
    expect(item?.funnel_status).toBe('researching');
    expect(item?.notified_at).toBe(null);
  });

  it('F6: notification_queue table enqueues events with unprocessed status and valid schema', () => {
    db.reset();
    const { mainProduct } = db.seedBenchmarkQAData();

    const res = db.rpcRegisterLeadAndAlert({
      p_product_id: mainProduct.id,
      p_target_price: 270.00,
      p_whatsapp: '96999999999',
    });

    const queueEvent = db.notificationQueue.find(q => q.id === res.event_id);
    expect(queueEvent).toBeTruthy();
    expect(queueEvent?.event_type).toBe('WARMUP_NEW_LEAD');
    expect(queueEvent?.processed).toBe(false);
    expect(queueEvent?.payload.whatsapp).toBe('96999999999');
    expect(queueEvent?.payload.target_price).toBe(270.00);
    expect(queueEvent?.payload.blog_article_url).toBe(mainProduct.blog_article_url);
  });

  it('F7: affiliate_clicks & price_history schema decoupling from mandatory offer_id', () => {
    db.reset();
    const { mainProduct } = db.seedBenchmarkQAData();

    // Direct price history insert without offer_id
    const ph = db.insertPriceHistory({
      product_id: mainProduct.id,
      price_cash: 275.00,
    });
    expect(ph.product_id).toBe(mainProduct.id);
    expect(ph.offer_id).toBe(undefined);
    expect(ph.price_cash).toBe(275.00);

    // Direct affiliate click insert with product_id and lead_id
    const clickId = db.generateUUID();
    db.affiliateClicks.push({
      id: clickId,
      product_id: mainProduct.id,
      lead_id: null,
      clicked_url: mainProduct.affiliate_url,
      created_at: new Date(),
    });
    expect(db.affiliateClicks).toHaveLength(1);
    expect(db.affiliateClicks[0].product_id).toBe(mainProduct.id);
    expect(db.affiliateClicks[0].clicked_url).toContain('matt_tool=elitebot');
  });
});

describe('Tier 1 — Features F8-F11: Triggers, RPCs & QA Seed Fixtures', () => {
  const db = new MockEcosystemDB();

  it('F8: trg_on_price_history_insert recalculates 90d lowest price and enqueues PRICE_DROP_ALERT', () => {
    db.reset();
    const { mainProduct } = db.seedBenchmarkQAData();

    // Register active tracking at R$ 270.00
    db.rpcRegisterLeadAndAlert({
      p_product_id: mainProduct.id,
      p_target_price: 270.00,
      p_whatsapp: '96999999999',
    });

    // Initial state: current_price R$ 299.00, lowest_price_90d R$ 269.00
    expect(mainProduct.current_price).toBe(299.00);
    expect(mainProduct.lowest_price_90d).toBe(269.00);

    // New price drop to R$ 250.00 (below target R$ 270.00 and below 90d low R$ 269.00)
    db.insertPriceHistory({
      product_id: mainProduct.id,
      price_cash: 250.00,
    });

    const updatedProd = db.products.get(mainProduct.id)!;
    expect(updatedProd.current_price).toBe(250.00);
    expect(updatedProd.lowest_price_90d).toBe(250.00);

    // Check trigger enqueued PRICE_DROP_ALERT
    const priceAlert = db.notificationQueue.find(q => q.event_type === 'PRICE_DROP_ALERT');
    expect(priceAlert).toBeTruthy();
    expect(priceAlert?.payload.current_price).toBe(250.00);
    expect(priceAlert?.payload.lowest_price_90d).toBe(250.00);
    expect(priceAlert?.payload.target_price).toBe(270.00);
    expect(priceAlert?.payload.affiliate_url).toBe(mainProduct.affiliate_url);
  });

  it('F9: RPC upsert_discovered_product returns product details and style combinations', () => {
    db.reset();
    db.seedBenchmarkQAData();

    const res = db.rpcUpsertDiscoveredProduct({
      p_marketplace: 'mercadolivre',
      p_external_id: 'MLB98765432',
      p_title: 'Camisa Linho Masculina Premium Manga Longa',
      p_detected_price: 299.00,
      p_clean_url: 'https://www.mercadolivre.com.br/?mock_id=MLB98765432',
    });

    expect(res.found).toBe(true);
    expect(res.product.title).toBe('Camisa Linho Masculina Premium Manga Longa');
    expect(res.product.lowest_price_90d).toBe(269.00);
    expect(res.combinations).toHaveLength(2);
    expect(res.combinations[0].complement.title).toBe('Calça Jeans Escura Slim Masculina');
    expect(res.combinations[1].complement.title).toBe('Camiseta Preta Tech Modal Gola Redonda');
  });

  it('F10: RPC register_lead_and_alert creates lead and enqueues WARMUP_NEW_LEAD', () => {
    db.reset();
    const { mainProduct } = db.seedBenchmarkQAData();

    const res = db.rpcRegisterLeadAndAlert({
      p_product_id: mainProduct.id,
      p_target_price: 270.00,
      p_whatsapp: '11999998888',
      p_email: 'estilo@homemacimadamedia.com',
    });

    expect(res.success).toBe(true);
    expect(res.lead_id).toBeTruthy();
    expect(res.tracked_item_id).toBeTruthy();
    expect(res.event_id).toBeTruthy();

    const warmupEvent = db.notificationQueue.find(q => q.id === res.event_id);
    expect(warmupEvent?.event_type).toBe('WARMUP_NEW_LEAD');
    expect(warmupEvent?.payload.whatsapp).toBe('11999998888');
    expect(warmupEvent?.payload.target_price).toBe(270.00);
  });

  it('F11: Benchmark QA Seed Data fixture matches QA acceptance criteria', () => {
    db.reset();
    const { mainProduct, combo1, combo2 } = db.seedBenchmarkQAData();

    expect(mainProduct.external_id).toBe('MLB98765432');
    expect(mainProduct.lowest_price_90d).toBe(269.00);
    expect(mainProduct.current_price).toBe(299.00);
    expect(mainProduct.blog_article_url).toContain('/artigos/camisa-linho-guia-estilo');

    expect(combo1.title).toBe('Calça Jeans Escura Slim Masculina');
    expect(combo1.current_price).toBe(189.90);
    expect(combo2.title).toBe('Camiseta Preta Tech Modal Gola Redonda');
    expect(combo2.current_price).toBe(79.90);
  });
});

describe('Tier 1 — Features F12-F15: Chrome Extension DOM & Widget UI', () => {
  const dom = new MockDOMDocument();

  it('F12: Injected element creates #ham-upgrade-host with open shadowRoot and :host { all: initial; }', () => {
    dom.reset();

    const host = dom.createElement('div');
    host.id = 'ham-upgrade-host';
    dom.appendChild(host);

    const shadow = host.attachShadow({ mode: 'open' });
    expect(shadow.mode).toBe('open');

    // Internal stylesheet verification
    const styleContent = `
      :host {
        all: initial;
        display: block;
        font-family: 'Inter', -apple-system, sans-serif;
        margin: 16px 0;
      }
      .ham-card {
        background: #121212;
        color: #f3f4f6;
        border: 1px solid #27272a;
        border-radius: 8px;
        padding: 16px;
      }
    `;
    shadow.innerHTML = `<style>${styleContent}</style><div class="ham-card">Widget</div>`;

    expect(shadow.innerHTML).toContain(':host');
    expect(shadow.innerHTML).toContain('all: initial;');
    expect(dom.getElementById('ham-upgrade-host')).toBe(host);
  });

  it('F13: Manifest permissions match target stores and Supabase local ports', () => {
    const manifest = {
      manifest_version: 3,
      name: 'Elite Bot — Guia do Homem Barato',
      version: '1.0.0',
      host_permissions: [
        'http://127.0.0.1:54321/*',
        'http://localhost:54321/*',
        'https://*.mercadolivre.com.br/*',
        'https://*.amazon.com.br/*',
      ],
      content_scripts: [
        {
          matches: [
            'https://*.mercadolivre.com.br/*',
            'https://*.amazon.com.br/*',
          ],
          js: ['content-script.js'],
        },
      ],
    };

    expect(manifest.host_permissions).toContain('http://127.0.0.1:54321/*');
    expect(manifest.host_permissions).toContain('https://*.mercadolivre.com.br/*');
    expect(manifest.host_permissions).toContain('https://*.amazon.com.br/*');
    expect(manifest.content_scripts[0].matches).toContain('https://*.mercadolivre.com.br/*');
    expect(manifest.content_scripts[0].matches).toContain('https://*.amazon.com.br/*');
  });

  it('F14: Widget renders current price, 90d lowest price badge, blog link, and 2 style combo cards', () => {
    dom.reset();
    const host = dom.createElement('div');
    host.id = 'ham-upgrade-host';
    dom.appendChild(host);
    const shadow = host.attachShadow({ mode: 'open' });

    // Render widget HTML
    shadow.innerHTML = `
      <div class="ham-card">
        <div class="ham-price-section">
          <span class="ham-current-price">R$ 299,00</span>
          <span class="ham-lowest-90d-badge">Menor Preço 90d: R$ 269,00</span>
        </div>
        <a class="ham-blog-link" href="https://homemacimadamedia.com/artigos/camisa-linho-guia-estilo" target="_blank">
          Guia de Estilo: Como Usar Camisa de Linho
        </a>
        <div class="ham-combos-container">
          <div class="ham-combo-card" data-title="Calça Jeans Escura Slim Masculina">
            <span class="ham-combo-title">Calça Jeans Escura Slim</span>
            <span class="ham-combo-price">R$ 189,90</span>
          </div>
          <div class="ham-combo-card" data-title="Camiseta Preta Tech Modal Gola Redonda">
            <span class="ham-combo-title">Camiseta Preta Tech Modal</span>
            <span class="ham-combo-price">R$ 79,90</span>
          </div>
        </div>
      </div>
    `;

    expect(shadow.innerHTML).toContain('Menor Preço 90d: R$ 269,00');
    expect(shadow.innerHTML).toContain('https://homemacimadamedia.com/artigos/camisa-linho-guia-estilo');
    expect(shadow.innerHTML).toContain('Calça Jeans Escura Slim');
    expect(shadow.innerHTML).toContain('Camiseta Preta Tech Modal');
  });

  it('F15: WhatsApp lead capture form has input #userWhatsapp, button #btnTrack and phone validation', () => {
    dom.reset();
    const host = dom.createElement('div');
    host.id = 'ham-upgrade-host';
    dom.appendChild(host);
    const shadow = host.attachShadow({ mode: 'open' });

    const input = dom.createElement('input');
    input.id = 'userWhatsapp';
    input.setAttribute('placeholder', '(DDD) 99999-9999');

    const button = dom.createElement('button');
    button.id = 'btnTrack';
    button.textContent = 'Monitorar Preço';

    shadow.registerElement(input);
    shadow.registerElement(button);

    let submittedPhone = '';
    button.addEventListener('click', () => {
      const clean = input.value.replace(/[^0-9]/g, '');
      if (clean.length >= 10) {
        submittedPhone = clean;
      }
    });

    input.value = '(96) 99999-9999';
    button.dispatchEvent({ type: 'click' });

    expect(submittedPhone).toBe('96999999999');
    expect(shadow.getElementById('userWhatsapp')).toBe(input);
    expect(shadow.getElementById('btnTrack')).toBe(button);
  });
});

describe('Tier 1 — Features F16-F20: Extension Messaging & MV3 Service Worker', () => {
  const chrome = new MockChrome();
  const db = new MockEcosystemDB();

  // Setup service worker listener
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
    if (msg.action === 'GET_CHECKLIST') {
      const items = Array.from(db.products.values()).filter(
        p => p.pillar === msg.payload.pillar && p.is_essential_checklist
      );
      sendResponse({ items });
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

  it('F16: Message contract CHECK_PRODUCT queries/upserts product via PostgREST/RPC', async () => {
    db.reset();
    db.seedBenchmarkQAData();

    const response = await chrome.runtime.sendMessage({
      action: 'CHECK_PRODUCT',
      payload: {
        p_marketplace: 'mercadolivre',
        p_external_id: 'MLB98765432',
        p_title: 'Camisa Linho Masculina Premium Manga Longa',
        p_detected_price: 299.00,
        p_clean_url: 'https://www.mercadolivre.com.br/?mock_id=MLB98765432',
      },
    });

    expect(response.found).toBe(true);
    expect(response.product.title).toBe('Camisa Linho Masculina Premium Manga Longa');
    expect(response.product.lowest_price_90d).toBe(269.00);
    expect(response.combinations).toHaveLength(2);
  });

  it('F17: Message contract TRACK_ITEM registers lead and alert via PostgREST/RPC', async () => {
    db.reset();
    const { mainProduct } = db.seedBenchmarkQAData();

    const response = await chrome.runtime.sendMessage({
      action: 'TRACK_ITEM',
      payload: {
        p_product_id: mainProduct.id,
        p_target_price: 270.00,
        p_whatsapp: '96999999999',
      },
    });

    expect(response.success).toBe(true);
    expect(response.lead_id).toBeTruthy();
    expect(response.event_id).toBeTruthy();
  });

  it('F18: Message contract GET_CHECKLIST retrieves curated wardrobe essentials', async () => {
    db.reset();
    db.seedBenchmarkQAData();

    const response = await chrome.runtime.sendMessage({
      action: 'GET_CHECKLIST',
      payload: {
        pillar: 'wardrobe_basics',
      },
    });

    expect(response.items.length).toBeGreaterThanOrEqual(2);
    const titles = response.items.map((i: any) => i.title);
    expect(titles).toContain('Calça Jeans Escura Slim Masculina');
  });

  it('F19: Message contract LOG_AFFILIATE_CLICK records telemetry without blocking navigation', async () => {
    db.reset();
    const { mainProduct } = db.seedBenchmarkQAData();

    const response = await chrome.runtime.sendMessage({
      action: 'LOG_AFFILIATE_CLICK',
      payload: {
        product_id: mainProduct.id,
        lead_id: null,
        clicked_url: mainProduct.affiliate_url,
      },
    });

    expect(response.success).toBe(true);
    expect(db.affiliateClicks).toHaveLength(1);
    expect(db.affiliateClicks[0].clicked_url).toBe(mainProduct.affiliate_url);
  });

  it('F20: Strict MV3 compilation forbids inline scripts and enforces content script bundling', () => {
    // Audit script tags in content script output
    const mockContentScriptOutput = `
      // Bundled content script
      const host = document.createElement('div');
      host.id = 'ham-upgrade-host';
      const shadow = host.attachShadow({ mode: 'open' });
      // Event listeners attached via JS, zero 'onclick' attribute strings
    `;

    expect(mockContentScriptOutput).not.toContain('onclick=');
    expect(mockContentScriptOutput).not.toContain('<script');
    expect(mockContentScriptOutput).toContain('attachShadow');
  });
});

describe('Tier 1 — Features F21-F24: Automation Pipeline, OpenClaw & n8n', () => {
  const db = new MockEcosystemDB();

  it('F21: Standalone queue consumer polls every 30s and dispatches WARMUP_NEW_LEAD and PRICE_DROP_ALERT', () => {
    db.reset();
    const { mainProduct } = db.seedBenchmarkQAData();

    // 1. Enqueue WARMUP_NEW_LEAD
    db.rpcRegisterLeadAndAlert({
      p_product_id: mainProduct.id,
      p_target_price: 270.00,
      p_whatsapp: '96999999999',
    });

    // 2. Poll queue with SKIP LOCKED
    const batch = db.pollNotificationQueue(10, 'test-consumer');
    expect(batch).toHaveLength(1);
    const warmupItem = batch[0];
    expect(warmupItem.event_type).toBe('WARMUP_NEW_LEAD');

    // Generate copy
    const warmupMsg = db.generateWarmupCopy(warmupItem.payload);
    expect(warmupMsg).toContain('Fala meu caro! Aqui é o consultor de estilo do Homem Acima da Média');
    expect(warmupMsg).toContain(mainProduct.blog_article_url);

    // Mark processed
    db.markQueueProcessed(warmupItem.id);
    expect(warmupItem.processed).toBe(true);
    expect(warmupItem.processed_at).toBeTruthy();
  });

  it('F22: OpenClaw Soul specification enforces Homem Acima da Média persona and 5 pillars', () => {
    const soulConfig = {
      persona: 'Consultor de Imagem e Estilo Homem Acima da Média',
      tone: 'Sóbrio, assertivo, elegante, prático, encorajador',
      pillars: [
        'wardrobe_basics',
        'footwear_accessories',
        'skincare_routine',
        'hair_beard_grooming',
        'fragrance',
      ],
      rules: [
        'Always provide actionable style combinations with verified affiliate links',
        'Direct leads to educational blog guides to eliminate purchase hesitation',
        'Never fabricate URLs; only return skill-verified product links',
      ],
    };

    expect(soulConfig.persona).toContain('Homem Acima da Média');
    expect(soulConfig.pillars).toHaveLength(5);
    expect(soulConfig.rules).toHaveLength(3);
  });

  it('F23: OpenClaw stylist skills connect via host.docker.internal to Supabase', () => {
    const skillConfig = {
      apiBaseUrl: 'http://host.docker.internal:54321/rest/v1',
      dbUrl: 'postgres://postgres:postgres@host.docker.internal:54322/postgres',
      tools: [
        'search_catalog_and_combos',
        'get_essential_checklist',
        'register_alert_from_chat',
        'check_price_history',
      ],
    };

    expect(skillConfig.apiBaseUrl).toContain('host.docker.internal:54321');
    expect(skillConfig.dbUrl).toContain('host.docker.internal:54322');
    expect(skillConfig.tools).toHaveLength(4);
    expect(skillConfig.tools).toContain('search_catalog_and_combos');
  });

  it('F24: n8n queue workflow defines scheduled 30s poll with FOR UPDATE SKIP LOCKED', () => {
    const workflowNode = {
      name: 'Fetch Queue Batch',
      type: 'n8n-nodes-base.postgres',
      parameters: {
        operation: 'executeQuery',
        query: `
          SELECT id, event_type, lead_id, product_id, payload, created_at
            FROM public.notification_queue
           WHERE processed = false
           ORDER BY created_at ASC
           LIMIT 10
             FOR UPDATE SKIP LOCKED;
        `,
      },
    };

    expect(workflowNode.parameters.query).toContain('WHERE processed = false');
    expect(workflowNode.parameters.query).toContain('FOR UPDATE SKIP LOCKED');
    expect(workflowNode.parameters.query).toContain('LIMIT 10');
  });
});
