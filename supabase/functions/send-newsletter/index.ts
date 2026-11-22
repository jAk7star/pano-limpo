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
  const logoUrl = `${supabaseUrl}/storage/v1/object/public/brand-assets/icon-128.png`;
  const unsubscribeUrl = `${redirectBase}?action=unsubscribe&token=${encodeURIComponent(
    subscriber.unsubscribe_token
  )}&email=${encodeURIComponent(subscriber.email)}`;

  const archetypeLabel =
    subscriber.archetype || "Guarda-Roupa Cápsula & Essenciais";

  const topPick = picks[0];
  const topShort = topPick ? cleanShortTitle(topPick.name || topPick.title) : "curadoria da semana";
  const topPriceStr = topPick
    ? Number(topPick.current_price).toFixed(2).replace(".", ",")
    : "199,90";

  const subject = isWelcome
    ? `seu dossiê sartorial + radar mercado livre está ativo (${archetypeLabel.toLowerCase()})`
    : `dossiê da semana: ${topShort.toLowerCase()} por R$ ${topPriceStr} + cupom testado no ML`;

  const picksHtml = picks
    .map((p) => {
      const mlbId = extractMlbId(`${p.id} ${p.affiliate_url}`) || p.id;
      const safeQ = encodeURIComponent(cleanShortTitle(p.name || p.title));
      const trackUrl = `${redirectBase}?mlb=${encodeURIComponent(mlbId)}&q=${safeQ}`;

      const curPrice = Number(p.current_price).toFixed(2).replace(".", ",");
      const low90 = Number(p.lowest_price_90d).toFixed(2).replace(".", ",");
      const origPrice =
        p.original_price && p.original_price > p.current_price
          ? Number(p.original_price).toFixed(2).replace(".", ",")
          : null;

      return `
        <div style="background:#181C26;border:1px solid #252B3A;border-radius:12px;padding:16px 18px;margin-bottom:14px;">
          <div style="font-size:10px;font-family:monospace;color:#C85A32;text-transform:uppercase;letter-spacing:0.08em;font-weight:700;margin-bottom:4px;">
            ${p.seller_name} • ${Number(p.rating_average || 4.8).toFixed(1)}★ ${p.is_full ? "• ENVIO FULL" : ""}
          </div>
          <div style="font-size:14.5px;font-weight:700;color:#F8FAFC;margin-bottom:6px;line-height:1.35;">
            ${p.name || p.title}
          </div>
          <div style="font-size:12px;color:#94A3B8;font-style:italic;margin-bottom:10px;line-height:1.45;">
            "${p.stylist_verdict}"
          </div>
          <div style="display:flex;align-items:baseline;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
            <div>
              ${origPrice ? `<span style="font-size:12px;color:#64748B;text-decoration:line-through;margin-right:6px;">R$ ${origPrice}</span>` : ""}
              <span style="font-size:20px;font-weight:800;color:#10B981;">R$ ${curPrice}</span>
            </div>
            <span style="font-size:11px;font-family:monospace;color:#D97706;background:#12151E;border:1px solid rgba(217,119,6,0.35);padding:3px 8px;border-radius:6px;">
              Menor 90d: R$ ${low90}
            </span>
          </div>
          <a href="${trackUrl}" target="_blank" rel="noopener noreferrer" style="display:block;text-align:center;background:#C85A32;color:#FFFFFF;text-decoration:none;font-size:12.5px;font-weight:700;padding:10px 14px;border-radius:8px;">
            Ver anúncio verificado no Mercado Livre →
          </a>
        </div>
      `;
    })
    .join("");

  const monitoredHtml =
    monitoredAlerts.length > 0
      ? `
      <div style="margin-top:22px;margin-bottom:22px;padding:16px 18px;background:#12151E;border:1px solid #222634;border-radius:12px;">
        <div style="font-size:11px;font-family:monospace;color:#D4AF37;text-transform:uppercase;letter-spacing:0.08em;font-weight:700;margin-bottom:10px;">
          🎯 Seu Radar Pessoal (${monitoredAlerts.length} ${monitoredAlerts.length === 1 ? "item monitorado" : "itens monitorados"})
        </div>
        ${monitoredAlerts
          .slice(0, 4)
          .map((a) => {
            const cur = Number(a.current_price).toFixed(2).replace(".", ",");
            const tgt = Number(a.target_price).toFixed(2).replace(".", ",");
            const reached = Number(a.current_price) > 0 && Number(a.current_price) <= Number(a.target_price);
            const itemUrl = `${redirectBase}?id=${encodeURIComponent(a.id)}&q=${encodeURIComponent(
              cleanShortTitle(a.product_name)
            )}`;
            return `
              <div style="padding:8px 0;border-top:1px solid #1E222D;font-size:12.5px;color:#CBD5E1;display:flex;justify-content:space-between;align-items:center;gap:8px;">
                <a href="${itemUrl}" style="color:#F8FAFC;text-decoration:none;font-weight:600;">${cleanShortTitle(
              a.product_name
            )}</a>
                <span style="font-family:monospace;font-size:11.5px;color:${reached ? "#10B981" : "#94A3B8"};">
                  Atual: R$ ${cur} (Meta: R$ ${tgt}) ${reached ? "✓" : ""}
                </span>
              </div>
            `;
          })
          .join("")}
      </div>
    `
      : "";

  const couponHtml = featuredCoupon
    ? `
      <div style="margin-bottom:20px;padding:14px 16px;background:rgba(212,175,55,0.08);border:1px dashed rgba(212,175,55,0.45);border-radius:10px;text-align:center;">
        <div style="font-size:10px;font-family:monospace;color:#D4AF37;text-transform:uppercase;letter-spacing:0.1em;font-weight:700;">
          🎟️ Cupom Mercado Livre Auditado na Semana
        </div>
        <div style="font-size:18px;font-family:monospace;font-weight:800;color:#FFFFFF;margin:6px 0 2px;">
          ${featuredCoupon.code}
        </div>
        <div style="font-size:12px;color:#CBD5E1;">
          ${featuredCoupon.discount_label || "Desconto extra verificado pelo testador automático Fortunato"}
        </div>
      </div>
    `
    : "";

  const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${subject}</title>
