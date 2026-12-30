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
            badge: '',
            title: 'Acompanhe o preço real de produtos no Mercado Livre antes de comprar',
            subtitle:
              'Extensão gratuita para Chrome e Edge que mostra histórico de 90 dias, testa cupons ativos e envia alerta quando o preço cai.',
            ctaText: 'Adicionar ao Chrome (Grátis)',
            ctaLink: '#instalar',
            secondaryCtaText: '',
            secondaryCtaLink: '',
            showSocialProof: false,
            socialProofText: '',
            align: 'left',
            textGradient: 'none',
          },
        },
        {
          type: 'SocialProofTickerBlock',
          props: {
            id: 'ticker-1',
            label: 'O QUE A EXTENSÃO FAZ',
            ratingText: '',
            starsCount: 0,
            tags: [
              'Histórico de 90 dias',
              'Cupons testados em 1 clique',
              'Sem popups bloqueando a tela',
              'Sem cadastro obrigatório',
              'Compatível com Chrome e Edge',
            ],
          },
        },
        {
          type: 'BentoGridBlock',
          props: {
            id: 'bento-1',
            heading: 'Menos ruído na hora de comparar preços',
            subheading: 'Sem popups bloqueando o botão de compra e sem listas de cupons expirados.',
            items: [
              {
                id: 'b1',
                colSpan: '2',
                tag: 'INTERFACE DISCRETA',
                title: 'Atalho recolhido no canto da página',
                description:
                  'O painel só abre quando você clica em HAM • GUIA no rodapé, sem cobrir fotos ou botões.',
                accentColor: '#C85A32',
              },
              {
                id: 'b2',
                colSpan: '1',
                tag: 'HISTÓRICO DE 90 DIAS',
                title: 'Identifique descontos falsos',
                description: 'Confira a variação de preço dos últimos 90 dias antes de fechar o pedido.',
                accentColor: '#D4AF37',
              },
              {
                id: 'b3',
                colSpan: '1',
                tag: 'ALERTAS',
                title: 'Defina sua meta de preço',
                description: 'Ative avisos para -10%, -20% ou o menor valor registrado no período.',
                accentColor: '#D97706',
              },
              {
                id: 'b4',
                colSpan: '2',
                tag: 'CURADORIA',
                title: 'Peças selecionadas pelo material',
                description:
                  'Foco em linho puro, calçados com solado costurado e modelagem clássica.',
                accentColor: '#1F6F5B',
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
                  'Não. Ela inicia recolhida no rodapé e não exibe anúncios nem popups sobre os botões da loja.',
              },
              {
                question: 'Como funcionam os cupons testados?',
                answer:
                  'O painel testa apenas os cupons ativos no carrinho do Mercado Livre com 1 clique.',
              },
            ],
          },
        },
        {
          type: 'CtaBannerBlock',
          props: {
            id: 'cta-1',
            headline: 'Compare o preço antes de fechar a compra',
            subheadline: 'Adicione ao navegador e acompanhe o histórico de 90 dias diretamente na página do produto.',
            buttonText: 'Instalar no Chrome (Grátis)',
            buttonLink: '#instalar',
            bullets: [
              'Zero cadastro obrigatório',
              'Compatível com Google Chrome e Edge',
              'Alerta automático de menor preço de 90 dias',
            ],
          },
        },
      ],
      root: { props: { title: 'FORTUNATO • Radar de Preço Real' } },
    },
  },
  {
    id: 'cyber-saas',
    name: 'Dev Tool / API Launch',
    description: 'Estrutura enxuta para lançamento de APIs, bibliotecas e ferramentas para desenvolvedores.',
    badge: 'API LAUNCH',
    themeId: 'minimalist',
    data: {
      content: [
        {
          type: 'HeroBlock',
          props: {
            id: 'hero-2',
            badge: '',
            title: 'Execute fluxos de código automatizados direto pela API',
            subtitle:
              'Integre modelos, gere saídas estruturadas e conecte webhooks sem manter servidores dedicados.',
            ctaText: 'Criar Chave de API',
            ctaLink: '#start',
            secondaryCtaText: '',
            secondaryCtaLink: '',
            showSocialProof: false,
            socialProofText: '',
            align: 'left',
            textGradient: 'none',
          },
        },
        {
          type: 'BentoGridBlock',
          props: {
            id: 'bento-2',
            heading: 'O que está incluído na plataforma',
            subheading: 'Interface previsível, streaming de respostas e SDKs tipados.',
            items: [
              {
                id: 'b1',
                colSpan: '2',
                tag: 'STREAMING',
                title: 'Respostas progressivas via SSE',
                description: 'Envie o resultado para a interface assim que os primeiros dados ficarem prontos.',
                accentColor: '#2B4C65',
              },
              {
                id: 'b2',
                colSpan: '1',
                tag: 'SDKS',
                title: 'TypeScript e Python',
                description: 'Clientes tipados com tratamento explícito de erros e retentativas.',
                accentColor: '#1F6F5B',
              },
            ],
          },
        },
        {
          type: 'CtaBannerBlock',
          props: {
            id: 'cta-2',
            headline: 'Teste a API no seu ambiente local',
            subheadline: 'Gere uma chave e rode o primeiro exemplo em poucos minutos.',
            buttonText: 'Criar Conta',
            buttonLink: '#register',
            bullets: ['SDK para TypeScript e Python', 'Documentação com exemplos prontos'],
          },
        },
      ],
      root: { props: { title: 'Dev Tool / API Launch' } },
    },
  },
];
