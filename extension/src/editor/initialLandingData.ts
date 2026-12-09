import type { Data } from '@measured/puck';

/**
 * Payload JSON inicial no formato Puck (`Data`) da Vitrine & Landing Page Pano Limpo.
 * Sem lock-in: pode ser persistido diretamente no Supabase (JSONB) e renderizado via `<Render />`.
 */
export const initialLandingData: Data = {
  content: [
    {
      type: 'HeroBlock',
      props: {
        id: 'hero-pano-limpo-1',
        badgeText: 'RAIO-X TÊXTIL — MERCADO LIVRE',
        title: 'Compre roupa de fibra natural no Mercado Livre pelo menor preço real de 90 dias',
        subtitle:
          'O Pano Limpo lê a etiqueta do anúncio para barrar poliéster oculto, confere a mínima de 90 dias e testa cupons no carrinho — sem popups cobrindo fotos ou cadastro obrigatório.',
        ctaText: 'Adicionar ao Chrome',
        ctaSubtext: 'Extensão gratuita MV3 — Sem conta obrigatória',
        ctaLink: '#instalar',
        align: 'center',
      },
    },
    {
      type: 'DemoShowcase',
      props: {
        id: 'demo-pill-1',
        heading: 'Aba lateral recolhida no canto da tela',
        description:
          'Nenhum banner interrompe sua navegação. O Pano Limpo permanece recolhido na borda direita com o preço atual e expande apenas quando você clica.',
        pillPrice: 'R$ 132,49',
        showAlertBadge: true,
      },
    },
    {
      type: 'ProductCard',
      props: {
        id: 'product-linho-1',
        productId: 'MLB4007635433',
        title: 'Camisa Masculina 100% Linho Puro Manga Longa Slim',
        imageUrl: '/products/camisa-linho.svg',
        price: 'R$ 132,49',
        lowestPrice90d: 'R$ 119,90',
        affiliateUrl: 'https://www.mercadolivre.com.br/?matt_tool=elitebot&matt_word=homem_barato',
        couponCode: '10% OFF',
        showPrice: true,
        badgeText: 'Linho Puro Auditado 4.8',
      },
    },
    {
      type: 'NewsletterBlock',
      props: {
        id: 'newsletter-dossie-1',
        headline: 'Resumo Semanal Pano Limpo',
        subheadline:
          'Toda terça às 08h: 3 peças em mínima de 90 dias no Mercado Livre com matéria-prima conferida, 1 critério técnico de etiqueta e cupons ativos.',
        sponsorTag: 'Edição Semanal Auditada',
        ctaLabel: 'Receber Alertas Grátis',
      },
    },
  ],
  root: {},
};