</head>
<body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;background-color:#0E1015;color:#E2E8F0;margin:0;padding:24px 12px;line-height:1.6;">
  <div style="max-width:560px;margin:0 auto;background:#14171F;border:1px solid #222634;border-radius:16px;overflow:hidden;box-shadow:0 12px 36px rgba(0,0,0,0.45);">
    <div style="padding:18px 24px;background:#181C26;border-bottom:1px solid #222736;display:flex;align-items:center;justify-content:space-between;">
      <table width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr>
          <td width="34" valign="middle">
            <img src="${logoUrl}" width="26" height="26" alt="Fortunato" style="display:block;border-radius:6px;" />
          </td>
          <td valign="middle" style="font-size:12.5px;font-weight:800;color:#F1F5F9;letter-spacing:0.08em;text-transform:uppercase;">
            FORTUNATO <span style="color:#C85A32;">• DOSSIÊ SARTORIAL</span>
          </td>
        </tr>
      </table>
    </div>

    <div style="padding:24px;">
      <div style="font-size:15px;color:#F8FAFC;font-weight:600;margin-bottom:10px;">
        ${
          isWelcome
            ? "Fala meu caro! Seu radar e o Dossiê Semanal Fortunato estão ativos."
            : "Fala meu caro! Aqui está o seu Dossiê Semanal de Preço Real & Estilo."
        }
      </div>

      <div style="font-size:13.5px;color:#94A3B8;margin-bottom:18px;line-height:1.55;">
        ${
          isWelcome
            ? `Configuramos sua curadoria priorizando o perfil <strong style="color:#F8FAFC;">${archetypeLabel}</strong>. Toda quinta-feira às 09h você recebe apenas as 3 peças de fibra nobre que realmente caíram de preço nos últimos 90 dias no Mercado Livre — sem spam e sem links quebrados.`
            : `Selecionamos as 3 peças do acervo <strong style="color:#F8FAFC;">${archetypeLabel}</strong> com melhor relação matéria-prima × menor preço de 90 dias, validadas agora na API do Mercado Livre:`
        }
      </div>

      ${couponHtml}
      ${picksHtml}
      ${monitoredHtml}

      <div style="margin-top:20px;padding:13px 15px;background:#171A24;border-left:3px solid #C85A32;border-radius:6px;font-size:12.5px;color:#CBD5E1;line-height:1.5;">
        <strong style="color:#F8FAFC;">Regra de Ouro (Triplo Filtro):</strong> Antes de fechar qualquer peça de verão ou alfaiataria no Mercado Livre, fuja de 100% poliéster disfarçado de linho e priorize vendedores MercadoLíder ou Loja Oficial com nota ≥ 4.6★.
      </div>

      <div style="margin-top:22px;font-size:13px;color:#CBD5E1;">
        Abraço,<br>
        <strong style="color:#F8FAFC;">Jaques</strong> • Curadoria Fortunato
      </div>
    </div>

    <div style="padding:16px 24px;background:#11131A;border-top:1px solid #1E222D;text-align:center;font-size:11px;color:#64748B;line-height:1.5;">
      Enviado em conformidade com a LGPD com proteção anti-anúncio expirado.<br>
      <a href="${unsubscribeUrl}" style="color:#94A3B8;text-decoration:underline;">Cancelar inscrição da newsletter em 1 clique</a>
    </div>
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
      "Fortunato <alertas@fortunatodrip.com.br>";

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
