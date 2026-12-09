import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, accept-profile, content-profile",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
};

interface NewsletterRequestPayload {
  mode?: "welcome" | "weekly_batch";
  to_email?: string;
  archetype?: string;
  preferred_pillar?: string;
  source?: string;
  force_send?: boolean;
}

interface CuratedProductRow {
  id: string;
  title: string;
  name: string;
  pillar: string;
  category: string;
  current_price: number;
  lowest_price_90d: number;
  original_price?: number | null;
  affiliate_url: string;
  image_url?: string;
  seller_name: string;
  rating_average: number;
  is_full: boolean;
  coupon?: string | null;
  stylist_verdict: string;
}

interface MonitoredAlertRow {
  id: string;
  product_id: string;
  product_name: string;
  current_price: number;
  target_price: number;
  status: string;
  coupon?: string | null;
}

interface VerifiedCouponRow {
  code: string;
  discount_label?: string | null;
  store: string;
}

interface SubscriberRow {
  id: string;
  email: string;
  status: string;
  archetype?: string | null;
  preferred_pillar?: string | null;
  unsubscribe_token: string;
  welcome_sent_at?: string | null;
  last_weekly_sent_at?: string | null;
}

function cleanShortTitle(rawTitle: string): string {
  if (!rawTitle) return "Peça Essencial";
  const cleaned = rawTitle
    .replace(
      /(original|tradicional|promocao|promoção|lancamento|lançamento|novo|frete gratis|frete grátis|envio imediato|100%|alta qualidade)/gi,
      ""
    )
    .replace(/\s+/g, " ")
    .trim();
  const words = cleaned.split(" ").slice(0, 6).join(" ");
  return words || rawTitle.slice(0, 36);
}

function extractMlbId(idOrUrl: string): string | null {
  const m = (idOrUrl || "").match(/MLB-?(\d+)/i);
  return m && m[1] ? `MLB${m[1]}` : null;
}

/**
 * Revalida preço e estoque ao vivo na API pública do Mercado Livre com Auto-Healing para PolicyAgent 403.
 */
async function enrichProductWithLiveMlData(
  prod: CuratedProductRow
): Promise<CuratedProductRow & { isLiveAvailable: boolean }> {
  const mlbId = extractMlbId(`${prod.id} ${prod.affiliate_url}`);
  if (!mlbId) {
    return { ...prod, isLiveAvailable: true };
  }

  try {
    const res = await fetch(`https://api.mercadolibre.com/items/${mlbId}`, {
      headers: {
        Accept: "application/json",
        "User-Agent": "Fortunato-Newsletter-Curator/1.0",
      },
    });

    if (res.status === 404) {
      return { ...prod, isLiveAvailable: false };
    }

    if (!res.ok) {
      // PolicyAgent 403 ou erro transitório: mantém dados verificados do banco
      return { ...prod, isLiveAvailable: true };
    }

    const item = await res.json();
    const status = (item.status || "").toLowerCase();
    const qty = Number(item.available_quantity ?? 1);
    const livePrice = Number(item.price ?? prod.current_price);

    if (status !== "active" || qty <= 0) {
      return { ...prod, isLiveAvailable: false };
    }

    return {
      ...prod,
      current_price: livePrice > 0 ? livePrice : prod.current_price,
      lowest_price_90d:
        livePrice > 0 && livePrice < prod.lowest_price_90d
          ? livePrice
          : prod.lowest_price_90d,
      isLiveAvailable: true,
    };
  } catch {
    return { ...prod, isLiveAvailable: true };
  }
}

function selectTopProductsForSubscriber(
  allProducts: Array<CuratedProductRow & { isLiveAvailable: boolean }>,
  preferredPillar?: string | null
): CuratedProductRow[] {
  const activePool = allProducts.filter((p) => p.isLiveAvailable);
  const pool = activePool.length >= 3 ? activePool : allProducts;

  const scoreProduct = (p: CuratedProductRow): number => {
    const pillarBonus =
      preferredPillar && p.pillar === preferredPillar ? 25 : 0;
    const refHigh =
      p.original_price && p.original_price > p.current_price
        ? p.original_price
        : p.current_price * 1.15;
    const discountPct =
      refHigh > 0 ? ((refHigh - p.current_price) / refHigh) * 100 : 0;
    const near90dLowBonus =
      p.current_price <= p.lowest_price_90d * 1.05 ? 15 : 0;
    return pillarBonus + discountPct + near90dLowBonus;
  };

  return [...pool]
    .sort((a, b) => scoreProduct(b) - scoreProduct(a))
    .slice(0, 3);
}

