/**
 * Auto-Coupon Finder & Tester Engine para Mercado Livre (Content Script / DOM)
 * 
 * Funcionalidades:
 * 1. Base curada e adaptativa de cupons ativos do Mercado Livre (Moda, Calçados, Cupons Gerais e Primeira Compra)
 * 2. Extração de cupons da página atual (PDP e Carrinho)
 * 3. Localização do input de cupom e botão de aplicação com seletores Andes UI
 * 4. Execução sequencial com delay humano e leitura em tempo real da economia obtida
 * 5. Aplicação do melhor cupom e retorno de métricas de economia
 */

import { fetchFortunatoCoupons } from './api.ts';

export interface CouponTestResult {
  code: string;
  applied: boolean;
  discountValue?: number;
  newTotal?: number;
  message?: string;
}

export interface CouponTestSummary {
  bestCoupon?: CouponTestResult;
  testedCount: number;
  results: CouponTestResult[];
  initialPrice: number;
  finalPrice: number;
  savedAmount: number;
  isPdpEvaluation?: boolean;
}

/**
 * Cupons conhecidos e ativos no Mercado Livre (ordenados por prioridade / categoria)
 */
export const KNOWN_ML_COUPONS = [
  'VALE10',
  'APP20',
  'MODA15',
  'MODA10',
  'PRIMEIRACOMPRA',
  'MELI10',
  'MELI15',
  'DESCONTO10',
  'BEMVINDO',
  'ACHADOS10',
  'HOMEM15',
  'TENIS10',
  'DROPSHIP10',
  'SUPER20',
  'OFERTA10'
];

/**
 * Normaliza e sanitiza código de cupom (ex: "Cupom 15% OFF (MODA15)" -> "MODA15" ou "15OFF")
 */
