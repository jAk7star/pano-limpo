import React from 'react';
import type { Config } from '@measured/puck';

/**
 * Tipagem das Props dos Componentes Modulares do Ecossistema Fortunato (Puck Schema)
 * Permite montar Landing Pages, Vitrines de Afiliados e Blocos de Newsletter em JSON puro.
 */
export type FortunatoPuckProps = {
  HeroBlock: {
    badgeText?: string;
    title: string;
    subtitle?: string;
    ctaText: string;
    ctaLink: string;
    align: 'left' | 'center';
  };
  ProductCard: {
    productId: string;
    title: string;
    imageUrl?: string;
    price: string;
    lowestPrice90d?: string;
    affiliateUrl: string;
    couponCode?: string;
    showPrice: boolean;
    badgeText?: string;
  };
  DemoShowcase: {
    heading: string;
    description: string;
    pillPrice: string;
    showAlertBadge: boolean;
  };
  NewsletterBlock: {
    headline: string;
    subheadline: string;
    sponsorTag?: string;
    ctaLabel: string;
  };
};

export const fortunatoPuckConfig: Config<FortunatoPuckProps> = {
  components: {
    HeroBlock: {
      label: 'Hero Editorial (CrewDeck)',
      fields: {
        badgeText: { type: 'text', label: 'Badge Superior' },
        title: { type: 'text', label: 'Título Principal' },
        subtitle: { type: 'textarea', label: 'Subtítulo / Descrição (max-w-prose)' },
        ctaText: { type: 'text', label: 'Texto do Botão Primário' },
        ctaLink: { type: 'text', label: 'URL de Destino' },
        align: {
          type: 'radio',
          label: 'Alinhamento',
          options: [
            { label: 'Esquerda', value: 'left' },
            { label: 'Centro', value: 'center' },
          ],
        },
      },
      defaultProps: {
        badgeText: 'FORTUNATO • O PARCEIRO DO DRIP & DESCONTO',
        title: 'Vista-se com Autoridade Pagando o Mínimo Histórico',
        subtitle:
          'Radar em tempo real no Mercado Livre, cupons testados em 1 clique e curadoria sartorial sem poluição visual.',
        ctaText: 'Instalar Extensão Gratuita',
        ctaLink: '#demonstracao',
        align: 'center',
      },
      render: ({ badgeText, title, subtitle, ctaText, ctaLink, align }) => (
        <section
          className={`py-14 px-6 bg-[#0E0F12] text-[#F1F2F5] border-b border-[#22242B] ${
            align === 'center' ? 'text-center' : 'text-left'
          }`}
        >
          <div className={`max-w-3xl ${align === 'center' ? 'mx-auto' : ''}`}>
            {badgeText && (
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#16181D] border border-[#262830] text-[11px] font-mono uppercase tracking-[0.14em] text-[#C85A32] mb-5">
                {badgeText}
              </span>
            )}
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight leading-tight text-[#F1F2F5]">
              {title}
            </h1>
            {subtitle && (
              <p
                className={`mt-4 text-sm sm:text-base text-[#94A3B8] leading-relaxed max-w-prose ${
                  align === 'center' ? 'mx-auto' : ''
                }`}
              >
                {subtitle}
              </p>
            )}
            <div className="mt-7">
              <a
                href={ctaLink || '#'}
                className="inline-flex items-center justify-center px-6 py-3 rounded-xl bg-[#C85A32] hover:bg-[#B54E28] text-white text-sm font-semibold transition-colors shadow-[0_8px_30px_rgba(0,0,0,0.04)]"
              >
                {ctaText}
              </a>
            </div>
          </div>
        </section>
      ),
    },

    ProductCard: {
      label: 'Card de Produto Afiliado',
      fields: {
        productId: { type: 'text', label: 'ID do Produto (MLB / ASIN)' },
        title: { type: 'text', label: 'Nome da Peça' },
        imageUrl: { type: 'text', label: 'URL da Imagem do Produto' },
        price: { type: 'text', label: 'Preço Atual (ex: R$ 132,49)' },
        lowestPrice90d: { type: 'text', label: 'Mínima 90 Dias (ex: R$ 119,90)' },
        affiliateUrl: { type: 'text', label: 'Link Afiliado (/sec/ ou matt_tool)' },
        couponCode: { type: 'text', label: 'Cupom Detectado (opcional)' },
        showPrice: {
          type: 'radio',
          label: 'Exibir Preço?',
          options: [
            { label: 'Sim', value: true },
            { label: 'Não', value: false },
          ],
        },
        badgeText: { type: 'text', label: 'Selo Curado (ex: Linho Puro)' },
      },
      defaultProps: {
        productId: 'MLB4007635433',
        title: 'Camisa Masculina 100% Linho Puro Manga Longa Slim',
        imageUrl: './products/camisa-linho.svg',
        price: 'R$ 132,49',
        lowestPrice90d: 'R$ 119,90',
        affiliateUrl: 'https://www.mercadolivre.com.br/?matt_tool=elitebot&matt_word=homem_barato',
        couponCode: '10% OFF',
        showPrice: true,
        badgeText: 'Selo Curadoria 4.8★',
      },
      render: ({
        productId,
        title,
        imageUrl,
        price,
        lowestPrice90d,
        affiliateUrl,
        couponCode,
        showPrice,
        badgeText,
      }) => (
        <div className="max-w-md mx-auto my-4 bg-[#16181D] border border-white/[0.07] rounded-xl p-5 shadow-[0_8px_30px_rgba(0,0,0,0.04)] text-[#F1F2F5] relative">
          <div className="flex items-start gap-3 mb-3">
            {imageUrl && (
              <img
                src={imageUrl}
                alt={title}
                width={64}
                height={64}
                loading="lazy"
                decoding="async"
                className="w-16 h-16 rounded-lg object-cover border border-white/[0.08] bg-[#121316] shrink-0"
              />
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#94A3B8]">
                  #{productId}
                </span>
                {badgeText && (
                  <span className="px-2.5 py-0.5 rounded-md bg-[#C85A32]/15 border border-[#C85A32]/30 text-[#E46F45] text-[11px] font-medium">
                    {badgeText}
                  </span>
                )}
              </div>
              <h3 className="text-base font-semibold text-[#F1F2F5] leading-snug">{title}</h3>
            </div>
          </div>
          {showPrice && (
            <div className="flex items-baseline gap-3 mb-4">
              <span className="text-xl font-bold font-mono text-[#10B981]">{price}</span>
              {lowestPrice90d && (
                <span className="text-xs font-mono text-[#94A3B8]">
                  Mín. 90d: {lowestPrice90d}
                </span>
              )}
              {couponCode && (
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#D97706]/15 text-[#F59E0B] border border-[#D97706]/30">
                  {couponCode}
                </span>
              )}
            </div>
          )}
          <a
            href={affiliateUrl || '#'}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full h-10 rounded-lg bg-[#C85A32] hover:bg-[#B54E28] text-white text-xs font-semibold flex items-center justify-center transition-colors"
          >
            Ver Oferta Verificada ↗
          </a>
        </div>
      ),
    },

    DemoShowcase: {
      label: 'Demonstração Pílula In-Page',
      fields: {
        heading: { type: 'text', label: 'Título da Demonstração' },
        description: { type: 'textarea', label: 'Explicação do Fluxo' },
        pillPrice: { type: 'text', label: 'Preço na Pílula (ex: R$ 132,49)' },
        showAlertBadge: {
          type: 'radio',
          label: 'Exibir Micro-Badge de Alerta?',
          options: [
            { label: 'Sim', value: true },
            { label: 'Não', value: false },
          ],
        },
      },
      defaultProps: {
        heading: 'Pílula Discreta sem Obstrução de Tela',
        description:
          'Fica recolhida no canto inferior direito do Mercado Livre sem cobrir botões de compra ou fotos.',
        pillPrice: 'R$ 132,49',
        showAlertBadge: true,
      },
      render: ({ heading, description, pillPrice, showAlertBadge }) => (
        <section className="py-10 px-6 bg-[#121316] border-y border-[#22242B] text-[#F1F2F5]">
          <div className="max-w-3xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-6">
            <div className="space-y-2 max-w-prose">
              <h2 className="text-lg font-bold text-[#F1F2F5]">{heading}</h2>
              <p className="text-sm text-[#94A3B8] leading-relaxed">{description}</p>
            </div>
            <div className="shrink-0 inline-flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-[#16181D] border border-[#262830] shadow-[0_8px_30px_rgba(0,0,0,0.25)]">
              <span className="text-[11px] font-bold tracking-wider text-[#F1F2F5]">FORTUNATO</span>
              <span className="text-xs font-mono font-bold text-[#10B981]">{pillPrice}</span>
              {showAlertBadge && (
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#D97706]/15 text-[#F59E0B] border border-[#D97706]/30">
                  ALERTA DE COMPRA
                </span>
              )}
            </div>
          </div>
        </section>
      ),
    },

    NewsletterBlock: {
      label: 'Newsletter Editorial (News Today)',
      fields: {
        headline: { type: 'text', label: 'Manchete da Edição' },
        subheadline: { type: 'textarea', label: 'Resumo Editorial' },
        sponsorTag: { type: 'text', label: 'Espaço Patrocinado / AdSense' },
        ctaLabel: { type: 'text', label: 'Texto do Botão de Inscrição' },
      },
      defaultProps: {
        headline: 'Radar Semanal de Drip & Desconto',
        subheadline:
          'Toda terça às 08h: 3 achados com queda real de preço, 1 guia rápido de caimento e cupons secretos antes de expirarem.',
        sponsorTag: 'Edição com espaço editorial para parceiros selecionados',
        ctaLabel: 'Receber no E-mail',
      },
      render: ({ headline, subheadline, sponsorTag, ctaLabel }) => (
        <section className="py-10 px-6 bg-[#0E0F12] text-[#F1F2F5]">
          <div className="max-w-2xl mx-auto p-6 rounded-2xl bg-[#16181D] border border-white/[0.07] shadow-[0_8px_30px_rgba(0,0,0,0.04)] space-y-4">
            {sponsorTag && (
              <span className="text-[10px] font-mono uppercase tracking-widest text-[#94A3B8] block">
                {sponsorTag}
              </span>
            )}
            <h2 className="text-xl font-bold text-[#F1F2F5]">{headline}</h2>
            <p className="text-sm text-[#94A3B8] leading-relaxed max-w-prose">{subheadline}</p>
            <div className="flex flex-col sm:flex-row gap-2 pt-2">
              <input
                type="email"
                readOnly
                placeholder="seu.melhor@email.com"
                className="flex-1 h-10 px-3 rounded-lg bg-[#0E0F12] border border-[#262830] text-xs text-[#94A3B8]"
              />
              <button
                type="button"
                className="h-10 px-5 rounded-lg bg-[#C85A32] text-white text-xs font-semibold shrink-0"
              >
                {ctaLabel}
              </button>
            </div>
          </div>
        </section>
      ),
    },
  },
};
