import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, accept-profile, content-profile",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
};

interface RegisterWatchPayload {
  product_id?: string;
  external_id?: string;
  title?: string;
  product_name?: string;
  clean_url?: string;
  current_price?: number;
  detected_price?: number;
  target_price?: number;
  email?: string;
  whatsapp?: string;
  category_name?: string;
  store_name?: string;
  lowest_price_90d?: number;
  coupon?: string;
}

function buildAffiliateUrl(cleanUrl?: string): string {
  const fallback = "https://www.mercadolivre.com.br";
  if (!cleanUrl || !cleanUrl.startsWith("http")) return fallback;

  try {
    const parsed = new URL(cleanUrl);
    const host = parsed.hostname.toLowerCase();

    // Mercado Livre
    if (host.includes("mercadolivre.com") || host.includes("mercadolibre.com")) {
      parsed.searchParams.set("matt_tool", "elitebot");
      parsed.searchParams.set("matt_word", "homem_barato");
      return parsed.toString();
    }

    // Amazon Brasil
    if (host.includes("amazon.com")) {
      parsed.searchParams.set("tag", "homemacimadamedia-20");
      return parsed.toString();
    }

    return cleanUrl;
  } catch {
    return cleanUrl || fallback;
  }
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

    // Cliente com SERVICE_ROLE: ignora RLS completamente e acessa o schema fortunato
    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      db: { schema: "fortunato" },
    });

    const body: RegisterWatchPayload = await req.json().catch(() => ({}));

    const rawProductId = (body.product_id || body.external_id || "").trim();
    const productName = (body.product_name || body.title || `Produto ${rawProductId || "ML"}`).trim();
    const cleanUrl = (body.clean_url || "").trim();
    const currentPrice = Number(body.current_price ?? body.detected_price ?? 0);
    const targetPrice = Number(body.target_price ?? 0);
    const email = (body.email || "anon-radar@fortunato.app").trim();
    const storeName = body.store_name || "Mercado Livre";
    const categoryName = body.category_name || "Curadoria Masculina";
    const lowest90d = Number(body.lowest_price_90d ?? (currentPrice > 0 ? currentPrice * 0.9 : 0));
    const coupon = body.coupon || null;

    if (targetPrice <= 0) {
      return new Response(
        JSON.stringify({ success: false, error: "O preço-alvo deve ser maior que zero." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Converte o link para link de afiliado oficial
    const affiliateUrl = buildAffiliateUrl(cleanUrl);
    const productId = rawProductId || `MLB-${Date.now().toString(36)}`;

    // Insere ou atualiza o alerta na tabela fortunato.price_alerts
    const { data: alertData, error: alertError } = await supabase
      .from("price_alerts")
      .insert({
        product_id: productId,
        product_name: productName,
        category_name: categoryName,
        store_name: storeName,
        current_price: currentPrice,
        target_price: targetPrice,
        lowest_price_90d: lowest90d,
        affiliate_url: affiliateUrl,
        coupon: coupon,
        email: email,
        status: currentPrice > 0 && currentPrice <= targetPrice ? "reached" : "active",
      })
      .select("id, product_id, affiliate_url, target_price, current_price, status, created_at")
      .single();

    if (alertError) {
      console.error("[register-product-watch] Erro ao inserir alerta:", alertError);
      return new Response(
        JSON.stringify({ success: false, error: alertError.message }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: "Alerta cadastrado com sucesso!",
        alert: alertData,
      }),
      { status: 201, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    console.error("[register-product-watch] Erro não tratado:", err);
    return new Response(
      JSON.stringify({ success: false, error: err?.message || String(err) }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
