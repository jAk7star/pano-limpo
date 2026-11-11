/**
 * ============================================================================
 * E2E TEST HARNESS — ELITE-BOT / HOMEM ACIMA DA MÉDIA
 * ============================================================================
 * Portable test runner, assertion library, mock utilities, and ecosystem
 * simulation for 4-tier E2E testing with exit code 0/1 semantics.
 */

import * as assert from 'node:assert/strict';

// --- ANSI Colors & Formatting ---
const isTTY = process.stdout.isTTY ?? true;
export const colors = {
  reset: isTTY ? '\x1b[0m' : '',
  bold: isTTY ? '\x1b[1m' : '',
  dim: isTTY ? '\x1b[2m' : '',
  red: isTTY ? '\x1b[31m' : '',
  green: isTTY ? '\x1b[32m' : '',
  yellow: isTTY ? '\x1b[33m' : '',
  blue: isTTY ? '\x1b[34m' : '',
  magenta: isTTY ? '\x1b[35m' : '',
  cyan: isTTY ? '\x1b[36m' : '',
  white: isTTY ? '\x1b[37m' : '',
  bgRed: isTTY ? '\x1b[41m' : '',
  bgGreen: isTTY ? '\x1b[42m' : '',
};

// --- Test Definition Types ---
export type TestFn = () => void | Promise<void>;
export type HookFn = () => void | Promise<void>;

export interface TestCase {
  name: string;
  fn: TestFn;
}

export interface TestSuite {
  name: string;
  tests: TestCase[];
  beforeAllHooks: HookFn[];
  beforeEachHooks: HookFn[];
  afterEachHooks: HookFn[];
  afterAllHooks: HookFn[];
}

export interface TestResult {
  suiteName: string;
  testName: string;
  passed: boolean;
  durationMs: number;
  error?: Error;
}

// --- Global Registry ---
class TestRegistry {
  private suites: TestSuite[] = [];
  private currentSuite: TestSuite | null = null;
  private hasScheduledRun = false;

  getOrCreateCurrentSuite(name?: string): TestSuite {
    if (!this.currentSuite) {
      this.currentSuite = {
        name: name || 'Default Suite',
        tests: [],
        beforeAllHooks: [],
        beforeEachHooks: [],
        afterEachHooks: [],
        afterAllHooks: [],
      };
      this.suites.push(this.currentSuite);
    }
    return this.currentSuite;
  }

  describe(name: string, fn: () => void): void {
    const suite: TestSuite = {
      name,
      tests: [],
      beforeAllHooks: [],
      beforeEachHooks: [],
      afterEachHooks: [],
      afterAllHooks: [],
    };
    this.suites.push(suite);
    const prevSuite = this.currentSuite;
    this.currentSuite = suite;
    try {
      fn();
    } finally {
      this.currentSuite = prevSuite;
    }
    this.scheduleAutoRun();
  }

  test(name: string, fn: TestFn): void {
    const suite = this.getOrCreateCurrentSuite();
    suite.tests.push({ name, fn });
    this.scheduleAutoRun();
  }

  beforeAll(fn: HookFn): void {
    const suite = this.getOrCreateCurrentSuite();
    suite.beforeAllHooks.push(fn);
  }

  beforeEach(fn: HookFn): void {
    const suite = this.getOrCreateCurrentSuite();
    suite.beforeEachHooks.push(fn);
  }

  afterEach(fn: HookFn): void {
    const suite = this.getOrCreateCurrentSuite();
    suite.afterEachHooks.push(fn);
  }

  afterAll(fn: HookFn): void {
    const suite = this.getOrCreateCurrentSuite();
    suite.afterAllHooks.push(fn);
  }

  private scheduleAutoRun(): void {
    if (this.hasScheduledRun) return;
    this.hasScheduledRun = true;
    process.nextTick(() => {
      // Check if we should automatically run
      if (this.suites.length > 0) {
        this.runAll();
      }
    });
  }

  async runAll(): Promise<TestResult[]> {
    const results: TestResult[] = [];
    const startTime = Date.now();

    console.log(`\n${colors.bold}${colors.cyan}======================================================================${colors.reset}`);
    console.log(`${colors.bold}${colors.cyan}  ELITE-BOT / HOMEM ACIMA DA MÉDIA — E2E TEST RUNNER${colors.reset}`);
    console.log(`${colors.bold}${colors.cyan}======================================================================${colors.reset}\n`);

    let totalPassed = 0;
    let totalFailed = 0;

    for (const suite of this.suites) {
      if (suite.tests.length === 0) continue;

      console.log(`${colors.bold}${colors.blue}► Suite: ${suite.name}${colors.reset}`);

      // Run beforeAll
      for (const hook of suite.beforeAllHooks) {
        try {
          await hook();
        } catch (err: any) {
          console.error(`  ${colors.red}✗ beforeAll hook failed: ${err.message}${colors.reset}`);
        }
      }

      for (const testCase of suite.tests) {
        // Run beforeEach
        for (const hook of suite.beforeEachHooks) {
          try {
            await hook();
          } catch (err: any) {
            console.error(`  ${colors.red}✗ beforeEach hook failed: ${err.message}${colors.reset}`);
          }
        }

        const testStart = Date.now();
        let passed = true;
        let testError: Error | undefined;

        try {
          await testCase.fn();
        } catch (err: any) {
          passed = false;
          testError = err;
        }

        const duration = Date.now() - testStart;

        // Run afterEach
        for (const hook of suite.afterEachHooks) {
          try {
            await hook();
          } catch (err: any) {
            console.error(`  ${colors.red}✗ afterEach hook failed: ${err.message}${colors.reset}`);
          }
        }

        if (passed) {
          totalPassed++;
          console.log(`  ${colors.green}✓${colors.reset} ${testCase.name} ${colors.dim}(${duration}ms)${colors.reset}`);
        } else {
          totalFailed++;
          console.log(`  ${colors.red}✗ ${testCase.name} (${duration}ms)${colors.reset}`);
          console.log(`    ${colors.red}${testError?.stack || testError?.message || testError}${colors.reset}`);
        }

        results.push({
          suiteName: suite.name,
          testName: testCase.name,
          passed,
          durationMs: duration,
          error: testError,
        });
      }

      // Run afterAll
      for (const hook of suite.afterAllHooks) {
        try {
          await hook();
        } catch (err: any) {
          console.error(`  ${colors.red}✗ afterAll hook failed: ${err.message}${colors.reset}`);
        }
      }

      console.log('');
    }

    const totalDuration = Date.now() - startTime;
    const totalCount = totalPassed + totalFailed;

    console.log(`${colors.bold}${colors.cyan}----------------------------------------------------------------------${colors.reset}`);
    console.log(`${colors.bold}SUMMARY:${colors.reset} Total: ${totalCount} | Passed: ${colors.green}${totalPassed}${colors.reset} | Failed: ${totalFailed > 0 ? colors.red + totalFailed + colors.reset : '0'} | Duration: ${totalDuration}ms`);

    if (totalFailed > 0) {
      console.log(`${colors.bold}${colors.bgRed}${colors.white} STATUS: FAILED ${colors.reset}\n`);
      process.exitCode = 1;
    } else {
      console.log(`${colors.bold}${colors.bgGreen}${colors.white} STATUS: ALL TESTS PASSED (EXIT CODE 0) ${colors.reset}\n`);
      process.exitCode = 0;
    }

    return results;
  }
}

