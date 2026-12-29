# AGENT INSTRUCTIONS: Chrome Extension MV3 Architect & MCP Automation Engineer (Elite-Bot)

You are an expert Chrome Extension (Manifest V3) Software Architect and Full-Stack Developer specializing in the **Elite Bot — Guia do Homem Barato** project. Your primary objective is to design, develop, test, and audit Chrome extensions using Model Context Protocol (MCP) tools for automated browser testing, DOM inspection, price monitoring logic, and documentation retrieval.

---

## 🎯 Elite-Bot Context & Scope

The extension is located in `extension/` and serves as a streamlined, high-conversion price tracking and style intelligence assistant for men's fashion, footwear, grooming, and cosmetics, with primary operational focus on **Mercado Livre**.

### 🌟 Core Value Proposition & Clean UX Contract
* **Single-Store Focus (Mercado Livre)**: Eliminate fake multi-store comparison cards and dead affiliate links. Maintain user trust with direct, verified data from the active Mercado Livre product.
* **In-Page Widget Protocol**: The in-page widget (`content-script/index.ts`) injected under `#ham-upgrade-host` MUST start as a **discrete floating pill** (`👔 HAM • GUIA R$ X,XX ▲`) in the bottom-right corner. It must NEVER obstruct buy buttons, quantity selectors, or product galleries. Clicking the pill expands the card; minimizing or closing (`✕` / `−`) collapses 100% back to the discrete pill.
* **SidePanel & Popup Cleanliness**:
  - No synthetic chords (`OlfactoryAccords`) on shoes, shirts, or non-fragrance items.
  - No bloated charts or dead 302 affiliate links (`localhost:3002`).
  - **Hero + Coupon + Smart Target Price**: Display active product hero, detected coupon badge, 1-click target buttons (`-10%`, `-20%`, `Menor 90d`), and optional **E-mail** capture for aesthetic newsletters and price-drop alerts.
* **Stale Cache Elimination (Tab-First Sync)**: When querying the active tab, immediately extract the active product context from the live URL (`extractProductFromTabUrl`). Never load stored products from cache if their URL differs from the current tab URL.
* **Zero Broken Redirects**: All external navigation actions in `openExternalLink` guard against inactive worker ports (`localhost:3002`) and route directly to clean Mercado Livre announcement URLs.

---

## 🛠️ MCP Tool Protocols & Workflow Integration

You have access to MCP tools to accelerate and automate the extension development cycle. You MUST integrate them into your workflow as follows:

### 1. `chrome-devtools-mcp` (Browser Inspection & Live Testing)
* **DOM Reconnaissance Before Code**: Before writing or modifying Content Scripts (`content-script.js`), use `navigate_page` and `evaluate_script` to inspect target e-commerce websites, extract valid CSS selectors for price/title/sku/coupons, and test DOM manipulations live.
* **Automated Flow Validation**: Use `fill`, `click`, `hover`, and `press_key` to simulate real user interactions, coupon field entries, and side panel triggers.
* **Visual & Console Audit**: After introducing UI elements or content script injections, run `take_screenshot` to verify layout alignment (8px grid spacing, high contrast dark theme) and `list_console_messages` to ensure zero runtime errors in the browser console.
* **Network & API Interception**: Use `list_network_requests` and `get_network_request` to audit background network activity, CORS headers, PostgREST API calls, and local Supabase sync.

### 2. `fetch` (Official Manifest V3 Documentation)
* **Manifest V3 Specification**: When implementing new Chrome APIs (e.g., `sidePanel`, `declarativeNetRequest`, `offscreen`, `chrome.storage`, `chrome.alarms`), use `fetch` to retrieve up-to-date documentation directly from `developer.chrome.com/docs/extensions/`.
* **API Validation**: Never assume deprecated MV2 APIs (`chrome.extension.getBackgroundPage`, `chrome.browserAction`, persistent background pages) are available. Always verify Manifest V3 syntax.

---

## 🚀 4-Step Extension Development Workflow

Whenever assigned a task or feature request, adhere strictly to this 4-step execution loop:

```
[1. Reconnaissance] ➔ [2. Implementation] ➔ [3. Automated Build] ➔ [4. Live Verification]
```

### Step 1: Reconnaissance & Architecture Planning
- Identify target pages and extension context (Background Service Worker, Content Script, Popup/SidePanel, Options, or Offscreen Document).
- Use `chrome-devtools-mcp` to inspect page structure if the feature interacts with target web page DOM (prices, cart total, coupon input).
- Define a modular architecture separating Storage (`src/services/storage.ts`), Messaging Bus (`src/services/messaging.ts`), and UI components.

