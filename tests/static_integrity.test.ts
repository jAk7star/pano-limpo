/**
 * ============================================================================
 * STATIC INTEGRITY — Caça-erros de build, encoding e assets
 * ============================================================================
 * Detecta regressões "silenciosas" que não quebram o build mas aparecem na UI:
 * - Texto solto no <head>/<body> do HTML (ex.: "`n" literal de scripts PowerShell)
 * - Arquivos fonte com encoding inválido (não-UTF-8, U+FFFD, mojibake "Ã©", "â€”")
 * - Ícones do manifest ausentes ou com dimensões erradas
 * - Favicons referenciados no HTML que não existem
 * - Fontes do Tailwind não carregadas no HTML
 */

import * as assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, test } from './e2e_harness.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EXT = path.join(ROOT, 'extension');
const PUBLIC = path.join(EXT, 'public');

function walk(dir: string, exts: string[], out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === 'dist') continue;
      walk(full, exts, out);
    } else if (exts.includes(path.extname(entry.name))) {
      out.push(full);
    }
  }
  return out;
}

/** Remove tags, comentários, <script>/<style> e retorna o texto visível restante. */
function strayText(html: string): string {
  return html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|title)\b[\s\S]*?<\/\1>/gi, '')
    .replace(/<!DOCTYPE[^>]*>/i, '')
    .replace(/<[^>]+>/g, '')
    .trim();
}

function pngSize(file: string): { w: number; h: number } {
  const buf = fs.readFileSync(file);
  assert.equal(buf.toString('ascii', 1, 4), 'PNG', `${file} não é PNG válido`);
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
}

const htmlFiles = [path.join(EXT, 'index.html'), path.join(EXT, 'dist', 'index.html')].filter((f) =>
  fs.existsSync(f)
);

describe('Static Integrity — HTML shell', () => {
  for (const file of htmlFiles) {
    const rel = path.relative(ROOT, file);
    test(`${rel} não contém texto solto fora de tags (ex.: "\`n")`, () => {
      const html = fs.readFileSync(file, 'utf8');
      assert.equal(strayText(html), '', `Texto solto renderizado na página: ${JSON.stringify(strayText(html))}`);
      assert.ok(!html.includes('`n') && !html.includes('`r'), 'Sequência de escape PowerShell literal encontrada');
    });

    test(`${rel} referencia favicons existentes`, () => {
      const html = fs.readFileSync(file, 'utf8');
      const hrefs = [...html.matchAll(/<link[^>]+rel="icon"[^>]+href="([^"]+)"/g)].map((m) => m[1]);
      assert.ok(hrefs.length > 0, 'Nenhum <link rel="icon"> encontrado');
      const base = file.includes(`${path.sep}dist${path.sep}`) ? path.join(EXT, 'dist') : PUBLIC;
      for (const href of hrefs) {
        assert.ok(fs.existsSync(path.join(base, href.replace(/^\//, ''))), `Favicon ausente: ${href}`);
      }
    });
  }

  test('fontes declaradas no Tailwind são carregadas no index.html', () => {
    const html = fs.readFileSync(path.join(EXT, 'index.html'), 'utf8');
    const tw = fs.readFileSync(path.join(EXT, 'tailwind.config.js'), 'utf8');
    const primary = [...tw.matchAll(/(?:sans|mono): \[\s*'"?([A-Za-z ]+?)"?'/g)].map((m) => m[1]);
    assert.ok(primary.length >= 2, 'Não foi possível ler fontFamily do Tailwind');
    for (const font of primary) {
      assert.ok(html.includes(`family=${font.replace(/ /g, '+')}`), `Fonte "${font}" não é carregada no HTML`);
    }
  });
});

describe('Static Integrity — Encoding dos fontes', () => {
  const files = [
    ...walk(path.join(EXT, 'src'), ['.ts', '.tsx', '.css', '.html']),
    path.join(EXT, 'index.html'),
    path.join(PUBLIC, 'manifest.json'),
  ];
  const decoder = new TextDecoder('utf-8', { fatal: true });
  const MOJIBAKE = /Ã[\u0080-\u00BF]|â€[\u0080-\u00FF\u2018-\u203A]|Â[\u00A0-\u00BF]/;

  test(`${files.length} arquivos são UTF-8 válidos, sem U+FFFD nem mojibake`, () => {
    const problems: string[] = [];
    for (const file of files) {
      const rel = path.relative(ROOT, file);
      let text: string;
      try {
        text = decoder.decode(fs.readFileSync(file));
      } catch {
        problems.push(`${rel}: bytes não-UTF-8`);
        continue;
      }
      text.split('\n').forEach((line, i) => {
        if (line.includes('\uFFFD')) problems.push(`${rel}:${i + 1}: caractere de substituição U+FFFD`);
        else if (MOJIBAKE.test(line)) problems.push(`${rel}:${i + 1}: mojibake → ${line.trim().slice(0, 80)}`);
      });
    }
    assert.deepEqual(problems, [], `Problemas de encoding:\n${problems.join('\n')}`);
  });
});

describe('Static Integrity — Ícones do manifest', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(PUBLIC, 'manifest.json'), 'utf8'));
  const iconMaps: Record<string, string>[] = [manifest.icons, manifest.action?.default_icon].filter(Boolean);

  test('todos os ícones do manifest existem com as dimensões declaradas', () => {
    for (const map of iconMaps) {
      for (const [size, rel] of Object.entries(map)) {
        const file = path.join(PUBLIC, rel);
        assert.ok(fs.existsSync(file), `Ícone ausente: ${rel}`);
        const { w, h } = pngSize(file);
        assert.equal(w, Number(size), `${rel}: largura ${w} ≠ ${size}`);
        assert.equal(h, Number(size), `${rel}: altura ${h} ≠ ${size}`);
      }
    }
  });

  test('fonte SVG do logo modular existe e usa a paleta Pano Limpo', () => {
    const svg = path.join(PUBLIC, 'icons', 'fortunato-mark.svg');
    assert.ok(fs.existsSync(svg), 'fortunato-mark.svg (fonte do logo) ausente');
    const svgText = fs.readFileSync(svg, 'utf8');
    assert.ok(
      svgText.includes('#111214') &&
        svgText.includes('#F4F4F5') &&
        svgText.includes('#22C55E') &&
        svgText.includes('#EF4444'),
      'SVG não corresponde à paleta editorial Pano Limpo'
    );
  });
});
