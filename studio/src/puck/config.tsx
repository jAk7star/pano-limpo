import React from 'react';
import type { Config } from '@measured/puck';
import { HeroBlock, HeroBlockProps } from './blocks/HeroBlock.tsx';
import { BentoGridBlock, BentoGridBlockProps } from './blocks/BentoGridBlock.tsx';
import { ComparisonBlock, ComparisonBlockProps } from './blocks/ComparisonBlock.tsx';
import { FaqAccordionBlock, FaqAccordionBlockProps } from './blocks/FaqAccordionBlock.tsx';
import { SocialProofTickerBlock, SocialProofTickerBlockProps } from './blocks/SocialProofTickerBlock.tsx';
import { CtaBannerBlock, CtaBannerBlockProps } from './blocks/CtaBannerBlock.tsx';

export type StudioComponentProps = {
  HeroBlock: HeroBlockProps;
  BentoGridBlock: BentoGridBlockProps;
  ComparisonBlock: ComparisonBlockProps;
  FaqAccordionBlock: FaqAccordionBlockProps;
  SocialProofTickerBlock: SocialProofTickerBlockProps;
  CtaBannerBlock: CtaBannerBlockProps;
};

export const studioPuckConfig: Config<StudioComponentProps> = {
  components: {
    HeroBlock: {
      render: (props) => (
        <div id={(props as any).id} data-block-id={(props as any).id} className="relative">
          <HeroBlock {...props} />
        </div>
      ),
      label: 'Hero Principal (Topo)',
      fields: {
        badge: { type: 'text', label: 'Badge / Tag Superior' },
        title: { type: 'text', label: 'Título Principal' },
        subtitle: { type: 'textarea', label: 'Subtítulo' },
        ctaText: { type: 'text', label: 'Texto do Botão Primário' },
        ctaLink: { type: 'text', label: 'Link do Botão Primário' },
        secondaryCtaText: { type: 'text', label: 'Texto do Botão Secundário' },
        secondaryCtaLink: { type: 'text', label: 'Link do Botão Secundário' },
        showSocialProof: {
          type: 'radio',
          label: 'Exibir Prova Social',
          options: [
            { label: 'Sim', value: true },
            { label: 'Não', value: false },
          ],
        },
        socialProofText: { type: 'text', label: 'Texto da Prova Social' },
        align: {
          type: 'radio',
          label: 'Alinhamento',
          options: [
            { label: 'Centralizado', value: 'center' },
            { label: 'À Esquerda', value: 'left' },
          ],
        },
      },
    },

    BentoGridBlock: {
      render: (props) => (
        <div id={(props as any).id} data-block-id={(props as any).id} className="relative">
          <BentoGridBlock {...props} />
        </div>
      ),
      label: 'Bento Grid de Recursos',
      fields: {
        heading: { type: 'text', label: 'Título da Seção' },
        subheading: { type: 'textarea', label: 'Subtítulo' },
        items: {
          type: 'array',
          label: 'Itens do Bento Grid',
          getItemSummary: (item) => item.title || 'Cartão Bento',
          arrayFields: {
            id: { type: 'text', label: 'ID Único' },
            colSpan: {
              type: 'radio',
              label: 'Largura',
              options: [
                { label: '1 Coluna (Pequeno)', value: '1' },
                { label: '2 Colunas (Largo)', value: '2' },
              ],
            },
            tag: { type: 'text', label: 'Tag do Topo' },
            title: { type: 'text', label: 'Título' },
            description: { type: 'textarea', label: 'Descrição' },
            statValue: { type: 'text', label: 'Estatística (opcional)' },
            statLabel: { type: 'text', label: 'Rótulo da Estatística' },
            accentColor: { type: 'text', label: 'Cor de Acento (Hex)' },
          },
        },
      },
    },

    ComparisonBlock: {
      render: (props) => (
        <div id={(props as any).id} data-block-id={(props as any).id} className="relative">
          <ComparisonBlock {...props} />
        </div>
      ),
      label: 'Matriz Comparativa de Planos',
      fields: {
        badge: { type: 'text', label: 'Badge Superior' },
        heading: { type: 'text', label: 'Título da Tabela' },
        subheading: { type: 'textarea', label: 'Subtítulo' },
        rows: {
          type: 'array',
          label: 'Linhas de Comparação',
          getItemSummary: (row) => row.feature || 'Linha',
          arrayFields: {
            feature: { type: 'text', label: 'Recurso / Critério' },
            eliteMotion: { type: 'text', label: 'Valor Elite Motion' },
            traditional: { type: 'text', label: 'Valor Concorrentes' },
          },
        },
      },
    },

    FaqAccordionBlock: {
      render: (props) => (
        <div id={(props as any).id} data-block-id={(props as any).id} className="relative">
          <FaqAccordionBlock {...props} />
        </div>
      ),
      label: 'Acordeom de FAQ (Perguntas Frequentes)',
      fields: {
        heading: { type: 'text', label: 'Título' },
        subheading: { type: 'textarea', label: 'Subtítulo' },
        items: {
          type: 'array',
          label: 'Perguntas e Respostas',
          getItemSummary: (item) => item.question || 'Pergunta',
          arrayFields: {
            question: { type: 'text', label: 'Pergunta' },
            answer: { type: 'textarea', label: 'Resposta Completa' },
          },
        },
      },
    },

    SocialProofTickerBlock: {
      render: (props) => (
        <div id={(props as any).id} data-block-id={(props as any).id} className="relative">
          <SocialProofTickerBlock {...props} />
        </div>
      ),
      label: 'Ticker Infinito de Prova Social',
      fields: {
        label: { type: 'text', label: 'Texto Superior' },
        ratingText: { type: 'text', label: 'Avaliação Média' },
        starsCount: { type: 'number', label: 'Quantidade de Estrelas' },
        tags: {
          type: 'array',
          label: 'Tags e Selos em Movimento',
          getItemSummary: (tag) => tag || 'Selo',
          arrayFields: {
            text: { type: 'text', label: 'Nome da Tag' },
          },
        },
      },
    },

    CtaBannerBlock: {
      render: (props) => (
        <div id={(props as any).id} data-block-id={(props as any).id} className="relative">
          <CtaBannerBlock {...props} />
        </div>
      ),
      label: 'Banner Final de Conversão (CTA)',
      fields: {
        headline: { type: 'text', label: 'Chamada Principal' },
        subheadline: { type: 'textarea', label: 'Subchamada' },
        buttonText: { type: 'text', label: 'Texto do Botão' },
        buttonLink: { type: 'text', label: 'Link de Ação' },
      },
    },
  },
};
