import type { Data } from '@measured/puck';
import type { StudioComponentProps } from '../puck/config.tsx';
import type { DesignTokens } from '../tokens/themeStore.ts';
import type { ShaderTuning } from '../shaders/presets.ts';

export function generateStaticHtml(
  data: Data<StudioComponentProps>,
  theme: DesignTokens,
  shader: ShaderTuning
): string {
  const content = data.content || [];

  return `<!DOCTYPE html>
<html lang="pt-BR" class="dark">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${data.root?.props?.title || 'Elite Motion Landing Page'}</title>
  <!-- Tailwind CSS CDN -->
  <script src="https://cdn.tailwindcss.com"></script>
  <!-- Google Fonts -->
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Plus+Jakarta+Sans:wght@600;700;800&family=Space+Grotesk:wght@600;700&family=Syne:wght@700;800&display=swap" rel="stylesheet">
  <script>
    tailwind.config = {
      darkMode: 'class',
      theme: {
        extend: {
          colors: {
            brand: '${theme.primaryColor}',
            surface: '${theme.surfaceColor}',
            darkbg: '${theme.backgroundColor}',
          }
        }
      }
    }
  </script>
  <style>
    body {
      background-color: ${theme.backgroundColor};
      color: ${theme.textColor};
      font-family: ${theme.fontBody};
    }
    h1, h2, h3 {
      font-family: ${theme.fontHeading};
    }
    .shader-bg {
      background: radial-gradient(circle at 50% 10%, ${shader.color1}33 0%, ${theme.backgroundColor} 75%);
    }
  </style>
</head>
<body class="antialiased min-h-screen shader-bg selection:bg-[${theme.primaryColor}] selection:text-white">

  <main class="max-w-6xl mx-auto px-6 py-12 space-y-20">
    ${content.map((block) => renderHtmlBlock(block, theme)).join('\n\n    ')}
  </main>

  <footer class="py-12 border-t border-white/5 text-center text-xs text-white/40 font-mono">
    Desenvolvido com Elite Motion Studio • Todos os direitos reservados.
  </footer>

</body>
</html>`;
}

function renderHtmlBlock(block: any, theme: DesignTokens): string {
  const p = block.props || {};

  switch (block.type) {
    case 'HeroBlock':
      return `<section class="text-${p.align || 'center'} py-16">
        ${p.badge ? `<div class="inline-block px-3 py-1 rounded-full bg-white/5 border border-white/10 text-xs font-mono text-brand mb-6">${p.badge}</div>` : ''}
        <h1 class="text-4xl sm:text-6xl font-extrabold text-white tracking-tight leading-tight max-w-3xl mx-auto">${p.title}</h1>
        <p class="mt-6 text-lg text-white/70 max-w-2xl mx-auto">${p.subtitle || ''}</p>
        <div class="mt-8 flex justify-center gap-4">
          <a href="${p.ctaLink || '#'}" class="px-8 py-4 rounded-xl font-semibold text-white bg-brand shadow-lg hover:opacity-90 transition-all">${p.ctaText}</a>
        </div>
      </section>`;

    case 'BentoGridBlock':
      return `<section class="py-12">
        <h2 class="text-3xl font-bold text-center text-white mb-10">${p.heading}</h2>
        <div class="grid grid-cols-1 md:grid-cols-3 gap-5">
          ${(p.items || []).map((it: any) => `
            <div class="p-6 rounded-2xl bg-white/[0.03] border border-white/10 ${it.colSpan === '2' ? 'md:col-span-2' : ''}">
              <span class="text-xs font-mono text-brand uppercase font-bold">${it.tag}</span>
              <h3 class="text-xl font-bold text-white mt-2">${it.title}</h3>
              <p class="text-sm text-white/60 mt-2">${it.description}</p>
            </div>
          `).join('')}
        </div>
      </section>`;

    case 'ComparisonBlock':
      return `<section class="py-12">
        <h2 class="text-3xl font-bold text-center text-white mb-10">${p.heading}</h2>
        <div class="rounded-2xl border border-white/10 overflow-hidden bg-white/[0.02]">
          <table class="w-full text-left">
            <tbody>
              ${(p.rows || []).map((r: any) => `
                <tr class="border-b border-white/5">
                  <td class="p-4 text-white/80">${r.feature}</td>
                  <td class="p-4 font-bold text-brand">${r.eliteMotion}</td>
                  <td class="p-4 text-white/50">${r.traditional}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </section>`;

    case 'FaqAccordionBlock':
      return `<section class="py-12 max-w-3xl mx-auto">
        <h2 class="text-3xl font-bold text-center text-white mb-10">${p.heading}</h2>
        <div class="space-y-4">
          ${(p.items || []).map((it: any) => `
            <details class="p-5 rounded-xl border border-white/5 bg-white/[0.02] cursor-pointer">
              <summary class="font-semibold text-white">${it.question}</summary>
              <p class="mt-3 text-sm text-white/60">${it.answer}</p>
            </details>
          `).join('')}
        </div>
      </section>`;

    case 'CtaBannerBlock':
      return `<section class="py-16 text-center">
        <div class="p-12 rounded-3xl bg-gradient-to-b from-white/10 to-transparent border border-white/10 max-w-3xl mx-auto">
          <h2 class="text-3xl sm:text-4xl font-extrabold text-white">${p.headline}</h2>
          <p class="mt-4 text-white/70">${p.subheadline}</p>
          <div class="mt-8">
            <a href="${p.buttonLink || '#'}" class="px-8 py-4 rounded-xl font-bold text-white bg-brand shadow-lg inline-block hover:opacity-90">${p.buttonText}</a>
          </div>
        </div>
      </section>`;

    default:
      return '';
  }
}
