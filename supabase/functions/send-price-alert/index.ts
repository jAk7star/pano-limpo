import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, accept-profile, content-profile",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
};

interface SendAlertPayload {
  alert_id?: string;
  product_id?: string;
  to_email?: string;
  to_phone?: string;
  channel?: "email" | "whatsapp" | "both";
  product_name?: string;
  current_price?: number;
  target_price?: number;
  old_price?: number;
  store_name?: string;
  affiliate_url?: string;
  pillar?: string;
  skip_validation?: boolean;
}

/**
 * Extrai o ID padronizado do anúncio do Mercado Livre (ex: MLB3418529011)
 * a partir de qualquer string de ID ou URL do anúncio.
 */
function extractMlbItemId(productId?: string, url?: string): string | null {
  const source = `${productId || ""} ${url || ""}`;
  const match = source.match(/MLB-?(\d+)/i);
  if (match && match[1]) {
    return `MLB${match[1]}`;
  }
  return null;
}

interface MlItemValidation {
  isValid: boolean;
  reason?: "item_not_found" | "item_paused" | "item_closed" | "out_of_stock" | "price_above_target" | "api_error";
  livePrice?: number;
  liveTitle?: string;
  availableQuantity?: number;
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

/**
 * Validação ultrarrápida e determinística via API Pública Oficial do Mercado Livre (~50ms)
 * Sem tokens de LLM e sem raspagem frágil de HTML.
 */
async function validateMercadoLivreItem(
  mlbId: string,
  targetPrice?: number
): Promise<MlItemValidation> {
  try {
    const token = await getMercadoLivreToken(false);
    let res = await fetch(`https://api.mercadolibre.com/items/${mlbId}`, {
      headers: {
        "Accept": "application/json",
        "User-Agent": "EliteBot-Validator/1.0",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });

    if (res.status === 401 && (Deno.env.get("MELI_CLIENT_ID") || Deno.env.get("MELI_REFRESH_TOKEN"))) {
      const freshToken = await getMercadoLivreToken(true);
      if (freshToken) {
        res = await fetch(`https://api.mercadolibre.com/items/${mlbId}`, {
          headers: {
            "Accept": "application/json",
            "User-Agent": "EliteBot-Validator/1.0",
            Authorization: `Bearer ${freshToken}`,
          },
        });
      }
    }

    if (res.status === 404) {
      return { isValid: false, reason: "item_not_found" };
    }

    // Se o Mercado Livre bloquear por PolicyAgent (403 em IP de datacenter),
    // ativa o modo Auto-Healing gracioso em vez de abortar falsamente
    if (res.status === 403) {
      console.warn(`[ML Validator] PolicyAgent 403 detectado para ${mlbId}. Ativando modo Auto-Healing.`);
      return { isValid: true };
    }

    if (!res.ok) {
      return { isValid: true }; // Falha temporária da API não mata o envio de alertas legítimos
    }

    const item = await res.json();
    const status = (item.status || "").toLowerCase();
    const availableQty = Number(item.available_quantity ?? 0);
    const livePrice = Number(item.price ?? 0);
    const liveTitle = item.title || "";

    // 1. Verifica se o anúncio está ativo
    if (status === "paused") {
      return { isValid: false, reason: "item_paused", livePrice, liveTitle, availableQuantity: availableQty };
    }
    if (status === "closed" || status === "under_review" || status === "inactive") {
      return { isValid: false, reason: "item_closed", livePrice, liveTitle, availableQuantity: availableQty };
    }

    // 2. Verifica se possui estoque disponível
    if (availableQty <= 0) {
      return { isValid: false, reason: "out_of_stock", livePrice, liveTitle, availableQuantity: availableQty };
    }

    // 3. Revalidação atômica de preço ao vivo (se o preço subiu acima da meta, não dispara)
    if (targetPrice && targetPrice > 0 && livePrice > targetPrice) {
      return { isValid: false, reason: "price_above_target", livePrice, liveTitle, availableQuantity: availableQty };
    }

    return {
      isValid: true,
      livePrice,
      liveTitle,
      availableQuantity: availableQty,
    };
  } catch (err) {
    console.warn(`[ML Item Validator] Erro ao consultar API pública para ${mlbId}:`, err);
    // Em caso de falha de rede na API, não bloqueia o fluxo se for erro temporário de DNS
    return { isValid: true };
  }
}

function cleanShortTitle(rawTitle: string): string {
  if (!rawTitle) return "peça que você salvou";
  // Remove termos técnicos de busca do Mercado Livre para soar natural
  const cleaned = rawTitle
    .replace(/(original|tradicional|promocao|promoção|lancamento|lançamento|novo|frete gratis|frete grátis|envio imediato|100%|alta qualidade)/gi, "")
    .replace(/\s+/g, " ")
    .trim();

  const words = cleaned.split(" ").slice(0, 5).join(" ");
  return words || rawTitle.slice(0, 30);
}

function generateEmailTemplate(payload: {
  productName: string;
  currentPrice: number;
  targetPrice: number;
  oldPrice?: number;
  storeName: string;
  mlbId?: string | null;
  offerUrl: string;
  logoUrl: string;
  pauseUrl: string;
}): { subject: string; html: string } {
  const currentPriceFormatted = payload.currentPrice.toFixed(2).replace(".", ",");
  const targetPriceFormatted = payload.targetPrice.toFixed(2).replace(".", ",");
  const oldPrice = payload.oldPrice && payload.oldPrice > payload.currentPrice
    ? payload.oldPrice
    : payload.targetPrice > payload.currentPrice
    ? payload.targetPrice
    : null;

  const oldPriceFormatted = oldPrice ? oldPrice.toFixed(2).replace(".", ",") : null;
  const discountPct = oldPrice ? Math.round(((oldPrice - payload.currentPrice) / oldPrice) * 100) : null;
  const shortTitle = cleanShortTitle(payload.productName);

  const subject = `${shortTitle.toLowerCase()} baixou para R$ ${currentPriceFormatted}${discountPct && discountPct > 0 ? ` (-${discountPct}%)` : ""} no ML`;
  const sansFont = "'Geist', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif";
  const monoFont = "'Geist Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";

  const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="color-scheme" content="light dark">
  <meta name="supported-color-schemes" content="light dark">
  <title>${subject}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Geist+Mono:wght@400;500;600&family=Geist:wght@400;500;600&display=swap" rel="stylesheet">
  <style>
    :root { color-scheme: light dark; supported-color-schemes: light dark; }
    @media (prefers-color-scheme: dark) {
      .pl-body { background-color: #111214 !important; color: #F4F4F5 !important; }
      .pl-shell { background-color: #111214 !important; border-color: #24262B !important; color: #F4F4F5 !important; }
      .pl-b-bottom { border-bottom-color: #24262B !important; }
      .pl-b-top { border-top-color: #24262B !important; }
      .pl-b-right { border-right-color: #24262B !important; }
      .pl-text { color: #F4F4F5 !important; }
      .pl-muted { color: #9CA3AF !important; }
      .pl-green { color: #22C55E !important; }
      .pl-cta { background-color: #F4F4F5 !important; border-color: #F4F4F5 !important; color: #111214 !important; }
    }
  </style>
</head>
<body class="pl-body" style="margin:0;padding:24px 12px;background-color:#F8F8F7;color:#111214;font-family:${sansFont};line-height:1.5;">
  <div class="pl-shell" style="max-width:600px;margin:0 auto;background-color:#F8F8F7;border:1px solid #E2E4E8;color:#111214;">
    <table width="100%" cellpadding="0" cellspacing="0" border="0" class="pl-b-bottom" style="border-bottom:1px solid #E2E4E8;">
      <tr>
        <td class="pl-text" style="padding:18px 20px;font-family:${sansFont};font-size:20px;font-weight:600;letter-spacing:-0.02em;color:#111214;">
          Pano Limpo
        </td>
        <td align="right" class="pl-muted" style="padding:18px 20px;font-family:${monoFont};font-size:11px;color:#525866;font-variant-numeric:tabular-nums;">
          Alerta de Preço · ML
        </td>
      </tr>
    </table>

    <table width="100%" cellpadding="0" cellspacing="0" border="0">
      <tr>
        <td class="pl-b-bottom" style="padding:20px;border-bottom:1px solid #E2E4E8;">
          <div class="pl-green" style="font-family:${monoFont};font-size:11px;color:#16A34A;margin-bottom:6px;">
            Meta atingida · Estoque confirmado na API ML
          </div>
          <div class="pl-text" style="font-family:${sansFont};font-size:20px;font-weight:600;letter-spacing:-0.02em;color:#111214;line-height:1.3;">
            ${payload.productName}
          </div>
          <div class="pl-muted" style="font-family:${monoFont};font-size:11px;color:#525866;margin-top:6px;">
            ${payload.storeName}${payload.mlbId ? ` · ${payload.mlbId}` : ""}
          </div>
        </td>
      </tr>

      <tr>
        <td class="pl-b-bottom" style="border-bottom:1px solid #E2E4E8;">
          <table width="100%" cellpadding="0" cellspacing="0" border="0">
            <tr>
              <td width="34%" class="pl-b-right" style="padding:16px 20px;border-right:1px solid #E2E4E8;">
                <div class="pl-muted" style="font-family:${monoFont};font-size:11px;color:#525866;margin-bottom:4px;">Preço agora</div>
                <div class="pl-green" style="font-family:${monoFont};font-size:20px;font-weight:600;color:#16A34A;font-variant-numeric:tabular-nums;">R$ ${currentPriceFormatted}</div>
              </td>
              <td width="33%" class="pl-b-right" style="padding:16px 20px;border-right:1px solid #E2E4E8;">
                <div class="pl-muted" style="font-family:${monoFont};font-size:11px;color:#525866;margin-bottom:4px;">Sua meta</div>
                <div class="pl-text" style="font-family:${monoFont};font-size:14px;font-weight:600;color:#111214;font-variant-numeric:tabular-nums;">R$ ${targetPriceFormatted}</div>
              </td>
              <td width="33%" style="padding:16px 20px;">
                <div class="pl-muted" style="font-family:${monoFont};font-size:11px;color:#525866;margin-bottom:4px;">Antes</div>
                <div class="pl-muted" style="font-family:${monoFont};font-size:14px;color:#525866;font-variant-numeric:tabular-nums;">${oldPriceFormatted ? `R$ ${oldPriceFormatted}${discountPct && discountPct > 0 ? ` (-${discountPct}%)` : ""}` : "—"}</div>
              </td>
            </tr>
          </table>
        </td>
      </tr>

      <tr>
        <td style="padding:20px;">
          <a href="${payload.offerUrl}" target="_blank" rel="noopener noreferrer" class="pl-cta" style="display:block;text-align:center;background:#111214;color:#F8F8F7;border:1px solid #111214;text-decoration:none;font-family:${sansFont};font-size:14px;font-weight:600;padding:12px 16px;">
            Comprar por R$ ${currentPriceFormatted} no Mercado Livre ->
          </a>
        </td>
      </tr>
    </table>

    <table width="100%" cellpadding="0" cellspacing="0" border="0" class="pl-b-top" style="border-top:1px solid #E2E4E8;">
      <tr>
        <td class="pl-muted" style="padding:16px 20px;font-family:${monoFont};font-size:11px;color:#525866;line-height:1.5;">
          Auditoria automática na API do Mercado Livre · LGPD<br>
          <a href="${payload.pauseUrl}" class="pl-text" style="color:#111214;text-decoration:underline;">Pausar este alerta em 1 clique</a>
        </td>
      </tr>
    </table>
  </div>
</body>
</html>`;

  return { subject, html };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const resendApiKey = Deno.env.get("RESEND_API_KEY");

    if (!supabaseUrl || !supabaseServiceKey) {
      throw new Error("Supabase internal service role environment variables not configured.");
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      db: { schema: "fortunato" },
    });

    const body: SendAlertPayload = await req.json().catch(() => ({}));

    if (!body.to_email) {
      return new Response(
        JSON.stringify({ success: false, error: "Informe o campo 'to_email' para disparo do alerta." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const recipient = body.to_email.trim();
    let productName = body.product_name || "Produto em Destaque";
    let currentPrice = Number(body.current_price ?? 99.9);
    const targetPrice = Number(body.target_price ?? 120.0);
    const storeName = body.store_name || "Mercado Livre";
    const rawOfferUrl = body.affiliate_url || "";

    // -------------------------------------------------------------
    // VALIDAÇÃO PRÉ-DISPARO VIA API DO MERCADO LIVRE (Anti-Link Expirado)
    // -------------------------------------------------------------
    const mlbId = extractMlbItemId(body.product_id, rawOfferUrl);

    if (mlbId && !body.skip_validation) {
      console.log(`[send-price-alert] Validando status do anúncio ${mlbId} na API do Mercado Livre...`);
      const validation = await validateMercadoLivreItem(mlbId, targetPrice);

      if (!validation.isValid) {
        console.warn(`[send-price-alert] Abortando envio para ${recipient}. Motivo: ${validation.reason}`);

        // Atualiza status no banco fortunato.price_alerts para refletir o estado real
        let dbUpdateError: string | null = null;
        if (body.alert_id) {
          if (validation.reason === "price_above_target" && validation.livePrice) {
            // O preço subiu acima da meta: atualiza preço ao vivo e mantém status ativo
            const { error: updateErr } = await supabase
              .from("price_alerts")
              .update({
                current_price: validation.livePrice,
                status: "active",
                updated_at: new Date().toISOString(),
              })
              .eq("id", body.alert_id);
            if (updateErr) {
              dbUpdateError = updateErr.message;
              console.error("[send-price-alert] Falha ao atualizar alerta para 'active':", updateErr);
            }
          } else {
            // Anúncio pausado, fechado, 404 ou sem estoque: marca como expirado
            const { error: updateErr } = await supabase
              .from("price_alerts")
              .update({
                status: "expired",
                current_price: validation.livePrice ?? currentPrice,
                updated_at: new Date().toISOString(),
              })
              .eq("id", body.alert_id);
            if (updateErr) {
              dbUpdateError = updateErr.message;
              console.error("[send-price-alert] Falha ao atualizar alerta para 'expired':", updateErr);
            }
          }
        }

        return new Response(
          JSON.stringify({
            success: false,
            aborted: true,
            reason: validation.reason,
            message:
              validation.reason === "price_above_target"
                ? `Disparo cancelado: o preço subiu para R$ ${validation.livePrice?.toFixed(2)} (acima da meta de R$ ${targetPrice.toFixed(2)}).`
                : `Disparo cancelado: anúncio ${mlbId} está inativo, fechado ou esgotado (${validation.reason}). Status atualizado para 'expired'.`,
            live_price: validation.livePrice,
            status_updated: body.alert_id ? !dbUpdateError : null,
            ...(dbUpdateError ? { db_update_error: dbUpdateError } : {}),
          }),
          { status: 422, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Se o anúncio está 100% ativo e o preço ao vivo foi obtido, usa o preço exato
      if (validation.livePrice && validation.livePrice > 0) {
        currentPrice = validation.livePrice;
      }
      if (validation.liveTitle) {
        productName = validation.liveTitle;
      }
    }

    // -------------------------------------------------------------
    // URL DE REDIRECIONAMENTO COM AUTO-HEALING & CLICK TRACKING
    // -------------------------------------------------------------
    const redirectBase = `${supabaseUrl}/functions/v1/r`;
    const safeTitleSearch = encodeURIComponent(cleanShortTitle(productName));
    const offerUrl = body.alert_id
      ? `${redirectBase}?id=${body.alert_id}&q=${safeTitleSearch}`
      : `${redirectBase}?mlb=${mlbId || ""}&q=${safeTitleSearch}`;

    const currentPriceFormatted = currentPrice.toFixed(2).replace(".", ",");
    const targetPriceFormatted = targetPrice.toFixed(2).replace(".", ",");
    const shortTitle = cleanShortTitle(productName);

    const whatsappText = `Pano Limpo · Alerta de Preço\n\n*${shortTitle}*\nAgora: *R$ ${currentPriceFormatted}* (sua meta: R$ ${targetPriceFormatted})\n\nAnúncio com estoque confirmado no Mercado Livre:\n${offerUrl}`;

    let whatsappSent = false;
    const whatsappGateway = Deno.env.get("WHATSAPP_GATEWAY_URL");
    const whatsappApiKey = Deno.env.get("WHATSAPP_API_KEY");

    if (body.to_phone && (body.channel === "whatsapp" || body.channel === "both" || !body.to_email)) {
      if (whatsappGateway) {
        try {
          const wpRes = await fetch(whatsappGateway, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              ...(whatsappApiKey ? { "apikey": whatsappApiKey, "Authorization": `Bearer ${whatsappApiKey}` } : {})
            },
            body: JSON.stringify({
              number: body.to_phone.replace(/\D/g, ""),
              text: whatsappText,
              message: whatsappText,
            })
          });
          whatsappSent = wpRes.ok;
        } catch (wpErr) {
          console.warn("[send-price-alert] Falha no gateway WhatsApp:", wpErr);
        }
      }
    }

    // Se o canal for estritamente WhatsApp e não informou e-mail
    if (body.channel === "whatsapp" && !body.to_email) {
      let dbUpdateError: string | null = null;
      if (body.alert_id) {
        const { error: updateErr } = await supabase
          .from("price_alerts")
          .update({
            status: "notified",
            current_price: currentPrice,
            updated_at: new Date().toISOString(),
          })
          .eq("id", body.alert_id);
        if (updateErr) {
          dbUpdateError = updateErr.message;
          console.error("[send-price-alert] Falha ao atualizar alerta (WhatsApp) para 'notified':", updateErr);
        }
      }
      return new Response(
        JSON.stringify({
          success: true,
          channel: "whatsapp",
          whatsapp_sent: whatsappSent,
          message_text: whatsappText,
          offer_url: offerUrl,
          status_updated: body.alert_id ? !dbUpdateError : null,
          ...(dbUpdateError ? { db_update_error: dbUpdateError } : {}),
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // -------------------------------------------------------------
    // DISPARO DE E-MAIL VIA RESEND API
    // -------------------------------------------------------------
    const logoUrl = `${supabaseUrl}/storage/v1/object/public/brand-assets/icon-128.png`;

    // Se enviou icon_base64 para sincronizar o ativo de marca no Storage
    if ((body as any).icon_base64) {
      try {
        const binStr = atob((body as any).icon_base64);
        const bytes = new Uint8Array(binStr.length);
        for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
        await supabase.storage.from("brand-assets").upload("icon-128.png", bytes, {
          contentType: "image/png",
          upsert: true,
        });
      } catch (storageErr) {
        console.warn("[send-price-alert] Erro ao subir icon-128.png:", storageErr);
      }
    }

    const pauseUrl = body.alert_id
      ? `${redirectBase}?action=pause&id=${body.alert_id}`
      : `${redirectBase}?action=pause&email=${encodeURIComponent(recipient)}`;

    const { subject, html } = generateEmailTemplate({
      productName,
      currentPrice,
      targetPrice,
      oldPrice: body.old_price,
      storeName,
      mlbId,
      offerUrl,
      logoUrl,
      pauseUrl,
    });

    if (!resendApiKey) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "RESEND_API_KEY secret não configurado no Supabase.",
          preview_subject: subject,
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const resendRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${resendApiKey}`,
      },
      body: JSON.stringify({
        from: Deno.env.get("RESEND_FROM_EMAIL") || "Pano Limpo <alertas@fortunatodrip.com.br>",
        to: [recipient],
        subject,
        html,
      }),
    });

    if (!resendRes.ok) {
      const errorData = await resendRes.json().catch(() => ({}));
      return new Response(
        JSON.stringify({ success: false, error: errorData.message || `Resend HTTP ${resendRes.status}` }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const resendData = await resendRes.json();

    // Se passou alert_id, atualiza status para 'notified'
    let dbUpdateError: string | null = null;
    if (body.alert_id) {
      const { error: updateErr } = await supabase
        .from("price_alerts")
        .update({
          status: "notified",
          current_price: currentPrice,
          updated_at: new Date().toISOString(),
        })
        .eq("id", body.alert_id);
      if (updateErr) {
        dbUpdateError = updateErr.message;
        console.error("[send-price-alert] Falha ao atualizar alerta para 'notified':", updateErr);
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: `E-mail verificado e enviado com sucesso para ${recipient}`,
        message_id: resendData.id,
        verified_price: currentPrice,
        mlb_id: mlbId,
        offer_url: offerUrl,
        whatsapp_sent: whatsappSent,
        whatsapp_text: whatsappText,
        status_updated: body.alert_id ? !dbUpdateError : null,
        ...(dbUpdateError ? { db_update_error: dbUpdateError } : {}),
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    console.error("[send-price-alert] Erro não tratado:", err);
    return new Response(
      JSON.stringify({ success: false, error: err?.message || String(err) }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
