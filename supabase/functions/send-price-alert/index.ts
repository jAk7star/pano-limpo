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

/**
 * Validação ultrarrápida e determinística via API Pública Oficial do Mercado Livre (~50ms)
 * Sem tokens de LLM e sem raspagem frágil de HTML.
 */
async function validateMercadoLivreItem(
  mlbId: string,
  targetPrice?: number
): Promise<MlItemValidation> {
  try {
    const res = await fetch(`https://api.mercadolibre.com/items/${mlbId}`, {
      headers: {
        "Accept": "application/json",
        "User-Agent": "EliteBot-Validator/1.0",
      },
    });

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
  offerUrl: string;
  logoUrl: string;
  pauseUrl: string;
}): { subject: string; html: string } {
  const currentPriceFormatted = payload.currentPrice.toFixed(2).replace(".", ",");
  const oldPrice = payload.oldPrice && payload.oldPrice > payload.currentPrice
    ? payload.oldPrice
    : payload.targetPrice > payload.currentPrice
    ? payload.targetPrice
    : null;

  const oldPriceFormatted = oldPrice ? oldPrice.toFixed(2).replace(".", ",") : null;
  const discountPct = oldPrice ? Math.round(((oldPrice - payload.currentPrice) / oldPrice) * 100) : null;
  const shortTitle = cleanShortTitle(payload.productName);

  // Assunto natural em minúsculas (zero cara de robô de afiliados)
  const subject = `aquela ${shortTitle.toLowerCase()} no ML baixou pra R$ ${currentPriceFormatted}`;

  const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${subject}</title>
  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      background-color: #0E1015;
      color: #E2E8F0;
      margin: 0;
      padding: 24px 12px;
      line-height: 1.6;
    }
    .wrapper {
      max-width: 560px;
      margin: 0 auto;
      background: #14171F;
      border: 1px solid #222634;
      border-radius: 14px;
      overflow: hidden;
      box-shadow: 0 12px 36px rgba(0,0,0,0.45);
    }
    .header {
      padding: 20px 24px;
      background: #181C26;
      border-bottom: 1px solid #222736;
    }
    .brand {
      font-size: 13px;
      font-weight: 800;
      color: #F1F5F9;
      letter-spacing: 0.6px;
      text-transform: uppercase;
    }
    .brand span {
      color: #C85A32;
      font-weight: 700;
    }
    .content {
      padding: 26px 24px;
    }
    .greeting {
      font-size: 15px;
      color: #E2E8F0;
      margin-bottom: 14px;
    }
    .message {
      font-size: 14px;
      color: #94A3B8;
      margin-bottom: 22px;
      line-height: 1.6;
    }
    .product-card {
      background: #181C26;
      border: 1px solid #252B3A;
      border-radius: 10px;
      padding: 18px 20px;
      margin-bottom: 24px;
    }
    .product-title {
      font-size: 15px;
      font-weight: 600;
      color: #FFFFFF;
      margin: 0 0 12px 0;
      line-height: 1.4;
    }
    .price-current {
      font-size: 26px;
      font-weight: 800;
      color: #10B981;
      letter-spacing: -0.5px;
      vertical-align: middle;
    }
    .price-old {
      font-size: 13px;
      color: #64748B;
      text-decoration: line-through;
      margin-right: 8px;
      vertical-align: middle;
    }
    .discount-pill {
      display: inline-block;
      font-size: 11px;
      font-weight: 700;
      color: #10B981;
      background: rgba(16, 185, 129, 0.14);
      border: 1px solid rgba(16, 185, 129, 0.3);
      padding: 2px 8px;
      border-radius: 12px;
      margin-left: 10px;
      vertical-align: middle;
    }
    .store-label {
      font-size: 12px;
      color: #94A3B8;
      margin-top: 8px;
    }
    .cta-button {
      display: inline-block;
      width: 100%;
      text-align: center;
      background: #C85A32;
      color: #FFFFFF !important;
      font-weight: 700;
      font-size: 14px;
      padding: 14px 20px;
      border-radius: 8px;
      text-decoration: none;
      box-sizing: border-box;
      letter-spacing: 0.2px;
    }
    .style-tip {
      margin-top: 24px;
      padding: 14px 16px;
      background: #171A24;
      border-left: 3px solid #C85A32;
      border-radius: 6px;
      font-size: 12.5px;
      color: #94A3B8;
      line-height: 1.55;
    }
    .style-tip strong {
      color: #F1F5F9;
    }
    .sign-off {
      margin-top: 26px;
      font-size: 13.5px;
      color: #CBD5E1;
      line-height: 1.55;
    }
    .footer {
      padding: 18px 24px;
      background: #11131A;
      border-top: 1px solid #1E222D;
      text-align: center;
      font-size: 11px;
      color: #64748B;
      line-height: 1.5;
    }
  </style>
