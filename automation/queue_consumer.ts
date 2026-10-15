import { Pool, PoolClient } from 'pg';

/**
 * Queue Consumer for Elite-Bot / Homem Acima da Média
 * 
 * Safely processes pending notifications from `public.notification_queue`
 * using PostgreSQL's `FOR UPDATE SKIP LOCKED` row-level locking.
 * 
 * Handled Events:
 * - WARMUP_NEW_LEAD: Formats educational masculine styling advice with blog link.
 * - PRICE_DROP_ALERT: Formats urgent price alert with verified affiliate link and 90-day low.
 */

export interface ConsumerConfig {
  dbUrl?: string;
  intervalMs?: number;
  batchSize?: number;
  once?: boolean;
  whatsappApiUrl?: string;
  whatsappApiKey?: string;
}

export interface QueuePayload {
  product_title?: string;
  title?: string;
  target_price?: number | string;
  current_price?: number | string;
  lowest_price_90d?: number | string;
  affiliate_url?: string;
  blog_article_url?: string;
  whatsapp?: string;
  phone?: string;
  email?: string;
  [key: string]: any;
}

export interface QueueItemRow {
  id: string;
  event_type: 'WARMUP_NEW_LEAD' | 'PRICE_DROP_ALERT' | string;
  lead_id: string | null;
  product_id: string | null;
  payload: QueuePayload;
  created_at: Date | string;
  whatsapp?: string | null;
  email?: string | null;
  product_title?: string | null;
  current_price?: number | string | null;
  lowest_price_90d?: number | string | null;
  affiliate_url?: string | null;
  blog_article_url?: string | null;
}

export interface DispatchRecord {
  id: string;
  eventType: string;
  recipient: string;
  messageText: string;
  timestamp: Date;
}

// In-memory record of recent dispatches (useful for inspection and testing)
export const dispatchHistory: DispatchRecord[] = [];

/**
 * Generates the WhatsApp copy for WARMUP_NEW_LEAD
 */
export function generateWarmupCopy(payload: Record<string, any>): string {
  const title = payload.product_title || payload.title || 'Produto Selecionado';
  const blogUrl = payload.blog_article_url || 'https://homemacimadamedia.com.br/blog';

  return [
    `Fala meu caro! Aqui é o consultor de estilo do Homem Acima da Média. 👊`,
    ``,
    `Vi que você começou a monitorar o produto:`,
    `👟 *${title}*`,
    ``,
    `Sei que antes de comprar bate aquela dúvida clássica: *"Como eu combino isso no dia a dia sem parecer arrumado demais?"* ou *"Qual o caimento ideal?"*.`,
    ``,
    `Pra você não errar na escolha e já saber exatamente como usar quando o preço baixar, preparei este guia prático no nosso blog:`,
    `🔗 ${blogUrl}`,
    ``,
    `Assim que o radar detectar uma queda de preço para a sua meta, te aviso aqui no WhatsApp na hora. Abraço!`,
  ].join('\n');
}

/**
 * Generates the WhatsApp copy for PRICE_DROP_ALERT
 */
export function generatePriceDropCopy(payload: Record<string, any>): string {
  const title = payload.product_title || payload.title || 'Produto Selecionado';
  const targetFormatted = Number(payload.target_price || 0).toFixed(2).replace('.', ',');
  const currentFormatted = Number(payload.current_price || 0).toFixed(2).replace('.', ',');
  const affiliateUrl = payload.affiliate_url || 'https://homemacimadamedia.com.br';
  const blogUrl = payload.blog_article_url || 'https://homemacimadamedia.com.br/blog';

  return [
    `🔥 *ALERTA DE PREÇO: HOMEM ACIMA DA MÉDIA* 🔥`,
    ``,
    `Boa notícia! O produto que você estava de olho atingiu o preço desejado:`,
    ``,
    `🏷️ *${title}*`,
    `💰 *Preço Alvo:* R$ ${targetFormatted}`,
    `⚡ *Preço Atual:* R$ ${currentFormatted} (Menor preço verificado dos últimos 90 dias!)`,
    ``,
    `Garanta o seu no link oficial com desconto aplicado antes que acabe a numeração ou o estoque promocional:`,
    `🛒 ${affiliateUrl}`,
    ``,
    `Dúvidas de como combinar essa peça? Veja nosso guia de estilo:`,
    `📖 ${blogUrl}`,
  ].join('\n');
}

