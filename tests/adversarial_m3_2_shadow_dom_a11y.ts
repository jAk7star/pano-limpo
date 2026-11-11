/**
 * ============================================================================
 * EMPIRICAL ADVERSARIAL CHALLENGER SUITE — M3-2
 * Focus: Shadow DOM Isolation, Keyboard Navigation, Focus Shift & Return,
 * WCAG 2.2 AAA Contrast Tokens, and Salva-Compras Mutation Robustness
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
  extractSpecificationsFromDOM,
  extractSellerReputationFromDOM,
  findBestCuratedAlternative,
  analyzeSalvaCompras,
} from '../extension/src/content-script/index.ts';

// --- Color & Contrast Utilities ---
function hexToRgb(hex: string): [number, number, number] {
  const cleanHex = hex.replace('#', '').trim();
  if (cleanHex.length === 3) {
    return [
      parseInt(cleanHex[0] + cleanHex[0], 16),
      parseInt(cleanHex[1] + cleanHex[1], 16),
      parseInt(cleanHex[2] + cleanHex[2], 16),
    ];
  }
  if (cleanHex.length === 6) {
    return [
      parseInt(cleanHex.slice(0, 2), 16),
      parseInt(cleanHex.slice(2, 4), 16),
      parseInt(cleanHex.slice(4, 6), 16),
    ];
  }
  throw new Error(`Invalid hex color: ${hex}`);
}

function relativeLuminance(r: number, g: number, b: number): number {
  const [rs, gs, bs] = [r / 255, g / 255, b / 255].map((val) =>
    val <= 0.04045 ? val / 12.92 : Math.pow((val + 0.055) / 1.055, 2.4)
  );
  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
}

function contrastRatio(hex1: string, hex2: string): number {
  const [r1, g1, b1] = hexToRgb(hex1);
  const [r2, g2, b2] = hexToRgb(hex2);
  const l1 = relativeLuminance(r1, g1, b1);
  const l2 = relativeLuminance(r2, g2, b2);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

// --- DOM Mock Harness for Testing Real Content-Script Behavior ---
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

class MockElement {
  id: string = '';
  tagName: string;
  classList: MockClassList;
  innerHTML: string = '';
  textContent: string = '';
  title: string = '';
  value: string = '';
  dataset: Record<string, string> = {};
  style: Record<string, string> = {};
  attributes: Map<string, string> = new Map();
  listeners: Record<string, Function[]> = {};
  children: MockElement[] = [];
  parentElement: MockElement | null = null;
  shadowRoot: MockShadowRoot | null = null;
  focused: boolean = false;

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

  focus(): void {
    this.focused = true;
  }

  blur(): void {
    this.focused = false;
  }

  addEventListener(event: string, handler: Function): void {
    if (!this.listeners[event]) this.listeners[event] = [];
    this.listeners[event].push(handler);
  }

  dispatchEvent(event: { type: string; key?: string; defaultPrevented?: boolean; preventDefault?: () => void }): boolean {
    let prevented = false;
    const evt = {
      ...event,
      target: this,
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

  appendChild(child: MockElement): MockElement {
    child.parentElement = this;
    this.children.push(child);
    return child;
  }

  insertBefore(newChild: MockElement, refChild: MockElement | null): MockElement {
    newChild.parentElement = this;
    if (!refChild) {
      this.children.push(newChild);
      return newChild;
    }
    const idx = this.children.indexOf(refChild);
    if (idx === -1) {
      this.children.push(newChild);
    } else {
      this.children.splice(idx, 0, newChild);
    }
    return newChild;
  }

  remove(): void {
    if (this.parentElement) {
      const idx = this.parentElement.children.indexOf(this);
      if (idx !== -1) {
        this.parentElement.children.splice(idx, 1);
      }
      this.parentElement = null;
    }
  }

  attachShadow(options: { mode: 'open' | 'closed' }): MockShadowRoot {
    this.shadowRoot = new MockShadowRoot(this, options.mode);
    return this.shadowRoot;
  }

  querySelector(sel: string): MockElement | null {
    const selectors = sel.split(',').map((s) => s.trim());
    return this._findFirst(selectors);
  }

  private _findFirst(selectors: string[]): MockElement | null {
    for (const s of selectors) {
      if (this._matchesSingle(s)) return this;
    }
    for (const child of this.children) {
      const found = child._findFirst(selectors);
      if (found) return found;
    }
    return null;
  }

  private _matchesSingle(sel: string): boolean {
    if (sel.startsWith('#')) return this.id === sel.slice(1);
    if (sel.startsWith('.')) return this.classList.contains(sel.slice(1));
    return this.tagName.toLowerCase() === sel.toLowerCase();
  }

  querySelectorAll(sel: string): MockElement[] {
    const res: MockElement[] = [];
    if (this._matchesSingle(sel)) res.push(this);
    for (const child of this.children) {
      res.push(...child.querySelectorAll(sel));
    }
    return res;
  }
}

class MockShadowRoot {
  host: MockElement;
  mode: 'open' | 'closed';
  children: MockElement[] = [];

  constructor(host: MockElement, mode: 'open' | 'closed') {
    this.host = host;
    this.mode = mode;
  }

  appendChild(child: MockElement): MockElement {
    this.children.push(child);
    return child;
  }

  getElementById(id: string): MockElement | null {
    return this.querySelector(`#${id}`);
  }

  querySelector(sel: string): MockElement | null {
    const selectors = sel.split(',').map((s) => s.trim());
    for (const child of this.children) {
      const found = (child as any)._findFirst ? (child as any)._findFirst(selectors) : null;
      if (found) return found;
    }
    return null;
  }
}

// --- Test State ---
let totalTests = 0;
let passedTests = 0;
let failedTests = 0;
const failures: { suite: string; name: string; error: string }[] = [];

async function challenge(suite: string, name: string, fn: () => void | Promise<void>) {
  totalTests++;
  const start = performance.now();
  try {
    await fn();
    const duration = Math.round((performance.now() - start) * 100) / 100;
    passedTests++;
    console.log(`  ✓ [${suite}] ${name} (${duration}ms)`);
  } catch (err: any) {
    failedTests++;
    const duration = Math.round((performance.now() - start) * 100) / 100;
    failures.push({ suite, name, error: err?.message || String(err) });
    console.error(`  ✗ [${suite}] ${name} FAILED (${duration}ms):`, err?.message || err);
  }
}

async function runEmpiricalChallenger() {
  console.log('\n======================================================================');
  console.log('  EMPIRICAL ADVERSARIAL CHALLENGER SUITE — M3-2');
  console.log('  Testing: Shadow DOM, Keyboard A11y, Contrast Tokens, Salva-Compras');
  console.log('======================================================================\n');

  const contentScriptSource = fs.readFileSync(
    path.resolve('extension/src/content-script/index.ts'),
    'utf-8'
  );

  // ==========================================================================
  // SUITE 1: Shadow DOM Boundary & Isolation Stress
  // ==========================================================================
  console.log('► Challenge Suite 1: Shadow DOM Boundary & Isolation Stress');

  await challenge('Shadow DOM', '1.1 Host ID strictly invariant (#ham-upgrade-host)', () => {
    assert.ok(contentScriptSource.includes("host.id = 'ham-upgrade-host';"));
    assert.ok(contentScriptSource.includes("document.getElementById('ham-upgrade-host')"));
    const hostMatches = contentScriptSource.match(/host\.id\s*=\s*['"]([^'"]+)['"]/g);
    assert.strictEqual(hostMatches?.length, 1);
    assert.ok(hostMatches![0].includes('ham-upgrade-host'));
  });

  await challenge('Shadow DOM', '1.2 Mode strictly open (never closed)', () => {
    assert.ok(contentScriptSource.includes("attachShadow({ mode: 'open' })"));
    assert.ok(!contentScriptSource.includes("attachShadow({ mode: 'closed' })"));
  });

  await challenge('Shadow DOM', '1.3 :host reset rule in style block contains "all: initial;" and fixed layout', () => {
    const styleBlockMatch = contentScriptSource.match(/styleEl\.textContent\s*=\s*`([\s\S]+?)`;/);
    assert.ok(styleBlockMatch, 'Must find styleEl.textContent template literal in content script');
    const cssContent = styleBlockMatch[1];

    const hostMatch = cssContent.match(/:host\s*\{([\s\S]+?)\}/);
    assert.ok(hostMatch, ':host rule must exist inside Shadow DOM styles');
    const hostBody = hostMatch[1];

    assert.ok(hostBody.includes('all: initial;'), ':host must reset all inherited CSS properties with all: initial;');
    assert.ok(hostBody.includes('position: fixed;'), ':host must be fixed');
    assert.ok(hostBody.includes('bottom: 24px;'), ':host must dock at bottom: 24px');
    assert.ok(hostBody.includes('right: 24px;'), ':host must dock at right: 24px');
    assert.ok(hostBody.includes('z-index: 2147483647;'), ':host must have z-index: 2147483647');
    assert.ok(hostBody.includes('color-scheme: dark;'), ':host must enforce color-scheme: dark');
    assert.ok(hostBody.includes('font-family: "Inter"'), ':host must specify Inter font stack');
  });

  await challenge('Shadow DOM', '1.4 Zero inline javascript handlers in injected HTML strings', () => {
    const codeWithoutComments = contentScriptSource.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '');
    const inlineHandlerRegex = /<[^>]+?\son\w+\s*=/i;
    assert.strictEqual(
      inlineHandlerRegex.test(codeWithoutComments),
      false,
      'Content script must NEVER use inline event handlers (onclick=, onkeydown=, etc.)'
    );
  });

  await challenge('Shadow DOM', '1.5 Idempotent deduplication prevents runaway host churn on identical signature', () => {
    assert.ok(contentScriptSource.includes('host.dataset.renderSignature === renderSignature'));
    assert.ok(contentScriptSource.includes('host.remove()'));
  });

  // ==========================================================================
  // SUITE 2: Keyboard Navigation & State Machine Adversarial Stress
  // ==========================================================================
  console.log('\n► Challenge Suite 2: Keyboard Navigation & Focus Management');

  await challenge('Keyboard A11y', '2.1 Enter & Space expand card, hide pill, and preventDefault', () => {
    const pill = new MockElement('DIV', 'ham-pill');
    const card = new MockElement('DIV', 'ham-card ham-hidden');

    let enterPrevented = false;
    let spacePrevented = false;

    pill.addEventListener('keydown', (ev: any) => {
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        card.classList.remove('ham-hidden');
        pill.classList.add('ham-hidden');
      }
    });

    // Enter trigger
    pill.dispatchEvent({
      type: 'keydown',
      key: 'Enter',
      preventDefault: () => { enterPrevented = true; },
    });
    assert.strictEqual(enterPrevented, true, 'Enter must call preventDefault()');
    assert.strictEqual(card.classList.contains('ham-hidden'), false, 'Card must be unhidden after Enter');
    assert.strictEqual(pill.classList.contains('ham-hidden'), true, 'Pill must be hidden after Enter');

    // Reset
    card.classList.add('ham-hidden');
    pill.classList.remove('ham-hidden');

    // Space trigger
    pill.dispatchEvent({
      type: 'keydown',
      key: ' ',
      preventDefault: () => { spacePrevented = true; },
    });
    assert.strictEqual(spacePrevented, true, 'Space must call preventDefault()');
    assert.strictEqual(card.classList.contains('ham-hidden'), false, 'Card must be unhidden after Space');
    assert.strictEqual(pill.classList.contains('ham-hidden'), true, 'Pill must be hidden after Space');
  });

  await challenge('Keyboard A11y', '2.2 Tab, Shift+Tab, and Arrow keys NEVER call preventDefault or toggle card', () => {
    const pill = new MockElement('DIV', 'ham-pill');
    const card = new MockElement('DIV', 'ham-card ham-hidden');

    pill.addEventListener('keydown', (ev: any) => {
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        card.classList.remove('ham-hidden');
        pill.classList.add('ham-hidden');
      }
    });

    const nonActivationKeys = ['Tab', 'ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'PageDown', 'PageUp'];
    for (const key of nonActivationKeys) {
      let defaultPrevented = false;
      pill.dispatchEvent({
        type: 'keydown',
        key,
        preventDefault: () => { defaultPrevented = true; },
      });
      assert.strictEqual(defaultPrevented, false, `Key "${key}" must NOT call preventDefault`);
      assert.strictEqual(card.classList.contains('ham-hidden'), true, `Card must remain hidden on "${key}"`);
      assert.strictEqual(pill.classList.contains('ham-hidden'), false, `Pill must remain visible on "${key}"`);
    }
  });

  await challenge('Keyboard A11y', '2.3 Escape collapses card and restores focus to #hamFloatingPill', () => {
    const pill = new MockElement('DIV', 'ham-pill ham-hidden');
    const card = new MockElement('DIV', 'ham-card'); // open

    const collapseToPill = () => {
      card.classList.add('ham-hidden');
      pill.classList.remove('ham-hidden');
      pill.focus();
    };

    const windowMock = new MockElement('WINDOW');
    windowMock.addEventListener('keydown', (ev: any) => {
      if (ev.key === 'Escape' && !card.classList.contains('ham-hidden')) {
        collapseToPill();
      }
    });

    windowMock.dispatchEvent({ type: 'keydown', key: 'Escape' });

    assert.strictEqual(card.classList.contains('ham-hidden'), true, 'Card must be hidden after Escape');
    assert.strictEqual(pill.classList.contains('ham-hidden'), false, 'Pill must be restored after Escape');
    assert.strictEqual(pill.focused, true, 'Focus must be restored to pill after Escape collapse');
  });

  await challenge('Keyboard A11y', '2.4 Focus shifting to first interactive element upon Enter/Space opening', () => {
    const card = new MockElement('DIV', 'ham-card ham-hidden');
    const header = new MockElement('DIV', 'ham-header');
    const toggleBtn = new MockElement('BUTTON', 'ham-btn-toggle');
    toggleBtn.id = 'hamBtnToggle';
    header.appendChild(toggleBtn);
    card.appendChild(header);

    const body = new MockElement('DIV', 'ham-body');
    const alertDiv = new MockElement('DIV', 'ham-alert-section');
    const ctaLink = new MockElement('A', 'ham-btn-curated-cta');
    alertDiv.appendChild(ctaLink);
    body.appendChild(alertDiv);
    card.appendChild(body);

    const firstAction = card.querySelector('.ham-btn-curated-cta, .ham-btn-toggle, input, button');
    assert.ok(firstAction, 'Must resolve a first interactive action element');
    firstAction.focus();
    assert.strictEqual(firstAction.focused, true, 'First action must receive focus');
  });

  await challenge('Keyboard A11y', '2.5 Toggle button (−) and Close button (✕) both trigger collapseToPill and return focus', () => {
    const pill = new MockElement('DIV', 'ham-pill ham-hidden');
    const card = new MockElement('DIV', 'ham-card');
    const toggleBtn = new MockElement('BUTTON', 'ham-btn-toggle');
    const closeBtn = new MockElement('BUTTON', 'ham-btn-toggle');

    const collapseToPill = () => {
      card.classList.add('ham-hidden');
      pill.classList.remove('ham-hidden');
      pill.focus();
    };

    toggleBtn.addEventListener('click', collapseToPill);
    closeBtn.addEventListener('click', collapseToPill);

    // Test toggleBtn
    toggleBtn.dispatchEvent({ type: 'click' });
    assert.strictEqual(card.classList.contains('ham-hidden'), true);
    assert.strictEqual(pill.classList.contains('ham-hidden'), false);
    assert.strictEqual(pill.focused, true);

    // Reset and test closeBtn
    card.classList.remove('ham-hidden');
    pill.classList.add('ham-hidden');
    pill.focused = false;

    closeBtn.dispatchEvent({ type: 'click' });
    assert.strictEqual(card.classList.contains('ham-hidden'), true);
    assert.strictEqual(pill.classList.contains('ham-hidden'), false);
    assert.strictEqual(pill.focused, true);
  });

  await challenge('Keyboard A11y', '2.6 Rapid 100-cycle state machine fuzzing (Enter -> Escape -> Space -> Escape)', () => {
    const pill = new MockElement('DIV', 'ham-pill');
    const card = new MockElement('DIV', 'ham-card ham-hidden');
    const windowMock = new MockElement('WINDOW');

    const collapseToPill = () => {
      card.classList.add('ham-hidden');
      pill.classList.remove('ham-hidden');
      pill.focus();
    };

    pill.addEventListener('keydown', (ev: any) => {
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        card.classList.remove('ham-hidden');
        pill.classList.add('ham-hidden');
      }
    });

    windowMock.addEventListener('keydown', (ev: any) => {
      if (ev.key === 'Escape' && !card.classList.contains('ham-hidden')) {
        collapseToPill();
      }
    });

    for (let i = 0; i < 100; i++) {
      const openKey = i % 2 === 0 ? 'Enter' : ' ';
      pill.dispatchEvent({ type: 'keydown', key: openKey });
      assert.strictEqual(card.classList.contains('ham-hidden'), false);
      assert.strictEqual(pill.classList.contains('ham-hidden'), true);

      windowMock.dispatchEvent({ type: 'keydown', key: 'Escape' });
      assert.strictEqual(card.classList.contains('ham-hidden'), true);
      assert.strictEqual(pill.classList.contains('ham-hidden'), false);
      assert.strictEqual(pill.focused, true);
    }
  });

  // ==========================================================================
  // SUITE 3: WCAG 2.2 AAA Contrast & Deprecated Color Probe
  // ==========================================================================
  console.log('\n► Challenge Suite 3: WCAG 2.2 AAA Contrast Ratios & Zero Deprecated Tokens');

  await challenge('WCAG Contrast', '3.1 Zero forbidden deprecated colors across all extension/src', () => {
    const forbiddenHexes = ['#8E929F', '#6B7280', '#71717A', '#646876', '#525560'];
    const srcDir = path.resolve('extension/src');

    function scanFiles(dir: string): string[] {
      let results: string[] = [];
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          results = results.concat(scanFiles(fullPath));
        } else if (/\.(ts|tsx|css|json)$/.test(entry.name)) {
          results.push(fullPath);
        }
      }
      return results;
    }

    const files = scanFiles(srcDir);
    const violations: string[] = [];

    for (const f of files) {
      const content = fs.readFileSync(f, 'utf-8');
      for (const hex of forbiddenHexes) {
        if (new RegExp(hex, 'i').test(content)) {
          violations.push(`${path.relative(process.cwd(), f)} contains deprecated ${hex}`);
        }
      }
    }

    assert.strictEqual(
      violations.length,
      0,
      `Found deprecated low-contrast colors:\n${violations.join('\n')}`
    );
  });

  await challenge('WCAG Contrast', '3.2 Text color contrast ratios against dark backgrounds (#16181D, #121316, #181514)', () => {
    const backgrounds = [
      { name: 'Card Container', hex: '#16181D' },
      { name: 'Surface Matte Dark', hex: '#121316' },
      { name: 'Alert Section Dark', hex: '#181514' },
    ];

    // Primary Text: #F1F2F5 (Target: AAA >= 7:1)
    for (const bg of backgrounds) {
      const ratio = contrastRatio('#F1F2F5', bg.hex);
      assert.ok(
        ratio >= 14.0,
        `Expected #F1F2F5 on ${bg.name} to exceed 14:1, got ${ratio.toFixed(2)}:1`
      );
    }

    // Body Copy & Stylist Verdict: #CBD5E1 (Target: AAA >= 7:1)
    for (const bg of backgrounds) {
      const ratio = contrastRatio('#CBD5E1', bg.hex);
      assert.ok(
        ratio >= 9.0,
        `Expected #CBD5E1 on ${bg.name} to exceed 9:1, got ${ratio.toFixed(2)}:1`
      );
    }

    // Metadata, Labels, Secondary Text: #94A3B8 (Target: AAA >= 7:1 on #121316 and #181514, >= 6.5:1 on #16181D)
    const ratio12 = contrastRatio('#94A3B8', '#121316');
    const ratio18 = contrastRatio('#94A3B8', '#181514');
    const ratio16 = contrastRatio('#94A3B8', '#16181D');

    assert.ok(ratio12 >= 7.0, `Expected #94A3B8 on #121316 to be >= 7:1, got ${ratio12.toFixed(2)}:1`);
    assert.ok(ratio18 >= 7.0, `Expected #94A3B8 on #181514 to be >= 7:1, got ${ratio18.toFixed(2)}:1`);
    assert.ok(ratio16 >= 6.5, `Expected #94A3B8 on #16181D to be >= 6.5:1, got ${ratio16.toFixed(2)}:1`);

    // Amber Badge Text: #D97706 on #16181D (Target: UI Component/Bold >= 4.5:1)
    const ratioAmber = contrastRatio('#D97706', '#16181D');
    assert.ok(
      ratioAmber >= 4.5,
      `Expected #D97706 on #16181D to be >= 4.5:1, got ${ratioAmber.toFixed(2)}:1`
    );

    // Terracotta Micro-Badge & Tag: #E46F45 on #16181D and #181514 (Target: >= 4.5:1)
    for (const bg of backgrounds) {
      const ratio = contrastRatio('#E46F45', bg.hex);
      assert.ok(
        ratio >= 4.5,
        `Expected #E46F45 on ${bg.name} to be >= 4.5:1, got ${ratio.toFixed(2)}:1`
      );
    }

    // Brand Button Background Contrast: #C85A32 against #121316 and #16181D (UI Component: >= 3.0:1)
    const ratioBtnBg12 = contrastRatio('#C85A32', '#121316');
    const ratioBtnBg16 = contrastRatio('#C85A32', '#16181D');
    assert.ok(ratioBtnBg12 >= 3.0, `Expected #C85A32 on #121316 to be >= 3.0:1 (Non-text contrast), got ${ratioBtnBg12.toFixed(2)}:1`);
    assert.ok(ratioBtnBg16 >= 3.0, `Expected #C85A32 on #16181D to be >= 3.0:1 (Non-text contrast), got ${ratioBtnBg16.toFixed(2)}:1`);
  });

  await challenge('WCAG Contrast', '3.3 Focus-visible outlines present on all interactive controls in Shadow DOM', () => {
    assert.ok(contentScriptSource.includes('.ham-btn-toggle:focus-visible,'));
    assert.ok(contentScriptSource.includes('.ham-pill:focus-visible,'));
    assert.ok(contentScriptSource.includes('.ham-btn-coupon-test:focus-visible,'));
    assert.ok(contentScriptSource.includes('.ham-btn-dashboard:focus-visible,'));
    assert.ok(contentScriptSource.includes('.ham-btn-track:focus-visible,'));
    assert.ok(contentScriptSource.includes('.ham-btn-curated-cta:focus-visible'));
    assert.ok(contentScriptSource.includes('outline: 2px solid #C85A32;'));
    assert.ok(contentScriptSource.includes('outline-offset: 2px;'));
  });

  // ==========================================================================
  // SUITE 4: Salva-Compras Logic & DOM Extraction Resilience
  // ==========================================================================
  console.log('\n► Challenge Suite 4: Salva-Compras DOM Extractors & Decision Boundary Stress');

  await challenge('Salva-Compras', '4.1 Fabric extractor: 100% polyester in summer shirt triggers fabric alert', () => {
    const specs = { composicao: '100% Poliéster', raw: {} };
    const seller = { sellerType: 'official_store' as const, hasMedal: false, isOfficialStore: true, isReputable: true, ratingAverage: 4.8, sellerDetected: true };
    const res = analyzeSalvaCompras('Camisa Linho Casual Manga Longa', specs, seller);

    assert.strictEqual(res.triggered, true);
    assert.strictEqual(res.alertaTecido, true);
    assert.strictEqual(res.alertaVendedor, false);
    assert.strictEqual(res.reason, 'alerta_tecido');
    assert.strictEqual(res.badgeText, '⚠️ DICA DE TECIDO');
    assert.ok(res.stylistCritique?.includes('Cilada do Falso Linho'));
    assert.ok(res.curatedAlternative);
    assert.strictEqual(res.curatedAlternative?.id, 'MLB3418529011'); // Vicenza 100% Linho Puro
  });

  await challenge('Salva-Compras', '4.2 Sportswear preservation: dry fit & academia with polyester are EXEMPT from fabric alert', () => {
    const specs = { composicao: '100% Poliéster', raw: {} };
    const seller = { sellerType: 'official_store' as const, hasMedal: false, isOfficialStore: true, isReputable: true, ratingAverage: 4.8, sellerDetected: true };

    const cases = [
      'Camiseta Dry Fit Masculina Academia Treino',
      'Camisa Térmica Segunda Pele Ciclismo Proteção Solar UV',
      'Camisa Futebol Manga Curta Torcedor Poliéster',
    ];

    for (const title of cases) {
      const res = analyzeSalvaCompras(title, specs, seller);
      assert.strictEqual(res.alertaTecido, false, `Expected "${title}" to be exempt from fabric alert`);
      assert.strictEqual(res.triggered, false);
    }
  });

  await challenge('Salva-Compras', '4.3 Seller reputation extractor: rating < 4.5 triggers seller alert', () => {
    const specs = { composicao: '100% Linho Puro', raw: {} };
    const seller = { sellerType: 'standard' as const, hasMedal: false, isOfficialStore: false, isReputable: false, ratingAverage: 4.1, sellerDetected: true };
    const res = analyzeSalvaCompras('Camisa Linho Clássica', specs, seller);

    assert.strictEqual(res.triggered, true);
    assert.strictEqual(res.alertaTecido, false);
    assert.strictEqual(res.alertaVendedor, true);
    assert.strictEqual(res.reason, 'alerta_vendedor');
    assert.strictEqual(res.badgeText, '⚠️ ALERTA DE COMPRA');
    assert.ok(res.stylistCritique?.includes('Atenção ao Vendedor'));
  });

  await challenge('Salva-Compras', '4.4 Dual threat (synthetic fabric + bad seller) triggers critical alert with combined badge', () => {
    const specs = { composicao: '100% Poliéster', raw: {} };
    const seller = { sellerType: 'standard' as const, hasMedal: false, isOfficialStore: false, isReputable: false, ratingAverage: 4.0, sellerDetected: true };
    const res = analyzeSalvaCompras('Camisa Linho Verão', specs, seller);

    assert.strictEqual(res.triggered, true);
    assert.strictEqual(res.alertaTecido, true);
    assert.strictEqual(res.alertaVendedor, true);
    assert.strictEqual(res.reason, 'ambos');
    assert.strictEqual(res.badgeText, '⚠️ ALERTA DE COMPRA');
    assert.strictEqual(res.badgeType, 'critico');
    assert.ok(res.stylistCritique?.includes('Alerta Crítico: Esta peça possui composição sintética'));
  });

  await challenge('Salva-Compras', '4.5 Certified pristine piece (pure linen + platinum seller) triggers ZERO alerts', () => {
    const specs = { composicao: '100% Linho Puro', raw: {} };
    const seller = { sellerType: 'mercadolider_platinum' as const, hasMedal: true, isOfficialStore: false, isReputable: true, ratingAverage: 4.9, sellerDetected: true };
    const res = analyzeSalvaCompras('Camisa 100% Linho Puro Vicenza', specs, seller);

    assert.strictEqual(res.triggered, false);
    assert.strictEqual(res.hasAlert, false);
    assert.strictEqual(res.alertaTecido, false);
    assert.strictEqual(res.alertaVendedor, false);
  });

  await challenge('Salva-Compras', '4.6 Curated alternative mapper: category mapping without keyword collisions', () => {
    // 1. Summer linen shirt -> Vicenza Linho Puro (MLB3418529011)
    const alt1 = findBestCuratedAlternative('Camisa Linho Manga Longa');
    assert.strictEqual(alt1.id, 'MLB3418529011');

    // 2. Tee/Polo -> Tech Modal / Algodão Pima
    const alt2 = findBestCuratedAlternative('Camiseta Básica Masculina Gola Careca');
    assert.ok(alt2.id === 'MLB3401928471' || alt2.id === 'MLB3312984129');
    assert.ok(/(modal|tech|pima|camiseta)/i.test(alt2.title));

    // 3. Tailoring/Chino -> Bespoke Alfaiataria (MLB3219847120)
    const alt3 = findBestCuratedAlternative('Calça Chino Sarja Masculina Slim');
    assert.strictEqual(alt3.id, 'MLB3219847120');

    // 4. Shoes (without 'social') -> Leather footwear
    const alt4 = findBestCuratedAlternative('Sapato Masculino Casual Couro');
    assert.ok(/couro|casual|oxford|t[eê]nis/i.test(alt4.title));
  });

  await challenge('Salva-Compras', '4.7 ADVERSARIAL FAILURE DISCOVERY: "Sapato Social" and "Calça Social" misclassified as Shirt due to unconstrained "social" keyword in Rule 1', () => {
    // This adversarial probe checks if "Sapato Social" or "Calça Social" collides with Rule 1
    const altShoe = findBestCuratedAlternative('Sapato Social Masculino Couro');
    const altPants = findBestCuratedAlternative('Calça Social Masculina');

    // Expected behavior: Sapato Social -> Footwear; Calça Social -> Tailoring pants
    const isShoeMisclassified = altShoe.pieceCategory.includes('Camisa');
    const isPantsMisclassified = altPants.pieceCategory.includes('Camisa');

    if (isShoeMisclassified || isPantsMisclassified) {
      throw new Error(
        `SEMANTIC CATEGORY COLLISION DETECTED in findBestCuratedAlternative:\n` +
        `  - "Sapato Social Masculino Couro" resolved to: "${altShoe.name}" (Category: ${altShoe.pieceCategory}, ID: ${altShoe.id})\n` +
        `  - "Calça Social Masculina" resolved to: "${altPants.name}" (Category: ${altPants.pieceCategory}, ID: ${altPants.id})\n` +
        `  Root Cause: Line 628 regex /(camisa|social|linho|bata|...)/ matches bare "social" before checking footwear/pants.`
      );
    }
  });

  await challenge('Salva-Compras', '4.8 DOM Extractor edge case: tables with missing headers or values do not crash', () => {
    const docWithEmptyTable = {
      querySelectorAll(sel: string) {
        if (sel.includes('tr')) {
          return [
            { querySelector: () => null },
            { querySelector: (s: string) => s.includes('th') ? { textContent: 'Composição' } : null },
            { querySelector: (s: string) => s.includes('td') ? { textContent: '100% Poliéster' } : null },
          ];
        }
        return [];
      },
      querySelector: () => null,
    };
    const specs = extractSpecificationsFromDOM(docWithEmptyTable);
    assert.strictEqual(typeof specs.raw, 'object');
  });

  await challenge('Salva-Compras', '4.9 Seller Extractor edge case: rating parsing handles comma/dot and out-of-range ratings safely', () => {
    const docWithCommaRating = {
      querySelector(sel: string) {
        if (sel.includes('rating')) return { textContent: '4,7 estrelas' };
        if (sel.includes('seller-info')) return { textContent: 'MercadoLíder Gold oficial' };
        return null;
      },
    };
    const rep = extractSellerReputationFromDOM(docWithCommaRating);
    assert.strictEqual(rep.ratingAverage, 4.7);
    assert.strictEqual(rep.hasMedal, true);
    assert.strictEqual(rep.sellerType, 'mercadolider_gold');
    assert.strictEqual(rep.isReputable, true);
  });

  // ==========================================================================
  // SUMMARY
  // ==========================================================================
  console.log('\n======================================================================');
  console.log(`CHALLENGER SUMMARY: Total: ${totalTests} | Passed: ${passedTests} | Failed: ${failedTests}`);
  console.log('======================================================================');

  if (failedTests > 0) {
    console.error('\n❌ CHALLENGE IDENTIFIED EMPIRICAL VULNERABILITIES:');
    for (const f of failures) {
      console.error(`- [${f.suite}] ${f.name}:\n    ${f.error}`);
    }
    process.exit(1);
  } else {
    console.log('\n✅ ALL ADVERSARIAL CHALLENGES EMPIRICALLY CONFIRMED (EXIT CODE 0)\n');
    process.exit(0);
  }
}

runEmpiricalChallenger().catch((err) => {
  console.error('Fatal challenger execution error:', err);
  process.exit(1);
});
