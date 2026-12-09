import React from 'react';

interface ShaderBackgroundProps {
  className?: string;
}

/**
 * Fundo sólido anti-slop em produção (#111214 Dark / #F8F8F7 Light via CSS vars).
 * Zero MeshGradient WebGL, zero brilho radial dourado e zero poluição visual no SidePanel.
 */
export const ShaderBackground: React.FC<ShaderBackgroundProps> = ({ className = '' }) => (
  <div
    aria-hidden="true"
    className={`fixed inset-0 bg-[var(--pl-bg)] pointer-events-none select-none -z-10 ${className}`}
  />
);
