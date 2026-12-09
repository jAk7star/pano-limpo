import React from 'react';

export interface IconProps extends React.SVGProps<SVGSVGElement> {
  size?: number;
  strokeWidth?: number;
  className?: string;
}

/**
 * FortunatoMark (alias PanoLimpoMark): Selo Geométrico Editorial Pano Limpo
 * - Grade 24x24 de inspeção de etiqueta têxtil & raio-X de preço
 * - Fundo sólido #111214, moldura #F4F4F5, divisórias #94A3B8 e acentos semânticos #22C55E / #EF4444
 */
export const FortunatoMark: React.FC<IconProps> = ({
  size = 24,
  className = '',
  ...props
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    className={`inline-block shrink-0 ${className}`}
    {...props}
  >
    <rect x="0.5" y="0.5" width="23" height="23" fill="#111214" stroke="#24262B" strokeWidth="1" />
    <rect x="3.5" y="3.5" width="17" height="17" stroke="#F4F4F5" strokeWidth="1.25" />
    <line x1="3.5" y1="8.75" x2="20.5" y2="8.75" stroke="#F4F4F5" strokeWidth="1.1" />
    <rect x="5.5" y="5.5" width="1.75" height="1.75" fill="#F4F4F5" />
    <rect x="8.5" y="5.75" width="9.5" height="1.25" fill="#94A3B8" />
    <line x1="12" y1="8.75" x2="12" y2="20.5" stroke="#94A3B8" strokeWidth="1.1" />
    <rect x="5.5" y="10.75" width="4.75" height="2.25" fill="#22C55E" />
    <rect x="5.5" y="14.5" width="4.75" height="1.25" fill="#94A3B8" />
    <rect x="5.5" y="17" width="3" height="1.25" fill="#94A3B8" />
    <rect x="13.75" y="10.75" width="4.75" height="1.25" fill="#94A3B8" />
    <rect x="13.75" y="13.5" width="4.75" height="2.25" fill="#EF4444" />
    <rect x="13.75" y="17" width="3.5" height="1.25" fill="#94A3B8" />
  </svg>
);

export const PanoLimpoMark = FortunatoMark;

/**
 * TailorMeasure: Fita métrica de alfaiate com graduações modulares de 2.0px (Keyshape H-Rect 20x14)
 */
export const TailorMeasure: React.FC<IconProps> = ({
  size = 20,
  strokeWidth = 2,
  className = '',
  ...props
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    data-gap="2.0"
    data-rout="3.0"
    data-rin="1.5"
    data-wall="1.5"
    className={`inline-block shrink-0 ${className}`}
    {...props}
  >
    <rect x="2" y="5" width="20" height="14" rx="3" />
    <line x1="6" y1="5" x2="6" y2="9" />
    <line x1="10" y1="5" x2="10" y2="11" />
    <line x1="14" y1="5" x2="14" y2="9" />
    <line x1="18" y1="5" x2="18" y2="11" />
  </svg>
);

/**
 * TailorShears: Tesoura de alfaiate com baricentro compensado e calha de 2.0px no pivô
 */
export const TailorShears: React.FC<IconProps> = ({
  size = 20,
  strokeWidth = 2,
  className = '',
  ...props
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    data-gap="2.0"
    className={`inline-block shrink-0 ${className}`}
    {...props}
  >
    <circle cx="7" cy="6.5" r="3" />
    <circle cx="7" cy="17.5" r="3" />
    <path d="M 9.5 15.0 L 20.5 4.0" />
    <path d="M 9.5 9.0 L 12.0 11.5" />
    <path d="M 14.5 14.0 L 20.5 20.0" />
  </svg>
);

/**
 * ParfumeBottle: Frasco de alta perfumaria com Raios Concêntricos (R_ext=3.0, R_int=1.0, Parede E=2.0)
 */
export const ParfumeBottle: React.FC<IconProps> = ({
  size = 20,
  strokeWidth = 2,
  className = '',
  ...props
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    data-gap="2.0"
    data-rout="3.0"
    data-rin="1.0"
    data-wall="2.0"
    className={`inline-block shrink-0 ${className}`}
    {...props}
  >
    <rect x="9" y="2" width="6" height="4" rx="1.5" />
    <line x1="12" y1="6" x2="12" y2="8" />
    <rect x="5" y="8" width="14" height="14" rx="3" />
    <rect x="8.5" y="12" width="7" height="6" rx="1" />
  </svg>
);

/**
 * OlfactoryPyramid: Pirâmide olfativa em 3 níveis com Compensação Baricêntrica (G5)
 */
export const OlfactoryPyramid: React.FC<IconProps> = ({
  size = 20,
  strokeWidth = 2,
  className = '',
  ...props
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    data-gap="2.0"
    className={`inline-block shrink-0 ${className}`}
    {...props}
  >
    <path d="M 12 3.0 L 3.0 19.5 L 21.0 19.5 Z" />
    <line x1="8.0" y1="10.0" x2="16.0" y2="10.0" />
    <line x1="5.5" y1="14.5" x2="18.5" y2="14.5" />
  </svg>
);

/**
 * AuthenticityShield: Escudo de autenticidade geométrica (Keyshape V-Rect 14x19)
 */
export const AuthenticityShield: React.FC<IconProps> = ({
  size = 20,
  strokeWidth = 2,
  className = '',
  ...props
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    data-gap="2.0"
    data-rout="3.5"
    data-rin="2.0"
    data-wall="1.5"
    className={`inline-block shrink-0 ${className}`}
    {...props}
  >
    <path d="M 12 2.5 L 19 5.5 L 19 11.5 C 19 16.5, 16 19.5, 12 21.5 C 8 19.5, 5 16.5, 5 11.5 L 5 5.5 L 12 2.5 Z" />
    <path d="M 9 12 L 11 14 L 15.5 9.5" />
  </svg>
);

/**
 * PriceRadar: Radar de varredura técnica no Keyshape Círculo Base 20x20 (r=10, Área 314.16px²)
 */
export const PriceRadar: React.FC<IconProps> = ({
  size = 20,
  strokeWidth = 2,
  className = '',
  ...props
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    data-gap="2.0"
    className={`inline-block shrink-0 ${className}`}
    {...props}
  >
    <circle cx="12" cy="12" r="10" />
    <circle cx="12" cy="12" r="5" />
    <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
    <path d="M 12.0 12.0 L 16.0 8.0" />
    <line x1="12" y1="2" x2="12" y2="5" />
    <line x1="12" y1="19" x2="12" y2="22" />
    <line x1="2" y1="12" x2="5" y2="12" />
    <line x1="19" y1="12" x2="22" y2="12" />
  </svg>
);

/**
 * BespokeTag: Tag de alfaiataria com ilhó e detalhe de preço compensado no baricentro
 */
export const BespokeTag: React.FC<IconProps> = ({
  size = 20,
  strokeWidth = 2,
  className = '',
  ...props
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    data-gap="2.0"
    className={`inline-block shrink-0 ${className}`}
    {...props}
  >
    <path d="M 3.5 11.5 L 3.5 3.5 L 11.5 3.5 L 20.5 12.5 L 12.5 20.5 L 3.5 11.5 Z" />
    <circle cx="7.5" cy="7.5" r="1.5" fill="currentColor" stroke="none" />
    <path d="M 12.0 16.0 L 16.0 12.0" />
  </svg>
);

/**
 * CouponTicket: Voucher verificado com chanfro modular de 2.0px (Keyshape H-Rect 20x16)
 */
export const CouponTicket: React.FC<IconProps> = ({
  size = 20,
  strokeWidth = 2,
  className = '',
  ...props
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    data-gap="2.0"
    className={`inline-block shrink-0 ${className}`}
    {...props}
  >
    <path d="M 2.5 8.5 L 2.5 6.0 C 2.5 4.5, 3.5 4.0, 4.5 4.0 L 19.5 4.0 C 20.5 4.0, 21.5 4.5, 21.5 6.0 L 21.5 8.5 C 19.5 8.5, 19.5 15.5, 21.5 15.5 L 21.5 18.0 C 21.5 19.5, 20.5 20.0, 19.5 20.0 L 4.5 20.0 C 3.5 20.0, 2.5 19.5, 2.5 18.0 L 2.5 15.5 C 4.5 15.5, 4.5 8.5, 2.5 8.5 Z" />
    <line x1="12" y1="7.5" x2="12" y2="9.5" />
    <line x1="12" y1="14.5" x2="12" y2="16.5" />
  </svg>
);

/**
 * RefinedDrip: Gota de destilação & presença com núcleo concêntrico (Zero decimais quebrados)
 */
export const RefinedDrip: React.FC<IconProps> = ({
  size = 20,
  strokeWidth = 2,
  className = '',
  ...props
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    data-gap="2.0"
    className={`inline-block shrink-0 ${className}`}
    {...props}
  >
    <path d="M 12 2.5 L 17.5 8.5 C 20.0 11.5, 19.5 16.5, 16.5 19.0 C 14.0 21.0, 10.0 21.0, 7.5 19.0 C 4.5 16.5, 4.0 11.5, 6.5 8.5 L 12 2.5 Z" />
    <circle cx="12" cy="14" r="2" />
  </svg>
);

/**
 * SartorialHanger: Cabide de alfaiataria para Guarda-Roupa Cápsula e Combinações
 */
export const SartorialHanger: React.FC<IconProps> = ({
  size = 20,
  strokeWidth = 2,
  className = '',
  ...props
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    data-gap="2.0"
    className={`inline-block shrink-0 ${className}`}
    {...props}
  >
    <path d="M 12 6.5 C 12 5.0, 13.0 4.0, 14.0 4.0 C 15.0 4.0, 16.0 5.0, 16.0 6.0 C 16.0 7.5, 14.0 8.5, 12 10.0 L 3.0 16.0 C 2.0 16.5, 2.5 18.5, 4.0 18.5 L 20.0 18.5 C 21.5 18.5, 22.0 16.5, 21.0 16.0 L 12 10.0 Z" />
    <line x1="6.5" y1="15.0" x2="17.5" y2="15.0" />
  </svg>
);

/**
 * ColorSwatch: Amostras de tecidos e cartela de cores sartoriais
 */
export const ColorSwatch: React.FC<IconProps> = ({
  size = 20,
  strokeWidth = 2,
  className = '',
  ...props
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    data-gap="2.0"
    data-rout="2.5"
    data-rin="1.0"
    data-wall="1.5"
    className={`inline-block shrink-0 ${className}`}
    {...props}
  >
    <rect x="4.5" y="3.5" width="8" height="17" rx="2" />
    <path d="M 12.5 5.5 L 20.5 8.5 L 16.5 19.5 L 12.5 18.0" />
    <line x1="7.5" y1="8.0" x2="9.5" y2="8.0" />
    <line x1="7.5" y1="12.0" x2="9.5" y2="12.0" />
  </svg>
);

/**
 * BespokeShoe: Calçado masculino / Derby & Sneaker de couro minimalista
 */
export const BespokeShoe: React.FC<IconProps> = ({
  size = 20,
  strokeWidth = 2,
  className = '',
  ...props
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    data-gap="2.0"
    className={`inline-block shrink-0 ${className}`}
    {...props}
  >
    <path d="M 3.0 15.5 L 3.0 8.5 C 3.0 7.5, 4.0 6.5, 5.5 6.5 L 9.5 6.5 L 13.5 10.5 L 18.5 10.5 C 20.0 10.5, 21.0 11.5, 21.0 13.0 L 21.0 16.5 C 21.0 17.5, 20.0 18.0, 19.0 18.0 L 5.0 18.0 C 4.0 18.0, 3.0 17.5, 3.0 16.5 Z" />
    <line x1="3.0" y1="15.0" x2="21.0" y2="15.0" />
  </svg>
);

/**
 * TailoredShirt: Camisa de linho / alfaiataria com gola estruturada
 */
export const TailoredShirt: React.FC<IconProps> = ({
  size = 20,
  strokeWidth = 2,
  className = '',
  ...props
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    data-gap="2.0"
    className={`inline-block shrink-0 ${className}`}
    {...props}
  >
    <path d="M 8.0 3.5 L 12.0 6.5 L 16.0 3.5 L 20.5 6.5 L 18.5 11.0 L 16.0 9.5 L 16.0 20.5 L 8.0 20.5 L 8.0 9.5 L 5.5 11.0 L 3.5 6.5 L 8.0 3.5 Z" />
    <line x1="12.0" y1="6.5" x2="12.0" y2="15.0" />
  </svg>
);

/**
 * CasualCup: Rotina Casual & Home-Office (Xícara minimalista com vapor compensado)
 */
export const CasualCup: React.FC<IconProps> = ({
  size = 20,
  strokeWidth = 2,
  className = '',
  ...props
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    data-gap="2.0"
    className={`inline-block shrink-0 ${className}`}
    {...props}
  >
    <path d="M 3.5 8.0 L 16.5 8.0 L 16.5 15.0 C 16.5 18.0, 14.5 20.0, 11.5 20.0 L 8.5 20.0 C 5.5 20.0, 3.5 18.0, 3.5 15.0 L 3.5 8.0 Z M 16.5 9.5 L 18.5 9.5 C 20.0 9.5, 20.5 10.5, 20.5 12.0 C 20.5 13.5, 20.0 14.5, 18.5 14.5 L 16.5 14.5 M 7.5 4.0 L 7.5 6.0 M 12.5 4.0 L 12.5 6.0" />
  </svg>
);

/**
 * WorkBriefcase: Pasta Executiva com Raios Concêntricos (R_ext=3.0, R_int=1.0)
 */
export const WorkBriefcase: React.FC<IconProps> = ({
  size = 20,
  strokeWidth = 2,
  className = '',
  ...props
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    data-gap="2.0"
    data-rout="3.0"
    data-rin="1.0"
    data-wall="2.0"
    className={`inline-block shrink-0 ${className}`}
    {...props}
  >
    <rect x="2" y="7" width="20" height="13" rx="3" />
    <rect x="10.5" y="11.5" width="3" height="3" rx="1" />
    <path d="M 8.5 7.0 L 8.5 5.0 C 8.5 4.0, 9.5 3.5, 10.5 3.5 L 13.5 3.5 C 14.5 3.5, 15.5 4.0, 15.5 5.0 L 15.5 7.0" />
    <path d="M 2.0 13.0 L 10.5 13.0 M 13.5 13.0 L 22.0 13.0" />
  </svg>
);

/**
 * EveningMoon: Eventos, Encontros & Noite (Crescente com baricentro em 12,12)
 */
export const EveningMoon: React.FC<IconProps> = ({
  size = 20,
  strokeWidth = 2,
  className = '',
  ...props
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    data-gap="2.0"
    className={`inline-block shrink-0 ${className}`}
    {...props}
  >
    <path d="M 20.5 14.5 C 19.0 18.5, 14.5 21.0, 10.0 20.0 C 5.5 19.0, 3.0 14.5, 4.0 10.0 C 5.0 5.5, 8.5 3.5, 11.5 3.5 C 9.5 6.5, 9.5 11.0, 12.5 13.5 C 15.0 15.5, 18.0 15.5, 20.5 14.5 Z" />
  </svg>
);

/**
 * RareLoadingSpinner: Spinner SVG de anel duplo calibrado na paleta anti-slop Pano Limpo (#22C55E / currentColor) e 100% CSS-only.
 */
export const RareLoadingSpinner: React.FC<IconProps> = ({
  size = 18,
  strokeWidth = 2.25,
  className = '',
  ...props
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    strokeLinecap="round"
    data-gap="2.0"
    className={`inline-block shrink-0 animate-spin ${className}`}
    {...props}
  >
    <circle
      cx="12"
      cy="12"
      r="9"
      stroke="currentColor"
      strokeOpacity="0.2"
      strokeWidth={strokeWidth}
    />
    <path
      d="M 12 3 A 9 9 0 0 1 21 12"
      stroke="#22C55E"
      strokeWidth={strokeWidth}
    />
    <circle cx="12" cy="12" r="4" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.5" />
  </svg>
);

/**
 * RareCrownBadge: Emblema de coroa sartorial inspirado no @shitui/premium-button (RareUI v2.0)
 * com calha modular >= 2.0px para selos editoriais e curadoria VIP.
 */
export const RareCrownBadge: React.FC<IconProps> = ({
  size = 16,
  strokeWidth = 2,
  className = '',
  ...props
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    data-gap="2.0"
    className={`inline-block shrink-0 ${className}`}
    {...props}
  >
    <path d="M 3.5 17.5 L 5.0 7.5 L 9.5 12.0 L 12.0 5.5 L 14.5 12.0 L 19.0 7.5 L 20.5 17.5 Z" />
    <line x1="4.0" y1="20.5" x2="20.0" y2="20.5" />
  </svg>
);
