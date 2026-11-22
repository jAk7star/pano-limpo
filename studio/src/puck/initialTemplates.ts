import type { Data } from '@measured/puck';
import type { StudioComponentProps } from './config.tsx';

export interface StudioTemplate {
  id: string;
  name: string;
  description: string;
  badge: string;
  themeId: 'obsidian' | 'cyber' | 'minimalist' | 'modern-saas';
  data: Data<StudioComponentProps>;
}

export const INITIAL_TEMPLATES: StudioTemplate[] = [
  {
    id: 'obsidian-luxury',
    name: 'FORTUNATO • Radar & Estilo Masculino',
    description: 'Landing page de alta conversão para a extensão FORTUNATO com foco em dados reais do Mercado Livre, pílula discreta e curadoria de estilo.',
    badge: 'ALTA CONVERSÃO',
    themeId: 'obsidian',
    data: {
      content: [
        {
          type: 'HeroBlock',
          props: {
            id: 'hero-1',
            badge: 'RADAR VERIFICADO • MERCADO LIVRE',
            title: 'Nunca mais compre no Mercado Livre pelo preço que eles querem te cobrar',
            subtitle:
              'Uma extensão ultradiscreta que vigia o histórico real de 90 dias, testa cupons válidos em 1 clique e te avisa quando o preço despenca de verdade — sem popups bloqueando sua tela e sem pedir seu cadastro.',
            ctaText: 'Adicionar ao Chrome — É Grátis',
            ctaLink: '#instalar',
            secondaryCtaText: 'Como a Pílula Funciona',
            secondaryCtaLink: '#demonstracao',
            showSocialProof: true,
            socialProofText: 'Instalação em 8 segundos • Zero cadastro obrigatório • Compatível com Chrome e Edge',
            align: 'center',
            textGradient: 'gold',
          },
        },
        {
          type: 'SocialProofTickerBlock',
          props: {
            id: 'ticker-1',
            label: 'PROTEÇÃO & DADOS REAIS DO MERCADO LIVRE',
            ratingText: '4.98 / 5.0 estrelas',
            starsCount: 5,
            tags: [
              'Pílula Flutuante Discreta',
              'Menor Preço de 90 Dias',
              'Cupons Testados em 1 Clique',
              'Zero Popups Invasivos',
              'Sem Cadastro Obrigatório',
              'Curadoria Independente',
            ],
          },
        },
        {
          type: 'BentoGridBlock',
          props: {
            id: 'bento-1',
            heading: 'O Que as Outras Extensões de Compra Escondem de Você',
            subheading: 'A maioria dos plugins de desconto polui sua tela com popups e rouba comissões com códigos expirados. Nós fizemos o oposto.',
            items: [
              {
                id: 'b1',
                colSpan: '2',
                tag: 'DESIGN NÃO-INVASIVO',
                title: 'A Pílula que respeita o seu espaço',
                description:
                  'O assistente vive como uma discreta pílula no rodapé da página (👔 HAM • GUIA). Se você não clicar, ele não obstrui botões de compra nem galerias de fotos.',
                statValue: '100%',
                statLabel: 'Tela desobstruída',
                accentColor: '#C85A32',
              },
              {
                id: 'b2',
                colSpan: '1',
                tag: 'HISTÓRICO DE 90 DIAS',
                title: 'Fim da "metade do dobro"',
                description: 'Saiba na hora se o vendedor subiu o preço na semana passada para forjar um falso desconto na promoção.',
                statValue: '-32%',
                statLabel: 'Média de economia real',
                accentColor: '#D4AF37',
              },
              {
                id: 'b3',
                colSpan: '1',
                tag: 'ALVO EM 1 CLIQUE',
                title: 'Defina seu preço ideal',
                description: 'Ative alertas com um toque para -10%, -20% ou o menor valor dos últimos 90 dias.',
                accentColor: '#F59E0B',
              },
              {
                id: 'b4',
                colSpan: '2',
                tag: 'CURADORIA DE ESTILO',
                title: 'Elegância masculina sem afetação',
                description:
                  'Seleção focada em matéria-prima de verdade: linho puro, calçados com solado costurado e caimento atemporal que constrói presença.',
                statValue: 'Zero',
                statLabel: 'Tecido sintético descartável',
                accentColor: '#10B981',
              },
            ],
          },
        },
        {
          type: 'ComparisonBlock',
          props: {
            id: 'comp-1',
            badge: 'TRANSPARÊNCIA TOTAL',
            heading: 'Extensões Comuns de Desconto vs. FORTUNATO',
            subheading: 'Veja por que nossa arquitetura foi desenhada para defender o consumidor, não para vender seus dados de navegação.',
            rows: [
              {
                feature: 'Comportamento na tela',
                eliteMotion: 'Pílula mínima discreta no canto inferior',
                traditional: 'Popups gigantes que cobrem o botão de compra',
              },
              {
                feature: 'Integridade de preços',
                eliteMotion: 'Histórico verificado de 90 dias no Mercado Livre',
                traditional: 'Comparadores com lojas fantasmas sem estoque',
              },
              {
                feature: 'Privacidade e acesso',
                eliteMotion: 'Zero cadastro prévio — instala e usa na hora',
                traditional: 'Obriga login, cria conta e rastreia navegação',
              },
              {
                feature: 'Cupons de desconto',
                eliteMotion: 'Apenas códigos ativos testados em 1 clique',
                traditional: 'Listas com dezenas de cupons expirados',
              },
              {
                feature: 'Alertas de preço',
                eliteMotion: 'Metas inteligentes de -10%, -20% ou menor piso',
                traditional: 'Spam diário de promoções na sua caixa postal',
              },
            ],
          },
        },
        {
          type: 'FaqAccordionBlock',
          props: {
            id: 'faq-1',
            heading: 'Perguntas Frequentes Sobre o Radar',
            subheading: 'Tudo o que você precisa saber sobre o funcionamento da extensão.',
            items: [
              {
                question: 'A extensão cobra alguma coisa ou pede cartão de crédito?',
                answer:
                  'Não. É 100% gratuita. Você não precisa cadastrar cartão nem criar conta para começar a usar.',
              },
              {
                question: 'Por que o foco principal é no Mercado Livre?',
                answer:
                  'Porque o Mercado Livre é o maior marketplace do Brasil, mas sofre com oscilações diárias de preço e promoções maquiadas. Focamos onde conseguimos entregar 100% de precisão nos dados em vez de listar lojas fantasmas que nunca entregam o produto.',
              },
              {
                question: 'A extensão vai deixar meu navegador pesado ou jogar anúncios na minha tela?',
                answer:
                  'Nunca. O código foi desenvolvido sob o rigoroso padrão Manifest V3 do Google Chrome. Ele inicia como uma pílula mínima recolhida no rodapé e não executa scripts invasivos.',
              },
              {
                question: 'Como funcionam os cupons testados?',
                answer:
                  'Em vez de te fazer testar 30 códigos que dão erro no checkout, o radar valida os cupons ativos direto no carrinho do Mercado Livre com apenas 1 clique.',
              },
            ],
          },
        },
        {
          type: 'CtaBannerBlock',
          props: {
            id: 'cta-1',
            headline: 'Quanto dinheiro você já deixou no Mercado Livre por preguiça de garimpar?',
            subheadline: 'O vendedor conta com a sua pressa para lucrar no preço cheio. Leva menos de 10 segundos para colocar o radar para trabalhar no seu navegador.',
            buttonText: 'Instalar FORTUNATO no Chrome — É Grátis',
            buttonLink: '#instalar',
            bullets: [
              'Zero cadastro obrigatório',
              'Instalação oficial para Google Chrome e Edge',
              'Alerta automático de menor preço de 90 dias',
            ],
          },
        },
      ],
      root: { props: { title: 'FORTUNATO • Radar de Preço Real & Estilo Masculino' } },
    },
  },
  {
    id: 'cyber-saas',
    name: 'Cyber AI SaaS Launch',
    description: 'Design futurista para lançamento de ferramentas de tecnologia, inteligência artificial e APIs.',
    badge: 'TECH LAUNCH',
    themeId: 'cyber',
    data: {
      content: [
        {
          type: 'HeroBlock',
          props: {
            id: 'hero-2',
            badge: 'v2.0 EM PRODUÇÃO • IA NATIVA',
            title: 'Acelere seu Desenvolvimento com Agentes de Código Autônomos',
            subtitle:
              'Orquestre modelos multimodais, gere interfaces complexas em tempo de execução e integre APIs em minutos.',
            ctaText: 'Testar API Gratuitamente',
            ctaLink: '#start',
            secondaryCtaText: 'Documentação no GitHub',
            secondaryCtaLink: '#docs',
            showSocialProof: true,
            socialProofText: 'Mais de 2.500 desenvolvedores já estão criando com nossa SDK',
            align: 'center',
            textGradient: 'gold',
          },
        },
        {
          type: 'BentoGridBlock',
          props: {
            id: 'bento-2',
            heading: 'Arquitetura Quântica para Produtos Digitais',
            subheading: 'Desenhada para suportar milhões de requisições por segundo com latência submilisegundo.',
            items: [
              {
                id: 'b1',
                colSpan: '2',
                tag: 'STREAMING SSE',
                title: 'Respostas em Tempo Real com Baixíssima Latência',
                description: 'Pipeline otimizado para streaming de tokens com feedback visual imediato.',
                statValue: '28ms',
                statLabel: 'Tempo até o primeiro token (TTFT)',
                accentColor: '#06B6D4',
              },
              {
                id: 'b2',
                colSpan: '1',
                tag: 'EDGE ENGINE',
                title: 'Deploy em 300+ Cidades',
                description: 'Execução distribuída diretamente na borda com Cloudflare Workers e Supabase.',
                statValue: '99.99%',
                statLabel: 'SLA garantido',
                accentColor: '#10B981',
              },
            ],
          },
        },
        {
          type: 'CtaBannerBlock',
          props: {
            id: 'cta-2',
            headline: 'Comece a Construir em Menos de 5 Minutos',
            subheadline: 'Chave de API imediata sem necessidade de cartão de crédito.',
            buttonText: 'Criar Conta de Desenvolvedor',
            buttonLink: '#register',
            bullets: ['100.000 requisições gratuitas/mês', 'SDK para TypeScript e Python'],
          },
        },
      ],
      root: { props: { title: 'Cyber AI SaaS Launch' } },
    },
  },
];
