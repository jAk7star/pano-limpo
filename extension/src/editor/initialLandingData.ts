import type { Data } from '@measured/puck';

/**
 * Payload JSON inicial no formato Puck (`Data`) da Vitrine & Landing Page Fortunato.
 * Sem lock-in: pode ser persistido diretamente no Supabase (JSONB) e renderizado via `<Render />`.
 */
export const initialLandingData: Data = {
  content: [
    {
      type: 'HeroBlock',
      props: {
        id: 'hero-fortunato-1',
        badgeText: 'FORTUNATO • O PARCEIRO DO DRIP & DESCONTO',
        title: 'Vista-se com Autoridade Pagando o Mínimo Histórico',
        subtitle:
          'Radar em tempo real no Mercado Livre, cupons testados em 1 clique e curadoria sartorial sem poluição visual.',
        ctaText: 'Ver Demonstração ao Vivo',
        ctaLink: '#demonstracao',
        align: 'center',
      },
    },
    {
      type: 'DemoShowcase',
      props: {
        id: 'demo-pill-1',
        heading: 'Pílula Discreta sem Disputa de Atenção',
        description:
          'A extensão inicia recolhida no canto inferior direito do Mercado Livre, mantendo botões de compra e galeria 100% livres.',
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
        price: 'R$ 132,49',
        lowestPrice90d: 'R$ 119,90',
        affiliateUrl: 'https://www.mercadolivre.com.br/?matt_tool=elitebot&matt_word=homem_barato',
        couponCode: '10% OFF',
        showPrice: true,
        badgeText: 'Selo Curadoria 4.8★',
      },
    },
    {
      type: 'NewsletterBlock',
      props: {
        id: 'newsletter-dossie-1',
        headline: 'Radar Semanal de Drip & Desconto',
        subheadline:
          'Toda terça às 08h: 3 achados com queda real de preço, 1 guia rápido de caimento e cupons secretos antes de expirarem.',
        sponsorTag: 'Modelo Editorial News Today • Espaço para Patrocinadores',
        ctaLabel: 'Receber no E-mail',
      },
    },
  ],
  root: {},
};
