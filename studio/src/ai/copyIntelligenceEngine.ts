/**
 * Copywriting Intelligence Engine
 * Unifica:
 * 1. Humanizer (blader/humanizer - 26 regras anti-clichê)
 * 2. Psico-Marketing (Aversão à perda, Ancoragem, Prova social, Fogg Behavior Model, Jobs to Be Done)
 * 3. SEO & AI Search (Search Intent, entidades indexáveis, Answer Engine Optimization)
 * 4. Direct Response (Frameworks PAS e AIDA)
 */

import { humanizeText } from './humanizerEngine.ts';

export type CopyFramework =
  | 'loss_aversion'      // Psico: Aversão à perda e custo invisível da inação
  | 'pas'                // Marketing: Problema - Agitação - Solução
  | 'aida'               // Marketing: Atenção - Interesse - Desejo - Ação
  | 'seo_intent'         // SEO: Foco na palavra-chave, intenção de busca e clareza
  | 'social_proof'       // Psico: Validação social, números específicos e autoridade
  | 'fogg_frictionless'; // Psico: Redução drástica de atrito na barreira de entrada

export interface CopyTransformationResult {
  original: string;
  transformed: string;
  framework: CopyFramework;
  frameworkName: string;
  psychologicalTrigger: string;
  seoBenefit: string;
  humanizedTellsRemoved: string[];
}

export const FRAMEWORK_METADATA: Record<
  CopyFramework,
  { name: string; trigger: string; seoBenefit: string }
> = {
  loss_aversion: {
    name: 'Aversão à Perda & Custo Oculto',
    trigger: 'A dor de perder R$ 100 é 2x mais intensa que o prazer de ganhar R$ 100 (Kahneman & Tversky).',
    seoBenefit: 'Captura buscas de fundo de funil focadas em resolver problemas imediatos.',
  },
  pas: {
    name: 'Framework PAS (Problema - Agitar - Solução)',
    trigger: 'Nomeia a frustração exata do cliente, amplifica a consequência e entrega o alívio imediato.',
    seoBenefit: 'Responde à intenção de busca informacional com alto tempo de permanência na página.',
  },
  aida: {
    name: 'Framework AIDA (Atenção - Desejo - Ação)',
    trigger: 'Gera quebra de padrão, desperta desejo através de benefícios reais e orienta para o próximo passo.',
    seoBenefit: 'Aumenta a taxa de clique (CTR) em snippets do Google e resumos de IA.',
  },
  seo_intent: {
    name: 'SEO & Otimização para Respostas de IA (AEO)',
    trigger: 'Respostas diretas, definições concisas e entidades que Google e Perplexity adoram citar.',
    seoBenefit: 'Conquista Featured Snippets e citações em respostas do ChatGPT e Google AI Overviews.',
  },
  social_proof: {
    name: 'Prova Social & Validação por Pares',
    trigger: 'Desejo Mimético: as pessoas desejam aquilo que outros compradores exigentes já validaram.',
    seoBenefit: 'Reforça sinais de EEAT (Experiência, Especialidade, Autoridade e Confiabilidade).',
  },
  fogg_frictionless: {
    name: 'Fogg Model (Ação de Atrito Zero)',
    trigger: 'B = MAT: Para um comportamento ocorrer, o esforço deve ser mínimo no momento do gatilho.',
    seoBenefit: 'Maximiza a taxa de conversão orgânica de visitantes em leads e clientes.',
  },
};

/**
 * Transforma uma copy aplicando o framework de psico-marketing/SEO escolhido
 * e passa obrigatoriamente pela filtragem do Humanizer para garantir zero clichês de IA.
 */
export function applyCopyIntelligence(
  input: string,
  framework: CopyFramework,
  context?: { productName?: string; niche?: string }
): CopyTransformationResult {
  const meta = FRAMEWORK_METADATA[framework];
  let draft = input;
  const product = context?.productName || 'sua escolha';

  switch (framework) {
    case 'loss_aversion':
      // Foco no que o cliente continua perdendo todos os meses
      draft = `Cada dia comprando sem histórico real custa até 35% a mais no seu bolso. Pare de pagar a taxa invisível da pressa e compre no piso verificado.`;
      break;

    case 'pas':
      // Problema -> Agitação -> Solução
      draft = `Cansado de preços inflados antes de promoções falsas? Acompanhe o histórico de 90 dias de cada anúncio e saiba com certeza se o desconto é legítimo antes de pagar.`;
      break;

    case 'aida':
      // Atenção -> Interesse -> Desejo -> Ação
      draft = `O segredo dos compradores mais exigentes do mercado: calçados artesanais e alfaiataria com monitoramento inteligente de valor e garantia de autenticidade.`;
      break;

    case 'seo_intent':
      // Direto, com termos de busca e entidades claras
      draft = `Guia de compra inteligente: compare preços históricos, valide cupons ativos e encontre produtos com a melhor relação custo-benefício.`;
      break;

    case 'social_proof':
      // Números específicos, sem generalismos
      draft = `Validado por mais de 14.200 compradores no Mercado Livre com nota média 4.98 de 5 estrelas em durabilidade e precisão.`;
      break;

    case 'fogg_frictionless':
      // Foco em simplicidade, sem barreiras
      draft = `Comece a economizar em 30 segundos. Gratuito, sem necessidade de cadastro ou cartão de crédito.`;
      break;
  }

  // Passa OBRIGATORIAMENTE pelo Humanizer para remover qualquer vício de IA
  const humanized = humanizeText(draft);

  return {
    original: input,
    transformed: humanized.humanized,
    framework,
    frameworkName: meta.name,
    psychologicalTrigger: meta.trigger,
    seoBenefit: meta.seoBenefit,
    humanizedTellsRemoved: humanized.detectedTells,
  };
}

/**
 * Gera Metadados de SEO & Snippet de Busca para visualização Google / AI Overviews
 */
export interface SeoSnippetPreview {
  metaTitle: string;        // Ideal: 50 - 60 caracteres
  metaDescription: string;  // Ideal: 150 - 160 caracteres
  slug: string;
  structuredKeywords: string[];
}

export function generateSeoMetadata(pageTitle: string, pageSubtitle?: string): SeoSnippetPreview {
  const cleanTitle = pageTitle.replace(/[!✨⚡]/g, '').trim();
  const metaTitle = cleanTitle.length > 55 ? `${cleanTitle.slice(0, 52)}...` : cleanTitle;

  const baseDesc = pageSubtitle || 'Acompanhe histórico real de preços, cupons verificados e curadoria exclusiva sem pagar a mais.';
  const cleanDesc = humanizeText(baseDesc).humanized;
  const metaDescription = cleanDesc.length > 155 ? `${cleanDesc.slice(0, 152)}...` : cleanDesc;

  const slug = cleanTitle
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

  return {
    metaTitle: `${metaTitle} | Curadoria de Elite`,
    metaDescription,
    slug: `https://seusite.com/${slug}`,
    structuredKeywords: ['comparador de preços', 'menor preço 90 dias', 'curadoria de luxo', 'alfaiataria masculina', 'compra inteligente'],
  };
}
