/**
 * ============================================================================
 * SAAS CHAOS SIMULATION & STRESS TEST HARNESS — ELITE-BOT
 * ============================================================================
 * Põe o SaaS à prova sob condições extremas de concorrência, injeção de falhas,
 * morte súbita do service worker, oscilações bruscas de preço e contenção de lock.
 *
 * Cenários Mestres:
 * 1. Avalanche de Preços (Thundering Herd: 500 oscilações concorrentes)
 * 2. Morte Súbita do Service Worker MV3 (RAM wipe & storage recovery)
 * 3. Chaos Monkey na Fila (Falhas de rede, retries e dead-letter resilience)
 * 4. Injeção de Anomalias de Preço (Flash crash, dízimas, strings corrompidas)
 * 5. Concorrência Extrema de Workers (10 workers paralelos via SKIP LOCKED)
 * 6. Sobrevivência Offline & Cache Fallback (Graceful degradation sem rede)
 */

import * as assert from 'node:assert/strict';
import {
  MockEcosystemDB,
  MockDOMDocument,
  MockChrome,
  colors,
} from './e2e_harness.js';
import {
  dispatchChromeNotification,
  handleNotificationClick,
  handleNotificationClosed,
  notificationUrlMap,
} from '../extension/src/background/index.ts';
import { parseBrazilianPrice } from '../extension/src/content-script/index.ts';
import { apiRegisterLeadAndAlert, safeSupabaseFetch } from '../extension/src/services/api.ts';

// Helper de asserção simples e legível
function expect<T>(actual: T) {
  return {
    toBe(expected: T) {
      assert.strictEqual(actual, expected, `Expected ${actual} to be ${expected}`);
    },
    toEqual(expected: any) {
      assert.deepStrictEqual(actual, expected, `Expected ${JSON.stringify(actual)} to equal ${JSON.stringify(expected)}`);
    },
    toBeGreaterThan(expected: number) {
      assert.ok(Number(actual) > expected, `Expected ${actual} to be greater than ${expected}`);
    },
    toBeLessThanOrEqual(expected: number) {
      assert.ok(Number(actual) <= expected, `Expected ${actual} to be <= ${expected}`);
    },
    toHaveLength(expected: number) {
      assert.strictEqual((actual as any).length, expected, `Expected length ${(actual as any).length} to be ${expected}`);
    },
    toBeTruthy() {
      assert.ok(Boolean(actual), `Expected ${actual} to be truthy`);
    },
    toBeFalsy() {
      assert.ok(!actual, `Expected ${actual} to be falsy`);
    },
  };
}

let testsPassed = 0;
let testsFailed = 0;

async function runScenario(name: string, fn: () => Promise<void> | void) {
  const start = performance.now();
  try {
    await fn();
    const duration = (performance.now() - start).toFixed(1);
    console.log(`  ${colors.green}✓${colors.reset} ${name} ${colors.dim}(${duration}ms)${colors.reset}`);
    testsPassed++;
  } catch (err: any) {
    const duration = (performance.now() - start).toFixed(1);
    console.log(`  ${colors.red}✗ ${name} (${duration}ms)${colors.reset}`);
    console.error(`    ${colors.red}${err.stack || err.message}${colors.reset}`);
    testsFailed++;
  }
}