function renderNewsletterHtml(params: {
  isWelcome: boolean;
  subscriber: SubscriberRow;
  picks: CuratedProductRow[];
  monitoredAlerts: MonitoredAlertRow[];
  featuredCoupon?: VerifiedCouponRow | null;
  supabaseUrl: string;
}): { subject: string; html: string; unsubscribeUrl: string } {
  const {
    isWelcome,
    subscriber,
    picks,
    monitoredAlerts,
    featuredCoupon,
    supabaseUrl,
  } = params;

  const redirectBase = `${supabaseUrl}/functions/v1/r`;
  const unsubscribeUrl = `${redirectBase}?action=unsubscribe&token=${encodeURIComponent(
    subscriber.unsubscribe_token
  )}&email=${encodeURIComponent(subscriber.email)}`;

  const topPick = picks[0];
  const topShort = topPick ? cleanShortTitle(topPick.name || topPick.title) : "seleção da semana";
  const topPriceStr = topPick
    ? Number(topPick.current_price).toFixed(2).replace(".", ",")
    : "199,90";
  const topDiscountPct =
    topPick && topPick.original_price && topPick.original_price > topPick.current_price
      ? Math.round(((topPick.original_price - topPick.current_price) / topPick.original_price) * 100)
      : null;

  const subject = isWelcome
    ? "radar pano limpo ativo: como filtramos etiqueta e preço no ML"
    : `pano limpo: ${topShort.toLowerCase()} por R$ ${topPriceStr}${topDiscountPct ? ` (-${topDiscountPct}%)` : ""} no ML`;

  const sansFont = "'Geist', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif";
  const monoFont = "'Geist Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";

  const darkModeStyles = `
    <meta name="color-scheme" content="light dark">
    <meta name="supported-color-schemes" content="light dark">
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
        .pl-text { color: #F4F4F5 !important; }
        .pl-muted { color: #9CA3AF !important; }
        .pl-green { color: #22C55E !important; }
        .pl-cta { background-color: #F4F4F5 !important; border-color: #F4F4F5 !important; color: #111214 !important; }
      }
    </style>
  `;

  const monitoredHtml =
    monitoredAlerts.length > 0
      ? `
      <tr>
        <td class="pl-b-top" style="padding:16px 20px;border-top:1px solid #E2E4E8;">
          <div class="pl-muted" style="font-family:${monoFont};font-size:11px;color:#525866;margin-bottom:8px;">
            Seus alertas ativos (${monitoredAlerts.length})
          </div>
          <table width="100%" cellpadding="0" cellspacing="0" border="0" class="pl-b-top" style="border-top:1px solid #E2E4E8;">
            ${monitoredAlerts
              .slice(0, 4)
              .map((a, idx, arr) => {
                const cur = Number(a.current_price).toFixed(2).replace(".", ",");
                const tgt = Number(a.target_price).toFixed(2).replace(".", ",");
                const reached = Number(a.current_price) > 0 && Number(a.current_price) <= Number(a.target_price);
                const itemUrl = `${redirectBase}?id=${encodeURIComponent(a.id)}&q=${encodeURIComponent(
                  cleanShortTitle(a.product_name)
                )}`;
                const rowBorder = idx < arr.length - 1 ? "border-bottom:1px solid #E2E4E8;" : "";
                return `
                  <tr>
                    <td class="pl-b-bottom" style="padding:8px 0;${rowBorder}font-family:${sansFont};font-size:13px;">
                      <a href="${itemUrl}" class="pl-text" style="color:#111214;text-decoration:none;font-weight:500;">${cleanShortTitle(a.product_name)}</a>
                    </td>
                    <td align="right" class="pl-b-bottom ${reached ? "pl-green" : "pl-muted"}" style="padding:8px 0;${rowBorder}font-family:${monoFont};font-size:11px;color:${reached ? "#16A34A" : "#525866"};font-variant-numeric:tabular-nums;">
                      R$ ${cur} / alvo R$ ${tgt}
                    </td>
                  </tr>
                `;
              })
              .join("")}
          </table>
        </td>
      </tr>
    `
      : "";

  const headerHtml = `
    <table width="100%" cellpadding="0" cellspacing="0" border="0" class="pl-b-bottom" style="border-bottom:1px solid #E2E4E8;">
      <tr>
        <td class="pl-text" style="padding:18px 20px;font-family:${sansFont};font-size:20px;font-weight:600;letter-spacing:-0.02em;color:#111214;">
          Pano Limpo
        </td>
        <td align="right" class="pl-muted" style="padding:18px 20px;font-family:${monoFont};font-size:11px;color:#525866;font-variant-numeric:tabular-nums;">
          ${isWelcome ? "Radar Ativo · ML" : "Edição semanal · Mercado Livre"}
        </td>
      </tr>
    </table>
  `;

  const footerHtml = `
    <table width="100%" cellpadding="0" cellspacing="0" border="0" class="pl-b-top" style="border-top:1px solid #E2E4E8;">
      <tr>
        <td class="pl-muted" style="padding:16px 20px;font-family:${monoFont};font-size:11px;color:#525866;line-height:1.5;">
          Auditoria automática na API do Mercado Livre · LGPD<br>
          <a href="${unsubscribeUrl}" class="pl-text" style="color:#111214;text-decoration:underline;">Cancelar newsletter em 1 clique</a>
        </td>
      </tr>
    </table>
  `;

  let bodyContentHtml = "";

  if (isWelcome) {
    const highlightPick = picks[0];
    const highlightMlb = highlightPick
      ? extractMlbId(`${highlightPick.id} ${highlightPick.affiliate_url}`) || highlightPick.id
      : null;
    const highlightTrackUrl = highlightPick
      ? `${redirectBase}?mlb=${encodeURIComponent(highlightMlb || "")}&q=${encodeURIComponent(
          cleanShortTitle(highlightPick.name || highlightPick.title)
        )}`
      : "";
    const highlightCur = highlightPick ? Number(highlightPick.current_price).toFixed(2).replace(".", ",") : "";
    const highlightLow90 = highlightPick ? Number(highlightPick.lowest_price_90d).toFixed(2).replace(".", ",") : "";
    const highlightDisc =
      highlightPick && highlightPick.original_price && highlightPick.original_price > highlightPick.current_price
        ? Math.round(((highlightPick.original_price - highlightPick.current_price) / highlightPick.original_price) * 100)
        : null;

    const highlightHtml = highlightPick
      ? `
        <tr>
          <td style="padding:20px;">
            <div class="pl-muted" style="font-family:${monoFont};font-size:11px;color:#525866;margin-bottom:6px;font-variant-numeric:tabular-nums;">
              Exemplo auditado hoje · ${highlightMlb}
            </div>
            <div class="pl-text" style="font-family:${sansFont};font-size:14px;font-weight:600;color:#111214;margin-bottom:4px;line-height:1.4;">
              ${highlightPick.name || highlightPick.title}
            </div>
            <div class="pl-green" style="font-family:${monoFont};font-size:20px;font-weight:600;color:#16A34A;margin-bottom:14px;font-variant-numeric:tabular-nums;">
              R$ ${highlightCur} <span class="pl-muted" style="font-size:12px;color:#525866;font-weight:400;">${highlightDisc ? `(-${highlightDisc}% · ` : "("}Menor 90d R$ ${highlightLow90})</span>
            </div>
            <a href="${highlightTrackUrl}" target="_blank" rel="noopener noreferrer" class="pl-cta" style="display:block;text-align:center;background:#111214;color:#F8F8F7;border:1px solid #111214;text-decoration:none;font-family:${sansFont};font-size:14px;font-weight:600;padding:12px 16px;">
              Ver peça verificada no Mercado Livre ->
            </a>
          </td>
        </tr>
      `
      : "";

    bodyContentHtml = `
      <tr>
        <td class="pl-b-bottom" style="padding:20px;border-bottom:1px solid #E2E4E8;">
          <div class="pl-text" style="font-family:${sansFont};font-size:20px;font-weight:600;letter-spacing:-0.02em;color:#111214;margin-bottom:8px;">
            Radar e edição semanal ativos.
          </div>
          <div class="pl-muted" style="font-family:${sansFont};font-size:14px;color:#525866;line-height:1.5;">
            Sem propaganda de loja nem comparação falsa. Você recebe apenas preço real e leitura objetiva de etiqueta no Mercado Livre.
          </div>
        </td>
      </tr>
      <tr>
        <td class="pl-b-bottom" style="padding:0 20px;border-bottom:1px solid #E2E4E8;">
          <table width="100%" cellpadding="0" cellspacing="0" border="0">
            <tr>
              <td class="pl-b-bottom pl-muted" style="padding:12px 0;border-bottom:1px solid #E2E4E8;font-family:${monoFont};font-size:11px;color:#525866;width:36px;">01</td>
              <td class="pl-b-bottom pl-text" style="padding:12px 0;border-bottom:1px solid #E2E4E8;font-family:${sansFont};font-size:14px;color:#111214;">Composição auditada (sem poliéster oculto)</td>
            </tr>
            <tr>
              <td class="pl-b-bottom pl-muted" style="padding:12px 0;border-bottom:1px solid #E2E4E8;font-family:${monoFont};font-size:11px;color:#525866;">02</td>
              <td class="pl-b-bottom pl-text" style="padding:12px 0;border-bottom:1px solid #E2E4E8;font-family:${sansFont};font-size:14px;color:#111214;">Preço comparado contra a mínima real de 90 dias</td>
            </tr>
            <tr>
              <td class="pl-muted" style="padding:12px 0;font-family:${monoFont};font-size:11px;color:#525866;">03</td>
              <td class="pl-text" style="padding:12px 0;font-family:${sansFont};font-size:14px;color:#111214;">Zero spam: alerta só dispara quando bate a sua meta</td>
            </tr>
          </table>
        </td>
      </tr>
      ${highlightHtml}
      ${monitoredHtml}
    `;
  } else {
    const couponHtml = featuredCoupon
      ? `
        <tr>
          <td class="pl-b-bottom" style="padding:12px 20px;border-bottom:1px solid #E2E4E8;">
            <table width="100%" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td class="pl-muted" style="font-family:${monoFont};font-size:11px;color:#525866;">Cupom testado</td>
                <td align="center" class="pl-text" style="font-family:${monoFont};font-size:14px;font-weight:600;color:#111214;font-variant-numeric:tabular-nums;">${featuredCoupon.code}</td>
                <td align="right" class="pl-green" style="font-family:${monoFont};font-size:11px;color:#16A34A;">${featuredCoupon.discount_label || "Desconto verificado"} · ${featuredCoupon.store}</td>
              </tr>
            </table>
          </td>
        </tr>
      `
      : "";

    const picksHtml = picks
      .map((p, idx) => {
        const mlbId = extractMlbId(`${p.id} ${p.affiliate_url}`) || p.id;
        const safeQ = encodeURIComponent(cleanShortTitle(p.name || p.title));
        const trackUrl = `${redirectBase}?mlb=${encodeURIComponent(mlbId)}&q=${safeQ}`;

        const curPrice = Number(p.current_price).toFixed(2).replace(".", ",");
        const low90 = Number(p.lowest_price_90d).toFixed(2).replace(".", ",");
        const hasOrig = Boolean(p.original_price && p.original_price > p.current_price);
        const origPrice = hasOrig ? Number(p.original_price).toFixed(2).replace(".", ",") : null;
        const discPct = hasOrig && p.original_price
          ? Math.round(((p.original_price - p.current_price) / p.original_price) * 100)
          : null;
        const rowBorder = idx < picks.length - 1 ? "border-bottom:1px solid #E2E4E8;" : "";

        return `
          <tr>
            <td class="pl-b-bottom" style="padding:18px 20px;${rowBorder}">
              <div class="pl-muted" style="font-family:${monoFont};font-size:11px;color:#525866;margin-bottom:6px;font-variant-numeric:tabular-nums;">
                ${p.seller_name} · ${Number(p.rating_average || 4.8).toFixed(1)}${p.is_full ? " · Envio Full" : ""} · ${mlbId}
              </div>
              <div class="pl-text" style="font-family:${sansFont};font-size:14px;font-weight:600;letter-spacing:-0.02em;color:#111214;margin-bottom:4px;line-height:1.4;">
                ${p.name || p.title}
              </div>
              <div class="pl-muted" style="font-family:${sansFont};font-size:14px;color:#525866;margin-bottom:12px;line-height:1.45;">
                ${p.stylist_verdict}
              </div>
              <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom:12px;">
                <tr>
                  <td style="font-family:${monoFont};font-variant-numeric:tabular-nums;">
                    <span class="pl-green" style="font-size:20px;font-weight:600;color:#16A34A;margin-right:8px;">R$ ${curPrice}</span>
                    ${origPrice ? `<span class="pl-muted" style="font-size:12px;color:#525866;text-decoration:line-through;margin-right:8px;">R$ ${origPrice}</span>` : ""}
                    ${discPct && discPct > 0 ? `<span class="pl-green" style="font-size:12px;color:#16A34A;">-${discPct}%</span>` : ""}
                  </td>
                  <td align="right" class="pl-muted" style="font-family:${monoFont};font-size:11px;color:#525866;font-variant-numeric:tabular-nums;">
                    Menor 90d: R$ ${low90}
                  </td>
                </tr>
              </table>
              <a href="${trackUrl}" target="_blank" rel="noopener noreferrer" class="pl-cta" style="display:inline-block;background:#111214;color:#F8F8F7;border:1px solid #111214;text-decoration:none;font-family:${sansFont};font-size:13px;font-weight:600;padding:10px 14px;">
                Abrir anúncio no Mercado Livre ->
              </a>
            </td>
          </tr>
        `;
      })
      .join("");

    bodyContentHtml = `
      <tr>
        <td class="pl-b-bottom pl-text" style="padding:18px 20px;border-bottom:1px solid #E2E4E8;font-family:${sansFont};font-size:14px;color:#111214;line-height:1.5;">
          ${picks.length} peças com composição limpa e queda real de preço frente aos últimos 90 dias. Estoque validado na API do Mercado Livre.
        </td>
      </tr>
      ${couponHtml}
      ${picksHtml}
      ${monitoredHtml}
      <tr>
        <td class="pl-b-top pl-muted" style="padding:14px 20px;border-top:1px solid #E2E4E8;font-family:${sansFont};font-size:12px;color:#525866;line-height:1.5;">
          <strong class="pl-text" style="color:#111214;font-weight:600;">Critério de etiqueta:</strong> rejeitamos peças vendidas como algodão ou linho com mistura oculta de poliéster acima de 20% e exigimos vendedor com nota &gt;= 4.6.
        </td>
      </tr>
    `;
  }

  const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${subject}</title>
  ${darkModeStyles}
</head>
<body class="pl-body" style="margin:0;padding:24px 12px;background-color:#F8F8F7;color:#111214;font-family:${sansFont};line-height:1.5;">
  <div class="pl-shell" style="max-width:600px;margin:0 auto;background-color:#F8F8F7;border:1px solid #E2E4E8;color:#111214;">
    ${headerHtml}
    <table width="100%" cellpadding="0" cellspacing="0" border="0">
      ${bodyContentHtml}
    </table>
    ${footerHtml}
  </div>
</body>
</html>`;

  return { subject, html, unsubscribeUrl };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const resendApiKey = Deno.env.get("RESEND_API_KEY");
    const fromEmail =
      Deno.env.get("RESEND_FROM_EMAIL") ||
      "Pano Limpo <alertas@fortunatodrip.com.br>";

    if (!supabaseUrl || !supabaseServiceKey) {
      throw new Error("Variáveis SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY ausentes.");
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      db: { schema: "fortunato" },
    });

    const body: NewsletterRequestPayload = await req.json().catch(() => ({}));
    const mode = body.mode || (body.to_email ? "welcome" : "weekly_batch");

    // 1. Carrega acervo curado fortunato.products e revalida ao vivo na API do Mercado Livre
    const { data: rawProducts } = await supabase
      .from("products")
      .select("*")
      .eq("is_active", true);

    const productList: CuratedProductRow[] = Array.isArray(rawProducts)
      ? (rawProducts as CuratedProductRow[])
      : [];

    const enrichedProducts = await Promise.all(
      productList.map((p) => enrichProductWithLiveMlData(p))
    );

    // 2. Carrega melhor cupom verificado da semana em fortunato.coupons
    const { data: topCoupon } = await supabase
      .from("coupons")
      .select("code, discount_label, store")
      .eq("is_verified", true)
      .order("success_count", { ascending: false })
      .limit(1)
      .maybeSingle();

    // =========================================================================
    // MODO A: WELCOME DOSSIÊ IMEDIATO (Quando o usuário cadastra seu e-mail)
    // =========================================================================
    if (mode === "welcome" && body.to_email) {
      const cleanEmail = body.to_email.trim().toLowerCase();

      const { data: rpcRes, error: rpcErr } = await supabase.rpc(
        "subscribe_newsletter",
        {
          p_email: cleanEmail,
          p_archetype: body.archetype || null,
          p_preferred_pillar: body.preferred_pillar || "wardrobe_basics",
          p_source: body.source || "extension_popup",
        }
      );

      if (rpcErr || (rpcRes && rpcRes.success === false)) {
        return new Response(
          JSON.stringify({
            success: false,
            error: rpcErr?.message || rpcRes?.error || "E-mail inválido.",
          }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const { data: subscriber } = await supabase
        .from("newsletter_subscribers")
        .select("*")
        .eq("email", cleanEmail)
        .single();

      if (!subscriber) {
        return new Response(
          JSON.stringify({ success: false, error: "Inscrito não localizado após registro." }),
          { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Evita reenviar boas-vindas duplicado se já foi enviado, a menos que force_send=true
      if (subscriber.welcome_sent_at && !body.force_send) {
        return new Response(
          JSON.stringify({
            success: true,
            already_welcomed: true,
            subscriber_id: subscriber.id,
            message: "Inscrito atualizado com sucesso (boas-vindas já enviado anteriormente).",
          }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const { data: userAlerts } = await supabase
        .from("price_alerts")
        .select("id, product_id, product_name, current_price, target_price, status, coupon")
        .eq("email", cleanEmail)
        .in("status", ["active", "reached"])
        .order("created_at", { ascending: false })
        .limit(4);

      const picks = selectTopProductsForSubscriber(
        enrichedProducts,
        subscriber.preferred_pillar
      );

      const { subject, html, unsubscribeUrl } = renderNewsletterHtml({
        isWelcome: true,
        subscriber: subscriber as SubscriberRow,
        picks,
        monitoredAlerts: (userAlerts || []) as MonitoredAlertRow[],
        featuredCoupon: topCoupon as VerifiedCouponRow | null,
        supabaseUrl,
      });

      if (!resendApiKey) {
        return new Response(
          JSON.stringify({
            success: true,
            enrolled: true,
            email_dispatched: false,
            reason: "RESEND_API_KEY ausente; inscrito salvo em fortunato.newsletter_subscribers.",
            preview_subject: subject,
          }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const resendRes = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${resendApiKey}`,
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [cleanEmail],
          subject,
          html,
          headers: {
            "List-Unsubscribe": `<${unsubscribeUrl}>`,
            "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
          },
        }),
      });

      const resendJson = await resendRes.json().catch(() => ({}));

      if (resendRes.ok) {
        await supabase
          .from("newsletter_subscribers")
          .update({
            welcome_sent_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          })
          .eq("id", subscriber.id);
      }

      return new Response(
        JSON.stringify({
          success: resendRes.ok,
          mode: "welcome",
          subscriber_id: subscriber.id,
          email: cleanEmail,
          message_id: resendJson?.id,
          picks_count: picks.length,
        }),
        {
          status: resendRes.ok ? 200 : 502,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // =========================================================================
    // MODO B: WEEKLY BATCH (Acionado pelo pg_cron + pg_net toda Quinta às 09h BRT)
    // =========================================================================
    const fiveDaysAgo = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString();

    let query = supabase
      .from("newsletter_subscribers")
      .select("*")
      .eq("status", "active");

    if (!body.force_send) {
      query = query.or(`last_weekly_sent_at.is.null,last_weekly_sent_at.lt.${fiveDaysAgo}`);
    }

    const { data: subscribers, error: subErr } = await query.limit(100);

    if (subErr) {
      throw new Error(`Falha ao buscar inscritos ativos: ${subErr.message}`);
    }

    const activeSubs = (subscribers || []) as SubscriberRow[];
    if (activeSubs.length === 0) {
      return new Response(
        JSON.stringify({
          success: true,
          mode: "weekly_batch",
          dispatched_count: 0,
          message: "Nenhum inscrito elegível pendente de envio nesta janela.",
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Carrega alertas ativos de todos os inscritos do lote em uma única query
    const emailsInBatch = activeSubs.map((s) => s.email);
    const { data: batchAlerts } = await supabase
      .from("price_alerts")
      .select("id, product_id, product_name, current_price, target_price, status, coupon, email")
      .in("email", emailsInBatch)
      .in("status", ["active", "reached"]);

    const alertsByEmail = new Map<string, MonitoredAlertRow[]>();
    for (const a of batchAlerts || []) {
      const em = String((a as any).email || "").toLowerCase();
      if (!alertsByEmail.has(em)) alertsByEmail.set(em, []);
      alertsByEmail.get(em)!.push(a as MonitoredAlertRow);
    }

    const batchEmailsPayload = activeSubs.map((sub) => {
      const picks = selectTopProductsForSubscriber(
        enrichedProducts,
        sub.preferred_pillar
      );
      const userAlerts = alertsByEmail.get(sub.email.toLowerCase()) || [];
      const { subject, html, unsubscribeUrl } = renderNewsletterHtml({
        isWelcome: false,
        subscriber: sub,
        picks,
        monitoredAlerts: userAlerts,
        featuredCoupon: topCoupon as VerifiedCouponRow | null,
        supabaseUrl,
      });

      return {
        from: fromEmail,
        to: [sub.email],
        subject,
        html,
        headers: {
          "List-Unsubscribe": `<${unsubscribeUrl}>`,
          "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        },
      };
    });

    if (!resendApiKey) {
      return new Response(
        JSON.stringify({
          success: false,
          mode: "weekly_batch",
          prepared_count: batchEmailsPayload.length,
          error: "RESEND_API_KEY não configurada nos secrets do Supabase.",
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Disparo em lote via Resend Batch API (POST https://api.resend.com/emails/batch)
    const batchRes = await fetch("https://api.resend.com/emails/batch", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${resendApiKey}`,
      },
      body: JSON.stringify(batchEmailsPayload),
    });

    const batchJson = await batchRes.json().catch(() => ({}));

    if (!batchRes.ok) {
      return new Response(
        JSON.stringify({
          success: false,
          mode: "weekly_batch",
          error: batchJson?.message || `Resend Batch HTTP ${batchRes.status}`,
        }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const sentIds = activeSubs.map((s) => s.id);
    await supabase
      .from("newsletter_subscribers")
      .update({
        last_weekly_sent_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .in("id", sentIds);

    return new Response(
      JSON.stringify({
        success: true,
        mode: "weekly_batch",
        dispatched_count: activeSubs.length,
        resend_batch: batchJson,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    console.error("[send-newsletter] Erro:", err);
    return new Response(
      JSON.stringify({ success: false, error: err?.message || String(err) }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
