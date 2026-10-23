import React from 'react';

export interface IconProps extends React.SVGProps<SVGSVGElement> {
  size?: number;
  strokeWidth?: number;
  className?: string;
}

/**
 * TailorMeasure: Fita métrica de alfaiate com graduações milimétricas (Caimento & Fit)
 */
export const TailorMeasure: React.FC<IconProps> = ({
  size = 20,
  strokeWidth = 1.5,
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
    className={`inline-block shrink-0 ${className}`}
    {...props}
  >
    <path d="M21 7.5V16.5C21 17.88 19.88 19 18.5 19H5.5C4.12 19 3 17.88 3 16.5V7.5C3 6.12 4.12 5 5.5 5H18.5C19.88 5 21 6.12 21 7.5Z" />
    <line x1="7" y1="5" x2="7" y2="9" />
    <line x1="11" y1="5" x2="11" y2="11" />
    <line x1="15" y1="5" x2="15" y2="9" />
    <line x1="19" y1="5" x2="19" y2="11" />
  </svg>
);

/**
 * TailorShears: Tesoura de alfaiate e alta costura (Corte & Ajustes)
 */
export const TailorShears: React.FC<IconProps> = ({
  size = 20,
  strokeWidth = 1.5,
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
    className={`inline-block shrink-0 ${className}`}
    {...props}
  >
    <circle cx="6" cy="6" r="3" />
    <circle cx="6" cy="18" r="3" />
    <line x1="20" y1="4" x2="8.12" y2="15.88" />
    <line x1="14.47" y1="14.48" x2="20" y2="20" />
    <line x1="8.12" y1="8.12" x2="12" y2="12" />
  </svg>
);

/**
 * ParfumeBottle: Frasco de alta perfumaria minimalista (Perfumaria & Acordes)
 */
export const ParfumeBottle: React.FC<IconProps> = ({
  size = 20,
  strokeWidth = 1.5,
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
    className={`inline-block shrink-0 ${className}`}
    {...props}
  >
    <rect x="9" y="2" width="6" height="4" rx="0.75" />
    <line x1="12" y1="6" x2="12" y2="8" />
    <path d="M6 10a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V10z" />
    <line x1="9" y1="13" x2="15" y2="13" />
    <line x1="10" y1="16" x2="14" y2="16" />
  </svg>
);

/**
 * OlfactoryPyramid: Pirâmide olfativa em 3 níveis estratificados (Notas de Topo, Coração e Fundo)
 */
export const OlfactoryPyramid: React.FC<IconProps> = ({
  size = 20,
  strokeWidth = 1.5,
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
    className={`inline-block shrink-0 ${className}`}
    {...props}
  >
    <path d="M12 3L2 20h20L12 3z" />
    <line x1="7.5" y1="11" x2="16.5" y2="11" />
    <line x1="5" y1="15.5" x2="19" y2="15.5" />
  </svg>
);

/**
 * AuthenticityShield: Escudo de autenticidade geométrica com checkmark técnico
 */
export const AuthenticityShield: React.FC<IconProps> = ({
  size = 20,
  strokeWidth = 1.5,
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
    className={`inline-block shrink-0 ${className}`}
    {...props}
  >
    <path d="M12 3s8 2.5 8 8c0 5.25-4 8.75-8 10-4-1.25-8-4.75-8-10 0-5.5 8-8 8-8z" />
    <path d="M9 11.5l2 2 4-4" />
  </svg>
);

/**
 * PriceRadar: Radar de varredura técnica de preços e ofertas
 */
export const PriceRadar: React.FC<IconProps> = ({
  size = 20,
  strokeWidth = 1.5,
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
    className={`inline-block shrink-0 ${className}`}
    {...props}
  >
    <circle cx="12" cy="12" r="9" />
    <circle cx="12" cy="12" r="5" />
    <line x1="12" y1="3" x2="12" y2="7" />
    <line x1="12" y1="17" x2="12" y2="21" />
    <line x1="3" y1="12" x2="7" y2="12" />
    <line x1="17" y1="12" x2="21" y2="12" />
    <circle cx="15.5" cy="8.5" r="1" fill="currentColor" />
  </svg>
);

/**
 * BespokeTag: Tag de alfaiataria com corte angular e ilhó (Cupons & Achados)
 */
export const BespokeTag: React.FC<IconProps> = ({
  size = 20,
  strokeWidth = 1.5,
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
    className={`inline-block shrink-0 ${className}`}
    {...props}
  >
    <path d="M4 12V4h8l10 10-8 8L4 12z" />
    <circle cx="7.5" cy="7.5" r="1.5" fill="currentColor" />
  </svg>
);

/**
 * CouponTicket: Voucher com linha de destaque pontilhada (Cupons Verificados)
 */
export const CouponTicket: React.FC<IconProps> = ({
  size = 20,
  strokeWidth = 1.5,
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
    className={`inline-block shrink-0 ${className}`}
    {...props}
  >
    <path d="M3 8a2 2 0 0 0 2-2V4a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v2a2 2 0 0 0 2 2v8a2 2 0 0 0-2 2v2a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-2a2 2 0 0 0-2-2V8z" />
    <line x1="12" y1="8" x2="12" y2="16" strokeDasharray="2 2" />
  </svg>
);

/**
 * RefinedDrip: Gota estilizada de destilação & presença estética (Drip)
 */
export const RefinedDrip: React.FC<IconProps> = ({
  size = 20,
  strokeWidth = 1.5,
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
    className={`inline-block shrink-0 ${className}`}
    {...props}
  >
    <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" />
  </svg>
);
