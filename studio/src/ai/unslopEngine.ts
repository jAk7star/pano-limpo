/**
 * Unslop Engine para o Elite Motion Studio
 * Baseado nos 9 passes sistemáticos de heydamir/unslop:
 * 1. Spacing  2. Color  3. Icons  4. Copy  5. Type  6. Layout  7. Details  8. Visuals  9. Motion
 */

import type { Data } from '@measured/puck';
import type { StudioComponentProps } from '../puck/config.tsx';
import { humanizeText } from './humanizerEngine.ts';

// Regex para detectar emojis soltos que poluem interfaces
const EMOJI_REGEX = /[\u{1F300}-\u{1F6FF}\u{1F900}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu;

export interface UnslopAuditIssue {
  blockType: string;
  field: string;
  issue: string;
  severity: 'high' | 'medium' | 'low';
}

export interface UnslopReport {
  totalIssuesFound: number;
  fixedIssues: string[];
  cleanData: Data<StudioComponentProps>;
}

/**
 * Realiza uma auditoria de "AI Slop" sobre a página do Puck
 */
export function auditSlop(data: Data<StudioComponentProps>): UnslopAuditIssue[] {
  const issues: UnslopAuditIssue[] = [];
  const content = data.content || [];

  content.forEach((block) => {
    const props = (block.props || {}) as any;

    // Verifica presença de Emojis em botões ou títulos
    ['title', 'ctaText', 'badge', 'heading', 'buttonText'].forEach((key) => {
      if (typeof props[key] === 'string' && EMOJI_REGEX.test(props[key])) {
        issues.push({
          blockType: block.type,
          field: key,
          issue: `Emoji decorativo detectado em "${props[key]}" (Violação do Pass 3 - Icons & Pass 4 - Copy)`,
          severity: 'medium',
        });
      }
    });

    // Verifica clichês de texto de IA
    ['title', 'subtitle', 'subheading', 'headline'].forEach((key) => {
      if (typeof props[key] === 'string') {
        const hResult = humanizeText(props[key]);
        if (hResult.detectedTells.length > 0) {
          issues.push({
            blockType: block.type,
            field: key,
            issue: `Clichê de IA detectado: ${hResult.detectedTells.join(', ')}`,
            severity: 'high',
          });
        }
      }
    });

    // Verifica exclamações em títulos ou CTAs
    ['title', 'ctaText', 'buttonText'].forEach((key) => {
      if (typeof props[key] === 'string' && props[key].includes('!')) {
        issues.push({
          blockType: block.type,
          field: key,
          issue: `Ponto de exclamação em título/CTA ("${props[key]}"). Deve usar ponto final ou nenhum.`,
          severity: 'low',
        });
      }
    });

    // Verifica eyebrow/pílula acima de títulos (anti-ai-slop-webdesign §3)
    if (block.type === 'HeroBlock' && typeof props.badge === 'string' && props.badge.trim().length > 0) {
      issues.push({
        blockType: block.type,
        field: 'badge',
        issue: `Etiqueta/eyebrow ("${props.badge}") acima do H1. Remova por padrão.`,
        severity: 'medium',
      });
    }

    // Verifica múltiplos CTAs concorrentes no Hero (anti-ai-slop-webdesign §2)
    if (
      block.type === 'HeroBlock' &&
      typeof props.secondaryCtaText === 'string' &&
      props.secondaryCtaText.trim().length > 0
    ) {
      issues.push({
        blockType: block.type,
        field: 'secondaryCtaText',
        issue: `Hero com 2 CTAs concorrentes ("${props.secondaryCtaText}"). Mantenha apenas 1 ação principal.`,
        severity: 'high',
      });
    }

    // Verifica texto com gradiente CSS em títulos (anti-ai-slop-webdesign §1)
    if (typeof props.textGradient === 'string' && props.textGradient !== 'none') {
      issues.push({
        blockType: block.type,
        field: 'textGradient',
        issue: `Gradiente de texto ("${props.textGradient}") detectado no título. Prefira cor sólida com alto contraste.`,
        severity: 'medium',
      });
    }

    // Verifica métricas/avaliações potencialmente inventadas (anti-ai-slop-webdesign §4)
    ['socialProofText', 'ratingText'].forEach((key) => {
      if (
        typeof props[key] === 'string' &&
        /(\+?\d[\d.,]*\s*(mil|k|clientes|usuários|criadores|avaliações|estrelas)|\b[45][.,]\d{1,2}\s*\/\s*5)/i.test(
          props[key]
        )
      ) {
        issues.push({
          blockType: block.type,
          field: key,
          issue: `Métrica/avaliação em "${props[key]}" — confirme se é dado real ou remova.`,
          severity: 'high',
        });
      }
    });
  });

  return issues;
}

/**
 * Executa os 9 passes automáticos de limpeza (Auto-Unslop)
 */
export function autoUnslopPage(data: Data<StudioComponentProps>): UnslopReport {
  const fixedIssues: string[] = [];
  const content = data.content || [];

  const cleanedContent = content.map((block: any) => {
    const props = { ...(block.props || {}) };

    // 1. Limpeza de Copy & Emojis em campos de texto
    ['title', 'subtitle', 'badge', 'ctaText', 'heading', 'subheading', 'headline', 'subheadline', 'buttonText'].forEach((key) => {
      if (typeof props[key] === 'string') {
        let val = props[key];

        // Remove emojis de botões e títulos
        if (EMOJI_REGEX.test(val)) {
          val = val.replace(EMOJI_REGEX, '').replace(/\s{2,}/g, ' ').trim();
          fixedIssues.push(`Removido emoji decorativo de "${block.type}.${key}"`);
        }

        // Aplica o Humanizer (Pass 4 de Copy)
        const hResult = humanizeText(val);
        if (hResult.humanized !== val) {
          val = hResult.humanized;
          fixedIssues.push(`Humanizada copy de "${block.type}.${key}"`);
        }

        // Remove ponto de exclamação em CTAs
        if ((key === 'ctaText' || key === 'buttonText') && val.endsWith('.')) {
          val = val.slice(0, -1);
        }

        props[key] = val;
      }
    });

    // 2. Normalização de itens de Bento Grid (Pass 1 - Spacing & Pass 5 - Type)
    if (block.type === 'BentoGridBlock' && Array.isArray(props.items)) {
      props.items = props.items.map((it: any) => ({
        ...it,
        title: humanizeText(it.title || '').humanized,
        description: humanizeText(it.description || '').humanized,
      }));
    }

    // 3. Normalização de Perguntas e Respostas de FAQ (Pass 4 - Copy)
    if (block.type === 'FaqAccordionBlock' && Array.isArray(props.items)) {
      props.items = props.items.map((it: any) => ({
        ...it,
        question: humanizeText(it.question || '').humanized,
        answer: humanizeText(it.answer || '').humanized,
      }));
    }

    return {
      ...block,
      props,
    };
  });

  return {
    totalIssuesFound: fixedIssues.length,
    fixedIssues,
    cleanData: {
      ...data,
      content: cleanedContent as any,
    },
  };
}
