import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const PORT = 8088;

const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', `http://localhost:${PORT}`);

  // 1. Rota do Content Script compilado
  if (url.pathname === '/content-script.js') {
    const csPath = path.resolve(process.cwd(), 'extension', 'dist', 'content-script.js');
    if (fs.existsSync(csPath)) {
      res.writeHead(200, {
        'Content-Type': 'application/javascript; charset=utf-8',
        'Access-Control-Allow-Origin': '*',
      });
      return res.end(fs.readFileSync(csPath, 'utf-8'));
    } else {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      return res.end('content-script.js not found. Run npm run build in extension/ first.');
    }
  }

  // 2. Rota PDP Simulada do Mercado Livre
  if (url.pathname === '/pdp' || url.pathname === '/') {
    const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Camisa Linho Masculina Premium Manga Longa | Mercado Livre</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      background-color: #EDEDED;
      color: #333333;
      padding-bottom: 80px;
    }
    header.ml-header {
      background-color: #FFE600;
      padding: 12px 24px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      box-shadow: 0 1px 3px rgba(0,0,0,0.1);
    }
    .ml-logo { font-weight: 900; font-size: 20px; color: #2D3277; }
    .ml-search { width: 50%; padding: 8px 14px; border-radius: 4px; border: 1px solid #CCC; }
    .container {
      max-width: 1180px;
      margin: 24px auto;
      background: #FFFFFF;
      border-radius: 8px;
      padding: 32px;
      display: grid;
      grid-template-columns: 55% 45%;
      gap: 32px;
      box-shadow: 0 1px 3px rgba(0,0,0,0.08);
    }
    /* Galeria */
    .gallery-container {
      display: flex;
      gap: 16px;
    }
    .thumbnails { display: flex; flex-direction: column; gap: 8px; }
    .thumb { width: 56px; height: 56px; border: 1px solid #DDD; border-radius: 4px; background: #FAFAFA; display: flex; align-items: center; justify-content: center; font-size: 10px; color: #888; }
    .main-image {
      flex: 1;
      height: 480px;
      background: linear-gradient(135deg, #F3F4F6 0%, #E5E7EB 100%);
      border-radius: 8px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      border: 1px solid #E5E7EB;
    }
    .main-image-icon { font-size: 64px; margin-bottom: 12px; }
    /* Buybox & Detalhes */
    .buybox { display: flex; flex-direction: column; }
    .subtitle { font-size: 12px; color: #737373; margin-bottom: 8px; }
    .ui-pdp-title { font-size: 24px; font-weight: 600; color: #1F2937; line-height: 1.3; margin-bottom: 14px; }
    .rating { font-size: 13px; color: #3483FA; margin-bottom: 16px; font-weight: 600; }
    .price-container { margin: 16px 0; }
    .original-price { font-size: 14px; color: #9CA3AF; text-decoration: line-through; }
    .ui-pdp-price { display: flex; align-items: baseline; gap: 4px; }
    .andes-money-amount__currency-symbol { font-size: 20px; font-weight: 400; color: #111827; }
    .andes-money-amount__fraction { font-size: 36px; font-weight: 300; color: #111827; }
    .andes-money-amount__cents { font-size: 18px; font-weight: 300; color: #111827; }
    .installments { font-size: 14px; color: #00A650; font-weight: 600; margin-top: 4px; }
    /* Variações */
    .variations { margin: 20px 0; }
    .var-label { font-size: 13px; font-weight: 600; margin-bottom: 8px; color: #374151; }
    .size-pills { display: flex; gap: 8px; }
    .size-pill { padding: 6px 14px; border: 1px solid #D1D5DB; border-radius: 4px; font-size: 13px; font-weight: 600; cursor: pointer; background: #FFF; }
    .size-pill.active { border-color: #3483FA; color: #3483FA; background: #EFF6FF; }
    /* Ações de Compra */
    .actions-container { margin-top: 24px; display: flex; flex-direction: column; gap: 10px; }
    .btn-buy {
      background-color: #3483FA;
      color: #FFFFFF;
      font-size: 16px;
      font-weight: 600;
      padding: 14px 24px;
      border-radius: 6px;
      border: none;
      cursor: pointer;
      text-align: center;
      transition: background 0.2s;
    }
    .btn-buy:hover { background-color: #2968C8; }
    .btn-cart {
      background-color: rgba(65, 137, 230, 0.15);
      color: #3483FA;
      font-size: 16px;
      font-weight: 600;
      padding: 14px 24px;
      border-radius: 6px;
      border: none;
      cursor: pointer;
      text-align: center;
    }
    .seller-info { margin-top: 24px; padding-top: 20px; border-top: 1px solid #E5E7EB; font-size: 13px; color: #6B7280; }
  </style>

  <!-- Simulação do ambiente de runtime da Chrome Extension para testes locais -->
  <script>
    (function() {
      const mockStorage = {};
      const mockRuntime = {
        id: "mock-fortunato-id",
        sendMessage: function(arg1, arg2, arg3) {
          const msg = (typeof arg1 === 'object' && arg1 !== null) ? arg1 : arg2;
          const callback = typeof arg2 === 'function' ? arg2 : (typeof arg3 === 'function' ? arg3 : null);
          console.log("[Mock Chrome Runtime] Mensagem recebida:", msg);
          if (msg && msg.action === "CHECK_PRODUCT") {
            const res = {
              found: true,
              product: {
                id: "33d86ede-1311-4daa-af9e-252f7645aa98",
                title: "Camisa Linho Masculina Premium Manga Longa",
                name: "Camisa Linho Masculina Premium Manga Longa",
                current_price: 299.00,
                lowest_price_90d: 269.00,
                pillar: "wardrobe_basics",
                clean_url: "http://localhost:8088/pdp?mock_id=MLB98765432",
                affiliate_url: "https://mercadolivre.com.br/sec/mock-camisa-linho?matt_tool=elitebot",
                blog_article_url: "https://homemacimadamedia.com/artigos/camisa-linho-guia-estilo"
              },
              combinations: [
                {
                  stylist_tip: "Combine com calça de sarja ou chino bege para um visual alinhado sem esforço.",
                  complement: {
                    id: "comp-1",
                    title: "Calça Chino Sarja Alfaiataria Bege",
                    current_price: 189.90,
                    affiliate_url: "https://mercadolivre.com.br/sec/calca-chino"
                  }
                },
                {
                  stylist_tip: "Finalize com um mocassim de camurça marrom ou tênis de couro branco minimalista.",
                  complement: {
                    id: "comp-2",
                    title: "Mocassim Camurça Masculino Marrom Café",
                    current_price: 249.90,
                    affiliate_url: "https://mercadolivre.com.br/sec/mocassim-camurca"
                  }
                }
              ]
            };
            if (callback) callback(res);
            return Promise.resolve(res);
          }
          if (msg && msg.action === "TRACK_ITEM") {
            const res = { success: true, lead_id: "lead-test-123", tracked_item_id: "track-123" };
            if (callback) callback(res);
            return Promise.resolve(res);
          }
          if (callback) callback({ success: true });
          return Promise.resolve({ success: true });
        },
        onMessage: {
          addListener: function(fn) {}
        }
      };

      try {
        Object.defineProperty(window, 'chrome', {
          configurable: true,
          writable: true,
          value: {
            runtime: mockRuntime,
            storage: {
              local: {
                get: function(keys, cb) {
                  const result = {};
                  if (typeof keys === 'string') result[keys] = mockStorage[keys];
                  else if (Array.isArray(keys)) keys.forEach(k => { result[k] = mockStorage[k]; });
                  if (cb) cb(result);
                  return Promise.resolve(result);
                },
                set: function(obj, cb) {
                  Object.assign(mockStorage, obj);
                  if (cb) cb();
                  return Promise.resolve();
                }
              }
            }
          }
        });
      } catch (e) {
        window.chrome = window.chrome || {};
        window.chrome.runtime = mockRuntime;
      }
    })();
  </script>
</head>
<body>

  <!-- Header Simulado do Mercado Livre -->
  <header class="ml-header">
    <div class="ml-logo">mercado livre</div>
    <input type="text" class="ml-search" placeholder="Buscar produtos, marcas e muito mais...">
    <div style="font-size: 13px; font-weight: 600;">Olá, Comprador | Meus Pedidos</div>
  </header>

  <div class="container">
    <!-- Coluna Esquerda: Galeria de Fotos -->
    <div class="gallery-container">
      <div class="thumbnails">
        <div class="thumb">Foto 1</div>
        <div class="thumb">Foto 2</div>
        <div class="thumb">Foto 3</div>
        <div class="thumb">Foto 4</div>
      </div>
      <div class="main-image">
        <div class="main-image-icon">👔</div>
        <div style="font-weight: 700; color: #4B5563;">Camisa Linho Pura — Areia Natural</div>
        <div style="font-size: 12px; color: #9CA3AF; margin-top: 4px;">Toque fresco e fibra natural premium</div>
      </div>
    </div>

    <!-- Coluna Direita: Buybox Oficial -->
    <div class="buybox">
      <div class="subtitle">Novo | +500 vendidos | Código: MLB98765432</div>
      <h1 class="ui-pdp-title">Camisa Linho Masculina Premium Manga Longa</h1>
      <div class="rating">★★★★★ 4.8 (142 avaliações)</div>

      <div class="price-container">
        <div class="original-price">R$ 349,00</div>
        <div class="ui-pdp-price">
          <span class="andes-money-amount__currency-symbol">R$</span>
          <span class="andes-money-amount__fraction">299</span>
          <span class="andes-money-amount__cents">00</span>
        </div>
        <div class="installments">em 10x R$ 29,90 sem juros</div>
      </div>

      <!-- Variações de Tamanho -->
      <div class="variations">
        <div class="var-label">Tamanho:</div>
        <div class="size-pills">
          <div class="size-pill">P</div>
          <div class="size-pill active">M</div>
          <div class="size-pill">G</div>
          <div class="size-pill">GG</div>
        </div>
      </div>

      <!-- Ações de Compra Reais -->
      <div class="actions-container">
        <button id="buy-now" class="btn-buy" type="button">Comprar agora</button>
        <button id="add-to-cart" class="btn-cart" type="button">Adicionar ao carrinho</button>
      </div>

      <div class="seller-info">
        <div><strong>Loja Oficial Homem Barato</strong> | MercadoLíder Platinum</div>
        <div style="margin-top: 4px; color: #00A650;">✓ Devolução grátis em até 30 dias</div>
      </div>
    </div>
  </div>

  <!-- Injeção do Content Script Oficial do Fortunato -->
  <script type="module" src="/content-script.js"></script>

</body>
</html>`;
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(html);
  }

  res.writeHead(404, { 'Content-Type': 'text/plain' });
  res.end('Not Found');
});

server.listen(PORT, () => {
  console.log(`[Mock PDP Server] Servindo PDP na porta ${PORT}: http://localhost:${PORT}/pdp`);
});
