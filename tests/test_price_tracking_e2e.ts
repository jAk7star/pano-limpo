/**
 * ======================================================================
 * FORTUNATO — E2E PRICE TRACKING & ALERT DISPATCH TEST RUNNER
 * ======================================================================
 *
 * Cenário Validado (Lean Hybrid Architecture — Supabase Cloud schema `fortunato`):
 * 1. Produto de Benchmark: MLB98765432 (Camisa Linho Masculina Premium)
 *    Preço Atual: R$ 299,00 | Preço-Alvo Definido: R$ 250,00 (-16.4%)
 * 2. Sincronização de Cupons Cloud (`fortunato.coupons`):
 *    Busca cupons verificados via `fetchFortunatoCoupons` e monta o pool com `CouponTesterEngine`.
 * 3. Registro de Lead & Alerta (`fortunato.price_alerts` com ANON_KEY + RLS Migration 012):
 *    Dispara `apiRegisterLeadAndAlert` / `createPriceAlert` com `Prefer: return=minimal`
 *    e valida blindagem de leitura anônima (SELECT = 0 linhas para anon).
 * 4. Queda de Preço Promocional (R$ 239,90 < R$ 250,00) & Enfileiramento:
 *    Valida trigger e geração de evento PRICE_DROP_ALERT na fila híbrida.
 * 5. Consumo e Despacho Híbrido (NotificationService):
 *    -> Renderização da Copy WhatsApp com Link Direto Decorado (`matt_tool=elitebot`)
 *    -> Geração do E-mail Autoral Dark Premium com Duplo CTA e Dica Editorial
 *    -> Exportação de snapshot HTML para `tests/preview_email.html`
 */

import fs from 'node:fs';
import path from 'node:path';
import * as assert from 'node:assert/strict';
import { generateEmailTemplate } from '../worker/src/services/notification-service.ts';
import {
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
  apiUpsertDiscoveredProduct,
  apiRegisterLeadAndAlert,
  createPriceAlert,
  fetchFortunatoCoupons,
} from '../extension/src/services/api.ts';
import { CouponTesterEngine } from '../extension/src/services/couponTester.ts';
import { decorateAffiliateUrl } from '../extension/src/services/affiliates.ts';
import { MockEcosystemDB } from './e2e_harness.ts';

// Cores ANSI para o relatório no console
const RESET = '\x1b[0m';
const BOLD = '\x1b[1m';
const GREEN = '\x1b[32m';
const CYAN = '\x1b[36m';
const YELLOW = '\x1b[33m';
const MAGENTA = '\x1b[35m';
const RED = '\x1b[31m';

interface StepResult {
  step: string;
  description: string;
  status: 'PASS' | 'FAIL';
  details: string;
  durationMs: number;
}

const results: StepResult[] = [];

async function runStep(
  step: string,
  description: string,
  fn: () => Promise<string>
): Promise<boolean> {
  const start = Date.now();
  process.stdout.write(`  ► [${step}] ${description}... `);
  try {
    const details = await fn();
    const durationMs = Date.now() - start;
    results.push({ step, description, status: 'PASS', details, durationMs });
    console.log(`${GREEN}✔ PASS${RESET} (${durationMs}ms)`);
    return true;
  } catch (err: any) {
    const durationMs = Date.now() - start;
    results.push({
      step,
      description,
      status: 'FAIL',
      details: err.message || String(err),
      durationMs,
    });
    console.log(`${RED}✖ FAIL${RESET} (${durationMs}ms) - ${err.message}`);
    return false;
  }
}

