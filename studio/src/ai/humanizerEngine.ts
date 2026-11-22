/**
 * Humanizer Engine para o Elite Motion Studio
 * Baseado no guia da Wikipédia (WikiProject AI Cleanup) e nas 26 regras de blader/humanizer.
 * Remove os "AI tells" mais comuns, garantindo uma escrita humana, concisa e com autoridade natural.
 */

// Palavras infladas e clichês de IA proibidos
const BANNED_AI_WORDS: { pattern: RegExp; replacement: string }[] = [
  { pattern: /\bdelve\b/gi, replacement: 'analisar' },
  { pattern: /\bdelving\b/gi, replacement: 'analisando' },
  { pattern: /\btestament to\b/gi, replacement: 'prova de' },
  { pattern: /\blandscape\b/gi, replacement: 'mercado' },
  { pattern: /\bshowcasing\b/gi, replacement: 'mostrando' },
  { pattern: /\bboasts\b/gi, replacement: 'possui' },
  { pattern: /\bserves as\b/gi, replacement: 'é' },
  { pattern: /\bfeatures\b/gi, replacement: 'traz' },
  { pattern: /\bsupercharge\b/gi, replacement: 'acelerar' },
  { pattern: /\bunleash\b/gi, replacement: 'ativar' },
  { pattern: /\bunlock\b/gi, replacement: 'obter' },
  { pattern: /\bseamless\b/gi, replacement: 'fluido' },
  { pattern: /\bseamlessly\b/gi, replacement: 'facilmente' },
  { pattern: /\bpivotal moment\b/gi, replacement: 'momento importante' },
  { pattern: /\bgame-changer\b/gi, replacement: 'revolucionário' },
  { pattern: /\bcutting-edge\b/gi, replacement: 'avançado' },
  { pattern: /\bstate-of-the-art\b/gi, replacement: 'moderno' },
  { pattern: /\bmagic\b/gi, replacement: 'precisão' },
  { pattern: /\bAI-powered\b/gi, replacement: 'automatizado' },
  { pattern: /\bpotencializar\b/gi, replacement: 'melhorar' },
  { pattern: /\bmergulhe de cabeça\b/gi, replacement: 'conheça' },
  { pattern: /\bno mundo de hoje\b/gi, replacement: 'atualmente' },
  { pattern: /\bna era digital\b/gi, replacement: 'hoje' },
];

export interface HumanizeResult {
  original: string;
  humanized: string;
  detectedTells: string[];
}

/**
 * Aplica os filtros sistemáticos de humanização sobre o texto
 */
export function humanizeText(text: string): HumanizeResult {
  if (!text || typeof text !== 'string') {
    return { original: '', humanized: '', detectedTells: [] };
  }

  let result = text;
  const detectedTells: string[] = [];

  // Regra 1: "It's not just X, it's Y" / "Não é apenas X, é Y"
  const notXButYPattern = /(não é (apenas|só) ([^,]+),\s*(é|mas) ([^.]+))/gi;
  if (notXButYPattern.test(result)) {
    detectedTells.push('Clichê "Não é apenas X, é Y" eliminado');
    result = result.replace(notXButYPattern, '$5');
  }

  // Regra 2: Fechamentos dramáticos de 1 linha ("Let that sink in", "Pense nisso", etc.)
  const dramaticClosers = /\b(let that sink in|pense nisso|reflita sobre isso|overall,\s*|ultimately,\s*|em suma,\s*)/gi;
  if (dramaticClosers.test(result)) {
    detectedTells.push('Fechamento dramático / clichê de resumo removido');
    result = result.replace(dramaticClosers, '');
  }

  // Regra 3: Saudações e sobras de chatbot ("Welcome back! 👋", "Espero que ajude!")
  const chatbotResidue = /(welcome back!*|olá criador!*|bem-vindo!*|espero que ajude!*|ótima pergunta!*|com certeza!*)\s*/gi;
  if (chatbotResidue.test(result)) {
    detectedTells.push('Sobras de conversa de chatbot eliminadas');
    result = result.replace(chatbotResidue, '');
  }

  // Regra 4: Pontos de exclamação excessivos (IA usa "!!" e exclamações em títulos)
  if (result.includes('!') && !result.includes('(!')) {
    const exclamationCount = (result.match(/!/g) || []).length;
    if (exclamationCount > 1 || result.endsWith('!')) {
      detectedTells.push('Pontos de exclamação substituídos por ponto final');
      result = result.replace(/!+/g, '.');
    }
  }

  // Regra 5: Palavras de hype vazias de IA (delve, supercharge, seamless, etc.)
  for (const item of BANNED_AI_WORDS) {
    if (item.pattern.test(result)) {
      detectedTells.push(`Termo inflado "${item.pattern.source}" substituído`);
      result = result.replace(item.pattern, item.replacement);
    }
  }

  // Regra 6: Excesso de travessões como conectivo preguiçoso (" — ")
  const dashCount = (result.match(/\s*—\s*/g) || []).length;
  if (dashCount > 1) {
    detectedTells.push('Excesso de travessões atenuado');
    let count = 0;
    result = result.replace(/\s*—\s*/g, (match) => {
      count++;
      return count === 1 ? match : ', ';
    });
  }

  // Regra 7: Aspas curvas substituídas por aspas retas
  result = result.replace(/[“”]/g, '"').replace(/[‘’]/g, "'");

  // Limpeza de espaços duplos e pontuações quebradas
  result = result.replace(/\s{2,}/g, ' ').replace(/\s+\./g, '.').trim();

  // Garante inicial maiúscula
  if (result.length > 0) {
    result = result.charAt(0).toUpperCase() + result.slice(1);
  }

  return {
    original: text,
    humanized: result,
    detectedTells,
  };
}
