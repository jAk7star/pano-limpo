import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const AFFILIATE_PARAMS = "matt_tool=elitebot&matt_word=homem_barato";

function cleanShortTitle(rawTitle: string): string {
  if (!rawTitle) return "moda masculina";
  return rawTitle
    .replace(/(original|tradicional|promocao|promoção|lancamento|lançamento|novo|frete gratis|frete grátis|envio imediato|100%|alta qualidade)/gi, "")
    .replace(/[^\w\s-]/gi, "")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .slice(0, 5)
    .join(" ");
}

Deno.serve(async (req: Request) => {
  const url = new URL(req.url);
  const alertId = url.searchParams.get("id");
  const rawMlb = url.searchParams.get("mlb");
  const queryParam = url.searchParams.get("q") || "";
  const leadId = url.searchParams.get("lead");

  const action = url.searchParams.get("action");
  const emailParam = url.searchParams.get("email");
  const tokenParam = url.searchParams.get("token");

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const supabase = createClient(supabaseUrl, supabaseServiceKey, {
    db: { schema: "fortunato" },
  });

  // 0A. Opt-out LGPD em 1 Clique da Newsletter (Dossiê Semanal)
  if (action === "unsubscribe") {
    try {
      if (tokenParam) {
        await supabase
          .from("newsletter_subscribers")
          .update({
            status: "unsubscribed",
            unsubscribed_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          })
          .eq("unsubscribe_token", tokenParam);
      } else if (emailParam) {
        await supabase
          .from("newsletter_subscribers")
          .update({
            status: "unsubscribed",
            unsubscribed_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          })
          .eq("email", emailParam.trim().toLowerCase());
      }
    } catch (unsubErr) {
      console.warn("[redirect/r] Erro ao processar unsubscribe:", unsubErr);
    }

    const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Inscrição Cancelada — Fortunato</title>
  <style>
    body { background: #0E1015; color: #E2E8F0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 20px; }
    .box { max-width: 420px; background: #14171F; border: 1px solid #222634; border-radius: 14px; padding: 32px 28px; text-align: center; box-shadow: 0 12px 36px rgba(0,0,0,0.45); }
    .icon { width: 40px; height: 40px; border-radius: 10px; margin-bottom: 16px; }
    h1 { font-size: 18px; color: #FFFFFF; margin: 0 0 10px; }
    p { font-size: 14px; color: #94A3B8; line-height: 1.55; margin: 0 0 20px; }
    .sig { font-size: 12px; color: #64748B; }
  </style>
</head>
<body>
  <div class="box">
    <img class="icon" src="${supabaseUrl}/storage/v1/object/public/brand-assets/icon-128.png" alt="Fortunato" />
    <h1>Inscrição no Dossiê Semanal cancelada</h1>
    <p>Seu e-mail foi removido da lista do Dossiê Semanal conforme a LGPD. Seus alertas individuais de queda de preço no navegador permanecem sob seu controle na extensão.</p>
    <div class="sig">Jaques • Curadoria Fortunato</div>
  </div>
</body>
</html>`;
    return new Response(html, {
      status: 200,
      headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
    });
  }

  // 0B. Fluxo de Controle do Usuário (H3 Nielsen): Pausar alerta individual em 1 clique
  if (action === "pause") {
    try {
      if (alertId) {
        await supabase
          .from("price_alerts")
          .update({ status: "canceled", updated_at: new Date().toISOString() })
          .eq("id", alertId);
      } else if (emailParam) {
        await supabase
          .from("price_alerts")
          .update({ status: "canceled", updated_at: new Date().toISOString() })
          .eq("email", emailParam)
          .eq("status", "active");
      }
    } catch (pauseErr) {
      console.warn("[redirect/r] Erro ao pausar alerta:", pauseErr);
    }

    const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Alerta Pausado — Fortunato</title>
  <style>
    body { background: #0E1015; color: #E2E8F0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 20px; }
    .box { max-width: 420px; background: #14171F; border: 1px solid #222634; border-radius: 14px; padding: 32px 28px; text-align: center; box-shadow: 0 12px 36px rgba(0,0,0,0.45); }
    .icon { width: 40px; height: 40px; border-radius: 10px; margin-bottom: 16px; }
    h1 { font-size: 18px; color: #FFFFFF; margin: 0 0 10px; }
    p { font-size: 14px; color: #94A3B8; line-height: 1.55; margin: 0 0 20px; }
    .sig { font-size: 12px; color: #64748B; }
  </style>
</head>
<body>
  <div class="box">
    <img class="icon" src="${supabaseUrl}/storage/v1/object/public/brand-assets/icon-128.png" alt="Fortunato" />
    <h1>Alerta pausado com sucesso</h1>
    <p>Você não receberá mais avisos por e-mail sobre este monitoramento. Caso queira reativar no futuro, basta abrir o anúncio no Mercado Livre pela extensão.</p>
    <div class="sig">Jaques • Guia do Guarda-Roupa Essencial</div>
  </div>
</body>
</html>`;
    return new Response(html, {
      status: 200,
      headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
    });
  }

  let mlbId = rawMlb ? rawMlb.replace(/[^a-zA-Z0-9]/g, "").toUpperCase() : null;
  let targetSearchTerm = queryParam.trim();
  let productId = mlbId || "MLB-UNKNOWN";
  let isItemActive = false;

  // 1. Se passou alert_id, busca os dados salvos no banco fortunato.price_alerts
  if (alertId) {
    try {
      const { data: alert } = await supabase
        .from("price_alerts")
        .select("id, product_id, product_name, affiliate_url, status")
        .eq("id", alertId)
        .maybeSingle();

      if (alert) {
        if (!mlbId && alert.product_id) {
          const m = alert.product_id.match(/MLB-?(\d+)/i);
          if (m) mlbId = `MLB${m[1]}`;
        }
        if (!targetSearchTerm && alert.product_name) {
          targetSearchTerm = cleanShortTitle(alert.product_name);
        }
        productId = alert.product_id || productId;

        // Se o alerta já está marcado como ativo no banco
        if (alert.status === "active" || alert.status === "notified") {
          isItemActive = true;
        } else {
          isItemActive = false;
        }
      }
    } catch (err) {
      console.warn("[redirect/r] Erro ao buscar alerta no banco:", err);
    }
  }

  // 2. Validação determinística na API do Mercado Livre
  if (mlbId) {
    try {
      const mlRes = await fetch(`https://api.mercadolibre.com/items/${mlbId}`, {
        headers: { "Accept": "application/json", "User-Agent": "EliteBot-Redirect/2.0" },
      });

      if (mlRes.ok) {
        const itemData = await mlRes.json();
        const status = (itemData.status || "").toLowerCase();
        const availableQty = Number(itemData.available_quantity ?? 0);

        if (status === "active" && availableQty > 0) {
          isItemActive = true;
          if (!targetSearchTerm && itemData.title) {
            targetSearchTerm = cleanShortTitle(itemData.title);
          }
        } else {
          isItemActive = false;
        }
      } else {
        // Se a API retornar 403 (PolicyAgent de datacenter) ou 404:
        // Se tivermos um termo de busca, NUNCA arrisca jogar o usuário num link potencialmente 404!
        // Ativa o Auto-Healing imediatamente para a busca do produto.
        console.warn(`[redirect/r] ML API retornou status ${mlRes.status} para ${mlbId}. Ativando Auto-Healing para garantir zero links quebrados.`);
        if (targetSearchTerm) {
          isItemActive = false;
        }
      }
    } catch (fetchErr) {
      console.warn("[redirect/r] Erro de rede:", fetchErr);
      if (targetSearchTerm) {
        isItemActive = false;
      }
    }
  } else {
    isItemActive = false;
  }

  // 3. Constrói a URL de Destino (Com Auto-Healing se não for 100% confirmado)
  let destinationUrl = "";
  let redirectReason = "direct_item";

  if (isItemActive && mlbId) {
    destinationUrl = `https://produto.mercadolivre.com.br/${mlbId}?${AFFILIATE_PARAMS}`;
  } else {
    redirectReason = "auto_healed_search";
    const safeSearch = encodeURIComponent(targetSearchTerm || "moda masculina estilo");
    destinationUrl = `https://lista.mercadolivre.com.br/${safeSearch}?${AFFILIATE_PARAMS}`;
  }

  // 4. Registra o clique em background na tabela fortunato.affiliate_clicks
  try {
    await supabase.from("affiliate_clicks").insert({
      product_id: productId,
      source: "email_or_chat_click",
      reason: redirectReason,
      clicked_url: destinationUrl,
      lead_id: leadId ? leadId : null,
      metadata: {
        alert_id: alertId,
        mlb_id: mlbId,
        is_item_active: isItemActive,
        search_term: targetSearchTerm,
        user_agent: req.headers.get("user-agent"),
        referrer: req.headers.get("referer"),
      },
    });
  } catch (err) {
    console.warn("[redirect/r] Falha ao registrar clique de afiliado:", err);
  }

  // 5. Retorna 302 Found com cabeçalhos anti-cache para garantir verificação fresca
  return new Response(null, {
    status: 302,
    headers: {
      Location: destinationUrl,
      "Cache-Control": "no-cache, no-store, must-revalidate",
    },
  });
});
