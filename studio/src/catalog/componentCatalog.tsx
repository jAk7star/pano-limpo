import React from 'react';
import type { StudioComponentProps } from '../puck/config.tsx';

export type ComponentCategory = 'all' | 'astryx' | 'typography' | 'shaders' | 'conversion';

export interface CatalogItem {
  id: string;
  name: string;
  category: ComponentCategory;
  description: string;
  badge: string;
  tags: string[];
  puckBlockType?: keyof StudioComponentProps;
  defaultPuckProps?: any;
  tsxCode: string;
  preview: React.ReactNode;
}

export const COMPONENT_CATALOG: CatalogItem[] = [
  // ================= ASTRYX & META PATTERNS =================
  {
    id: 'astryx-navbar',
    name: 'Astryx Responsive Navbar',
    category: 'astryx',
    description: 'Barra de navegação flutuante com backdrop blur, links interativos e botão de ação.',
    badge: 'ASTRYX CORE',
    tags: ['nav', 'header', 'glass', 'astryx', 'meta'],
    tsxCode: `import React from 'react';
import { Sparkles, ArrowRight } from 'lucide-react';

export function AstryxNavbar() {
  return (
    <header className="sticky top-4 z-40 max-w-5xl mx-auto px-4">
      <nav className="h-14 rounded-2xl bg-[#12141A]/80 backdrop-blur-xl border border-white/10 px-5 flex items-center justify-between shadow-2xl">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-copper-500/20 text-copper-400 flex items-center justify-center font-bold">
            <Sparkles className="w-4 h-4" />
          </div>
          <span className="font-bold text-sm tracking-tight text-white font-syne">Astryx</span>
        </div>
        <div className="hidden md:flex items-center gap-6 text-xs text-white/70">
          <a href="#features" className="hover:text-white transition-colors">Recursos</a>
          <a href="#docs" className="hover:text-white transition-colors">Componentes</a>
          <a href="#pricing" className="hover:text-white transition-colors">Planos</a>
        </div>
        <button className="px-4 py-2 rounded-xl text-xs font-semibold bg-copper-500 hover:bg-copper-600 text-white flex items-center gap-1.5 transition-all shadow-glow-copper">
          <span>Acessar</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </nav>
    </header>
  );
}`,
    preview: (
      <div className="w-full p-2.5 rounded-xl bg-[#12141C] border border-white/10 flex items-center justify-between text-xs">
        <div className="flex items-center gap-2">
          <span className="w-5 h-5 rounded bg-copper-500/30 text-copper-300 text-[10px] font-bold flex items-center justify-center">A</span>
          <span className="font-bold text-white text-[11px]">Astryx Nav</span>
        </div>
        <div className="flex items-center gap-2 text-[10px] text-white/50">
          <span>Docs</span>
          <span>Tokens</span>
        </div>
        <span className="px-2 py-1 rounded bg-copper-500 text-white text-[10px] font-semibold">Entrar</span>
      </div>
    ),
  },
  {
    id: 'astryx-animated-tabs',
    name: 'Astryx Pill Sliding Tabs',
    category: 'astryx',
    description: 'Navegação por abas com indicador flutuante em mola e aceleração por GPU.',
    badge: 'INTERACTION',
    tags: ['tabs', 'pill', 'motion', 'spring', 'astryx'],
    tsxCode: `import React, { useState } from 'react';
import { motion } from 'framer-motion';

const TABS = ['Visão Geral', 'Componentes', 'Tokens', 'Shaders'];

export function AstryxAnimatedTabs() {
  const [active, setActive] = useState(0);

  return (
    <div className="inline-flex p-1 rounded-xl bg-white/5 border border-white/10 backdrop-blur-md">
      {TABS.map((tab, idx) => (
        <button
          key={tab}
          onClick={() => setActive(idx)}
          className="relative px-4 py-2 text-xs font-semibold text-white/70 hover:text-white transition-colors"
        >
          {active === idx && (
            <motion.div
              layoutId="astryx-active-pill"
              className="absolute inset-0 bg-copper-500 rounded-lg shadow-glow-copper"
              transition={{ type: 'spring', stiffness: 380, damping: 30 }}
            />
          )}
          <span className="relative z-10 text-white">{tab}</span>
        </button>
      ))}
    </div>
  );
}`,
    preview: (
      <div className="inline-flex p-1 rounded-lg bg-white/5 border border-white/10 text-[10px]">
        <span className="px-2.5 py-1 rounded bg-copper-500 text-white font-semibold">Geral</span>
        <span className="px-2.5 py-1 text-white/50">Tokens</span>
        <span className="px-2.5 py-1 text-white/50">Shaders</span>
      </div>
    ),
  },

  // ================= TIPOGRAFIA & CAIXAS DE TEXTO =================
  {
    id: 'metallic-heading-gold',
    name: 'Heading Metálico (Champagne Gold)',
    category: 'typography',
    description: 'Tipografia de impacto com gradiente reflexivo de ouro e brilho acetinado.',
    badge: 'LUXURY TYPO',
    tags: ['typography', 'heading', 'gold', 'metallic', 'gradient'],
    puckBlockType: 'HeroBlock',
    defaultPuckProps: {
      badge: 'EDIÇÃO LIMITADA',
      title: 'A Nova Era da Estética Contemporânea',
      subtitle: 'Desenvolvido para marcas que exigem elegância inquestionável.',
      ctaText: 'Explorar Peças',
      ctaLink: '#',
      align: 'center',
    },
    tsxCode: `import React from 'react';

export function MetallicGoldHeading() {
  return (
    <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight font-syne bg-gradient-to-r from-[#F7E7CE] via-[#D4AF37] to-[#AA771C] bg-clip-text text-transparent drop-shadow-[0_4px_16px_rgba(212,175,55,0.25)]">
      Padrão de Excelência em Cada Detalhe
    </h1>
  );
}`,
    preview: (
      <div className="p-3 text-center">
        <span className="text-base font-extrabold font-syne bg-gradient-to-r from-[#F7E7CE] via-[#D4AF37] to-[#AA771C] bg-clip-text text-transparent">
          Ouro Champagne Metálico
        </span>
      </div>
    ),
  },
  {
    id: 'metallic-heading-cyan',
    name: 'Heading Quântico (Cyan & Emerald)',
    category: 'typography',
    description: 'Tipografia futurista com gradiente ciano neon para interfaces de IA e Tech.',
    badge: 'CYBER TYPO',
    tags: ['typography', 'heading', 'cyan', 'neon', 'tech'],
    puckBlockType: 'HeroBlock',
    defaultPuckProps: {
      badge: 'AGENTE DE CÓDIGO AUTÔNOMO',
      title: 'Interfaces Vivas Aceleradas por Inteligência Artificial',
      subtitle: 'Engenharia de precisão com suporte a streaming de tokens e zero reflow.',
      ctaText: 'Iniciar Sandbox',
      ctaLink: '#',
      align: 'center',
    },
    tsxCode: `import React from 'react';

export function QuantumCyanHeading() {
  return (
    <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight font-grotesk bg-gradient-to-r from-[#22D3EE] via-[#06B6D4] to-[#10B981] bg-clip-text text-transparent drop-shadow-[0_4px_20px_rgba(6,182,212,0.3)]">
      Sistemas Quânticos de Alta Frequência
    </h1>
  );
}`,
    preview: (
      <div className="p-3 text-center">
        <span className="text-base font-extrabold font-grotesk bg-gradient-to-r from-[#22D3EE] via-[#06B6D4] to-[#10B981] bg-clip-text text-transparent">
          Ciano & Esmeralda Neon
        </span>
      </div>
    ),
  },
  {
    id: 'holographic-badge',
    name: 'Holographic Pulsing Badge',
    category: 'typography',
    description: 'Badge flutuante com borda translúcida, micro-ícone e pulso contínuo.',
    badge: 'MICRO COMPONENT',
    tags: ['badge', 'tag', 'hologram', 'pill'],
    tsxCode: `import React from 'react';
import { Sparkles } from 'lucide-react';

export function HolographicBadge({ text = 'NOVA ATUALIZAÇÃO v2.5' }: { text?: string }) {
  return (
    <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/5 border border-white/10 text-xs font-mono font-medium text-copper-300 backdrop-blur-md shadow-glass-panel">
      <Sparkles className="w-3.5 h-3.5 text-copper-400 animate-pulse" />
      <span>{text}</span>
    </div>
  );
}`,
    preview: (
      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-[10px] font-mono text-copper-300">
        <span className="w-1.5 h-1.5 rounded-full bg-copper-400 animate-pulse" />
        <span>CURADORIA ATIVA</span>
      </div>
    ),
  },

  // ================= SHADERS & EFEITOS WEBGL =================
  {
    id: 'liquid-shader-button',
    name: 'Botão Líquido com Gradiente WebGL',
    category: 'shaders',
    description: 'Botão de ação com gradiente vivo que reage com brilho e ondulação no hover.',
    badge: 'WEBGL SHADER',
    tags: ['button', 'shader', 'liquid', 'interactive', 'gpu'],
    tsxCode: `import React from 'react';
import { ArrowRight } from 'lucide-react';

export function LiquidShaderButton({ children = 'Começar Agora' }: { children?: React.ReactNode }) {
  return (
    <button className="relative group px-7 py-3.5 rounded-xl font-semibold text-sm text-white bg-gradient-to-r from-copper-500 via-amber-600 to-copper-600 hover:brightness-110 transition-all duration-300 shadow-glow-copper flex items-center gap-2.5 overflow-hidden">
      <span className="relative z-10">{children}</span>
      <ArrowRight className="w-4 h-4 relative z-10 group-hover:translate-x-1 transition-transform" />
      <div className="absolute inset-0 bg-gradient-to-r from-white/0 via-white/20 to-white/0 opacity-0 group-hover:opacity-100 transition-opacity" />
    </button>
  );
}`,
    preview: (
      <div className="px-4 py-2 rounded-lg bg-gradient-to-r from-copper-500 to-amber-600 text-white text-xs font-bold text-center shadow-glow-copper">
        Botão Líquido WebGL
      </div>
    ),
  },
  {
    id: 'pulsing-border-card',
    name: 'Card com Borda Pulsante Multicolorida',
    category: 'shaders',
    description: 'Superfície de luxo com feixe de luz que percorre o perímetro continuamente.',
    badge: 'PULSING BORDER',
    tags: ['card', 'border', 'glow', 'shader', 'gradient'],
    tsxCode: `import React from 'react';

export function PulsingBorderCard({ title = 'Recurso de Elite', desc = 'Aceleração nativa sem perda de quadros.' }: { title?: string; desc?: string }) {
  return (
    <div className="relative p-0.5 rounded-2xl bg-gradient-to-r from-copper-500 via-cyan-400 to-amber-500 animate-border-glow">
      <div className="p-6 rounded-[14px] bg-[#0E1017] text-white">
        <h3 className="font-bold text-lg mb-2">{title}</h3>
        <p className="text-sm text-white/60">{desc}</p>
      </div>
    </div>
  );
}`,
    preview: (
      <div className="p-0.5 rounded-xl bg-gradient-to-r from-copper-500 to-cyan-400">
        <div className="p-3 rounded-[10px] bg-[#0E1017] text-white text-left">
          <div className="text-xs font-bold">Borda Pulsante</div>
          <div className="text-[10px] text-white/50">Feixe contínuo na GPU</div>
        </div>
      </div>
    ),
  },
  {
    id: 'fluted-glass-panel',
    name: 'Painel de Vidro Estriado (Fluted Glass)',
    category: 'shaders',
    description: 'Superfície com refração fosca e linhas verticais imitando vidro canelado de alta decoração.',
    badge: 'SURFACE FX',
    tags: ['glass', 'panel', 'surface', 'blur', 'texture'],
    tsxCode: `import React from 'react';

export function FlutedGlassPanel({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative rounded-2xl p-6 bg-white/[0.04] backdrop-blur-2xl border border-white/10 shadow-glass-panel overflow-hidden">
      <div className="absolute inset-0 bg-[repeating-linear-gradient(90deg,transparent,transparent_4px,rgba(255,255,255,0.03)_4px,rgba(255,255,255,0.03)_8px)] pointer-events-none" />
      <div className="relative z-10">{children}</div>
    </div>
  );
}`,
    preview: (
      <div className="p-4 rounded-xl bg-white/[0.04] border border-white/10 backdrop-blur-md text-xs text-white">
        Vidro Estriado Canelado
      </div>
    ),
  },

  // ================= ALTA CONVERSÃO & FINANÇAS =================
  {
    id: 'bento-grid-modern',
    name: 'Bento Grid Dinâmico de Conversão',
    category: 'conversion',
    description: 'Grid modular 1x1 e 2x1 com métricas, proporção áurea e tags coloridas.',
    badge: 'BENTO CORE',
    tags: ['bento', 'grid', 'features', 'conversion'],
    puckBlockType: 'BentoGridBlock',
    defaultPuckProps: {
      heading: 'Engenharia de Alta Conversão',
      subheading: 'Componentes testados com milhares de compradores reais.',
      items: [
        { id: '1', colSpan: '2', tag: 'VELOCIDADE', title: '60 FPS Fluido', description: 'Zero lag no scroll', statValue: '60 FPS', accentColor: '#C85A32' },
        { id: '2', colSpan: '1', tag: 'PRECISÃO', title: '90 Dias Histórico', description: 'Preço real auditado', statValue: '-35%', accentColor: '#06B6D4' },
      ],
    },
    tsxCode: `import React from 'react';

export function BentoGrid() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <div className="md:col-span-2 p-6 rounded-2xl bg-white/[0.03] border border-white/10">
        <span className="text-xs font-mono text-copper-400 font-bold uppercase">ALGORITMO</span>
        <h3 className="text-xl font-bold text-white mt-2">Menor Preço em 90 Dias</h3>
        <p className="text-sm text-white/60 mt-1">Monitore quedas reais sem falsas promoções.</p>
      </div>
      <div className="md:col-span-1 p-6 rounded-2xl bg-white/[0.03] border border-white/10">
        <span className="text-xs font-mono text-emerald-400 font-bold uppercase">AUTENTICIDADE</span>
        <h3 className="text-xl font-bold text-white mt-2">100% Verificado</h3>
      </div>
    </div>
  );
}`,
    preview: (
      <div className="grid grid-cols-2 gap-1.5 p-1 text-[10px]">
        <div className="p-2 rounded bg-white/5 border border-white/10 font-bold text-white">Bento 2x1</div>
        <div className="p-2 rounded bg-white/5 border border-white/10 font-bold text-white">Bento 1x1</div>
      </div>
    ),
  },
  {
    id: 'comparison-matrix',
    name: 'Matriz Comparativa de Planos',
    category: 'conversion',
    description: 'Tabela de alta conversão contrastando sua oferta premium contra concorrentes.',
    badge: 'COMPARISON',
    tags: ['pricing', 'table', 'matrix', 'comparison'],
    puckBlockType: 'ComparisonBlock',
    defaultPuckProps: {
      badge: 'TRANSPARÊNCIA',
      heading: 'Compare Nossa Solução',
      subheading: 'Veja a diferença técnica imediata.',
      rows: [
        { feature: 'Shaders na GPU', eliteMotion: true, traditional: false },
        { feature: 'Exportação TSX Pura', eliteMotion: true, traditional: false },
      ],
    },
    tsxCode: `// Matriz de Comparação disponível no Puck e exportador TSX`,
    preview: (
      <div className="p-2 rounded bg-white/5 border border-white/10 text-[10px] text-white">
        <div className="flex justify-between py-1 border-b border-white/5 font-semibold">
          <span>Recurso</span>
          <span className="text-copper-400">Elite</span>
        </div>
        <div className="flex justify-between py-1 text-white/50">
          <span>Shaders GPU</span>
          <span className="text-emerald-400">✓</span>
        </div>
      </div>
    ),
  },
  {
    id: 'social-proof-ticker',
    name: 'Ticker Infinito de Prova Social',
    category: 'conversion',
    description: 'Marquee infinito de avaliações verificadas, estrelas e selos de autoridade.',
    badge: 'MARQUEE',
    tags: ['ticker', 'marquee', 'stars', 'social proof'],
    puckBlockType: 'SocialProofTickerBlock',
    defaultPuckProps: {
      label: 'AVALIAÇÃO DE COMPRADORES',
      ratingText: '4.98 / 5.0 estrelas',
      starsCount: 5,
      tags: ['Mercado Livre Platinum', 'Couro Bovino 100%', 'Garantia de 90 Dias'],
    },
    tsxCode: `// Marquee com CSS animation e loop contínuo`,
    preview: (
      <div className="p-2 rounded bg-black/60 border border-white/10 text-[10px] text-white flex items-center justify-between">
        <span className="text-amber-400 font-bold">★★★★★ 4.98</span>
        <span className="text-white/50">1.400+ avaliações</span>
      </div>
    ),
  },
];