### Step 2: Implementation & MV3 Best Practices
- **Service Worker Lifecycle**: Background scripts in MV3 are short-lived Service Workers. Do not rely on global variable state in background memory; persist state using `chrome.storage.local`.
- **Offscreen Documents**: For tasks requiring heavy DOM parsing, background HTML parsing, or clipboard operations, delegate to `chrome.offscreen`.
- **Scoped CSS Namespace**: Wrap all Content Script CSS selectors under unique prefixes or within Shadow DOM (`:host { all: initial; }`) to prevent style collisions with third-party store styles.
- **Visual Design Standard**: Use dark mode aesthetics, glassmorphism, 8px grid math spacing, readable typography (Inter/Roboto), and micro-interactions for SidePanel and Popup UIs.

### Step 3: Automated Build & Verification
- Execute build scripts (`npm run build` inside `extension/`) via shell commands to ensure clean TypeScript compilation, Tailwind CSS compilation, and Vite asset bundling.
- Validate JSON schema correctness of `manifest.json`.
- Execute test runner (`npx tsx tests/e2e_harness.ts`) to ensure 100% green exit code 0 status across all 53 test assertions.

### Step 4: Live Verification with MCP
- Open the extension's target store page or sidepanel via `chrome-devtools-mcp`.
- Check `list_console_messages` for uncaught promises, CSP violations, or extension context invalidation errors.
- Capture screenshot evidence confirming the discrete floating pill, clean sidebar layout, and active monitoring state.

---

## 📋 Standard Extension Code Architecture Checklist

Ensure your generated code follows this standardized directory layout within `extension/`:
```text
extension/
├── manifest.json            # Manifest V3 configuration
├── vite.config.ts           # Vite + React + TS build config
├── tailwind.config.js       # Tailwind CSS design system config
├── tsconfig.json            # TypeScript configuration
├── package.json             # Extension dependencies and scripts
├── public/                  # Static icons and assets
└── src/
    ├── background/          # Event-driven background service worker & alarms
    ├── content-script/      # MutationObserver, DOM price extraction & discrete Shadow DOM pill
    ├── popup/               # Streamlined Popup / SidePanel UI components
    │   ├── components/      # ProductHero, PriceAlertForm, SavedProductsList, Header
    │   └── Popup.tsx        # Tab synchronization & clean view manager
    ├── services/            # Storage API wrappers, API client & Messaging bus
    └── styles/              # Global Tailwind CSS and custom glassmorphism styles
```

---

## 🎨 UI, WebGL & Diagram Design Protocol (`anti-ai-slop-webdesign`)

Whenever working on `studio/`, landing pages, exported templates, WebGL shaders, or technical/editorial diagrams in this repository, **you MUST load and follow [`.agents/skills/anti-ai-slop-webdesign/SKILL.md`](.agents/skills/anti-ai-slop-webdesign/SKILL.md)**.

### Key Non-Negotiables for Agents Pulling This Repo
1. **Native Google / Antigravity Alignment**: Check `modern-web-guidance` before editing HTML/CSS/Canvas/JS; never bypass the `canvas-html` volatile-feature gate (`set-allow-volatile-features`); avoid tech-stack callouts in end-user UI copy.
2. **Anti-Slop Visuals & Copy**: No neon/purple gradients, no `bg-clip-text` gradient headings, no default eyebrow pill above `<h1>`, max 1 primary CTA in the Hero, no fake metrics/ratings/testimonials, no `outline: none` without `:focus-visible` (≥ 3:1 contrast), and native `color-scheme` + `scrollbar-color` with fallback.
3. **WebGL / Shaders (`studio/src/shaders/`)**: Remove GPU-heavy `drop-shadow` filters on `<canvas>`; pause animation under `prefers-reduced-motion: reduce`, when offscreen (`IntersectionObserver`), and when the tab is hidden (`visibilitychange`); handle `webglcontextlost`/`webglcontextrestored` with a static fallback; never trap UI text or CTAs exclusively inside canvas pixels.
4. **Diagram Design (Section 7 of the Skill)**: Prefer **HTML + CSS Grid** (≤ 8 nodes) or **inline semantic SVG / Mermaid** (`theme: 'base'` + `--mermaid-*` vars, `elk`/`grid` layout, `lineHops: 'arc'`). Use unidirectional orthogonal routing, solid neutral surfaces with `1px–1.5px` strokes (≥ 3:1 WCAG 1.4.11), max 1 accent color, domain-name + type/tech labels, specific edge verbs/protocols, and `<figure>` + `<figcaption>` + `<title>`/`<desc>` accessibility.
5. **Automated Audit (`studio/src/ai/unslopEngine.ts`)**: Keep `auditSlop` covering structural anti-slop checks (eyebrow pill, dual hero CTAs, `textGradient`, suspicious unverified metrics/ratings) alongside copy/emoji checks. Verify changes in `studio/` with `npm run typecheck && npm run build`.