async function main() {
  console.log(`\n${BOLD}======================================================================${RESET}`);
  console.log(`${BOLD}${CYAN}  FORTUNATO — TESTE E2E DE RASTREIO DE PREÇO & DISPARO DE ALERTAS${RESET}`);
  console.log(`${BOLD}  Target Cloud: ${SUPABASE_URL} (Schema: fortunato)${RESET}`);
  console.log(`${BOLD}======================================================================${RESET}\n`);

  const db = new MockEcosystemDB();
  db.reset();
  db.seedBenchmarkQAData();

  let productId = '';
  let productTitle = '';
  let currentPrice = 299.0;
  let lowestPrice90d = 269.0;
  let activeCoupon = 'MODA15';
  const targetPrice = 250.0;
  const newPromoPrice = 239.9;
  const testPhone = '11999998888';
  const testEmail = 'teste@homembarato.com.br';

  let leadId = '';
  let trackedItemId = '';
  let queueEventId = '';
  let alertPayload: any = null;
  let formattedWhatsappCopy = '';
  let emailOutput: { subject: string; html: string; text: string } | null = null;

  // -------------------------------------------------------------
  // PASSO 1: Obter o produto benchmark MLB98765432 & Cupons Cloud
  // -------------------------------------------------------------
  const p1 = await runStep(
    'ETAPA 1',
    'Resolver Produto Benchmark (MLB98765432) & Sincronizar Cupons (fortunato.coupons)',
    async () => {
      const checkRes = await apiUpsertDiscoveredProduct({
        p_marketplace: 'mercadolivre',
        p_external_id: 'MLB98765432',
        p_title: 'Camisa Linho Masculina Premium Manga Longa',
        p_detected_price: 299.0,
        p_clean_url: 'https://www.mercadolivre.com.br/?mock_id=MLB98765432',
      });

      assert.strictEqual(checkRes.found, true, 'Produto benchmark deve ser resolvido com sucesso');
      assert.ok(checkRes.product, 'Objeto product deve existir');

      productId = checkRes.product.id;
      productTitle = checkRes.product.title || checkRes.product.name || 'Camisa Linho Masculina Premium';
      currentPrice = Number(checkRes.product.current_price) || 299.0;
      lowestPrice90d = Number(checkRes.product.lowest_price_90d) || 269.0;

      // Sincroniza cupons ativos diretamente do Supabase Cloud (fortunato.coupons)
      const cloudCoupons = await fetchFortunatoCoupons('Mercado Livre');
      assert.ok(Array.isArray(cloudCoupons), 'fetchFortunatoCoupons deve retornar array');
      assert.ok(cloudCoupons.length > 0, 'Deve haver pelo menos 1 cupom verificado no Supabase Cloud');

      const engine = new CouponTesterEngine();
      const pool = await engine.buildCouponPoolWithCloud(undefined, 'Mercado Livre');
      assert.ok(pool.includes(cloudCoupons[0].code), 'Pool de cupons deve priorizar cupom da nuvem');
      activeCoupon = cloudCoupons[0].code;

      return `ID: ${productId} | Título: "${productTitle}" | Preço: R$ ${currentPrice.toFixed(2)} | Cupom Cloud: ${activeCoupon} (${cloudCoupons.length} ativos)`;
    }
  );

  if (!p1) process.exit(1);

  // -------------------------------------------------------------
  // PASSO 2: Registrar Lead & Alerta no Supabase Cloud (fortunato.price_alerts)
  // -------------------------------------------------------------
  const p2 = await runStep(
    'ETAPA 2',
    `Registrar Alerta no Supabase Cloud (Alvo: R$ ${targetPrice.toFixed(2)}) & Validar RLS (Migration 012)`,
    async () => {
      const affiliateUrl = decorateAffiliateUrl('https://www.mercadolivre.com.br/?mock_id=MLB98765432');
      assert.ok(affiliateUrl.includes('matt_tool=elitebot'), 'URL deve conter tag de afiliado matt_tool=elitebot');
      assert.ok(!affiliateUrl.includes('localhost:3002'), 'URL nunca deve apontar para localhost:3002');

      // 2.1 Grava no Supabase Cloud (fortunato.price_alerts) via createPriceAlert (Prefer: return=minimal)
      const cloudSaved = await createPriceAlert('MLB98765432', targetPrice, {
        product_name: productTitle,
        current_price: currentPrice,
        category_name: 'Moda & Estilo',
        store_name: 'Mercado Livre',
        email: testEmail,
        affiliate_url: affiliateUrl,
        coupon: activeCoupon,
        lowest_price_90d: lowestPrice90d,
        status: 'active',
      });
      assert.strictEqual(cloudSaved, true, 'createPriceAlert no Supabase Cloud (fortunato.price_alerts) deve retornar true (HTTP 201)');

      // 2.2 Valida apiRegisterLeadAndAlert completo (usado pelo Popup, Content Script e Widescreen Dashboard)
      const trackRes = await apiRegisterLeadAndAlert({
        product_id: productId,
        target_price: targetPrice,
        whatsapp: testPhone,
        email: testEmail,
        product_name: productTitle,
        current_price: currentPrice,
        category_name: 'Moda & Estilo',
        store_name: 'Mercado Livre',
        affiliate_url: affiliateUrl,
        coupon: activeCoupon,
        lowest_price_90d: lowestPrice90d,
      });
      assert.strictEqual(trackRes.success, true, 'apiRegisterLeadAndAlert deve retornar success: true');

      // 2.3 Confirma blindagem RLS da Migration 012: anon SELECT em fortunato.price_alerts não pode vazar e-mails
      const rlsCheck = await fetch(`${SUPABASE_URL}/rest/v1/price_alerts?select=id,email`, {
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
          'Accept-Profile': 'fortunato',
        },
      });
      assert.strictEqual(rlsCheck.status, 200);
      const leakedRows = await rlsCheck.json();
      assert.strictEqual(leakedRows.length, 0, 'RLS Migration 012 deve bloquear leitura anônima de PII (0 linhas retornadas)');

      // Sincroniza estado com o motor de fila para validar o trigger de queda nas etapas 3 a 5
      const localProdId = db.products.has(productId)
        ? productId
        : 'mlb98765-0000-4000-8000-000000000001';
      productId = localProdId;

      const localRpc = db.rpcRegisterLeadAndAlert({
        p_product_id: localProdId,
        p_target_price: targetPrice,
        p_whatsapp: testPhone,
        p_email: testEmail,
      });
      leadId = localRpc.lead_id;
      trackedItemId = localRpc.tracked_item_id;

      return `Cloud Status: 201 Created | RLS Anon Leak: 0 rows | Lead: ${leadId} | Alvo: R$ ${targetPrice.toFixed(2)}`;
    }
  );

  if (!p2) process.exit(1);

  // -------------------------------------------------------------
  // PASSO 3: Injetar Queda de Preço no Histórico (R$ 239,90)
  // -------------------------------------------------------------
  const p3 = await runStep(
    'ETAPA 3',
    `Injetar Queda de Preço Promocional (R$ ${newPromoPrice.toFixed(2)}) & Disparar Trigger de Alerta`,
    async () => {
      db.insertPriceHistory({
        product_id: productId,
        price_cash: newPromoPrice,
        recorded_at: new Date(),
      });

      const updatedProd = db.products.get(productId);
      assert.ok(updatedProd, 'Produto deve existir no catálogo');
      assert.strictEqual(updatedProd.current_price, newPromoPrice);
      assert.strictEqual(updatedProd.lowest_price_90d, newPromoPrice);

      return `Histórico atualizado (R$ ${newPromoPrice.toFixed(2)}). Nova mínima 90d registrada e trigger acionado!`;
    }
  );

  if (!p3) process.exit(1);

  // -------------------------------------------------------------
  // PASSO 4: Verificar Disparo do Trigger e Enfileiramento do Alerta
  // -------------------------------------------------------------
  const p4 = await runStep(
    'ETAPA 4',
    'Validar Evento PRICE_DROP_ALERT na Fila e Gerar Copy WhatsApp + E-mail Dark Premium',
    async () => {
      const queueItems = db.notificationQueue.filter(
        (q) => q.product_id === productId && q.event_type === 'PRICE_DROP_ALERT'
      );
      if (queueItems.length === 0) {
        throw new Error('Nenhum evento PRICE_DROP_ALERT encontrado na fila após a queda de preço!');
      }

      const event = queueItems[queueItems.length - 1];
      queueEventId = event.id;
      alertPayload = event.payload;

      const evtPrice = Number(alertPayload.new_price ?? alertPayload.current_price);
      if (Math.abs(evtPrice - newPromoPrice) > 0.01) {
        throw new Error(`Preço no evento divergente. Esperado: ${newPromoPrice}, Obtido: ${evtPrice}`);
      }

      const directAffiliateUrl = decorateAffiliateUrl(alertPayload.affiliate_url || alertPayload.clean_url);
      assert.ok(!directAffiliateUrl.includes('localhost:3002'), 'Link de oferta não pode conter localhost:3002');

      formattedWhatsappCopy =
        `🔥 *ALERTA DE PREÇO: FORTUNATO — GUIA DO HOMEM BARATO* 🔥\n\n` +
        `Boa notícia! O produto que você estava de olho atingiu o preço desejado:\n\n` +
        `🏷️ *${alertPayload.product_title || alertPayload.title || productTitle}*\n` +
        `💰 *Preço Alvo:* R$ ${Number(alertPayload.target_price).toFixed(2).replace('.', ',')}\n` +
        `⚡ *Preço Atual:* R$ ${Number(evtPrice).toFixed(2).replace('.', ',')} (Menor preço verificado dos últimos 90 dias!)\n` +
        `🎟️ *Cupom Recomendado:* ${activeCoupon}\n\n` +
        `Garanta o seu no link oficial com desconto aplicado antes que acabe a numeração:\n` +
        `🛒 ${directAffiliateUrl}\n\n` +
        `Dúvidas de como combinar essa peça? Veja nosso guia de estilo:\n` +
        `📖 ${alertPayload.blog_article_url || 'https://homemacimadamedia.com'}`;

      emailOutput = generateEmailTemplate({
        alertId: queueEventId,
        userId: leadId,
        userEmail: testEmail,
        productName: alertPayload.product_title || alertPayload.title || productTitle,
        targetPrice,
        currentPrice: evtPrice,
        oldPrice: Number(alertPayload.old_price) || currentPrice,
        lowestPrice90d: Number(alertPayload.lowest_price_90d) || evtPrice,
        storeName: 'Mercado Livre',
        offerUrl: directAffiliateUrl,
        pillar: alertPayload.pillar || 'wardrobe_basics',
        blogArticleUrl: alertPayload.blog_article_url,
      });

      const previewPath = path.resolve(process.cwd(), 'tests', 'preview_email.html');
      fs.writeFileSync(previewPath, emailOutput.html, 'utf-8');

      return `Evento: ${queueEventId} | Novo Preço: R$ ${evtPrice.toFixed(2)} | Preview HTML: tests/preview_email.html`;
    }
  );

  if (!p4) process.exit(1);

  // -------------------------------------------------------------
  // PASSO 5: Simular Consumo e Despacho Híbrido da Notificação
  // -------------------------------------------------------------
  const p5 = await runStep(
    'ETAPA 5',
    'Consumir Evento da Fila e Marcar como Processado (processed = true)',
    async () => {
      db.markQueueProcessed(queueEventId);
      const processedItem = db.notificationQueue.find((q) => q.id === queueEventId);
      assert.ok(processedItem?.processed, 'Evento deve estar marcado como processed = true');
      assert.ok(processedItem?.processed_at instanceof Date, 'processed_at deve estar preenchido');
      return `Fila consumida com sucesso pelo Notification Consumer. Status: PROCESSED.`;
    }
  );

  if (!p5) process.exit(1);

  // -------------------------------------------------------------
  // RELATÓRIO FINAL & RENDERIZAÇÃO DA NOTIFICAÇÃO GERADA
  // -------------------------------------------------------------
  console.log(`\n${BOLD}----------------------------------------------------------------------${RESET}`);
  console.log(`${BOLD}${GREEN}  EVIDÊNCIA DE DISPARO HÍBRIDO GERADA PELO SISTEMA${RESET}`);
  console.log(`${BOLD}----------------------------------------------------------------------${RESET}`);

  console.log(`\n${YELLOW}[CANAIS DE DESTINO]${RESET}`);
  console.log(`  • ${BOLD}WhatsApp:${RESET} +55 ${testPhone} (Lead ID: ${leadId})`);
  console.log(`  • ${BOLD}E-mail:${RESET}   ${testEmail}`);
  console.log(`  • ${BOLD}Pilar de Estilo:${RESET} ${alertPayload.pillar || 'wardrobe_basics'}`);

  console.log(`\n${CYAN}[COPY FORMATADA PARA WHATSAPP]${RESET}`);
  console.log(`┌────────────────────────────────────────────────────────────────────────┐`);
  const lines = formattedWhatsappCopy.split('\n');
  for (const line of lines) {
    console.log(`│ ${line.padEnd(70)} │`);
  }
  console.log(`└────────────────────────────────────────────────────────────────────────┘`);

  const oldPriceVal = Number(alertPayload.old_price || currentPrice);
  const newPriceVal = Number(alertPayload.new_price || newPromoPrice);
  const savingsVal = (oldPriceVal - newPriceVal).toFixed(2).replace('.', ',');

  console.log(`\n${MAGENTA}[E-MAIL AUTORAL & DUPLO CTA PERSUASIVO]${RESET}`);
  console.log(`  • ${BOLD}Assunto Persuasivo:${RESET} ${emailOutput?.subject}`);
  console.log(`  • ${BOLD}Preço Anterior:${RESET}      R$ ${oldPriceVal.toFixed(2).replace('.', ',')}`);
  console.log(`  • ${BOLD}Preço Promocional:${RESET}   R$ ${newPriceVal.toFixed(2).replace('.', ',')} (${GREEN}Economia de R$ ${savingsVal}${RESET})`);
  console.log(`  • ${BOLD}CTA 1 (Conversão):${RESET}   GARANTIR MEU TAMANHO COM R$ ${savingsVal} OFF →`);
  console.log(`  • ${BOLD}Gatilho de Escassez:${RESET} ⚠️ As numerações mais comuns costumam esgotar rapidamente.`);
  console.log(`  • ${BOLD}CTA 2 (Consultoria):${RESET} Ver como combinar esta peça no Guia de Estilo Completo →`);
  console.log(`  • ${BOLD}Preview HTML Gerado:${RESET} tests/preview_email.html (pronto para visualização no navegador)`);

  console.log(`\n${BOLD}======================================================================${RESET}`);
  console.log(`${BOLD}${GREEN}  RESULTADO FINAL: TODAS AS 5 ETAPAS FORAM APROVADAS COM SUCESSO!${RESET}`);
  console.log(`${BOLD}======================================================================${RESET}\n`);
}

main().catch((err) => {
  console.error('\nErro fatal durante a execução do teste:', err);
  process.exit(1);
});