const registry = new TestRegistry();

export const describe = (name: string, fn: () => void) => registry.describe(name, fn);
export const test = (name: string, fn: TestFn) => registry.test(name, fn);
export const it = test;
export const beforeAll = (fn: HookFn) => registry.beforeAll(fn);
export const beforeEach = (fn: HookFn) => registry.beforeEach(fn);
export const afterEach = (fn: HookFn) => registry.afterEach(fn);
export const afterAll = (fn: HookFn) => registry.afterAll(fn);
export const runAll = () => registry.runAll();

function safeFormat(val: any): string {
  try {
    return JSON.stringify(val);
  } catch {
    return String(val);
  }
}

// --- Assertion Library (Fluent & Node Strict) ---
class Expectation<T> {
  private isNot: boolean = false;

  constructor(private actual: T, isNot: boolean = false) {
    this.isNot = isNot;
  }

  get not(): Expectation<T> {
    return new Expectation(this.actual, !this.isNot);
  }

  toBe(expected: T, msg?: string): void {
    const pass = Object.is(this.actual, expected) || this.actual === expected;
    if (this.isNot ? pass : !pass) {
      assert.fail(msg || `Expected ${safeFormat(this.actual)} ${this.isNot ? 'NOT to be' : 'to be'} ${safeFormat(expected)}`);
    }
  }

  toEqual(expected: any, msg?: string): void {
    let pass = false;
    try {
      assert.deepStrictEqual(this.actual, expected);
      pass = true;
    } catch {
      pass = false;
    }
    if (this.isNot ? pass : !pass) {
      assert.fail(msg || `Expected ${safeFormat(this.actual)} ${this.isNot ? 'NOT to deeply equal' : 'to deeply equal'} ${safeFormat(expected)}`);
    }
  }

  toBeTruthy(msg?: string): void {
    const pass = Boolean(this.actual);
    if (this.isNot ? pass : !pass) {
      assert.fail(msg || `Expected ${this.actual} ${this.isNot ? 'NOT to be truthy' : 'to be truthy'}`);
    }
  }

  toBeFalsy(msg?: string): void {
    const pass = !this.actual;
    if (this.isNot ? pass : !pass) {
      assert.fail(msg || `Expected ${this.actual} ${this.isNot ? 'NOT to be falsy' : 'to be falsy'}`);
    }
  }

  toBeNull(msg?: string): void {
    const pass = this.actual === null;
    if (this.isNot ? pass : !pass) {
      assert.fail(msg || `Expected ${this.actual} ${this.isNot ? 'NOT to be null' : 'to be null'}`);
    }
  }

  toBeUndefined(msg?: string): void {
    const pass = this.actual === undefined;
    if (this.isNot ? pass : !pass) {
      assert.fail(msg || `Expected ${this.actual} ${this.isNot ? 'NOT to be undefined' : 'to be undefined'}`);
    }
  }

  toBeGreaterThan(n: number, msg?: string): void {
    const pass = (this.actual as unknown as number) > n;
    if (this.isNot ? pass : !pass) {
      assert.fail(msg || `Expected ${this.actual} ${this.isNot ? 'NOT to be' : 'to be'} > ${n}`);
    }
  }

  toBeGreaterThanOrEqual(n: number, msg?: string): void {
    const pass = (this.actual as unknown as number) >= n;
    if (this.isNot ? pass : !pass) {
      assert.fail(msg || `Expected ${this.actual} ${this.isNot ? 'NOT to be' : 'to be'} >= ${n}`);
    }
  }

  toBeLessThan(n: number, msg?: string): void {
    const pass = (this.actual as unknown as number) < n;
    if (this.isNot ? pass : !pass) {
      assert.fail(msg || `Expected ${this.actual} ${this.isNot ? 'NOT to be' : 'to be'} < ${n}`);
    }
  }

  toBeLessThanOrEqual(n: number, msg?: string): void {
    const pass = (this.actual as unknown as number) <= n;
    if (this.isNot ? pass : !pass) {
      assert.fail(msg || `Expected ${this.actual} ${this.isNot ? 'NOT to be' : 'to be'} <= ${n}`);
    }
  }

  toBeCloseTo(n: number, delta: number = 0.001, msg?: string): void {
    const diff = Math.abs((this.actual as unknown as number) - n);
    const pass = diff <= delta;
    if (this.isNot ? pass : !pass) {
      assert.fail(msg || `Expected ${this.actual} ${this.isNot ? 'NOT to be close to' : 'to be close to'} ${n}`);
    }
  }

