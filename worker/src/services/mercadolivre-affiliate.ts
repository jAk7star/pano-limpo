/**
 * Mercado Livre Affiliate Service
 *
 * Módulo de geração Just-in-Time de links de afiliados (/sec/...)
 * com fallback determinístico (?matt_tool=...) e garantia de não-bloqueio.
 */

export interface AffiliateLinkResult {
  affiliateUrl: string;
  isSecLink: boolean;
  generatedAt: string;
}

/**
 * Normaliza e sanitiza a URL de anúncio do Mercado Livre
 */
export function sanitizeMercadoLivreUrl(rawUrl: string): string {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return 'https://www.mercadolivre.com.br';
  }

  let clean = rawUrl.trim();
  if (clean.includes('localhost:3002')) {
    clean = 'https://www.mercadolivre.com.br';
  }

  if (!clean.startsWith('http://') && !clean.startsWith('https://')) {
    clean = `https://${clean}`;
  }

  try {
    const parsed = new URL(clean);
    // Remove query params de navegação interna e tracking alheio
    const keysToRemove = [
      'pdp_filters',
      'matt_tool',
      'matt_word',
      'tracking_id',
      'wid',
      'sid',
      'searchVariation',
      'position',
      'search_layout',
      'type',
      'attributes',
    ];
    for (const key of keysToRemove) {
      parsed.searchParams.delete(key);
    }
    parsed.hash = '';
    return parsed.toString();
  } catch {
    return clean;
  }
}

/**
 * Gera URL de contingência com parâmetros declarativos de rastreamento
 */
export function buildDeterministicAffiliateUrl(
  productUrl: string,
  options?: { tool?: string; word?: string; campaign?: string }
): string {
  const sanitized = sanitizeMercadoLivreUrl(productUrl);
  try {
    const parsed = new URL(sanitized);
    parsed.searchParams.set('matt_tool', options?.tool || process.env.ML_AFFILIATE_TOOL || 'elitebot');
    parsed.searchParams.set('matt_word', options?.word || process.env.ML_AFFILIATE_WORD || 'homem_barato');
    if (options?.campaign) {
      parsed.searchParams.set('matt_campaign', options.campaign);
    }
    return parsed.toString();
  } catch {
    return sanitized;
  }
}

/**
 * Gera link de afiliado oficial assinado (/sec/...) Just-in-Time.
 * Se houver credenciais e endpoint da API do Mercado Livre Afiliados configurados,
 * invoca a API oficial. Em caso de timeout, ausência de credenciais ou erro de rede,
 * ativa imediatamente o fallback para nunca perder a venda nem quebrar o link entregue ao usuário.
 */
export async function generateJustInTimeAffiliateUrl(
  productUrl: string,
  options?: {
    campaign?: string;
    subId?: string;
    timeoutMs?: number;
  }
): Promise<AffiliateLinkResult> {
  const sanitized = sanitizeMercadoLivreUrl(productUrl);
  const now = new Date().toISOString();

  const apiEndpoint = process.env.ML_AFFILIATE_API_ENDPOINT;
  const apiToken = process.env.ML_AFFILIATE_API_TOKEN;
  const timeoutMs = options?.timeoutMs || 2500;

  // Se a URL já for um link assinado /sec/, retorna diretamente
  if (sanitized.includes('/sec/') || sanitized.includes('mercadolivre.com/sec/')) {
    return {
      affiliateUrl: sanitized,
      isSecLink: true,
      generatedAt: now,
    };
  }

  // 1. Tentativa de encurtamento/assinatura Just-in-Time na API oficial se configurada
  if (apiEndpoint && apiToken) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      const response = await fetch(apiEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiToken}`,
        },
        body: JSON.stringify({
          url: sanitized,
          campaign: options?.campaign || 'alert_price_drop',
          sub_id: options?.subId || 'fortunato',
        }),
        signal: controller.signal,
      });

      clearTimeout(timer);

      if (response.ok) {
        const data = (await response.json()) as { short_url?: string; sec_url?: string; affiliate_url?: string };
        const secUrl = data.short_url || data.sec_url || data.affiliate_url;

        if (secUrl && (secUrl.startsWith('http://') || secUrl.startsWith('https://'))) {
          console.log(`[MLAffiliate] Link oficial assinado gerado com sucesso: ${secUrl}`);
          return {
            affiliateUrl: secUrl,
            isSecLink: true,
            generatedAt: now,
          };
        }
      } else {
        console.warn(`[MLAffiliate] API do ML retornou status ${response.status}. Ativando fallback determinístico.`);
      }
    } catch (err: any) {
      console.warn(`[MLAffiliate] Falha na geração do link assinado (${err?.message || String(err)}). Ativando fallback.`);
    }
  }

  // 2. Fallback Determinístico com Tags de Rastreamento
  const fallbackUrl = buildDeterministicAffiliateUrl(sanitized, {
    campaign: options?.campaign,
  });

  return {
    affiliateUrl: fallbackUrl,
    isSecLink: false,
    generatedAt: now,
  };
}