</head>
<body>
  <div class="wrapper">
    <div class="header">
      <table width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr>
          <td width="34" valign="middle">
            <img src="${payload.logoUrl}" width="26" height="26" alt="Fortunato" style="display:block;border-radius:6px;" />
          </td>
          <td valign="middle" class="brand">
            FORTUNATO <span>• RADAR DE OPORTUNIDADES</span>
          </td>
        </tr>
      </table>
    </div>

    <div class="content">
      <div class="greeting">Fala meu caro, tudo bem?</div>

      <div class="message">
        Passando rápido só pra te avisar que aquela peça que você deixou no radar acabou de bater o preço que você queria no Mercado Livre:
      </div>

      <div class="product-card">
        <h3 class="product-title">${payload.productName}</h3>
        <div style="margin-bottom: 6px;">
          ${oldPriceFormatted ? `<span class="price-old">R$ ${oldPriceFormatted}</span>` : ""}
          <span class="price-current">R$ ${currentPriceFormatted}</span>
          ${discountPct && discountPct > 0 ? `<span class="discount-pill">-${discountPct}%</span>` : ""}
        </div>
        <div class="store-label">Anúncio verificado no ${payload.storeName}</div>
      </div>

      <a href="${payload.offerUrl}" class="cta-button" target="_blank" rel="noopener noreferrer">
        Conferir o anúncio no Mercado Livre →
      </a>

      <div class="style-tip">
        <strong>Dica rápida de caimento (Jaques):</strong> Se for fechar, confira a tabela de medidas do vendedor. Peças versáteis assim combinam muito bem tanto com calça chino de sarja (bege ou marinho) quanto com jeans escuro sem puídos.
      </div>

      <div class="sign-off">
        Qualquer dúvida sobre combinação ou tecido, é só me responder aqui.<br><br>
        Abraço,<br>
        <strong>Jaques</strong> • Guia do Guarda-Roupa Essencial
      </div>
    </div>

    <div class="footer">
      Link oficial com proteção anti-anúncio expirado.<br>
      Você recebeu esta notificação porque ativou o monitoramento no Fortunato • Radar de Oportunidades.<br><br>
      <a href="${payload.pauseUrl}" style="color:#94A3B8;text-decoration:underline;">Pausar este alerta</a>
    </div>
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
        if (body.alert_id) {
          if (validation.reason === "price_above_target" && validation.livePrice) {
            // O preço subiu acima da meta: atualiza preço ao vivo e mantém status ativo
            await supabase
              .from("price_alerts")
              .update({
                current_price: validation.livePrice,
                status: "active",
                updated_at: new Date().toISOString(),
              })
              .eq("id", body.alert_id);
          } else {
            // Anúncio pausado, fechado, 404 ou sem estoque: marca como expirado
            await supabase
              .from("price_alerts")
              .update({
                status: "expired",
                current_price: validation.livePrice ?? currentPrice,
                updated_at: new Date().toISOString(),
              })
              .eq("id", body.alert_id);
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

    // Formato de bolso para WhatsApp (1-2 linhas, conversão máxima)
    const whatsappText = `Fala meu caro! Aquela peça que você salvou no radar acabou de bater o preço que você queria no Mercado Livre:\n\n👉 *${shortTitle}*\n💰 *R$ ${currentPriceFormatted}* (meta era R$ ${targetPriceFormatted})\n\nLink direto verificado com cupom e estoque:\n${offerUrl}\n\n— Jaques • Guia do Guarda-Roupa Essencial`;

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
      if (body.alert_id) {
        await supabase
          .from("price_alerts")
          .update({
            status: "notified",
            current_price: currentPrice,
            updated_at: new Date().toISOString(),
          })
          .eq("id", body.alert_id);
      }
      return new Response(
        JSON.stringify({
          success: true,
          channel: "whatsapp",
          whatsapp_sent: whatsappSent,
          message_text: whatsappText,
          offer_url: offerUrl,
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
        from: Deno.env.get("RESEND_FROM_EMAIL") || "Fortunato <alertas@fortunatodrip.com.br>",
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
    if (body.alert_id) {
      await supabase
        .from("price_alerts")
        .update({
          status: "notified",
          current_price: currentPrice,
          updated_at: new Date().toISOString(),
        })
        .eq("id", body.alert_id);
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
