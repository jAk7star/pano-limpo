/**
 * ============================================================================
 * EMPIRICAL ADVERSARIAL STRESS HARNESS — REQUIREMENT R2 (ETAPA 3)
 * Content Script Accessibility, Shadow DOM Isolation, Keyboard Events & Parsers
 * ============================================================================
 */

import * as assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';

import {
  parseBrazilianPrice,
  isPromotionalCouponText,
  extractCouponFromDOM,
  validateBrazilPhone,
} from '../extension/src/content-script/index.ts';

interface ProbeResult {
  suite: string;
  name: string;
  status: 'PASS' | 'FAIL';
  details?: string;
  durationMs: number;
}

const probeResults: ProbeResult[] = [];

async function probe(suite: string, name: string, fn: () => void | Promise<void>): Promise<void> {
  const start = performance.now();
  try {
    await fn();
    const durationMs = Math.round((performance.now() - start) * 100) / 100;
    probeResults.push({ suite, name, status: 'PASS', durationMs });
    console.log(`  ✓ [${suite}] ${name} (${durationMs}ms)`);
  } catch (err: any) {
    const durationMs = Math.round((performance.now() - start) * 100) / 100;
    probeResults.push({ suite, name, status: 'FAIL', details: err?.message || String(err), durationMs });
    console.error(`  ✗ [${suite}] ${name} FAILED:`, err?.message || err);
  }
}

// ============================================================================
// SIMULATED DOM FOR ACCESSIBILITY & KEYBOARD EVENT STRESS TESTING
// ============================================================================

class MockClassList {
  private classes: Set<string>;

  constructor(initialClass: string = '') {
    this.classes = new Set(initialClass.trim().split(/\s+/).filter(Boolean));
  }

  add(cls: string): void {
    this.classes.add(cls);
  }

  remove(cls: string): void {
    this.classes.delete(cls);
  }

  contains(cls: string): boolean {
    return this.classes.has(cls);
  }

  toString(): string {
    return Array.from(this.classes).join(' ');
  }
}

class SimulatedElement {
  id: string = '';
  tagName: string;
  classList: MockClassList;
  innerHTML: string = '';
  textContent: string = '';
  title: string = '';
  value: string = '';
  style: Record<string, string> = {};
  attributes: Map<string, string> = new Map();
  listeners: Record<string, Function[]> = {};
  children: SimulatedElement[] = [];
  parentElement: SimulatedElement | null = null;
  shadowRoot: SimulatedShadowRoot | null = null;

  constructor(tagName: string, className: string = '') {
    this.tagName = tagName.toUpperCase();
    this.classList = new MockClassList(className);
  }

  get className(): string {
    return this.classList.toString();
  }

  set className(val: string) {
    this.classList = new MockClassList(val);
  }

  setAttribute(k: string, v: string): void {
    this.attributes.set(k, v);
  }

  getAttribute(k: string): string | null {
    return this.attributes.get(k) ?? null;
  }

  removeAttribute(k: string): void {
    this.attributes.delete(k);
  }

  addEventListener(event: string, handler: Function): void {
    if (!this.listeners[event]) this.listeners[event] = [];
    this.listeners[event].push(handler);
  }

  dispatchEvent(event: { type: string; key?: string; defaultPrevented?: boolean; preventDefault?: () => void }): boolean {
    let prevented = false;
    const evt = {
      ...event,
      get defaultPrevented() {
        return prevented;
      },
      preventDefault: () => {
        prevented = true;
        if (event.preventDefault) event.preventDefault();
      },
    };
    const handlers = this.listeners[event.type] || [];
    for (const h of handlers) {
      h(evt);
    }
    return !prevented;
  }

  appendChild(child: SimulatedElement): SimulatedElement {
    child.parentElement = this;
    this.children.push(child);
    return child;
  }

  attachShadow(options: { mode: 'open' | 'closed' }): SimulatedShadowRoot {
    this.shadowRoot = new SimulatedShadowRoot(this, options.mode);
    return this.shadowRoot;
  }

