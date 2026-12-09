import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, accept-profile, content-profile",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
};

interface CheckPayload {
  dry_run?: boolean;
  limit?: number;
  trigger?: string;
}

interface PriceAlertRow {
  id: string;
  product_id: string;
  product_name: string | null;
  store_name: string | null;
  current_price: number | null;
  target_price: number;
  affiliate_url: string | null;
  email: string | null;
  status: string;
}

const IGNORED_EMAIL_DOMAINS = [
  "@fortunato.app",
  "@exemplo.com",
  "@example.com",
  "@test.com",
  "@teamwork.audit",
];

function isValidRealEmail(email?: string | null): boolean {
  if (!email) return false;
  const clean = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) return false;
  return !IGNORED_EMAIL_DOMAINS.some((domain) => clean.endsWith(domain));
}

function extractMlbItemId(productId?: string | null, url?: string | null): string | null {
  const source = `${productId || ""} ${url || ""}`;
  const match = source.match(/MLB-?(\d+)/i);
  return match && match[1] ? `MLB${match[1]}` : null;
}

// Cache em memória do token OAuth do Mercado Livre (válido durante a vida do isolate)
let cachedMeliToken: { token: string; expiresAt: number } | null = null;

async function getMercadoLivreToken(forceRefresh = false): Promise<string | null> {
  if (!forceRefresh && cachedMeliToken && Date.now() < cachedMeliToken.expiresAt) {
    return cachedMeliToken.token;
  }

  const clientId = Deno.env.get("MELI_CLIENT_ID")?.trim();
  const clientSecret = Deno.env.get("MELI_CLIENT_SECRET")?.trim();
  const refreshToken = Deno.env.get("MELI_REFRESH_TOKEN")?.trim();
  const staticToken = Deno.env.get("MELI_ACCESS_TOKEN")?.trim();

  if (clientId && clientSecret) {
    try {
      const form = new URLSearchParams();
      form.set("client_id", clientId);
      form.set("client_secret", clientSecret);
      if (refreshToken) {
        form.set("grant_type", "refresh_token");
        form.set("refresh_token", refreshToken);
      } else {
        form.set("grant_type", "client_credentials");
      }

      const tokenRes = await fetch("https://api.mercadolibre.com/oauth/token", {
        method: "POST",
        headers: {
          "Accept": "application/json",
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: form.toString(),
      });

      if (tokenRes.ok) {
        const data = await tokenRes.json();
        if (data?.access_token) {
          const ttlMs = Math.max((Number(data.expires_in) || 21600) - 120, 60) * 1000;
          cachedMeliToken = {
            token: String(data.access_token),
            expiresAt: Date.now() + ttlMs,
          };
          return cachedMeliToken.token;
        }
      } else {
        console.warn(`[ML OAuth] Falha ao renovar token (HTTP ${tokenRes.status})`);
      }
    } catch (err) {
      console.warn("[ML OAuth] Erro de rede ao obter token:", err);
    }
  }

  if (staticToken) {
    cachedMeliToken = { token: staticToken, expiresAt: Date.now() + 5 * 60 * 1000 };
    return staticToken;
  }

  return null;
}

async function fetchMercadoLivreItem(mlbId: string): Promise<Response> {
  const token = await getMercadoLivreToken(false);
  const headers: Record<string, string> = {
    Accept: "application/json",
    "User-Agent": "EliteBot-Monitor/1.0",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  let res = await fetch(`https://api.mercadolibre.com/items/${mlbId}`, { headers });

  // Se o token expirou (401), tenta renovar uma única vez e refaz a chamada
  if (res.status === 401 && (Deno.env.get("MELI_CLIENT_ID") || Deno.env.get("MELI_REFRESH_TOKEN"))) {
    const freshToken = await getMercadoLivreToken(true);
    if (freshToken) {
      res = await fetch(`https://api.mercadolibre.com/items/${mlbId}`, {
        headers: {
          Accept: "application/json",
          "User-Agent": "EliteBot-Monitor/1.0",
          Authorization: `Bearer ${freshToken}`,
        },
      });
    }
  }

  return res;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

    if (!supabaseUrl || !supabaseServiceKey) {
      throw new Error("Supabase internal service role environment variables not configured.");
    }

    const body: CheckPayload = await req.json().catch(() => ({}));
    const dryRun = Boolean(body.dry_run);
    const batchLimit = Math.min(Math.max(Number(body.limit ?? 25), 1), 100);

    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      db: { schema: "fortunato" },
    });

    // Busca alertas pendentes (ativos ou já marcados como reached) priorizando os menos recentemente verificados
    const { data: alerts, error: fetchError } = await supabase
      .from("price_alerts")
      .select("id, product_id, product_name, store_name, current_price, target_price, affiliate_url, email, status")
      .in("status", ["active", "reached"])
      .order("updated_at", { ascending: true, nullsFirst: true })
      .limit(batchLimit);

    if (fetchError) {
      console.error("[check-price-alerts] Erro ao buscar alertas:", fetchError);
      return new Response(
        JSON.stringify({ success: false, error: fetchError.message }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const rows = (alerts || []) as PriceAlertRow[];
    const summary = {
      success: true,
      dry_run: dryRun,
      trigger: body.trigger || "manual",
      meli_auth_configured: Boolean(
        Deno.env.get("MELI_ACCESS_TOKEN") ||
          (Deno.env.get("MELI_CLIENT_ID") && Deno.env.get("MELI_CLIENT_SECRET"))
      ),
      scanned: rows.length,
      triggered: 0,
      expired: 0,
      updated_price: 0,
      skipped_invalid_email: 0,
      skipped_no_mlb: 0,
      skipped_policy_403: 0,
      errors: 0,
      details: [] as Array<Record<string, unknown>>,
    };

    for (const alert of rows) {
      if (!isValidRealEmail(alert.email)) {
        summary.skipped_invalid_email++;
        continue;
      }

      const mlbId = extractMlbItemId(alert.product_id, alert.affiliate_url);
      if (!mlbId) {
        summary.skipped_no_mlb++;
        continue;
      }

      // Consulta ao vivo na API pública do Mercado Livre
      let mlStatus = "unknown";
      let livePrice = Number(alert.current_price ?? 0);
      let liveTitle = alert.product_name || `Produto ${mlbId}`;
      let availableQty = 1;
      let policyBlocked = false;
      let expiredReason: string | null = null;

      try {
        const mlRes = await fetchMercadoLivreItem(mlbId);

        if (mlRes.status === 404) {
          expiredReason = "item_not_found";
        } else if (mlRes.status === 403) {
          policyBlocked = true;
        } else if (mlRes.ok) {
          const item = await mlRes.json();
          mlStatus = String(item.status || "").toLowerCase();
          availableQty = Number(item.available_quantity ?? 0);
          if (Number(item.price) > 0) livePrice = Number(item.price);
          if (item.title) liveTitle = String(item.title);

          if (mlStatus === "paused") expiredReason = "item_paused";
          else if (["closed", "under_review", "inactive"].includes(mlStatus)) expiredReason = "item_closed";
          else if (availableQty <= 0) expiredReason = "out_of_stock";
        }
      } catch (err) {
        console.warn(`[check-price-alerts] Erro de rede ML para ${mlbId}:`, err);
        summary.errors++;
        continue;
      }

      if (expiredReason) {
        summary.expired++;
        if (!dryRun) {
          const { error: expErr } = await supabase
            .from("price_alerts")
            .update({
              status: "expired",
              current_price: livePrice > 0 ? livePrice : alert.current_price,
              updated_at: new Date().toISOString(),
            })
            .eq("id", alert.id);
          if (expErr) {
            console.error(`[check-price-alerts] Erro ao marcar ${alert.id} como expired:`, expErr);
            summary.errors++;
          }
        }
        summary.details.push({ alert_id: alert.id, mlb_id: mlbId, action: "expired", reason: expiredReason });
        continue;
      }

      if (policyBlocked && alert.status !== "reached") {
        summary.skipped_policy_403++;
        summary.details.push({ alert_id: alert.id, mlb_id: mlbId, action: "skipped_policy_403" });
        continue;
      }

      const targetPrice = Number(alert.target_price);
      const shouldTrigger = livePrice > 0 && livePrice <= targetPrice;

      if (shouldTrigger) {
        if (dryRun) {
          summary.triggered++;
          summary.details.push({
            alert_id: alert.id,
            mlb_id: mlbId,
            action: "would_trigger",
            live_price: livePrice,
            target_price: targetPrice,
          });
          continue;
        }

        // Aciona send-price-alert para envio via Resend + atualização para 'notified'
        const sendRes = await fetch(`${supabaseUrl}/functions/v1/send-price-alert`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${supabaseServiceKey}`,
          },
          body: JSON.stringify({
            alert_id: alert.id,
            product_id: alert.product_id,
            to_email: alert.email,
            product_name: liveTitle,
            current_price: livePrice,
            target_price: targetPrice,
            old_price: alert.current_price ?? undefined,
            store_name: alert.store_name || "Mercado Livre",
            affiliate_url: alert.affiliate_url || undefined,
            skip_validation: true,
          }),
        });

        if (sendRes.ok) {
          summary.triggered++;
          const sendJson = await sendRes.json().catch(() => ({}));
          summary.details.push({
            alert_id: alert.id,
            mlb_id: mlbId,
            action: "triggered",
            live_price: livePrice,
            message_id: sendJson.message_id ?? null,
          });
        } else {
          summary.errors++;
          const errText = await sendRes.text().catch(() => "");
          console.error(`[check-price-alerts] Falha ao disparar send-price-alert (${alert.id}):`, errText);
          summary.details.push({ alert_id: alert.id, mlb_id: mlbId, action: "trigger_error", status: sendRes.status });
        }
      } else if (livePrice > 0) {
        summary.updated_price++;
        if (!dryRun) {
          await supabase
            .from("price_alerts")
            .update({
              current_price: livePrice,
              updated_at: new Date().toISOString(),
            })
            .eq("id", alert.id);
        }
      }
    }

    return new Response(JSON.stringify(summary), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err: any) {
    console.error("[check-price-alerts] Erro não tratado:", err);
    return new Response(
      JSON.stringify({ success: false, error: err?.message || String(err) }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