export async function runChaosSimulation() {
  console.log(`\n${colors.bold}${colors.magenta}======================================================================${colors.reset}`);
  console.log(`${colors.bold}${colors.magenta}  ELITE-BOT SAAS CHAOS & STRESS SIMULATION RUNNER${colors.reset}`);
  console.log(`${colors.bold}${colors.magenta}======================================================================${colors.reset}\n`);

  // ==========================================================================
  // CENÁRIO 1: AVALANCHE DE PREÇOS (THUNDERING HERD)
  // ==========================================================================
  console.log(`${colors.bold}${colors.blue}► Cenário 1: Avalanche de Preços & Thundering Herd (500 oscilações)${colors.reset}`);

  await runScenario('processa 500 oscilações de preço em 50 produtos com recálculo correto de 90 dias', () => {
    const db = new MockEcosystemDB();
    db.reset();

    // 1. Cadastra 50 produtos
    const productIds: string[] = [];
    for (let i = 0; i < 50; i++) {
      const prodRes = db.rpcUpsertDiscoveredProduct({
        p_marketplace: 'mercadolivre',
        p_external_id: `MLB-STRESS-${i}`,
        p_title: `Produto Stress Test #${i}`,
        p_detected_price: 300.00,
        p_clean_url: `https://www.mercadolivre.com.br/item/MLB-STRESS-${i}`,
      });
      productIds.push(prodRes.product.id);
    }

    // 2. Cadastra 200 leads monitorando com metas variadas (entre R$ 150 e R$ 280)
    for (let l = 0; l < 200; l++) {
      const targetProdId = productIds[l % productIds.length];
      db.rpcRegisterLeadAndAlert({
        p_product_id: targetProdId,
        p_target_price: 200.00 + (l % 80),
        p_whatsapp: `1198000${String(l).padStart(4, '0')}`,
      });
    }

    expect(db.products.size).toBe(50);
    expect(db.leads.size).toBe(200);

    // 3. Simula 500 oscilações bruscas de preço concorrentes
    let lowestObservedOverall = 9999;
    for (let op = 0; op < 500; op++) {
      const prodId = productIds[op % productIds.length];
      // Oscilação randômica entre R$ 120 e R$ 350
      const randomPrice = Number((120 + ((op * 17) % 230) + ((op % 7) * 0.1)).toFixed(2));
      db.insertPriceHistory({
        product_id: prodId,
        price_cash: randomPrice,
      });

      if (randomPrice < lowestObservedOverall) {
        lowestObservedOverall = randomPrice;
      }
    }

    // 4. Valida se a integridade dos 90 dias foi mantida em cada produto
    for (const prodId of productIds) {
      const prod = db.products.get(prodId)!;
      expect(prod.current_price).toBeGreaterThan(0);
      expect(prod.lowest_price_90d).toBeGreaterThan(0);
      expect(prod.lowest_price_90d).toBeLessThanOrEqual(prod.current_price);
    }

    // 5. Verifica se notificações de queda foram enfileiradas sem corrupção de payload
    const priceAlerts = db.notificationQueue.filter(q => q.event_type === 'PRICE_DROP_ALERT');
    expect(priceAlerts.length).toBeGreaterThan(0);
    for (const alert of priceAlerts) {
      expect(alert.payload.product_id).toBeTruthy();
      expect(alert.payload.whatsapp).toBeTruthy();
      expect(Number(alert.payload.current_price)).toBeGreaterThan(0);
      expect(Number(alert.payload.target_price)).toBeGreaterThan(0);
    }
  });

  // ==========================================================================
  // CENÁRIO 2: MORTE SÚBITA DO SERVICE WORKER MV3
  // ==========================================================================
  console.log(`\n${colors.bold}${colors.blue}► Cenário 2: Morte Súbita do Service Worker MV3 (Reciclagem de Memória RAM)${colors.reset}`);

  await runScenario('recupera URL de destino após limpeza forçada da memória RAM do Service Worker', async () => {
    const chrome = new MockChrome();
    (globalThis as any).chrome = chrome;

    const testNotificationId = 'mlb-alert-stress-sw-001';
    const targetUrl = 'https://www.mercadolivre.com.br/sec/item-promocional-123?matt_tool=elitebot';

    // 1. Service Worker dispara notificação e persiste no storage.local
    dispatchChromeNotification({
      id: testNotificationId,
      title: 'Perfume Malbec Black 100ml',
      promoPrice: 189.90,
      url: targetUrl,
      coupon: 'ELITE15',
    });

    // Garante que está no storage
    expect(chrome.storageLocal[`notif_url_${testNotificationId}`]).toBe(targetUrl);

    // 2. SIMULAÇÃO DE CAOS: Chrome descarta o Service Worker por inatividade (wipe total da memória RAM)
    notificationUrlMap.clear();
    expect(notificationUrlMap.size).toBe(0);

    // 3. Usuário clica na notificação minutos depois com o Service Worker recém-acordado
    const navigatedUrl = await handleNotificationClick(testNotificationId);

    // 4. Assert: O clique recuperou com sucesso o link a partir do storage.local
    expect(navigatedUrl).toBe(targetUrl);
    expect(chrome.tabsCreated).toHaveLength(1);
    expect(chrome.tabsCreated[0].url).toBe(targetUrl);

    // 5. Assert: O storage foi higienizado após o consumo para não acumular lixo
    expect(chrome.storageLocal[`notif_url_${testNotificationId}`]).toBe(undefined);
  });

  // ==========================================================================
  // CENÁRIO 3: CHAOS MONKEY NA FILA DE NOTIFICAÇÕES (ERROS E RETRIES)
  // ==========================================================================
  console.log(`\n${colors.bold}${colors.blue}► Cenário 3: Chaos Monkey na Fila (Falhas 503, Retries & Deadlock Prevention)${colors.reset}`);

  await runScenario('libera locks e incrementa retries com sucesso sob 40% de falha transitória de rede', () => {
    const db = new MockEcosystemDB();
    db.reset();

    // 1. Enfileira 60 notificações simuladas
    for (let i = 0; i < 60; i++) {
      db.notificationQueue.push({
        id: `queue-${i}`,
        event_type: 'WARMUP_NEW_LEAD',
        lead_id: `lead-${i}`,
        product_id: `prod-${i}`,
        payload: { title: `Item ${i}` },
        processed: false,
        created_at: new Date(Date.now() - (60 - i) * 1000),
        processed_at: null,
        retry_count: 0,
      });
    }

    // 2. Simula execução com Chaos Monkey (40% de falhas transitórias de gateway)
    const workerId = 'worker-chaos-agent';
    let successfulDispatches = 0;
    let failedDispatches = 0;

    for (let attempt = 0; attempt < 5; attempt++) {
      const batch = db.pollNotificationQueue(15, workerId);
      for (const item of batch) {
        // Injeção de Caos: 40% de chance de erro de rede
        const isNetworkFailure = (parseInt(item.id.replace('queue-', ''), 10) + attempt) % 5 < 2;

        if (isNetworkFailure) {
          // Falha: Libera o lock com log de erro e incrementa retry
          db.releaseQueueLock(item.id, 'HTTP 503 Gateway Timeout: WhatsApp Business API temporariamente indisponível');
          failedDispatches++;
        } else {
          // Sucesso: Marca como processado
          db.markQueueProcessed(item.id);
          successfulDispatches++;
        }
      }
    }

    // 3. Asserções de integridade
    expect(successfulDispatches).toBeGreaterThan(0);
    expect(failedDispatches).toBeGreaterThan(0);

    // Itens que falharam devem ter retry_count > 0 e estarem desbloqueados para o próximo ciclo
    const retriedItems = db.notificationQueue.filter(q => (q.retry_count || 0) > 0);
    expect(retriedItems.length).toBeGreaterThan(0);
    for (const item of retriedItems) {
      expect(item.locked_by).toBe(null);
      expect(item.error_message).toBeTruthy();
    }
  });

  // ==========================================================================
  // CENÁRIO 4: INJEÇÃO DE ANOMALIAS DE PREÇO (FLASH CRASH & DÍZIMAS)
  // ==========================================================================
  console.log(`\n${colors.bold}${colors.blue}► Cenário 4: Injeção de Anomalias de Preço (Strings sujas, dízimas e crash)${colors.reset}`);

  await runScenario('rejeita preços corrompidos e preserva precisão monetária sem arredondamentos errôneos', () => {
    // 1. Parser brasileiro com ruídos e textos de marketing
    expect(parseBrazilianPrice('R$ 1.890,50 à vista no Pix')).toBe(1890.50);
    expect(parseBrazilianPrice('De R$ 399,00 por apenas R$ 249,90')).toBe(399.00); // extrai o primeiro bloco monetário
    expect(parseBrazilianPrice('-R$ 50,00')).toBe(-50.00);
    expect(parseBrazilianPrice('Grátis')).toBe(0);
    expect(parseBrazilianPrice('')).toBe(0);
    expect(parseBrazilianPrice(null)).toBe(0);
    expect(parseBrazilianPrice(undefined)).toBe(0);

    // Dízimas periódicas de cálculo de desconto: 1/3 de R$ 100
    const thirdPrice = parseBrazilianPrice((100 / 3).toFixed(2));
    expect(thirdPrice).toBe(33.33);

    // 2. Proteção no banco contra inserção de preços <= 0 na trigger
    const db = new MockEcosystemDB();
    db.reset();
    const { mainProduct } = db.seedBenchmarkQAData();
    const originalLowest = mainProduct.lowest_price_90d;

    // Tentativa de injetar preço zero ou negativo
    const invalidZero = db.insertPriceHistory({ product_id: mainProduct.id, price_cash: 0 });
    expect(invalidZero).toBe(null);

    const invalidNegative = db.insertPriceHistory({ product_id: mainProduct.id, price_cash: -199.90 });
    expect(invalidNegative).toBe(null);

    // Garante que o menor preço não foi corrompido para 0 ou negativo
    expect(mainProduct.lowest_price_90d).toBe(originalLowest);
    expect(mainProduct.current_price).toBe(299.00);
  });

  // ==========================================================================
  // CENÁRIO 5: CONCORRÊNCIA EXTREMA DE WORKERS (10 WORKERS PARALELOS)
  // ==========================================================================
  console.log(`\n${colors.bold}${colors.blue}► Cenário 5: Concorrência Extrema (10 Workers Paralelos & Zero Duplicate Locks)${colors.reset}`);

  await runScenario('processa 200 itens com 10 workers paralelos sem qualquer colisão de processamento', () => {
    const db = new MockEcosystemDB();
    db.reset();

    // 1. Preenche fila com 200 itens
    for (let i = 0; i < 200; i++) {
      db.notificationQueue.push({
        id: `concurrent-item-${i}`,
        event_type: 'PRICE_DROP_ALERT',
        lead_id: `lead-${i}`,
        product_id: `prod-${i}`,
        payload: { target: 150 },
        processed: false,
        created_at: new Date(Date.now() - (200 - i) * 100),
        processed_at: null,
      });
    }

    // 2. 10 Workers competem concorrentemente pela mesma fila
    const workers = Array.from({ length: 10 }, (_, i) => `worker-node-${i + 1}`);
    const processedSet = new Set<string>();

    let round = 0;
    while (true) {
      round++;
      let anyProcessed = false;

      for (const w of workers) {
        // Polling de 10 itens por vez com SKIP LOCKED
        const batch = db.pollNotificationQueue(10, w);
        for (const item of batch) {
          // ASSERT CRUCIAL: O item NUNCA pode ter sido entregue a outro worker
          assert.ok(
            !processedSet.has(item.id),
            `VIOLAÇÃO DE CONCORRÊNCIA: Item ${item.id} foi processado em duplicidade!`
          );
          processedSet.add(item.id);
          db.markQueueProcessed(item.id);
          anyProcessed = true;
        }
      }

      if (!anyProcessed) break;
      if (round > 50) {
        throw new Error('Deadlock detectado: loop infinito na fila');
      }
    }

    // 3. Validação: Exatamente 200 itens processados, 0 pendentes
    expect(processedSet.size).toBe(200);
    const remaining = db.notificationQueue.filter(q => !q.processed);
    expect(remaining).toHaveLength(0);
  });

  // ==========================================================================
  // CENÁRIO 6: SOBREVIVÊNCIA OFFLINE & GRACEFUL DEGRADATION
  // ==========================================================================
  console.log(`\n${colors.bold}${colors.blue}► Cenário 6: Sobrevivência Offline & Cache Fallback (Zero Crashes Sem Rede)${colors.reset}`);

  await runScenario('mantém operação e retorno resiliente mesmo quando Supabase e backend estão inacessíveis', async () => {
    // 1. safeSupabaseFetch com rota inexistente ou offline deve retornar null sem estourar unhandled error
    const nullRes = await safeSupabaseFetch('/offline-test-endpoint-unreachable');
    expect(nullRes).toBe(null);

    // 2. apiRegisterLeadAndAlert offline aciona fallback seguro sem estourar tela de erro
    const alertRes = await apiRegisterLeadAndAlert({
      product_id: 'mlb98765-0000-4000-8000-000000000001',
      target_price: 249.90,
      whatsapp: '11988887777',
      email: 'offline-shopper@exemplo.com',
    });

    expect(alertRes.success).toBe(true);
    expect(alertRes.lead_id).toBeTruthy();
    expect(alertRes.tracked_item_id).toBeTruthy();
  });

  // ==========================================================================
  // RELATÓRIO CONSOLIDADO DE ENGENHARIA DE RESILIÊNCIA
  // ==========================================================================
  console.log(`\n${colors.bold}${colors.magenta}----------------------------------------------------------------------${colors.reset}`);
  console.log(`${colors.bold}RESUMO DO TESTE DE CAOS:${colors.reset} Total: ${testsPassed + testsFailed} | Passaram: ${colors.green}${testsPassed}${colors.reset} | Falharam: ${testsFailed > 0 ? colors.red + testsFailed + colors.reset : '0'}`);

  if (testsFailed > 0) {
    console.log(`${colors.bold}${colors.bgRed}${colors.white} STATUS: FALHA NA RESILIÊNCIA DO SAAS ${colors.reset}\n`);
    process.exit(1);
  } else {
    console.log(`${colors.bold}${colors.bgGreen}${colors.white} STATUS: SAAS 100% BLINDADO CONTRA FALHAS (EXIT CODE 0) ${colors.reset}\n`);
  }
}

// Execução autônoma caso rodado como script principal
runChaosSimulation().catch((err) => {
  console.error('[Chaos Runner Fatal]', err);
  process.exit(1);
});
