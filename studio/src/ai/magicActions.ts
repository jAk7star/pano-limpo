export type CopyTone = 'luxury' | 'urgent' | 'minimal' | 'technical';

export const COPY_TRANSFORMS: Record<CopyTone, { name: string; prefix: string; transform: (original: string) => string }> = {
  luxury: {
    name: 'Obsidian Luxury & Exclusividade',
    prefix: '✨',
    transform: (text) =>
      text
        .replace(/compre|compre já/gi, 'Adquira sua peça exclusiva')
        .replace(/melhor|muito bom/gi, 'de padrão inigualável')
        .replace(/barato/gi, 'com investimento inteligente'),
  },
  urgent: {
    name: 'Alta Conversão & Urgência Elegante',
    prefix: '⚡',
    transform: (text) =>
      `${text} — Lote limitado com encerramento nas próximas 24 horas.`,
  },
  minimal: {
    name: 'Minimalismo Editorial Direto',
    prefix: '⚪',
    transform: (text) =>
      text.split('. ')[0].replace(/,\s*onde você pode.*/i, '') + '.',
  },
  technical: {
    name: 'Precisão Técnica & Métricas',
    prefix: '⚙️',
    transform: (text) =>
      `${text} (Aceleração por GPU • Zero dependência de terceiros • 99.9% de precisão).`,
  },
};

export function applyCopyMagic(text: string, tone: CopyTone): string {
  const handler = COPY_TRANSFORMS[tone];
  if (!handler) return text;
  return handler.transform(text);
}
