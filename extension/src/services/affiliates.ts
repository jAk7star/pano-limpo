/**
 * Módulo Centralizado de Governança e Monetização de Afiliados
 *
 * Responsável por injetar de forma pura e determinística parâmetros de afiliado
 * em URLs de lojas suportadas (Mercado Livre, Amazon, etc.), prevenindo
 * portas inativas (localhost:3002) e assegurando atribuição precisa de comissão.
 */

export interface AffiliateStoreRule {
  domainPattern: RegExp;
  defaultParams: Record<string, string>;
}

export const AFFILIATE_RULES: Record<string, AffiliateStoreRule> = {
  mercadolivre: {
    domainPattern: /(mercadolivre\.com\.br|mercadolibre\.com)/i,
    defaultParams: {
      matt_tool: 'elitebot',
      matt_word: 'homem_barato',
    },
  },
  amazon: {
    domainPattern: /(amazon\.com\.br|amazon\.com)/i,
    defaultParams: {
      tag: 'homemacimadamedia-20',
    },
  },
};

/**
 * Função pura que recebe qualquer URL de produto e aplica os parâmetros de afiliado
 * correspondentes ao domínio, preservando a integridade da URL e evitando duplicidades.
 */
export function decorateAffiliateUrl(rawUrl: string): string {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return 'https://www.mercadolivre.com.br';
  }

  let sanitizedUrl = rawUrl.trim();

  // Guardião contra portas locais inativas ou rotas inválidas
  if (sanitizedUrl.includes('localhost:3002')) {
    sanitizedUrl = 'https://www.mercadolivre.com.br';
  }

  if (!sanitizedUrl.startsWith('http://') && !sanitizedUrl.startsWith('https://')) {
    sanitizedUrl = `https://${sanitizedUrl}`;
  }

  try {
    const parsed = new URL(sanitizedUrl);

    for (const [, rule] of Object.entries(AFFILIATE_RULES)) {
      if (rule.domainPattern.test(parsed.hostname)) {
        for (const [key, value] of Object.entries(rule.defaultParams)) {
          // Apenas adiciona se o parâmetro ainda não existir
          if (!parsed.searchParams.has(key)) {
            parsed.searchParams.set(key, value);
          }
        }
        return parsed.toString();
      }
    }

    return parsed.toString();
  } catch {
    return sanitizedUrl;
  }
}