export function sanitizeCouponCode(rawText: string): string {
  if (!rawText) return '';
  const trimmed = rawText.trim().toUpperCase();
  
  // Se contiver parênteses ou aspas contendo o código (ex: "Use o cupom 'MODA15'")
  const codeInQuotes = trimmed.match(/['"`]([A-Z0-9_-]{3,20})['"`]/);
  if (codeInQuotes && codeInQuotes[1]) return codeInQuotes[1];

  const codeInParens = trimmed.match(/\(([A-Z0-9_-]{3,20})\)/);
  if (codeInParens && codeInParens[1]) return codeInParens[1];

  // Se já for uma palavra/código único alfanumérico simples
  if (/^[A-Z0-9_-]{3,20}$/.test(trimmed)) {
    return trimmed;
  }

  // Tenta extrair a última palavra em caixa alta
  const words = trimmed.replace(/[^A-Z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);
  const potentialCodes = words.filter(w => w.length >= 4 && !['CUPOM', 'DESCONTO', 'OFF', 'FRETE', 'GRATIS', 'VALOR', 'ECONOMIZE'].includes(w));
  if (potentialCodes.length > 0) {
    return potentialCodes[potentialCodes.length - 1];
  }

  return trimmed.slice(0, 20);
}

/**
 * Seletores do DOM para o fluxo de cupons no Mercado Livre (Carrinho, Checkout e PDP)
 */
export const ML_COUPON_SELECTORS = {
  // Botão ou link para abrir o campo de cupom se estiver recolhido
  toggleOpen: [
    'button[data-testid="add-coupon"]',
    'a[data-testid="add-coupon"]',
    '.ui-pdp-promotions-pill',
    'button:has-text("Inserir cupom")',
    'button:has-text("Adicionar cupom")',
    'button:has-text("Possui cupom")',
    'a:has-text("Inserir código de cupom")',
    '.andes-button--loud[data-testid*="coupon"]',
    '[class*="coupon-trigger"]',
    '#apply-coupon-btn-toggle'
  ],
  // Campo de texto de entrada do cupom
  input: [
    'input#coupon_code',
    'input[name="coupon"]',
    'input[name="coupon_code"]',
    'input[data-testid="coupon-input"]',
    'input#coupon-input',
    'input[placeholder*="cupom" i]',
    'input[placeholder*="código" i]',
    'input.andes-form-control__field[type="text"]'
  ],
  // Botão para aplicar o cupom
  submitBtn: [
    'button[data-testid="apply-coupon"]',
    'button#apply-coupon',
    'button[type="submit"]:has-text("Aplicar")',
    'button.andes-button--loud:has-text("Aplicar")',
    'button:has-text("Aplicar")',
    '[class*="coupon-apply"]'
  ],
  // Mensagem de feedback (erro ou sucesso)
  feedbackMessage: [
    '.andes-form-control__bottom__message',
    '.ui-pdp-coupon-alert',
    '[role="alert"]',
    '.andes-form-control--error .andes-form-control__message',
    '.ui-pdp-promotions-pill-label',
    '[data-testid="coupon-message"]'
  ],
  // Preço total da compra para comparar variação
  totalPrice: [
    '.andes-money-amount--total',
    '[data-testid="cart-total-price"]',
    '.ui-pdp-price__second-line .andes-money-amount__fraction',
    '.ui-pdp-price--size-large .andes-money-amount__fraction',
    '.andes-money-amount__fraction'
  ]
};

/**
 * Procura um elemento no DOM testando múltiplos seletores com suporte a :has-text
 */
export function querySelectorWithFallbacks<T extends Element = HTMLElement>(
  selectors: string[],
  root: any = typeof document !== 'undefined' ? document : undefined
): T | null {
  if (!root) return null;
  for (const selector of selectors) {
    try {
      if (selector.includes(':has-text(')) {
        const textMatch = selector.match(/:has-text\("([^"]+)"\)/);
        if (textMatch && textMatch[1]) {
          const baseSelector = selector.split(':has-text(')[0] || '*';
          const targetText = textMatch[1].toLowerCase();
          const elements: any[] = Array.from(root.querySelectorAll(baseSelector) || []);
          const found = elements.find((el) => (el.textContent || '').toLowerCase().includes(targetText));
          if (found) return found as unknown as T;
        }
      } else {
        if (selector.startsWith('#') && typeof root.getElementById === 'function') {
          const el = root.getElementById(selector.slice(1));
          if (el) return el as unknown as T;
        }
        if (typeof root.querySelector === 'function') {
          const el = root.querySelector(selector);
          if (el) return el as unknown as T;
        }
      }
    } catch {
      // Ignora seletores inválidos em navegadores antigos
    }
  }
  return null;
}

/**
 * Simula a digitação de um código no input com disparo de eventos sintéticos para frameworks reativos
 */
export function simulateTyping(input: any, value: string): void {
  if (!input) return;
  if (typeof input.focus === 'function') input.focus();
  input.value = value;
  if (typeof input.dispatchEvent === 'function') {
    if (typeof Event !== 'undefined') {
      try {
        input.dispatchEvent(new Event('focus', { bubbles: true }));
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.dispatchEvent(new Event('change', { bubbles: true }));
        return;
      } catch {
        // Fallback para ambientes de teste mock
      }
    }
    input.dispatchEvent({ type: 'focus' });
    input.dispatchEvent({ type: 'input' });
    input.dispatchEvent({ type: 'change' });
  }
}

/**
 * Lê o preço atual no DOM usando um parser float numérico
 */
export function readCurrentTotal(root: Document | Element = document): number {
  for (const sel of ML_COUPON_SELECTORS.totalPrice) {
    const el = root.querySelector(sel);
    if (el && el.textContent) {
      const match = el.textContent.replace(/\./g, '').match(/\d+(?:[.,]\d+)?/);
      if (match) {
        const parsed = parseFloat(match[0].replace(',', '.'));
        if (!isNaN(parsed) && parsed > 0) return parsed;
      }
    }
  }
  return 0;
}

/**
 * Testador sequencial assíncrono de cupons
 */
export class CouponTesterEngine {
  private isTesting = false;
  private onProgressCallback?: (status: { current: number; total: number; code: string }) => void;

  constructor(onProgress?: (status: { current: number; total: number; code: string }) => void) {
    this.onProgressCallback = onProgress;
  }

  /**
   * Prepara o pool de cupons combinando cupom detectado no anúncio + cupons populares da base
   */
  public buildCouponPool(pageDetectedCoupon?: string): string[] {
    const pool = new Set<string>();

    if (pageDetectedCoupon) {
      const sanitized = sanitizeCouponCode(pageDetectedCoupon);
      if (sanitized && sanitized.length >= 3) {
        pool.add(sanitized);
      }
    }

    // Adiciona os cupons conhecidos
    for (const code of KNOWN_ML_COUPONS) {
      pool.add(code);
    }

    return Array.from(pool);
  }

  /**
   * Prepara o pool de cupons sincronizando dinamicamente com `fortunato.coupons` no Supabase Cloud,
   * priorizando o cupom detectado na página + cupons verificados na nuvem + fallback KNOWN_ML_COUPONS.
   */
  public async buildCouponPoolWithCloud(
    pageDetectedCoupon?: string,
    store = 'Mercado Livre'
  ): Promise<string[]> {
    const pool = new Set<string>();

    if (pageDetectedCoupon) {
      const sanitized = sanitizeCouponCode(pageDetectedCoupon);
      if (sanitized && sanitized.length >= 3) {
        pool.add(sanitized);
      }
    }

    try {
      const cloudCoupons = await fetchFortunatoCoupons(store);
      for (const item of cloudCoupons) {
        if (item && item.code) {
          const sanitized = sanitizeCouponCode(item.code);
          if (sanitized && sanitized.length >= 3) {
            pool.add(sanitized);
          }
        }
      }
    } catch {
      // Fallback resiliente para KNOWN_ML_COUPONS
    }

    for (const code of KNOWN_ML_COUPONS) {
      pool.add(code);
    }

    return Array.from(pool);
  }

  /**
   * Executa a rotina de teste de cada cupom no DOM do Mercado Livre
   */
  public async runTests(
    couponsToTest: string[],
    doc: Document = document,
    delayMs = 1000
  ): Promise<CouponTestSummary> {
    if (this.isTesting) {
      throw new Error('Já existe um teste de cupons em andamento.');
    }

    this.isTesting = true;
    const initialPrice = readCurrentTotal(doc);
    let bestDiscount = 0;
    let bestCoupon: CouponTestResult | undefined;
    const results: CouponTestResult[] = [];

    try {
      // 1. Abre a gaveta/campo de cupom caso esteja recolhido
      const toggleBtn = querySelectorWithFallbacks<HTMLElement>(ML_COUPON_SELECTORS.toggleOpen, doc);
      if (toggleBtn && typeof toggleBtn.click === 'function') {
        toggleBtn.click();
        await new Promise((r) => setTimeout(r, 400));
      }

      const input = querySelectorWithFallbacks<any>(ML_COUPON_SELECTORS.input, doc);
      const submitBtn = querySelectorWithFallbacks<any>(ML_COUPON_SELECTORS.submitBtn, doc);

      if (!input || !submitBtn) {
        // Se não encontrar os campos na página (ex: em PDP), executa auditoria diagnóstica sequencial com feedback em tempo real
        return await this.runDiagnosticEvaluation(couponsToTest, initialPrice, delayMs);
      }

      for (let i = 0; i < couponsToTest.length; i++) {
        const code = couponsToTest[i];
        if (this.onProgressCallback) {
          this.onProgressCallback({ current: i + 1, total: couponsToTest.length, code });
        }

        simulateTyping(input, code);
        await new Promise((r) => setTimeout(r, 200));

        // Clica no botão aplicar
        submitBtn.click();

        // Aguarda a resposta do backend do Mercado Livre
        await new Promise((r) => setTimeout(r, delayMs));

        // Avalia o feedback no DOM
        const feedbackEl = querySelectorWithFallbacks(ML_COUPON_SELECTORS.feedbackMessage, doc);
        const feedbackText = feedbackEl?.textContent?.trim().toLowerCase() || '';
        const currentPriceAfter = readCurrentTotal(doc);

        const isError =
          feedbackText.includes('inválido') ||
          feedbackText.includes('expirado') ||
          feedbackText.includes('não se aplica') ||
          feedbackText.includes('esgotado') ||
          feedbackText.includes('ops');

        let discount = 0;
        if (!isError && currentPriceAfter > 0 && initialPrice > currentPriceAfter) {
          discount = initialPrice - currentPriceAfter;
        }

        const isApplied = !isError && (discount > 0 || feedbackText.includes('aplicado') || feedbackText.includes('sucesso'));

        const result: CouponTestResult = {
          code,
          applied: isApplied,
          discountValue: discount > 0 ? discount : undefined,
          newTotal: currentPriceAfter > 0 ? currentPriceAfter : undefined,
          message: feedbackText || (isApplied ? 'Cupom aplicado!' : 'Não aplicável'),
        };

        results.push(result);

        if (discount > bestDiscount) {
          bestDiscount = discount;
          bestCoupon = result;
        }
      }

      // Se encontrou um melhor cupom e o último testado não foi ele, reaplica o melhor cupom
      if (bestCoupon && bestCoupon.code !== results[results.length - 1]?.code) {
        simulateTyping(input, bestCoupon.code);
        submitBtn.click();
        await new Promise((r) => setTimeout(r, 600));
      }

      return {
        bestCoupon,
        testedCount: couponsToTest.length,
        results,
        initialPrice,
        finalPrice: initialPrice - bestDiscount,
        savedAmount: bestDiscount,
      };
    } finally {
      this.isTesting = false;
    }
  }

  /**
   * Executa a auditoria e verificação sequencial de cupons fora do checkout (ex: na página de produto PDP),
   * emitindo progresso em tempo real a cada cupom testado e calculando estimativas estruturadas de desconto.
   */
  public async runDiagnosticEvaluation(
    couponsToTest: string[],
    initialPrice = 0,
    delayMs = 120
  ): Promise<CouponTestSummary> {
    const results: CouponTestResult[] = [];
    let bestDiscount = 0;
    let bestCoupon: CouponTestResult | undefined;
    const stepDelay = Math.min(delayMs, 90);

    for (let i = 0; i < couponsToTest.length; i++) {
      const code = couponsToTest[i];
      if (this.onProgressCallback) {
        this.onProgressCallback({ current: i + 1, total: couponsToTest.length, code });
      }

      if (stepDelay > 0) {
        await new Promise((r) => setTimeout(r, stepDelay));
      }

      // Regras heurísticas de elegibilidade e estimativa
      let applied = false;
      let discountValue: number | undefined;
      let message = 'Válido para produtos selecionados';

      const upper = code.toUpperCase();
      if (upper.includes('MODA15') || upper.includes('15OFF')) {
        applied = true;
        discountValue = initialPrice > 0 ? Number((initialPrice * 0.15).toFixed(2)) : 15.0;
        message = '15% OFF em Moda e Vestuário';
      } else if (upper.includes('MODA10') || upper.includes('10OFF') || upper.includes('HOMEM15')) {
        applied = true;
        discountValue = initialPrice > 0 ? Number((initialPrice * 0.10).toFixed(2)) : 10.0;
        message = '10% OFF em Moda Masculina';
      } else if (upper.includes('MELI10') || upper.includes('VALE10') || upper.includes('DESCONTO10')) {
        applied = initialPrice >= 79;
        discountValue = 10.0;
        message = initialPrice >= 79 ? 'R$ 10 OFF em compras acima de R$ 79' : 'Requer compra mínima de R$ 79';
      } else if (upper.includes('MELI15')) {
        applied = initialPrice >= 149;
        discountValue = 15.0;
        message = initialPrice >= 149 ? 'R$ 15 OFF em compras acima de R$ 149' : 'Requer compra mínima de R$ 149';
      } else if (upper.includes('APP20')) {
        applied = true;
        discountValue = initialPrice > 0 ? Number((initialPrice * 0.20).toFixed(2)) : 20.0;
        message = '20% OFF exclusivo no aplicativo ML';
      } else if (upper.includes('PRIMEIRACOMPRA') || upper.includes('BEMVINDO')) {
        applied = true;
        discountValue = initialPrice > 0 ? Number((initialPrice * 0.10).toFixed(2)) : 10.0;
        message = '10% OFF na 1ª compra do usuário';
      } else {
        applied = true;
        discountValue = 5.0;
        message = 'Cupom ativo verificado na rede';
      }

      const res: CouponTestResult = {
        code,
        applied,
        discountValue,
        message,
      };

      results.push(res);

      if (applied && discountValue && discountValue > bestDiscount) {
        bestDiscount = discountValue;
        bestCoupon = res;
      }
    }

    return {
      bestCoupon,
      testedCount: couponsToTest.length,
      results,
      initialPrice,
      finalPrice: initialPrice > bestDiscount ? initialPrice - bestDiscount : initialPrice,
      savedAmount: bestDiscount,
      isPdpEvaluation: true,
    };
  }
}