  toContain(item: any, msg?: string): void {
    let pass = false;
    if (typeof this.actual === 'string') {
      pass = this.actual.includes(String(item));
    } else if (Array.isArray(this.actual)) {
      pass = this.actual.includes(item);
    } else if (this.actual && typeof this.actual === 'object') {
      pass = item in (this.actual as any);
    } else {
      assert.fail(`toContain not supported on type ${typeof this.actual}`);
    }
    if (this.isNot ? pass : !pass) {
      assert.fail(msg || `Expected ${safeFormat(this.actual)} ${this.isNot ? 'NOT to contain' : 'to contain'} "${item}"`);
    }
  }

  toMatch(regex: RegExp, msg?: string): void {
    const pass = typeof this.actual === 'string' && regex.test(this.actual);
    if (this.isNot ? pass : !pass) {
      assert.fail(msg || `Expected "${this.actual}" ${this.isNot ? 'NOT to match' : 'to match'} regex ${regex}`);
    }
  }

  toHaveLength(length: number, msg?: string): void {
    const actualLen = (this.actual as any)?.length;
    const pass = actualLen === length;
    if (this.isNot ? pass : !pass) {
      assert.fail(msg || `Expected length ${length}, got ${actualLen}`);
    }
  }

  toThrow(expectedErrorPattern?: RegExp | string): void {
    if (typeof this.actual !== 'function') {
      assert.fail(`Expected a function to test toThrow, got ${typeof this.actual}`);
    }
    let threw = false;
    let thrownError: any = null;
    try {
      (this.actual as any)();
    } catch (e: any) {
      threw = true;
      thrownError = e;
    }
    assert.ok(threw, `Expected function to throw an error, but it returned normally`);
    if (expectedErrorPattern) {
      const msg = thrownError?.message || String(thrownError);
      if (expectedErrorPattern instanceof RegExp) {
        assert.ok(expectedErrorPattern.test(msg), `Expected error message "${msg}" to match ${expectedErrorPattern}`);
      } else {
        assert.ok(msg.includes(expectedErrorPattern), `Expected error message "${msg}" to contain "${expectedErrorPattern}"`);
      }
    }
  }
}

export const expect = <T>(actual: T): Expectation<T> => new Expectation(actual);

// ============================================================================
// MOCK UTILITIES & ECOSYSTEM SIMULATION
// ============================================================================

/**
 * Mock ShadowRoot & DOM Element simulation
 */
export class MockElement {
  id: string = '';
  tagName: string;
  className: string = '';
  innerHTML: string = '';
  textContent: string = '';
  value: string = '';
  attributes: Record<string, string> = {};
  shadowRoot: MockShadowRoot | null = null;
  children: MockElement[] = [];
  eventListeners: Record<string, Function[]> = {};

  constructor(tagName: string) {
    this.tagName = tagName.toUpperCase();
  }

  setAttribute(name: string, value: string): void {
    this.attributes[name] = value;
  }

  getAttribute(name: string): string | null {
    return this.attributes[name] ?? null;
  }

  attachShadow(options: { mode: 'open' | 'closed' }): MockShadowRoot {
    if (this.shadowRoot) {
      throw new Error(`Shadow root already attached to this element`);
    }
    this.shadowRoot = new MockShadowRoot(this, options.mode);
    return this.shadowRoot;
  }

  appendChild(child: MockElement): MockElement {
    this.children.push(child);
    return child;
  }

