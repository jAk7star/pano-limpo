import type { Data } from '@measured/puck';

/**
 * Payload JSON inicial no formato Puck (`Data`) da Vitrine & Landing Page Fortunato.
 * Copy humanizada com foco em conversão, Fogg Behavior Model e aversão à perda.
 * Sem lock-in: pode ser persistido diretamente no Supabase (JSONB) e renderizado via `<Render />`.
 */
export const initialLandingData: Data = {
  content: [
    {
      type: 'HeroBlock',
      props: {
        id: 'hero-fortunato-1',
        badgeText: 'RADAR VERIFICADO • MERCADO LIVRE',
        title: 'Nunca mais compre no Mercado Livre pelo preço que eles querem te cobrar',
        subtitle:
          'Uma extensão ultradiscreta que vigia o histórico real de 90 dias, testa cupons válidos em 1 clique e te avisa quando o preço despenca de verdade — sem popups bloqueando sua tela e sem pedir seu cadastro.',
        ctaText: 'Adicionar ao Chrome — É Grátis',
        ctaSubtext: 'Instalação em 8 segundos • Zero cadastro obrigatório • Não altera seu carrinho',
        ctaLink: '#instalar',
        align: 'center',
      },
    },
    {
      type: 'DemoShowcase',
      props: {
        id: 'demo-pill-1',
        heading: 'A Pílula que respeita o seu espaço',
        description:
          'Nada de banners pulando na sua frente quando você só quer ver as fotos do produto. O assistente vive como uma discreta pílula no rodapé (👔 HAM • GUIA). Se você não clicar, ele não atrapalha seu checkout.',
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
        badgeText: 'Curadoria Verificada 4.8',
      },
    },
    {
      type: 'NewsletterBlock',
      props: {
        id: 'newsletter-dossie-1',
        headline: 'O Dossiê Semanal do Homem Barato',
        subheadline:
          'Toda terça às 08h: 3 peças de alta qualidade com queda real de preço no Mercado Livre, 1 conselho prático de caimento e cupons que ainda não vazaram para a massa.',
        sponsorTag: 'Edição Semanal Verificada',
        ctaLabel: 'Receber Achados Verificados',
      },
    },
  ],
  root: {},
};