/**
 * Dispatches the message via WhatsApp provider or mock logger
 */
export async function dispatchMessage(
  recipient: string,
  messageText: string,
  eventType: string,
  config: ConsumerConfig
): Promise<void> {
  const apiUrl = config.whatsappApiUrl || process.env.WHATSAPP_API_URL || process.env.EVOLUTION_API_URL;
  const apiKey = config.whatsappApiKey || process.env.WHATSAPP_API_KEY || process.env.EVOLUTION_API_KEY;

  if (apiUrl) {
    try {
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(apiKey ? { 'apikey': apiKey, 'Authorization': `Bearer ${apiKey}` } : {}),
        },
        body: JSON.stringify({
          number: recipient,
          text: messageText,
          message: messageText,
        }),
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`WhatsApp API responded with status ${response.status}: ${errText}`);
      }
    } catch (err: any) {
      console.error(`[QueueConsumer] Failed sending WhatsApp dispatch to ${recipient}:`, err.message);
      throw err;
    }
  } else {
    // In local development or testing mode, log and record dispatch
    console.log(`\n======================================================`);
    console.log(`[DISPATCH] (${eventType}) -> WhatsApp: ${recipient}`);
    console.log(`------------------------------------------------------`);
    console.log(messageText);
    console.log(`======================================================\n`);
  }

  dispatchHistory.push({
    id: `disp-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    eventType,
    recipient,
    messageText,
    timestamp: new Date(),
  });
}

/**
 * Polls and processes a single batch using FOR UPDATE SKIP LOCKED
 */
export async function pollAndProcessBatch(pool: Pool, config: ConsumerConfig = {}): Promise<number> {
  const batchSize = config.batchSize || 10;
  const client: PoolClient = await pool.connect();

  try {
    await client.query('BEGIN');

    const selectQuery = `
      SELECT q.id,
             q.event_type,
             q.lead_id,
             q.product_id,
             q.payload,
             q.created_at,
             l.whatsapp,
             l.email,
             COALESCE(p.title, p.name, q.payload->>'product_title', q.payload->>'title') AS product_title,
             COALESCE(p.current_price, (q.payload->>'current_price')::numeric) AS current_price,
             COALESCE(p.lowest_price_90d, (q.payload->>'lowest_price_90d')::numeric) AS lowest_price_90d,
             COALESCE(p.affiliate_url, q.payload->>'affiliate_url') AS affiliate_url,
             COALESCE(p.blog_article_url, q.payload->>'blog_article_url') AS blog_article_url
        FROM public.notification_queue q
        LEFT JOIN public.leads l ON l.id = q.lead_id
        LEFT JOIN public.products p ON p.id = q.product_id
       WHERE processed = false
       ORDER BY q.created_at ASC
       LIMIT $1
         FOR UPDATE OF q SKIP LOCKED;
    `;

    const result = await client.query<QueueItemRow>(selectQuery, [batchSize]);
    const items = result.rows;

    if (items.length === 0) {
      await client.query('COMMIT');
      return 0;
    }

    console.log(`[QueueConsumer] Locked ${items.length} pending notification(s) for processing.`);

    for (const item of items) {
      const mergedPayload: QueuePayload = {
        ...(typeof item.payload === 'object' && item.payload !== null ? item.payload : {}),
        product_title: item.product_title || item.payload?.product_title || item.payload?.title,
        current_price: item.current_price ?? item.payload?.current_price,
        lowest_price_90d: item.lowest_price_90d ?? item.payload?.lowest_price_90d,
        affiliate_url: item.affiliate_url || item.payload?.affiliate_url,
        blog_article_url: item.blog_article_url || item.payload?.blog_article_url,
        whatsapp: item.whatsapp || item.payload?.whatsapp || item.payload?.phone,
        email: item.email || item.payload?.email,
      };

      try {
        let messageText = '';
        if (item.event_type === 'WARMUP_NEW_LEAD') {
          messageText = generateWarmupCopy(mergedPayload);
        } else if (item.event_type === 'PRICE_DROP_ALERT') {
          messageText = generatePriceDropCopy(mergedPayload);
        } else {
          throw new Error(`Unsupported event_type: ${item.event_type}`);
        }

        const recipientPhone = mergedPayload.whatsapp || mergedPayload.phone || 'UNKNOWN';

        // Dispatch notification
        await dispatchMessage(recipientPhone, messageText, item.event_type, config);

        // Mark row as processed
        await client.query(
          `UPDATE public.notification_queue
              SET processed = true,
                  processed_at = NOW(),
                  error_message = NULL
            WHERE id = $1`,
          [item.id]
        );

        console.log(`[QueueConsumer] Successfully processed event ${item.id} (${item.event_type})`);
      } catch (err: any) {
        console.error(`[QueueConsumer] Failed to process event ${item.id}:`, err.message);

        // Record failure and increment retry_count
        await client.query(
          `UPDATE public.notification_queue
              SET retry_count = retry_count + 1,
                  error_message = $2
            WHERE id = $1`,
          [item.id, err.message || String(err)]
        );
      }
    }

    await client.query('COMMIT');
    return items.length;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Starts the polling consumer loop
 */
export async function startConsumer(config: ConsumerConfig = {}): Promise<void> {
  const dbUrl = config.dbUrl ||
    process.env.DATABASE_URL ||
    'postgres://postgres:postgres@localhost:54322/postgres';

  const intervalMs = config.intervalMs || 30000;
  const isOnce = config.once || false;

  console.log(`[QueueConsumer] Initializing connection to ${dbUrl.replace(/:[^:@]*@/, ':****@')}...`);
  const pool = new Pool({
    connectionString: dbUrl,
    connectionTimeoutMillis: 5000,
    max: 5,
  });

  let isRunning = true;

  const shutdown = async () => {
    if (!isRunning) return;
    console.log('\n[QueueConsumer] Gracefully shutting down consumer...');
    isRunning = false;
    await pool.end();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  try {
    if (isOnce) {
      console.log('[QueueConsumer] Running single deterministic batch (--once)...');
      const processed = await pollAndProcessBatch(pool, config);
      console.log(`[QueueConsumer] Finished single batch. Processed: ${processed} item(s).`);
      await pool.end();
      return;
    }

    console.log(`[QueueConsumer] Started polling loop (interval: ${intervalMs}ms). Press Ctrl+C to stop.`);

    while (isRunning) {
      try {
        await pollAndProcessBatch(pool, config);
      } catch (loopErr: any) {
        console.error('[QueueConsumer] Polling cycle error:', loopErr.message);
      }

      if (isRunning) {
        await new Promise((resolve) => setTimeout(resolve, intervalMs));
      }
    }
  } catch (err: any) {
    console.error('[QueueConsumer] Fatal consumer error:', err);
    await pool.end();
    throw err;
  }
}

// Direct CLI Execution
if (typeof process !== 'undefined' && process.argv && process.argv[1]) {
  const isMain = process.argv[1].endsWith('queue_consumer.ts') ||
                 process.argv[1].endsWith('queue_consumer.js');

  if (isMain) {
    const args = process.argv.slice(2);
    const once = args.includes('--once');
    const intervalIndex = args.indexOf('--interval');
    let intervalMs = 30000;

    if (intervalIndex !== -1 && args[intervalIndex + 1]) {
      intervalMs = parseInt(args[intervalIndex + 1], 10);
    }

    startConsumer({ once, intervalMs }).catch((err) => {
      console.error('[QueueConsumer] Exit with error:', err);
      process.exit(1);
    });
  }
}
