import React, { useState, useEffect } from 'react';
import { MeshGradient } from '@paper-design/shaders-react';

interface ShaderBackgroundProps {
  className?: string;
}

export const ShaderBackground: React.FC<ShaderBackgroundProps> = ({ className = '' }) => {
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [hasWebGLError, setHasWebGLError] = useState(false);

  useEffect(() => {
    try {
      const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
      setPrefersReducedMotion(mediaQuery.matches);

      const handleChange = (e: MediaQueryListEvent) => {
        setPrefersReducedMotion(e.matches);
      };

      if (mediaQuery.addEventListener) {
        mediaQuery.addEventListener('change', handleChange);
        return () => mediaQuery.removeEventListener('change', handleChange);
      }
    } catch {
      // Fallback para ambientes sem matchMedia completo
    }
  }, []);

  return (
    <div
      aria-hidden="true"
      className={`absolute inset-0 pointer-events-none overflow-hidden z-0 select-none ${className}`}
    >
      {/* Camada WebGL Paper Shaders (MeshGradient) */}
      {!hasWebGLError && (
        <div className="absolute inset-0 w-full h-full opacity-45 mix-blend-screen transition-opacity duration-1000">
          <MeshGradient
            colors={['#0A0C14', '#131726', '#2A1F10', '#0D111C']}
            distortion={0.35}
            swirl={0.15}
            speed={prefersReducedMotion ? 0 : 0.25}
            style={{ width: '100%', height: '100%' }}
            onError={() => setHasWebGLError(true)}
          />
        </div>
      )}

      {/* Camada Sensorial Anti-Vibe: Textura Tátil de Papel / Ruído Orgânico (nnnoise SVG) */}
      <div
        className="absolute inset-0 w-full h-full opacity-[0.04] mix-blend-overlay pointer-events-none"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)'/%3E%3C/svg%3E")`,
          backgroundRepeat: 'repeat',
        }}
      />

      {/* Gradiente Radial Dourado no Topo (Assinatura Visual da Landing) */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(212,175,55,0.12)_0%,rgba(10,12,20,0)_70%)] pointer-events-none" />

      {/* Gradiente de Vinheta Suave para Profundidade e Autoridade Editorial */}
      <div className="absolute inset-0 bg-radial-[circle_at_50%_0%] from-transparent via-[#0A0C14]/40 to-[#0A0C14]/90 pointer-events-none" />
    </div>
  );
};