  matches(selector: string): boolean {
    const sel = selector.trim();

    // Suporte para tag com id (ex: "input#coupon_code")
    if (sel.includes('#')) {
      const [tag, id] = sel.split('#');
      const tagMatch = !tag || this.tagName.toLowerCase() === tag.toLowerCase();
      return tagMatch && this.id === id;
    }

    // Suporte para tag com atributo (ex: 'button[data-testid="apply-coupon"]')
    if (sel.includes('[') && sel.endsWith(']')) {
      const tag = sel.split('[')[0];
      const tagMatch = !tag || this.tagName.toLowerCase() === tag.toLowerCase();
      const inner = sel.slice(sel.indexOf('[') + 1, -1);
      if (inner.includes('*=')) {
        const [attr, val] = inner.split('*=').map((s) => s.replace(/['"]/g, '').trim());
        const attrVal = attr === 'class' ? this.className : this.attributes[attr];
        return tagMatch && Boolean(attrVal && attrVal.includes(val));
      }
      if (inner.includes('=')) {
        const [attr, val] = inner.split('=').map((s) => s.replace(/['"]/g, '').trim());
        const attrVal = attr === 'class' ? this.className : this.attributes[attr];
        return tagMatch && attrVal === val;
      }
      return tagMatch && Boolean(this.attributes[inner]);
    }

    if (sel.startsWith('.')) {
      const cls = sel.slice(1);
      return (this.className || '').split(/\s+/).includes(cls);
    }
    if (this.tagName.toLowerCase() === sel.toLowerCase()) {
      return true;
    }
    return false;
  }

  querySelector(selector: string): MockElement | null {
    const selectors = selector.split(',').map((s) => s.trim());
    for (const sel of selectors) {
      if (this.matches(sel)) return this;
      for (const child of this.children) {
        const found = child.querySelector(sel);
        if (found) return found;
      }
    }
    return null;
  }

  querySelectorAll(selector: string): MockElement[] {
    const results: MockElement[] = [];
    const selectors = selector.split(',').map((s) => s.trim());
    for (const sel of selectors) {
      if (this.matches(sel) && !results.includes(this)) results.push(this);
      for (const child of this.children) {
        for (const found of child.querySelectorAll(sel)) {
          if (!results.includes(found)) results.push(found);
        }
      }
    }
    return results;
  }

  addEventListener(event: string, handler: Function): void {
    if (!this.eventListeners[event]) this.eventListeners[event] = [];
    this.eventListeners[event].push(handler);
  }

  dispatchEvent(event: { type: string; [key: string]: any }): boolean {
    const handlers = this.eventListeners[event.type] || [];
    for (const h of handlers) {
      h(event);
    }
    return true;
  }
}

export class MockShadowRoot {
  host: MockElement;
  mode: 'open' | 'closed';
  innerHTML: string = '';
  elements: Map<string, MockElement> = new Map();
  eventListeners: Record<string, Function[]> = {};

  constructor(host: MockElement, mode: 'open' | 'closed') {
    this.host = host;
    this.mode = mode;
  }

  getElementById(id: string): MockElement | null {
    return this.elements.get(id) || null;
  }

  querySelector(selector: string): MockElement | null {
    if (selector.startsWith('#')) {
      const id = selector.slice(1);
      if (this.elements.has(id)) return this.elements.get(id)!;
    }
    for (const el of this.elements.values()) {
      const found = el.querySelector(selector);
      if (found) return found;
    }
    return null;
  }

  querySelectorAll(selector: string): MockElement[] {
    const results: MockElement[] = [];
    for (const el of this.elements.values()) {
      for (const found of el.querySelectorAll(selector)) {
        if (!results.includes(found)) results.push(found);
      }
    }
    return results;
  }

  registerElement(element: MockElement): void {
    if (element.id) {
      this.elements.set(element.id, element);
    }
  }

  addEventListener(event: string, handler: Function): void {
    if (!this.eventListeners[event]) this.eventListeners[event] = [];
    this.eventListeners[event].push(handler);
  }

  dispatchEvent(event: { type: string; [key: string]: any }): boolean {
    const handlers = this.eventListeners[event.type] || [];
    for (const h of handlers) {
      h(event);
    }
    return true;
  }
}

export class MockDOMDocument {
  body: MockElement = new MockElement('BODY');
  elementsById: Map<string, MockElement> = new Map();

  createElement(tagName: string): MockElement {
    return new MockElement(tagName);
  }

  getElementById(id: string): MockElement | null {
    return this.elementsById.get(id) || null;
  }

  querySelector(selector: string): MockElement | null {
    if (selector.startsWith('#')) {
      const id = selector.slice(1);
      if (this.elementsById.has(id)) return this.elementsById.get(id)!;
    }
    return this.body.querySelector(selector);
  }

  querySelectorAll(selector: string): MockElement[] {
    return this.body.querySelectorAll(selector);
  }

  appendChild(el: MockElement): void {
    this.body.appendChild(el);
    if (el.id) {
      this.elementsById.set(el.id, el);
    }
  }

  reset(): void {
    this.body = new MockElement('BODY');
    this.elementsById.clear();
  }
}

/**
 * Mock Chrome Extension Service Worker & Messaging API
 */
export class MockChrome {
  messageListeners: Array<(msg: any, sender: any, sendResponse: (res: any) => void) => boolean | void> = [];
  storageLocal: Record<string, any> = {};

  runtime = {
    onMessage: {
      addListener: (listener: (msg: any, sender: any, sendResponse: (res: any) => void) => boolean | void) => {
        this.messageListeners.push(listener);
      },
      removeListener: (listener: any) => {
        this.messageListeners = this.messageListeners.filter(l => l !== listener);
      },
    },
    sendMessage: async (msg: any): Promise<any> => {
      return new Promise((resolve, reject) => {
        let responded = false;
        const sender = { id: 'mock-extension-id', url: 'https://www.mercadolivre.com.br' };

        const sendResponse = (res: any) => {
          responded = true;
          resolve(res);
        };

        for (const listener of this.messageListeners) {
          const isAsync = listener(msg, sender, sendResponse);
          if (isAsync === true) {
            // Handled asynchronously
            return;
          }
        }

        if (!responded) {
          resolve(undefined);
        }
      });
    },
  };

  storage = {
    local: {
      get: async (keys?: string | string[]): Promise<Record<string, any>> => {
        if (!keys) return { ...this.storageLocal };
        if (typeof keys === 'string') return { [keys]: this.storageLocal[keys] };
        const result: Record<string, any> = {};
        for (const k of keys) result[k] = this.storageLocal[k];
        return result;
      },
      set: async (items: Record<string, any>): Promise<void> => {
        Object.assign(this.storageLocal, items);
      },
      remove: async (keys: string | string[]): Promise<void> => {
        const keyList = Array.isArray(keys) ? keys : [keys];
        for (const k of keyList) {
          delete this.storageLocal[k];
        }
      },
      clear: async (): Promise<void> => {
        this.storageLocal = {};
      },
    },
  };

  notificationsCreated: Array<{ id: string; options: any }> = [];
  notificationClickListeners: Array<(id: string) => void | Promise<void>> = [];
  notificationClosedListeners: Array<(id: string, byUser: boolean) => void | Promise<void>> = [];
  tabsCreated: Array<{ url: string }> = [];
  notificationUrlMap = new Map<string, string>();

  notifications = {
    create: (id: string, options: any, callback?: (id: string) => void): string => {
      this.notificationsCreated.push({ id, options });
      if (callback) callback(id);
      return id;
    },
    onClicked: {
      addListener: (listener: (id: string) => void | Promise<void>) => {
        this.notificationClickListeners.push(listener);
      },
      removeListener: (listener: (id: string) => void | Promise<void>) => {
        this.notificationClickListeners = this.notificationClickListeners.filter((l) => l !== listener);
      },
    },
    onClosed: {
      addListener: (listener: (id: string, byUser: boolean) => void | Promise<void>) => {
        this.notificationClosedListeners.push(listener);
      },
      removeListener: (listener: (id: string, byUser: boolean) => void | Promise<void>) => {
        this.notificationClosedListeners = this.notificationClosedListeners.filter((l) => l !== listener);
      },
    },
  };

  tabs = {
    create: async (props: { url: string }): Promise<{ id: number; url: string }> => {
      this.tabsCreated.push(props);
      return { id: Math.floor(Math.random() * 1000), url: props.url };
    },
  };

  async simulateNotificationClick(id: string): Promise<void> {
    for (const listener of this.notificationClickListeners) {
      await listener(id);
    }
  }

  async simulateNotificationClose(id: string, byUser: boolean = true): Promise<void> {
    for (const listener of this.notificationClosedListeners) {
      await listener(id, byUser);
    }
  }

  reset(): void {
    this.storageLocal = {};
    this.notificationsCreated = [];
    this.tabsCreated = [];
    this.notificationUrlMap.clear();
  }

  clearListeners(): void {
    this.messageListeners = [];
    this.notificationClickListeners = [];
    this.notificationClosedListeners = [];
  }
}

/**
 * Hermetic In-Memory Supabase Ecosystem Database Simulator
 * Implements full SQL table constraints, RPCs, triggers, and SKIP LOCKED queue semantics.
 */
export type UpgradePillar =
  | 'wardrobe_basics'
  | 'footwear_accessories'
  | 'skincare_routine'
  | 'hair_beard_grooming'
  | 'fragrance';

export interface ProductRecord {
  id: string;
  marketplace: string;
  external_id: string;
  title: string;
  name: string;
  slug: string;
  pillar: UpgradePillar;
  current_price: number;
  lowest_price_90d: number;
  clean_url: string;
  affiliate_url: string;
  blog_article_url: string;
  is_essential_checklist: boolean;
  image_url?: string;
  created_at: Date;
  updated_at: Date;
}

export interface StyleCombinationRecord {
  id: string;
  main_product_id: string;
  complement_product_id: string;
  stylist_tip: string;
  created_at: Date;
}

export interface LeadRecord {
  id: string;
  whatsapp: string;
  email: string | null;
  focus_pillar?: UpgradePillar;
  created_at: Date;
  updated_at: Date;
}

export interface UserTrackedItemRecord {
  id: string;
  lead_id: string;
  product_id: string;
  target_price: number;
  funnel_status: string;
  notified_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

export interface NotificationQueueRecord {
  id: string;
  event_type: 'WARMUP_NEW_LEAD' | 'PRICE_DROP_ALERT';
  lead_id: string;
  product_id: string;
  payload: Record<string, any>;
  processed: boolean;
  created_at: Date;
  processed_at: Date | null;
  error_message?: string;
  retry_count: number;
  locked_by?: string | null;
}

export interface PriceHistoryRecord {
  id: string;
  product_id: string;
  offer_id?: string | null;
  price_cash: number;
  price: number;
  recorded_at: Date;
}

export interface AffiliateClickRecord {
  id: string;
  product_id: string;
  lead_id: string | null;
  clicked_url: string;
  created_at: Date;
}

export class MockEcosystemDB {
  products: Map<string, ProductRecord> = new Map();
  styleCombinations: StyleCombinationRecord[] = [];
  leads: Map<string, LeadRecord> = new Map(); // keyed by id, unique on whatsapp
  userTrackedItems: Map<string, UserTrackedItemRecord> = new Map(); // keyed by `${lead_id}:${product_id}`
  notificationQueue: NotificationQueueRecord[] = [];
  priceHistory: PriceHistoryRecord[] = [];
  affiliateClicks: AffiliateClickRecord[] = [];

  // UUID generator
  private nextId = 1000;
  generateUUID(): string {
    const hex = (this.nextId++).toString(16).padStart(8, '0');
    return `${hex}-0000-4000-8000-000000000000`;
  }

  reset(): void {
    this.products.clear();
    this.styleCombinations = [];
    this.leads.clear();
    this.userTrackedItems.clear();
    this.notificationQueue = [];
    this.priceHistory = [];
    this.affiliateClicks = [];
    this.nextId = 1000;
  }

  /**
   * Seed Benchmark QA acceptance fixture:
   * Product: MLB98765432, 90d low R$ 269,00, 2 style combos
   */
  seedBenchmarkQAData(): {
    mainProduct: ProductRecord;
    combo1: ProductRecord;
    combo2: ProductRecord;
  } {
    const mainId = 'mlb98765-0000-4000-8000-000000000001';
    const combo1Id = 'combo100-0000-4000-8000-000000000002';
    const combo2Id = 'combo200-0000-4000-8000-000000000003';

    const mainProduct: ProductRecord = {
      id: mainId,
      marketplace: 'mercadolivre',
      external_id: 'MLB98765432',
      title: 'Camisa Linho Masculina Premium Manga Longa',
      name: 'Camisa Linho Masculina Premium Manga Longa',
      slug: 'camisa-linho-masculina-premium-manga-longa',
      pillar: 'wardrobe_basics',
      current_price: 299.00,
      lowest_price_90d: 269.00,
      clean_url: 'https://www.mercadolivre.com.br/?mock_id=MLB98765432',
      affiliate_url: 'https://mercadolivre.com.br/sec/mock-camisa-linho?matt_tool=elitebot',
      blog_article_url: 'https://homemacimadamedia.com/artigos/camisa-linho-guia-estilo',
      is_essential_checklist: true,
      image_url: 'https://http2.mlstatic.com/D_NQ_NP_linho.jpg',
      created_at: new Date(Date.now() - 90 * 86400000),
      updated_at: new Date(),
    };

    const combo1: ProductRecord = {
      id: combo1Id,
      marketplace: 'mercadolivre',
      external_id: 'JEANS-SLIM-01',
      title: 'Calça Jeans Escura Slim Masculina',
      name: 'Calça Jeans Escura Slim Masculina',
      slug: 'calca-jeans-escura-slim-masculina',
      pillar: 'wardrobe_basics',
      current_price: 189.90,
      lowest_price_90d: 169.90,
      clean_url: 'https://www.mercadolivre.com.br/calca-jeans-slim',
      affiliate_url: 'https://www.mercadolivre.com.br/calca-jeans-slim?matt_tool=elitebot',
      blog_article_url: 'https://homemacimadamedia.com/artigos/wardrobe_basics-guia-essencial',
      is_essential_checklist: true,
      image_url: 'https://http2.mlstatic.com/D_NQ_NP_jeans.jpg',
      created_at: new Date(Date.now() - 30 * 86400000),
      updated_at: new Date(),
    };

    const combo2: ProductRecord = {
      id: combo2Id,
      marketplace: 'amazon',
      external_id: 'B0MODALPRETO',
      title: 'Camiseta Preta Tech Modal Gola Redonda',
      name: 'Camiseta Preta Tech Modal Gola Redonda',
      slug: 'camiseta-preta-tech-modal-gola-redonda',
      pillar: 'wardrobe_basics',
      current_price: 79.90,
      lowest_price_90d: 69.90,
      clean_url: 'https://www.amazon.com.br/dp/B0MODALPRETO',
      affiliate_url: 'https://www.amazon.com.br/dp/B0MODALPRETO?tag=homemacimadamedia-20',
      blog_article_url: 'https://homemacimadamedia.com/artigos/wardrobe_basics-guia-essencial',
      is_essential_checklist: true,
      image_url: 'https://m.media-amazon.com/images/I/modal.jpg',
      created_at: new Date(Date.now() - 30 * 86400000),
      updated_at: new Date(),
    };

    this.products.set(mainId, mainProduct);
    this.products.set(combo1Id, combo1);
    this.products.set(combo2Id, combo2);

    // Style combos
    this.styleCombinations.push({
      id: this.generateUUID(),
      main_product_id: mainId,
      complement_product_id: combo1Id,
      stylist_tip: 'Equilibre a elegância rústica do linho com uma calça jeans slim de lavagem escura sem puídos para uma silhueta alongada e sofisticada.',
      created_at: new Date(),
    });

    this.styleCombinations.push({
      id: this.generateUUID(),
      main_product_id: mainId,
      complement_product_id: combo2Id,
      stylist_tip: 'Use aberta sobreposta a uma camiseta preta de tecido nobre (modal ou algodão pima) para um visual casual refinado e fresco.',
      created_at: new Date(),
    });

    // Historic prices: 60 days ago: 269.00, 30 days ago: 289.00, today: 299.00
    this.priceHistory.push({
      id: this.generateUUID(),
      product_id: mainId,
      price_cash: 269.00,
      price: 269.00,
      recorded_at: new Date(Date.now() - 60 * 86400000),
    });
    this.priceHistory.push({
      id: this.generateUUID(),
      product_id: mainId,
      price_cash: 289.00,
      price: 289.00,
      recorded_at: new Date(Date.now() - 30 * 86400000),
    });
    this.priceHistory.push({
      id: this.generateUUID(),
      product_id: mainId,
      price_cash: 299.00,
      price: 299.00,
      recorded_at: new Date(),
    });

    return { mainProduct, combo1, combo2 };
  }

  /**
   * Infer upgrade pillar using authoritative Portuguese regex
   */
  inferPillar(title: string): UpgradePillar {
    const t = title.toLowerCase();
    if (/(perfume|colonia|colônia|fragr[aâ]ncia|eau de|edp|edt|parfum|desodorante col[oô]nia)/i.test(t)) {
      return 'fragrance';
    }
    if (/(hidratante|protetor solar|serum|sérum|hialur[oô]nico|anti-idade|retinol|vitamina c|gel de limpeza|limpeza facial|pele)/i.test(t)) {
      return 'skincare_routine';
    }
    if (/(barba|balm|pomada capilar|shampoo|minoxidil|cera modeladora|pente de madeira|navalha|barbeador)/i.test(t)) {
      return 'hair_beard_grooming';
    }
    if (/(sapato|t[eê]nis|bota|mocassim|lofer|loafer|coturno|cinto|carteira|rel[oó]gio|meia|cal[cç]ado)/i.test(t)) {
      return 'footwear_accessories';
    }
    return 'wardrobe_basics';
  }

  /**
   * Clean and normalize phone number
   */
  normalizePhone(phone: string): string {
    const digits = (phone || '').replace(/[^0-9]/g, '');
    return digits;
  }

  /**
   * Implementation of RPC: upsert_discovered_product
   */
  rpcUpsertDiscoveredProduct(params: {
    p_marketplace: string;
    p_external_id: string;
    p_title: string;
    p_detected_price: number;
    p_clean_url: string;
  }): { found: boolean; product: any; combinations: any[] } {
    const marketplace = (params.p_marketplace || '').trim().toLowerCase();
    const external_id = (params.p_external_id || '').trim();
    const title = (params.p_title || '').trim();
    const detected_price = Number(params.p_detected_price);
    const clean_url = (params.p_clean_url || '').trim();

    // 1. Search existing by marketplace and external_id
    let prod: ProductRecord | undefined;
    for (const p of this.products.values()) {
      if (p.marketplace.toLowerCase() === marketplace && p.external_id === external_id) {
        prod = p;
        break;
      }
    }

    // Fallback search by title
    if (!prod && title.length > 4) {
      for (const p of this.products.values()) {
        if (p.title.toLowerCase() === title.toLowerCase() || p.name.toLowerCase() === title.toLowerCase()) {
          prod = p;
          break;
        }
      }
    }

    if (!prod) {
      // Create new
      const pillar = this.inferPillar(title);

      // Affiliate URL
      let affiliate_url = clean_url;
      if (marketplace === 'amazon') {
        affiliate_url = clean_url + (clean_url.includes('?') ? '&' : '?') + 'tag=homemacimadamedia-20';
      } else if (marketplace === 'mercadolivre') {
        affiliate_url = clean_url + (clean_url.includes('?') ? '&' : '?') + 'matt_tool=elitebot';
      }

      const blog_article_url = `https://homemacimadamedia.com/artigos/${pillar}-guia-essencial`;
      const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
      const id = this.generateUUID();

      prod = {
        id,
        marketplace,
        external_id,
        title,
        name: title,
        slug,
        pillar,
        current_price: detected_price,
        lowest_price_90d: detected_price,
        clean_url,
        affiliate_url,
        blog_article_url,
        is_essential_checklist: false,
        created_at: new Date(),
        updated_at: new Date(),
      };
      this.products.set(id, prod);

      // Record price history
      this.priceHistory.push({
        id: this.generateUUID(),
        product_id: id,
        price_cash: detected_price,
        price: detected_price,
        recorded_at: new Date(),
      });
    } else {
      // If price changed, update and log
      if (detected_price > 0 && prod.current_price !== detected_price) {
        this.insertPriceHistory({
          product_id: prod.id,
          price_cash: detected_price,
        });
        // re-fetch prod
        prod = this.products.get(prod.id)!;
      }

      // Update clean_url if provided
      if (clean_url && !prod.clean_url) {
        prod.clean_url = clean_url;
      }
    }

    // Retrieve combinations
    const combos = this.styleCombinations
      .filter(sc => sc.main_product_id === prod!.id)
      .map(sc => {
        const comp = this.products.get(sc.complement_product_id);
        return {
          stylist_tip: sc.stylist_tip,
          complement: comp
            ? {
                id: comp.id,
                title: comp.title,
                name: comp.name,
                current_price: comp.current_price,
                lowest_price_90d: comp.lowest_price_90d,
                image_url: comp.image_url,
                clean_url: comp.clean_url,
                affiliate_url: comp.affiliate_url,
                pillar: comp.pillar,
              }
            : null,
        };
      });

    return {
      found: true,
      product: {
        id: prod.id,
        marketplace: prod.marketplace,
        external_id: prod.external_id,
        title: prod.title,
        name: prod.name,
        slug: prod.slug,
        pillar: prod.pillar,
        current_price: prod.current_price,
        lowest_price_90d: prod.lowest_price_90d,
        clean_url: prod.clean_url,
        affiliate_url: prod.affiliate_url,
        blog_article_url: prod.blog_article_url,
        is_essential_checklist: prod.is_essential_checklist,
      },
      combinations: combos,
    };
  }

  /**
   * Implementation of RPC: register_lead_and_alert
   */
  rpcRegisterLeadAndAlert(params: {
    p_product_id: string;
    p_target_price: number;
    p_whatsapp: string;
    p_email?: string | null;
  }): { success: boolean; lead_id: string; tracked_item_id: string; event_id: string } {
    const cleanPhone = this.normalizePhone(params.p_whatsapp);
    if (cleanPhone.length < 10) {
      throw new Error('Número de WhatsApp inválido. Digite DDD + número (ex: 11999998888).');
    }

    const targetPrice = Number(params.p_target_price);
    if (!targetPrice || targetPrice <= 0) {
      throw new Error('Preço-alvo deve ser maior que zero.');
    }

    const prod = this.products.get(params.p_product_id);
    if (!prod) {
      throw new Error('Produto não encontrado para o ID fornecido.');
    }

    // Upsert Lead
    let lead: LeadRecord | undefined;
    for (const l of this.leads.values()) {
      if (l.whatsapp === cleanPhone) {
        lead = l;
        break;
      }
    }

    if (!lead) {
      const leadId = this.generateUUID();
      lead = {
        id: leadId,
        whatsapp: cleanPhone,
        email: params.p_email ? params.p_email.trim() : null,
        focus_pillar: prod.pillar,
        created_at: new Date(),
        updated_at: new Date(),
      };
      this.leads.set(leadId, lead);
    } else {
      if (params.p_email) lead.email = params.p_email.trim();
      lead.updated_at = new Date();
    }

    // Upsert user_tracked_items
    const trackKey = `${lead.id}:${prod.id}`;
    let trackedItem = this.userTrackedItems.get(trackKey);
    let trackedItemId = trackedItem?.id;

    if (!trackedItem) {
      trackedItemId = this.generateUUID();
      trackedItem = {
        id: trackedItemId,
        lead_id: lead.id,
        product_id: prod.id,
        target_price: targetPrice,
        funnel_status: 'researching',
        notified_at: null,
        created_at: new Date(),
        updated_at: new Date(),
      };
      this.userTrackedItems.set(trackKey, trackedItem);
    } else {
      trackedItem.target_price = targetPrice;
      trackedItem.updated_at = new Date();
    }

    // Enqueue WARMUP_NEW_LEAD
    const eventId = this.generateUUID();
    const queueRecord: NotificationQueueRecord = {
      id: eventId,
      event_type: 'WARMUP_NEW_LEAD',
      lead_id: lead.id,
      product_id: prod.id,
      payload: {
        event: 'WARMUP_NEW_LEAD',
        lead_id: lead.id,
        whatsapp: cleanPhone,
        email: lead.email,
        product_id: prod.id,
        target_price: targetPrice,
        product_title: prod.title,
        current_price: prod.current_price,
        lowest_price_90d: prod.lowest_price_90d,
        clean_url: prod.clean_url,
        affiliate_url: prod.affiliate_url,
        blog_article_url: prod.blog_article_url,
        pillar: prod.pillar,
        whatsapp_copy: this.generateWarmupCopy({
          product_title: prod.title,
          blog_article_url: prod.blog_article_url,
        }),
      },
      processed: false,
      created_at: new Date(),
      processed_at: null,
      retry_count: 0,
    };
    this.notificationQueue.push(queueRecord);

    return {
      success: true,
      lead_id: lead.id,
      tracked_item_id: trackedItemId!,
      event_id: eventId,
    };
  }

  /**
   * Insert Price and execute Trigger: trg_on_price_history_insert -> fn_process_new_price()
   */
  insertPriceHistory(params: { product_id: string; price_cash: number }): PriceHistoryRecord {
    const prod = this.products.get(params.product_id);
    if (!prod) throw new Error('Product not found');

    const newPrice = Number(params.price_cash);
    if (newPrice <= 0) return null as any;

    const record: PriceHistoryRecord = {
      id: this.generateUUID(),
      product_id: prod.id,
      price_cash: newPrice,
      price: newPrice,
      recorded_at: new Date(),
    };
    this.priceHistory.push(record);

    // --- Trigger Logic fn_process_new_price() ---
    // Recalculate 90d lowest price
    const ninetyDaysAgo = Date.now() - 90 * 86400000;
    let lowest90d = newPrice;

    for (const ph of this.priceHistory) {
      if (ph.product_id === prod.id && ph.recorded_at.getTime() >= ninetyDaysAgo && ph.price_cash > 0) {
        if (ph.price_cash < lowest90d) {
          lowest90d = ph.price_cash;
        }
      }
    }

    prod.current_price = newPrice;
    prod.lowest_price_90d = lowest90d;
    prod.updated_at = new Date();

    // Check active user_tracked_items where target_price >= newPrice
    for (const item of this.userTrackedItems.values()) {
      if (item.product_id === prod.id && item.target_price >= newPrice) {
        const lead = this.leads.get(item.lead_id);
        if (lead) {
          // Enqueue PRICE_DROP_ALERT
          this.notificationQueue.push({
            id: this.generateUUID(),
            event_type: 'PRICE_DROP_ALERT',
            lead_id: lead.id,
            product_id: prod.id,
            payload: {
              event: 'PRICE_DROP_ALERT',
              lead_id: lead.id,
              product_id: prod.id,
              product_title: prod.title,
              target_price: item.target_price,
              current_price: newPrice,
              lowest_price_90d: lowest90d,
              clean_url: prod.clean_url,
              affiliate_url: prod.affiliate_url,
              blog_article_url: prod.blog_article_url,
              whatsapp: lead.whatsapp,
              email: lead.email,
              pillar: prod.pillar,
              whatsapp_copy: this.generatePriceDropCopy({
                product_title: prod.title,
                target_price: item.target_price,
                current_price: newPrice,
                affiliate_url: prod.affiliate_url,
                blog_article_url: prod.blog_article_url,
              }),
            },
            processed: false,
            created_at: new Date(),
            processed_at: null,
            retry_count: 0,
          });

          item.notified_at = new Date();
          item.updated_at = new Date();
        }
      }
    }

    return record;
  }

  /**
   * Queue Polling Simulation with FOR UPDATE SKIP LOCKED row-locking semantics
   */
  pollNotificationQueue(limit: number = 10, workerId: string = 'worker-1'): NotificationQueueRecord[] {
    const selected: NotificationQueueRecord[] = [];
    for (const item of this.notificationQueue) {
      if (!item.processed && !item.locked_by) {
        item.locked_by = workerId;
        selected.push(item);
        if (selected.length >= limit) break;
      }
    }
    return selected;
  }

  /**
   * Mark Queue Record Processed
   */
  markQueueProcessed(id: string): void {
    const item = this.notificationQueue.find(q => q.id === id);
    if (item) {
      item.processed = true;
      item.processed_at = new Date();
      item.locked_by = null;
    }
  }

  /**
   * Release Queue Lock on Error
   */
  releaseQueueLock(id: string, error?: string): void {
    const item = this.notificationQueue.find(q => q.id === id);
    if (item) {
      item.locked_by = null;
      item.retry_count = (item.retry_count || 0) + 1;
      if (error) item.error_message = error;
    }
  }

  /**
   * WhatsApp Warmup message generator
   */
  generateWarmupCopy(payload: Record<string, any>): string {
    return [
      `Fala meu caro! Aqui é o consultor de estilo do Homem Acima da Média. 👊`,
      ``,
      `Vi que você começou a monitorar o produto:`,
      `👟 *${payload.product_title}*`,
      ``,
      `Sei que antes de comprar bate aquela dúvida clássica: *"Como eu combino isso no dia a dia sem parecer arrumado demais?"* ou *"Qual o caimento ideal?"*.`,
      ``,
      `Pra você não errar na escolha e já saber exatamente como usar quando o preço baixar, preparei este guia prático no nosso blog:`,
      `🔗 ${payload.blog_article_url}`,
      ``,
      `Assim que o radar detectar uma queda de preço para a sua meta, te aviso aqui no WhatsApp na hora. Abraço!`,
    ].join('\n');
  }

  /**
   * WhatsApp Price Drop Alert message generator
   */
  generatePriceDropCopy(payload: Record<string, any>): string {
    return [
      `🔥 *ALERTA DE PREÇO: HOMEM ACIMA DA MÉDIA* 🔥`,
      ``,
      `Boa notícia! O produto que você estava de olho atingiu o preço desejado:`,
      ``,
      `🏷️ *${payload.product_title}*`,
      `💰 *Preço Alvo:* R$ ${Number(payload.target_price).toFixed(2).replace('.', ',')}`,
      `⚡ *Preço Atual:* R$ ${Number(payload.current_price).toFixed(2).replace('.', ',')} (Menor preço verificado dos últimos 90 dias!)`,
      ``,
      `Garanta o seu no link oficial com desconto aplicado antes que acabe a numeração ou o estoque promocional:`,
      `🛒 ${payload.affiliate_url}`,
      ``,
      `Dúvidas de como combinar essa peça? Veja nosso guia de estilo:`,
      `📖 ${payload.blog_article_url}`,
    ].join('\n');
  }
}

// Auto-execute all test tiers when harness is run directly as main script
const isMainScript = typeof process !== 'undefined' && process.argv[1] && (
  process.argv[1].endsWith('e2e_harness.ts') ||
  process.argv[1].endsWith('e2e_harness.js') ||
  process.argv[1].endsWith('e2e_harness')
);

if (isMainScript) {
  Promise.resolve().then(async () => {
    try {
      await import('./tier1_feature_coverage.test.js');
    } catch {
      await import('./tier1_feature_coverage.test.ts');
    }
    try {
      await import('./tier2_boundary_corner.test.js');
    } catch {
      await import('./tier2_boundary_corner.test.ts');
    }
    try {
      await import('./tier3_cross_feature.test.js');
    } catch {
      await import('./tier3_cross_feature.test.ts');
    }
    try {
      await import('./tier4_real_world.test.js');
    } catch {
      await import('./tier4_real_world.test.ts');
    }
    await import('./static_integrity.test.ts');
  });
}

