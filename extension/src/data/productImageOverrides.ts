/**
 * productImageOverrides.ts — Fotos reais dos anúncios (preenchimento manual, Opção 3)
 *
 * Como preencher cada linha:
 * 1. Abra o link do anúncio no seu navegador (comentário ao lado de cada ID).
 * 2. Clique com o botão direito na foto principal → "Copiar endereço da imagem".
 * 3. Cole a URL entre as aspas. Formato esperado:
 *    https://http2.mlstatic.com/D_NQ_NP_XXXXXX-MLBXXXXXXXXX_XXXXXX-O.webp
 *
 * Deixe '' (vazio) se o anúncio não existir mais — o card mostra o loading de esboço
 * e cai para o SVG local da curadoria automaticamente (teto de 4s).
 *
 * Futuro (Opção 1): este mapa será substituído pela função Supabase com OAuth do ML.
 */
export const PRODUCT_IMAGE_OVERRIDES: Record<string, string> = {
  // Destaque da Semana (card principal do Puck)
  MLB4007635433:
    'https://http2.mlstatic.com/D_NQ_NP_2X_629708-MLB110805906419_042026-F-bata-masculina-puro-algodo-e-linho-manga-longa-teodoro.webp', // https://produto.mercadolivre.com.br/MLB-4007635433

  MLB3418529011:
    'https://http2.mlstatic.com/D_NQ_NP_2X_629708-MLB110805906419_042026-F-bata-masculina-puro-algodo-e-linho-manga-longa-teodoro.webp', // https://produto.mercadolivre.com.br/MLB-3418529011-camisa-linho-puro-manga-longa-slim
  MLB3892716492:
    'https://http2.mlstatic.com/D_NQ_NP_2X_629708-MLB110805906419_042026-F-bata-masculina-puro-algodo-e-linho-manga-longa-teodoro.webp', // https://produto.mercadolivre.com.br/MLB-3892716492-camisa-linho-algodao-gola-padre
  MLB3219847120:
    'https://http2.mlstatic.com/D_NQ_NP_2X_925439-MLB95522562902_102025-F-calca-masculina-sarja-premium-esporte-fino-bolso-faca-lycra.webp', // https://produto.mercadolivre.com.br/MLB-4388911224-calca-masculina-sarja-premium-esporte-fino-bolso-faca-lycra-_JM
  MLB3654129871:
    'https://http2.mlstatic.com/D_NQ_NP_2X_660036-MLB111852172671_052026-F-calca-alfaiataria-masculina-slim-fit-elastano.webp', // https://produto.mercadolivre.com.br/MLB-3817120847-calca-alfaiataria-masculina-slim-fit-elastano-_JM
  MLB2981746201:
    'https://http2.mlstatic.com/D_NQ_NP_2X_817326-MLB113582608874_072026-F-tnis-calce-facil-elastico-couro-sola-alta-costurada-casual.webp', // https://produto.mercadolivre.com.br/MLB-4133313211-tnis-calce-facil-elastico-couro-sola-alta-costurada-casual-_JM
  MLB3129487190:
    'https://http2.mlstatic.com/D_NQ_NP_2X_631163-MLB97939048096_112025-F-camisa-social-manga-longa-masculina-sem-bolso-luxuosa-slim.webp', // https://produto.mercadolivre.com.br/MLB-3572328335-camisa-social-manga-longa-masculina-sem-bolso-luxuosa-slim-_JM
  MLB2891472910:
    'https://http2.mlstatic.com/D_NQ_NP_2X_798731-MLB105765630333_012026-F-sapato-masculino-oxford-sport-couro-legitimo-cadarco-loafer.webp', // https://produto.mercadolivre.com.br/MLB-6196804358-sapato-masculino-oxford-sport-couro-legitimo-cadarco-loafer-_JM
  MLB3198274019:
    'https://http2.mlstatic.com/D_NQ_NP_2X_609841-MLB109092545194_042026-F-blazer-slim-masculino-kb-moda-alafaiataria.webp', // https://produto.mercadolivre.com.br/MLB-4064097951-blazer-slim-masculino-kb-moda-alafaiataria-_JM
  MLB3401928471:
    'https://http2.mlstatic.com/D_NQ_NP_2X_944175-MLB85579946760_062025-F-camiseta-tech-modal-masculina-basica-anti-odor-no-amassa.webp', // https://produto.mercadolivre.com.br/MLB-3839511571-camiseta-tech-modal-masculina-basica-anti-odor-no-amassa-_JM
  MLB3091827419:
    'https://http2.mlstatic.com/D_NQ_NP_2X_945831-MLB121743889277_112026-F-bota-chelsea-masculina-botina-couro-classica-casual-country.webp', // https://www.mercadolivre.com.br/bota-chelsea-masculina-botina-couro-classica-casual-country/up/MLBU2734569592
  MLB3301928471:
    'https://http2.mlstatic.com/D_NQ_NP_2X_692901-MLB113680385653_062026-F-jaqueta-masculina-inverno-suede-casaco-elegante-com-ziper.webp', // https://www.mercadolivre.com.br/jaqueta-masculina-inverno-suede-casaco-elegante-com-ziper/up/MLBU4127595901
  MLB2691820491:
    'https://http2.mlstatic.com/D_NQ_NP_2X_750642-MLA84535833736_052025-F-perfume-masculino-o-boticario-malbec-black-colonia-100ml.webp', // https://www.mercadolivre.com.br/perfume-masculino-o-boticario-malbec-black-colonia-100ml/up/MLBU4420177158
};

/** Aceita apenas URLs HTTPS da CDN oficial do Mercado Livre. */
export function resolveAdImage(productId: string, fallback?: string): string | undefined {
  const url = PRODUCT_IMAGE_OVERRIDES[productId]?.trim();
  if (url && /^https:\/\/http2\.mlstatic\.com\//i.test(url)) return url;
  return fallback;
}
