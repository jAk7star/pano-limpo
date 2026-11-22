/**
 * Design Dials & Industry Reasoning Engine
 * Baseado no framework de UI/UX Pro Max (nextlevelbuilder/ui-ux-pro-max-skill)
 * Permite calibrar a geração e o estilo da interface através de 3 eixos analógicos (1 a 10)
 * e presets específicos por indústria.
 */

export interface DesignDials {
  variance: number; // 1 (simétrico/previsível) -> 10 (assimétrico/editorial)
  motion: number;   // 1 (estático/micro-tátil)   -> 10 (cinemático/alta velocidade)
  density: number;  // 1 (espaçoso/luxury)        -> 10 (compacto/dashboard)
}

export type IndustryNiche =
  | 'luxury-fashion'
  | 'tech-saas'
  | 'ecommerce-conversion'
  | 'swiss-minimalism';

export interface IndustryProfile {
  id: IndustryNiche;
  name: string;
  description: string;
  badge: string;
  defaultDials: DesignDials;
  recommendedTheme: string;
  palette: {
    primary: string;
    secondary: string;
    accent: string;
    bg: string;
  };
  typography: {
    heading: string;
    body: string;
  };
  antiPatterns: string[];
}

export const INDUSTRY_PROFILES: Record<IndustryNiche, IndustryProfile> = {
  'luxury-fashion': {
    id: 'luxury-fashion',
    name: 'Moda Masculina, Alfaiataria & Calçados',
    description: 'Estética artesanal de alto padrão com respiro amplo, tons terrosos/champagne e zero ruído visual.',
    badge: 'LUXURY BESPOKE',
    defaultDials: {
      variance: 6,
      motion: 4,
      density: 3,
    },
    recommendedTheme: 'obsidian',
    palette: {
      primary: '#C85A32', // Terracota Cobre
      secondary: '#D4AF37', // Ouro Champagne
      accent: '#FFB59C',
      bg: '#090A0D',
    },
    typography: {
      heading: 'Syne, sans-serif',
      body: 'Inter, sans-serif',
    },
    antiPatterns: [
      'Gradientes roxos neon de IA',
      'Excesso de botões competindo entre si',
      'Densidade sufocada sem espaço negativo',
      'Emojis em botões de compra',
    ],
  },
  'tech-saas': {
    id: 'tech-saas',
    name: 'Tech SaaS & Developer Tools',
    description: 'Interfaces de alto desempenho com métricas precisas, shaders na GPU a 60 FPS e tipografia técnica.',
    badge: 'HIGH PERFORMANCE',
    defaultDials: {
      variance: 4,
      motion: 8,
      density: 7,
    },
    recommendedTheme: 'cyber',
    palette: {
      primary: '#06B6D4', // Ciano Neon
      secondary: '#10B981', // Esmeralda
      accent: '#34D399',
      bg: '#060709',
    },
    typography: {
      heading: '"Space Grotesk", sans-serif',
      body: '"JetBrains Mono", monospace',
    },
    antiPatterns: [
      'Paletas desbotadas sem contraste',
      'Animações lentas que travam a interação',
      'Textos poéticos vagos sem dados mensuráveis',
    ],
  },
  'ecommerce-conversion': {
    id: 'ecommerce-conversion',
    name: 'E-commerce & Alta Conversão',
    description: 'Focado em psicologia de consumo, prova social verificada, senso de urgência elegante e clareza de oferta.',
    badge: 'CONVERSION PRO',
    defaultDials: {
      variance: 5,
      motion: 5,
      density: 6,
    },
    recommendedTheme: 'modern-saas',
    palette: {
      primary: '#F59E0B', // Âmbar Ouro
      secondary: '#10B981', // Verde Confiança
      accent: '#3B82F6',
      bg: '#0B0D13',
    },
    typography: {
      heading: '"Plus Jakarta Sans", sans-serif',
      body: 'Inter, sans-serif',
    },
    antiPatterns: [
      'Preços escondidos',
      'Formulários longos',
      'Falsas avaliações sem número de clientes',
    ],
  },
  'swiss-minimalism': {
    id: 'swiss-minimalism',
    name: 'Minimalismo Suíço & Editorial',
    description: 'Design purista inspirado no Estilo Tipográfico Internacional com contraste acentuado e foco absoluto no conteúdo.',
    badge: 'SWISS STYLE',
    defaultDials: {
      variance: 8,
      motion: 2,
      density: 2,
    },
    recommendedTheme: 'minimalist',
    palette: {
      primary: '#FAFAF9',
      secondary: '#71717A',
      accent: '#18181B',
      bg: '#0A0A0A',
    },
    typography: {
      heading: 'Inter, sans-serif',
      body: 'Inter, sans-serif',
    },
    antiPatterns: [
      'Sombras coloridas ou efeitos glow',
      'Shaders com muitas cores simultâneas',
      'Excesso de ornamentos decorativos',
    ],
  },
};