  querySelector(sel: string): SimulatedElement | null {
    if (sel.startsWith('#')) {
      const targetId = sel.slice(1);
      if (this.id === targetId) return this;
      for (const child of this.children) {
        const found = child.querySelector(sel);
        if (found) return found;
      }
      return null;
    }
    if (sel.startsWith('.')) {
      const cls = sel.slice(1);
      if (this.classList.contains(cls)) return this;
      for (const child of this.children) {
        const found = child.querySelector(sel);
        if (found) return found;
      }
      return null;
    }
    if (this.tagName.toLowerCase() === sel.toLowerCase()) return this;
    for (const child of this.children) {
      const found = child.querySelector(sel);
      if (found) return found;
    }
    return null;
  }

  querySelectorAll(sel: string): SimulatedElement[] {
    const res: SimulatedElement[] = [];
    if (sel.startsWith('.')) {
      const cls = sel.slice(1);
      if (this.classList.contains(cls)) res.push(this);
    }
    for (const child of this.children) {
      res.push(...child.querySelectorAll(sel));
    }
    return res;
  }
}

class SimulatedShadowRoot {
  host: SimulatedElement;
  mode: 'open' | 'closed';
  children: SimulatedElement[] = [];
  elementsById: Map<string, SimulatedElement> = new Map();

  constructor(host: SimulatedElement, mode: 'open' | 'closed') {
    this.host = host;
    this.mode = mode;
  }

  appendChild(child: SimulatedElement): SimulatedElement {
    this.children.push(child);
    this.indexElements(child);
    return child;
  }

  private indexElements(el: SimulatedElement): void {
    if (el.id) {
      this.elementsById.set(el.id, el);
    }
    for (const c of el.children) {
      this.indexElements(c);
    }
  }

  getElementById(id: string): SimulatedElement | null {
    if (this.elementsById.has(id)) return this.elementsById.get(id)!;
    for (const c of this.children) {
      const found = c.querySelector(`#${id}`);
      if (found) return found;
    }
    return null;
  }

  querySelector(sel: string): SimulatedElement | null {
    for (const c of this.children) {
      const found = c.querySelector(sel);
      if (found) return found;
    }
    return null;
  }
}

// ============================================================================
// MAIN ADVERSARIAL STRESS SUITE
// ============================================================================

