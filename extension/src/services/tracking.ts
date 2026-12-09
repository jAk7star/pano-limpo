/**
 * Telemetria de funil sem PII (Passo 1 — Instrumentação).
 *
 * - anon_id: UUID aleatório por instalação (chrome.storage.local), sem cookies.
 * - E-mail NUNCA é enviado: apenas SHA-256(lower(trim(email))).
 * - Eventos vão para uma fila local; o Service Worker envia em lote para a RPC
 *   fortunato.track_events (alarm de 1 min + mensagem FLUSH_EVENTS).
 * - Respeita opt-out (ham_telemetry_opt_out).
 */

export type FunnelEvent =
  | 'pill_view'
  | 'pill_expand'
  | 'alert_submit'
  | 'email_optin'
  | 'email_confirmed'
  | 'ml_click';

export type UtmSource = 'extension' | 'newsletter' | 'alert_email' | 'landing';
export type UtmMedium = 'pill' | 'popup' | 'sidepanel' | 'email' | 'paid_social' | 'organic';

export interface UtmContext {
  source: UtmSource;
  medium: UtmMedium;
  campaign?: string;
  content?: string;
}

export interface QueuedEvent {
  anon_id: string;
  event: FunnelEvent;
  ts: string;
  product_external_id?: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  email_hash?: string;
  props?: Record<string, string | number | boolean>;
}

export interface TrackData {
  productExternalId?: string;
  utm?: Partial<UtmContext>;
  emailHash?: string;
  props?: Record<string, string | number | boolean>;
}

const ANON_ID_KEY = 'ham_anon_id';
const QUEUE_KEY = 'ham_event_queue';
const OPT_OUT_KEY = 'ham_telemetry_opt_out';
const MAX_QUEUE = 500;
const BATCH_SIZE = 50;
export const FLUSH_EVENTS_ALARM = 'flush_funnel_events_1m';

const hasStorage = (): boolean =>
  typeof chrome !== 'undefined' && !!chrome.storage && !!chrome.storage.local;

async function storageGet<T>(key: string): Promise<T | undefined> {
  if (!hasStorage()) return undefined;
  const res = await chrome.storage.local.get(key);
  return res[key] as T | undefined;
}

async function storageSet(key: string, value: unknown): Promise<void> {
  if (!hasStorage()) return;
  await chrome.storage.local.set({ [key]: value });
}

export async function getAnonId(): Promise<string> {
  const existing = await storageGet<string>(ANON_ID_KEY);
  if (existing) return existing;
  const id = crypto.randomUUID();
  await storageSet(ANON_ID_KEY, id);
  return id;
}

export async function isTelemetryOptedOut(): Promise<boolean> {
  return (await storageGet<boolean>(OPT_OUT_KEY)) === true;
}

export async function setTelemetryOptOut(optOut: boolean): Promise<void> {
  await storageSet(OPT_OUT_KEY, optOut);
  if (optOut) await storageSet(QUEUE_KEY, []);
}

/** SHA-256 hex de e-mail normalizado (lower + trim). Mesmo hash usado para cruzar webhooks do Resend. */
export async function hashEmail(email: string): Promise<string> {
  const normalized = email.trim().toLowerCase();
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(normalized));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Anexa UTMs padronizadas a uma URL. Idempotente: não sobrescreve UTMs já presentes
 * e preserva parâmetros de afiliado (matt_tool, matt_word, tag).
 */
export function withUtm(rawUrl: string, utm: UtmContext): string {
  try {
    const url = new URL(rawUrl);
    const pairs: Array<[string, string | undefined]> = [
      ['utm_source', utm.source],
      ['utm_medium', utm.medium],
      ['utm_campaign', utm.campaign],
      ['utm_content', utm.content],
    ];
    for (const [key, value] of pairs) {
      if (value && !url.searchParams.has(key)) url.searchParams.set(key, value);
    }
    return url.toString();
  } catch {
    return rawUrl;
  }
}

/** Enfileira um evento de funil. Nunca lança erro (telemetria não pode quebrar UX). */
export async function trackEvent(event: FunnelEvent, data: TrackData = {}): Promise<void> {
  try {
    if (!hasStorage() || (await isTelemetryOptedOut())) return;

    const queued: QueuedEvent = {
      anon_id: await getAnonId(),
      event,
      ts: new Date().toISOString(),
      product_external_id: data.productExternalId,
      utm_source: data.utm?.source,
      utm_medium: data.utm?.medium,
      utm_campaign: data.utm?.campaign,
      utm_content: data.utm?.content,
      email_hash: data.emailHash,
      props: data.props,
    };

    const queue = (await storageGet<QueuedEvent[]>(QUEUE_KEY)) ?? [];
    queue.push(queued);
    await storageSet(QUEUE_KEY, queue.slice(-MAX_QUEUE));

    // Pede flush imediato ao Service Worker (best-effort; o alarm cobre falhas)
    try {
      chrome.runtime?.sendMessage?.({ type: 'FLUSH_EVENTS' })?.catch?.(() => {});
    } catch {
      /* contexto invalidado */
    }
  } catch {
    /* silencioso por design */
  }
}

/**
 * Envia a fila em lotes para a RPC. Executado no Service Worker.
 * Remove da fila apenas o que foi aceito pelo servidor.
 */
export async function flushEvents(supabaseUrl: string, anonKey: string): Promise<number> {
  if (!hasStorage()) return 0;
  if (await isTelemetryOptedOut()) {
    await storageSet(QUEUE_KEY, []);
    return 0;
  }

  let sent = 0;
  let queue = (await storageGet<QueuedEvent[]>(QUEUE_KEY)) ?? [];

  while (queue.length > 0) {
    const batch = queue.slice(0, BATCH_SIZE);
    const res = await fetch(`${supabaseUrl}/rest/v1/rpc/track_events`, {
      method: 'POST',
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`,
        'Content-Type': 'application/json',
        'Content-Profile': 'fortunato',
      },
      body: JSON.stringify({ p_events: batch }),
    }).catch(() => null);

    if (!res || !res.ok) {
      // 4xx = lote inválido (ex.: PII detectada) → descarta para não travar a fila
      if (res && res.status >= 400 && res.status < 500) {
        console.warn('[Tracking] Lote rejeitado pelo servidor:', res.status);
        queue = queue.slice(batch.length);
        await storageSet(QUEUE_KEY, queue);
        continue;
      }
      break; // rede/5xx: tenta no próximo alarm
    }

    sent += batch.length;
    // Relê a fila para não perder eventos enfileirados durante o fetch
    const current = (await storageGet<QueuedEvent[]>(QUEUE_KEY)) ?? [];
    queue = current.slice(batch.length);
    await storageSet(QUEUE_KEY, queue);
  }

  return sent;
}