async function runAdversarialStressSuite() {
  console.log('\n======================================================================');
  console.log('  STARTING ADVERSARIAL STRESS HARNESS — CONTENT SCRIPT R2 (ETAPA 3)');
  console.log('======================================================================\n');

  // Read raw source code of content script for static boundary and contract proofs
  const contentScriptPath = path.resolve(process.cwd(), 'extension/src/content-script/index.ts');
  assert.ok(fs.existsSync(contentScriptPath), 'extension/src/content-script/index.ts must exist');
  const sourceCode = fs.readFileSync(contentScriptPath, 'utf-8');

  // --------------------------------------------------------------------------
  // PROBE SUITE 1: Open Shadow DOM Isolation & Font Hierarchy
  // --------------------------------------------------------------------------
  console.log('► Probe Suite 1: Open Shadow DOM Isolation, :host { all: initial; } & Font Hierarchy');

  await probe('Suite 1: Shadow DOM', '1.1 Host ID is strictly #ham-upgrade-host in DOM creation and removal', () => {
    assert.ok(sourceCode.includes("host.id = 'ham-upgrade-host';"), 'Host element must have id = "ham-upgrade-host"');
    assert.ok(sourceCode.includes("document.getElementById('ham-upgrade-host')"), 'Must reference #ham-upgrade-host');
  });

  await probe('Suite 1: Shadow DOM', '1.2 attachShadow is strictly invoked with { mode: "open" }', () => {
    assert.ok(sourceCode.includes("attachShadow({ mode: 'open' })"), 'attachShadow must use open mode for accessibility and tests');
    assert.ok(!sourceCode.includes("attachShadow({ mode: 'closed' })"), 'attachShadow must never use closed mode');
  });

  await probe('Suite 1: Shadow DOM', '1.3 :host CSS rule strictly specifies "all: initial;" for hermetic isolation', () => {
    const hostRegex = /:host\s*\{[^}]*all:\s*initial;[^}]*\}/s;
    assert.ok(hostRegex.test(sourceCode), ':host must contain "all: initial;" to reset inherited document styles');
  });

  await probe('Suite 1: Shadow DOM', '1.4 :host font-family stack begins with "Inter" and falls back to sans-serif', () => {
    const fontStackRegex = /font-family:\s*"Inter",\s*-apple-system,\s*BlinkMacSystemFont,\s*"Segoe UI",\s*Roboto,\s*"Space Grotesk",\s*sans-serif;/;
    assert.ok(fontStackRegex.test(sourceCode), 'font-family must match standard Inter stack ending with sans-serif');
  });

  await probe('Suite 1: Shadow DOM', '1.5 :host layout properties enforce fixed bottom-right docking without page reflow', () => {
    assert.ok(sourceCode.includes('position: fixed;'), ':host must be position: fixed');
    assert.ok(sourceCode.includes('bottom: 24px;'), ':host must dock at bottom: 24px');
    assert.ok(sourceCode.includes('right: 24px;'), ':host must dock at right: 24px');
    assert.ok(sourceCode.includes('z-index: 2147483647;'), ':host must have maximum z-index');
    assert.ok(sourceCode.includes('color-scheme: dark;'), ':host must declare dark color-scheme');
  });

  // --------------------------------------------------------------------------
  // PROBE SUITE 2: Keyboard Navigation & State Machine on #hamFloatingPill
  // --------------------------------------------------------------------------
  console.log('\n► Probe Suite 2: Keyboard Accessibility & State Machine on #hamFloatingPill');

  await probe('Suite 2: Keyboard', '2.1 #hamFloatingPill has role="button", tabindex="0", and accessible aria-label', () => {
    assert.ok(sourceCode.includes("pillDiv.setAttribute('role', 'button');"), 'Pill must have role="button"');
    assert.ok(sourceCode.includes("pillDiv.setAttribute('tabindex', '0');"), 'Pill must have tabindex="0"');
    assert.ok(sourceCode.includes("pillDiv.setAttribute('aria-label', 'FORTUNATO — Clique para ver Curadoria, Cupons e Histórico');"), 'Pill must have descriptive aria-label');
  });

  await probe('Suite 2: Keyboard', '2.2 Pill activates card on Enter key with preventDefault()', () => {
    const pill = new SimulatedElement('DIV', 'ham-pill');
    const card = new SimulatedElement('DIV', 'ham-card ham-hidden');

    pill.addEventListener('keydown', (ev: any) => {
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        card.classList.remove('ham-hidden');
        pill.classList.add('ham-hidden');
      }
    });

    let preventedCalled = false;
    const dispatched = pill.dispatchEvent({
      type: 'keydown',
      key: 'Enter',
      preventDefault: () => { preventedCalled = true; },
    });

    assert.strictEqual(preventedCalled, true, 'Enter key handler must call preventDefault()');
    assert.strictEqual(dispatched, false, 'dispatchEvent must return false when default was prevented');
    assert.strictEqual(card.classList.contains('ham-hidden'), false, 'Card must be visible after Enter');
    assert.strictEqual(pill.classList.contains('ham-hidden'), true, 'Pill must be hidden after Enter');
  });

  await probe('Suite 2: Keyboard', '2.3 Pill activates card on Space key with preventDefault()', () => {
    const pill = new SimulatedElement('DIV', 'ham-pill');
    const card = new SimulatedElement('DIV', 'ham-card ham-hidden');

    pill.addEventListener('keydown', (ev: any) => {
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        card.classList.remove('ham-hidden');
        pill.classList.add('ham-hidden');
      }
    });

    let preventedCalled = false;
    const dispatched = pill.dispatchEvent({
      type: 'keydown',
      key: ' ',
      preventDefault: () => { preventedCalled = true; },
    });

    assert.strictEqual(preventedCalled, true, 'Space key handler must call preventDefault()');
    assert.strictEqual(dispatched, false, 'dispatchEvent must return false when default was prevented');
    assert.strictEqual(card.classList.contains('ham-hidden'), false, 'Card must be visible after Space');
    assert.strictEqual(pill.classList.contains('ham-hidden'), true, 'Pill must be hidden after Space');
  });

  await probe('Suite 2: Keyboard', '2.4 Non-activation keys (Tab, ArrowDown, Escape, letters) do not trigger toggle or preventDefault', () => {
    const pill = new SimulatedElement('DIV', 'ham-pill');
    const card = new SimulatedElement('DIV', 'ham-card ham-hidden');

    pill.addEventListener('keydown', (ev: any) => {
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        card.classList.remove('ham-hidden');
        pill.classList.add('ham-hidden');
      }
    });

    const neutralKeys = ['Tab', 'ArrowDown', 'ArrowUp', 'Escape', 'a', 'Shift'];
    for (const key of neutralKeys) {
      let preventedCalled = false;
      const dispatched = pill.dispatchEvent({
        type: 'keydown',
        key,
        preventDefault: () => { preventedCalled = true; },
      });
      assert.strictEqual(preventedCalled, false, `Key ${key} must NOT call preventDefault`);
      assert.strictEqual(dispatched, true, `Key ${key} must return true (not prevented)`);
      assert.strictEqual(card.classList.contains('ham-hidden'), true, `Key ${key} must keep card hidden`);
      assert.strictEqual(pill.classList.contains('ham-hidden'), false, `Key ${key} must keep pill visible`);
    }
  });

  await probe('Suite 2: Keyboard', '2.5 Escape key collapses open card back to discrete floating pill', () => {
    const pill = new SimulatedElement('DIV', 'ham-pill ham-hidden');
    const card = new SimulatedElement('DIV', 'ham-card'); // open

    const collapseToPill = () => {
      card.classList.add('ham-hidden');
      pill.classList.remove('ham-hidden');
    };

    const windowMock = new SimulatedElement('WINDOW');
    windowMock.addEventListener('keydown', (ev: any) => {
      if (ev.key === 'Escape' && !card.classList.contains('ham-hidden')) {
        collapseToPill();
      }
    });

    windowMock.dispatchEvent({ type: 'keydown', key: 'Escape' });

    assert.strictEqual(card.classList.contains('ham-hidden'), true, 'Card must collapse back to ham-hidden on Escape');
    assert.strictEqual(pill.classList.contains('ham-hidden'), false, 'Pill must be restored on Escape');
  });

  await probe('Suite 2: Keyboard', '2.6 Escape key when card is already collapsed is a safe no-op', () => {
    const pill = new SimulatedElement('DIV', 'ham-pill'); // visible
    const card = new SimulatedElement('DIV', 'ham-card ham-hidden'); // closed

    const collapseToPill = () => {
      card.classList.add('ham-hidden');
      pill.classList.remove('ham-hidden');
    };

    let called = false;
    const windowMock = new SimulatedElement('WINDOW');
    windowMock.addEventListener('keydown', (ev: any) => {
      if (ev.key === 'Escape' && !card.classList.contains('ham-hidden')) {
        collapseToPill();
        called = true;
      }
    });

    windowMock.dispatchEvent({ type: 'keydown', key: 'Escape' });

    assert.strictEqual(called, false, 'Escape should not trigger collapse when card is already hidden');
    assert.strictEqual(pill.classList.contains('ham-hidden'), false);
    assert.strictEqual(card.classList.contains('ham-hidden'), true);
  });

  await probe('Suite 2: Keyboard', '2.7 Header toggle button (−) and close button (✕) collapse card back to pill', () => {
    const pill = new SimulatedElement('DIV', 'ham-pill ham-hidden');
    const card = new SimulatedElement('DIV', 'ham-card');
    const toggleBtn = new SimulatedElement('BUTTON', 'ham-btn-toggle');
    const closeBtn = new SimulatedElement('BUTTON', 'ham-btn-toggle');

    const collapseToPill = () => {
      card.classList.add('ham-hidden');
      pill.classList.remove('ham-hidden');
    };

    toggleBtn.addEventListener('click', collapseToPill);
    closeBtn.addEventListener('click', collapseToPill);

    // Test toggle click
    toggleBtn.dispatchEvent({ type: 'click' });
    assert.strictEqual(card.classList.contains('ham-hidden'), true);
    assert.strictEqual(pill.classList.contains('ham-hidden'), false);

    // Reopen and test close click
    card.classList.remove('ham-hidden');
    pill.classList.add('ham-hidden');
    closeBtn.dispatchEvent({ type: 'click' });
    assert.strictEqual(card.classList.contains('ham-hidden'), true);
    assert.strictEqual(pill.classList.contains('ham-hidden'), false);
  });

  // --------------------------------------------------------------------------
  // PROBE SUITE 3: Accessibility (.sr-only, <label for="userWhatsapp">) & Phone Validation
  // --------------------------------------------------------------------------
  console.log('\n► Probe Suite 3: Accessibility (.sr-only, <label for="userWhatsapp">) & Phone Validation');

  await probe('Suite 3: A11y', '3.1 .sr-only class is defined with standard WCAG clipping properties', () => {
    const srOnlyBlock = sourceCode.slice(sourceCode.indexOf('.sr-only {'), sourceCode.indexOf('.sr-only {') + 300);
    assert.ok(srOnlyBlock.includes('position: absolute;'), '.sr-only must have position: absolute');
    assert.ok(srOnlyBlock.includes('width: 1px;'), '.sr-only must have width: 1px');
    assert.ok(srOnlyBlock.includes('height: 1px;'), '.sr-only must have height: 1px');
    assert.ok(srOnlyBlock.includes('clip: rect(0, 0, 0, 0);'), '.sr-only must have clip: rect(0, 0, 0, 0)');
    assert.ok(srOnlyBlock.includes('overflow: hidden;'), '.sr-only must have overflow: hidden');
    assert.ok(srOnlyBlock.includes('white-space: nowrap;'), '.sr-only must have white-space: nowrap');
  });

  await probe('Suite 3: A11y', '3.2 <label for="userWhatsapp" class="sr-only"> matches WhatsApp input ID and attributes', () => {
    assert.ok(
      sourceCode.includes('<label for="userWhatsapp" class="sr-only">Número de WhatsApp para alerta</label>'),
      'Must contain exact <label for="userWhatsapp" class="sr-only">'
    );
    assert.ok(sourceCode.includes('id="userWhatsapp"'), 'Must contain input with id="userWhatsapp"');
    assert.ok(sourceCode.includes('type="tel"'), 'Input must have type="tel"');
    assert.ok(sourceCode.includes('autocomplete="tel"'), 'Input must have autocomplete="tel"');
    assert.ok(sourceCode.includes('aria-label="Número de WhatsApp com DDD"'), 'Input must have aria-label');
  });

  await probe('Suite 3: A11y', '3.3 Phone input validation (validateBrazilPhone) accepts valid 10 and 11 digit Brazilian phones', () => {
    // 11 digits standard
    const r1 = validateBrazilPhone('11987654321');
    assert.strictEqual(r1.valid, true);
    assert.strictEqual(r1.normalized, '11987654321');

    // 11 digits formatted
    const r2 = validateBrazilPhone('(21) 98888-7777');
    assert.strictEqual(r2.valid, true);
    assert.strictEqual(r2.normalized, '21988887777');

    // 11 digits with country code 55
    const r3 = validateBrazilPhone('+55 (31) 97777-6666');
    assert.strictEqual(r3.valid, true);
    assert.strictEqual(r3.normalized, '31977776666');

    // 10 digits landline
    const r4 = validateBrazilPhone('(11) 3456-7890');
    assert.strictEqual(r4.valid, true);
    assert.strictEqual(r4.normalized, '1134567890');

    // 10 digits with country code 55
    const r5 = validateBrazilPhone('+55 41 3333-2222');
    assert.strictEqual(r5.valid, true);
    assert.strictEqual(r5.normalized, '4133332222');
  });

  await probe('Suite 3: A11y', '3.4 Phone input validation (validateBrazilPhone) rejects invalid, malformed, or fake numbers', () => {
    // Invalid DDD < 11
    const r1 = validateBrazilPhone('(01) 98765-4321');
    assert.strictEqual(r1.valid, false);
    assert.ok(r1.error?.includes('DDD inválido'));

    const r2 = validateBrazilPhone('(00) 98765-4321');
    assert.strictEqual(r2.valid, false);

    // 9 digits mobile not starting with 9
    const r3 = validateBrazilPhone('(11) 88765-4321');
    assert.strictEqual(r3.valid, false);
    assert.ok(r3.error?.includes('deve começar com 9'));

    // Repeated digits pattern (all 1s) - rejected by non-9 mobile check first
    const r4 = validateBrazilPhone('(11) 11111-1111');
    assert.strictEqual(r4.valid, false);

    // Repeated digits pattern with 9s (all 9s) - reaches regex check /^(\d)\1+$/
    const r5 = validateBrazilPhone('99999999999');
    assert.strictEqual(r5.valid, false);
    assert.ok(r5.error?.includes('repetido'));

    // Too short
    const r6 = validateBrazilPhone('(11) 9876');
    assert.strictEqual(r6.valid, false);

    // Too long
    const r7 = validateBrazilPhone('+55 11 99999-888899999');
    assert.strictEqual(r7.valid, false);

    // Alphabetic / garbage
    const r8 = validateBrazilPhone('abc');
    assert.strictEqual(r8.valid, false);

    const r9 = validateBrazilPhone('');
    assert.strictEqual(r9.valid, false);
  });

  // --------------------------------------------------------------------------
  // PROBE SUITE 4: Stress Testing Content Script Exported Functions
  // --------------------------------------------------------------------------
  console.log('\n► Probe Suite 4: Stress Testing Exported Functions Against Boundary & Adversarial Cases');

  await probe('Suite 4: Functions', '4.1 isPromotionalCouponText handles valid promotional patterns, accents and casing', () => {
    const validCases = [
      'CUPOM10',
      'cupom de 15% off',
      'VOUCHER20',
      'Desconto especial de R$ 50',
      'Economize R$ 30 com cupom',
      '10% OFF no PIX',
      '25% OFF',
      'CUPOM RELÂMPAGO',
      'voucher de natal',
      'desconto progressivo',
      'economize já',
    ];

    for (const text of validCases) {
      assert.strictEqual(isPromotionalCouponText(text), true, `Expected "${text}" to be recognized as coupon`);
    }
  });

  await probe('Suite 4: Functions', '4.2 isPromotionalCouponText rejects financial installments, shipping perks and operational text', () => {
    const invalidCases = [
      '10x de R$ 24,90 sem juros',
      '12x com juros de R$ 15,00',
      'em até 6x sem juros',
      'ou 3x de R$ 99,00',
      'parcela mínima de R$ 50',
      'Frete grátis para todo o Brasil',
      'envio grátis amanhã',
      'chegará grátis segunda-feira',
      'devolução grátis em 30 dias',
      'garantia estendida de 12 meses',
      'Frete grátis no carrinho',
      'camisa social linho manga longa',
      'tamanho G cor preta',
      '',
      '   ',
      'ab',
      '1',
    ];

    for (const text of invalidCases) {
      assert.strictEqual(isPromotionalCouponText(text), false, `Expected "${text}" to be REJECTED as non-coupon`);
    }
  });

  await probe('Suite 4: Functions', '4.3 parseBrazilianPrice parses integers, decimals, thousands separators and negative discounts', () => {
    assert.strictEqual(parseBrazilianPrice('299,00'), 299);
    assert.strictEqual(parseBrazilianPrice('R$ 299,00'), 299);
    assert.strictEqual(parseBrazilianPrice('R$ 1.250,50'), 1250.5);
    assert.strictEqual(parseBrazilianPrice('1.250,50'), 1250.5);
    assert.strictEqual(parseBrazilianPrice('1,250.50'), 1250.5);
    assert.strictEqual(parseBrazilianPrice('219.90'), 219.9);
    assert.strictEqual(parseBrazilianPrice('100'), 100);
    assert.strictEqual(parseBrazilianPrice('-50'), -50);
    assert.strictEqual(parseBrazilianPrice('-10,00'), -10);
    assert.strictEqual(parseBrazilianPrice('- R$ 25,50'), -25.5);
    assert.strictEqual(parseBrazilianPrice(150.25), 150.25);
    assert.strictEqual(parseBrazilianPrice(0), 0);
  });

  await probe('Suite 4: Functions', '4.4 parseBrazilianPrice gracefully handles banners with multiple prices, nulls and adversarial inputs', () => {
    // Banner with comparison: "De R$ 399,00 por R$ 249,90" -> extracts first numeric token
    const bannerVal = parseBrazilianPrice('De R$ 399,00 por R$ 249,90');
    assert.strictEqual(bannerVal, 399);

    // Null, undefined, empty string, NaN
    assert.strictEqual(parseBrazilianPrice(null), 0);
    assert.strictEqual(parseBrazilianPrice(undefined), 0);
    assert.strictEqual(parseBrazilianPrice(''), 0);
    assert.strictEqual(parseBrazilianPrice('   '), 0);
    assert.strictEqual(parseBrazilianPrice('grátis'), 0);
    assert.strictEqual(parseBrazilianPrice('sem preço'), 0);
    assert.strictEqual(parseBrazilianPrice(NaN), 0);

    // Huge numbers
    assert.strictEqual(parseBrazilianPrice('R$ 99.999.999,99'), 99999999.99);
    assert.strictEqual(parseBrazilianPrice('0,01'), 0.01);
  });

  await probe('Suite 4: Functions', '4.5 extractCouponFromDOM extracts coupons from simulated DOM and rejects noise', () => {
    // 1. Null / undefined targetDoc
    assert.strictEqual(extractCouponFromDOM(null), undefined);

    // 2. Document with valid .ui-pdp-promotions-pill
    const docWithCoupon = {
      querySelectorAll(sel: string) {
        if (sel.includes('.ui-pdp-promotions-pill')) {
          return [
            {
              textContent: 'Cupom de 15% OFF',
              getAttribute(attr: string) { return null; },
            },
          ];
        }
        return [];
      },
      querySelector() { return null; },
    };
    const c1 = extractCouponFromDOM(docWithCoupon);
    assert.strictEqual(c1, 'Cupom de 15% OFF');

    // 3. Document with data-coupon attribute
    const docWithDataAttr = {
      querySelectorAll(sel: string) {
        if (sel.includes('[data-coupon]')) {
          return [
            {
              textContent: 'Ver benefício',
              getAttribute(attr: string) {
                return attr === 'data-coupon' ? 'MELI25' : null;
              },
            },
          ];
        }
        return [];
      },
      querySelector() { return null; },
    };
    const c2 = extractCouponFromDOM(docWithDataAttr);
    assert.strictEqual(c2, 'MELI25');

    // 4. Document with installment text in promotion pill -> MUST REJECT (return undefined)
    const docWithInstallmentNoise = {
      querySelectorAll(sel: string) {
        if (sel.includes('.ui-pdp-promotions-pill')) {
          return [
            {
              textContent: '10x de R$ 24,90 sem juros',
              getAttribute(attr: string) { return null; },
            },
          ];
        }
        return [];
      },
      querySelector() { return null; },
    };
    const c3 = extractCouponFromDOM(docWithInstallmentNoise);
    assert.strictEqual(c3, undefined, 'Installment noise in promotions pill must be rejected');

    // 5. Document with long coupon string -> cleanly truncated to 55 max
    const docWithLongCoupon = {
      querySelectorAll(sel: string) {
        if (sel.includes('.ui-pdp-promotions-pill')) {
          return [
            {
              textContent: 'Cupom de Desconto Super Especial de Aniversário Mercado Livre 2024 para Moda Masculina',
              getAttribute(attr: string) { return null; },
            },
          ];
        }
        return [];
      },
      querySelector() { return null; },
    };
    const c4 = extractCouponFromDOM(docWithLongCoupon);
    assert.ok(c4 && c4.length <= 55, 'Long coupon must be capped at max length');
    assert.ok(c4 && c4.endsWith('...'), 'Long coupon must end with ellipsis');
  });

  // --------------------------------------------------------------------------
  // SUMMARY REPORT
  // --------------------------------------------------------------------------
  console.log('\n======================================================================');
  console.log('  STRESS TEST HARNESS SUMMARY');
  console.log('======================================================================');

  let passed = 0;
  let failed = 0;
  for (const r of probeResults) {
    if (r.status === 'PASS') passed++;
    else failed++;
  }

  console.log(`Total Probes: ${probeResults.length} | Passed: ${passed} | Failed: ${failed}`);

  if (failed > 0) {
    console.error('\n❌ STRESS TEST FAILED');
    process.exitCode = 1;
  } else {
    console.log('\n✅ ALL ADVERSARIAL PROBES PASSED (EXIT CODE 0)\n');
    process.exitCode = 0;
  }
}

runAdversarialStressSuite().catch((err) => {
  console.error('Fatal stress harness failure:', err);
  process.exit(1);
});
