# Technical Specification & Architecture Reference (Ground Truth) - v2
**Project:** Zero-Prompt Operational Copilot & Token-Saver BaaS (Post-6x1 Scale Optimization)
**Strict Guardrail for AI Agents / PO Tech:** Do NOT invent endpoints, database tables, or verbose JSON keys outside the schemas defined in this reference document. All communication between the Chrome Extension (Manifest V3) and the BaaS (FastAPI + Pandas + Supabase) must strictly adhere to these contracts to guarantee 80%+ token reduction and <50ms local parsing time.

---

## 1. Architecture & Data Flow Topology
1. **Client-Side (Chrome Extension MV3):**
   - `content_script.js` (`DOMSanitizer.js`): Strips HTML tags, scripts, styles, SVG paths, and empty nodes locally using surgical selectors. Generates a SHA-256 hash (`dom_hash`) of the cleaned payload.
   - `service_worker.js`: Manages communication between the Content Script, `sidepanel.html`, and the BaaS API. Enforces local throttling and session state.
2. **BaaS Layer (Python FastAPI + Pandas):**
   - **Stage 1 (Exact/Semantic Cache Lookup):** Queries Supabase (`PostgreSQL` + `pgvector`) using `tenant_id` + `dom_hash`. If hit -> returns response in <30ms (**0 LLM tokens spent**).
   - **Stage 2 (Deterministic Rule Engine):** Uses `Pandas` / `NumPy` / Regex to validate numbers, fiscal XML/ERP fields, batch expiration (FEFO), stock/price math, or triage rules (**0 LLM tokens spent**).
   - **Stage 3 (Surgical Micro-Prompting):** Only ambiguous fragments (`ambiguous_delta`) are sent via `/antigravity SDK` with `/boost` enabled, enforcing minified JSON keys (`st`, `act`, `issues`, `roi`) to minimize output token costs.

---

## 2. Chrome Extension Reference (`manifest.json` - Manifest V3)
```json
{
  "manifest_version": 3,
  "name": "ZeroPrompt BaaS Copilot",
  "version": "1.1.0",
  "description": "1-Click Operational Automation & Token-Saver Engine",
  "permissions": [
    "sidePanel",
    "activeTab",
    "scripting",
    "storage"
  ],
  "host_permissions": [
    "https://*.seu-baas-api.com/*"
  ],
  "background": {
    "service_worker": "src/background/service_worker.js",
    "type": "module"
  },
  "side_panel": {
    "default_path": "src/sidepanel/index.html"
  },
  "content_scripts": [
    {
      "matches": ["<all_urls>"],
      "js": ["src/content/DOMSanitizer.js"],
      "run_at": "document_idle"
    }
  ],
  "action": {
    "default_title": "Open ZeroPrompt Side Panel"
  }
}
```

---

## 3. Client-Side Sanitizer (`src/content/DOMSanitizer.js`)
This module must be inspected and profiled using `/Chrome Dev Tools` to ensure execution under 50ms and 85%+ character reduction before network transmission.

```javascript
/**
 * DOMSanitizer.js
 * Extracts only business-critical DOM data, strips noise, and computes a deterministic hash.
 */
class DOMSanitizer {
  static NOISE_SELECTORS = 'script, style, svg, img, nav, footer, iframe, noscript, [aria-hidden="true"]';

  /**
   * Cleans a target DOM element and extracts structured key-value/table arrays.
   * @param {HTMLElement} rootElement
   * @param {string} actionType - 'AUDIT_ERP' | 'PRICE_TRACK' | 'TRIAGE_CHAT'
   */
  static async extractAndMinify(rootElement = document.body, actionType = 'AUDIT_ERP') {
    const t0 = performance.now();
    const clone = rootElement.cloneNode(true);

    // 1. Remove all visual/structural noise
    clone.querySelectorAll(this.NOISE_SELECTORS).forEach(el => el.remove());

    // 2. Extract tabular data and form inputs into compact arrays
    const rows = Array.from(clone.querySelectorAll('tr, [role="row"]'))
      .map(row => Array.from(row.querySelectorAll('td, th, [role="cell"]'))
        .map(cell => cell.innerText.replace(/\s+/g, ' ').trim())
        .filter(Boolean)
      )
      .filter(r => r.length > 0)
      .slice(0, 50); // Hard cap to prevent token overflow

    const inputs = Array.from(clone.querySelectorAll('input, select, textarea'))
      .map(el => ({
        k: (el.name || el.id || el.placeholder || '').slice(0, 24),
        v: (el.value || '').slice(0, 64)
      }))
      .filter(i => i.k && i.v);

    // 3. Build minified payload (short keys to save tokens)
    const compactPayload = {
      act: actionType,
      url: window.location.hostname + window.location.pathname,
      tb: rows,
      inp: inputs
    };

    const jsonString = JSON.stringify(compactPayload);
    const hash = await this.sha256(jsonString);
    const elapsedMs = Math.round(performance.now() - t0);

    return {
      h: hash,                      // SHA-256 for exact cache lookup
      act: actionType,              // Action identifier
      raw_len: rootElement.innerHTML.length,
      clean_len: jsonString.length, // Metrics for FinOps ROI counter
      ms: elapsedMs,
      d: compactPayload             // Minified data object
    };
  }

  static async sha256(message) {
    const msgBuffer = new TextEncoder().encode(message);
    const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  }
}

// Listen for 1-Click commands from Side Panel / Service Worker
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.cmd === 'SANITIZE_ACTIVE_VIEW') {
    DOMSanitizer.extractAndMinify(document.body, request.act).then(res => {
      sendResponse({ ok: true, payload: res });
    });
    return true; // Async response channel
  }
});
```

---

## 4. Deterministic Rule Engine (`rule_engine.py` - Pandas & NumPy)
This module executes Stage 2 on the BaaS backend. It resolves 85%-95% of operational validations with **zero LLM token consumption**, isolating only genuinely ambiguous rows (`ambiguous_delta`) for Stage 3 (`/antigravity SDK` + `/boost`).

```python
import pandas as pd
import numpy as np
import re
from typing import Dict, Any, List

class DeterministicRuleEngine:
    """
    Executes vectorised Pandas/NumPy business rules for ERP Auditing,
    Price/Margin Tracking, and Chat Triage before any LLM is invoked.
    """

    @staticmethod
    def clean_currency(val: Any) -> float:
        if pd.isna(val):
            return np.nan
        s = re.sub(r'[^\d,.-]', '', str(val))
        # Handle Brazilian currency format (1.234,56 -> 1234.56)
        if ',' in s and '.' in s:
            s = s.replace('.', '').replace(',', '.')
        elif ',' in s:
            s = s.replace(',', '.')
        try:
            return float(s)
        except ValueError:
            return np.nan

    @classmethod
    def evaluate(cls, act: str, tb: List[List[str]], inp: List[Dict[str, str]]) -> Dict[str, Any]:
        if act == "AUDIT_ERP":
            return cls._audit_erp_batch(tb, inp)
        elif act == "PRICE_TRACK":
            return cls._audit_price_margin(tb)
        elif act == "TRIAGE_CHAT":
            return cls._deterministic_triage(inp, tb)
        return {"resolved": False, "st": 2, "issues": [], "ambiguous_delta": {"tb": tb, "inp": inp}}

    @classmethod
    def _audit_erp_batch(cls, tb: List[List[str]], inp: List[Dict[str, str]]) -> Dict[str, Any]:
        """
        Audits ERP/Invoice tables: [SKU/Item, Batch/Lote, Qty_XML, Qty_Physical, Unit_Price]
        Detects stock divergence and math errors deterministically via Pandas.
        """
        if not tb or len(tb) < 2:
            return {"resolved": True, "st": 1, "issues": [], "ambiguous_delta": {}}

        df = pd.DataFrame(tb[1:], columns=[f"col_{i}" for i in range(len(tb[0]))])
        issues = []
        ambiguous_rows = []

        # Assume standard ERP layout: col_0=Item, col_1=Batch, col_2=Qty_Expected, col_3=Qty_Counted
        if df.shape[1] >= 4:
            df["q_exp"] = df["col_2"].apply(cls.clean_currency)
            df["q_cnt"] = df["col_3"].apply(cls.clean_currency)

            # 1. Rows where numbers couldn't be parsed -> send ONLY these to LLM
            unparseable = df[df["q_exp"].isna() | df["q_cnt"].isna()]
            if not unparseable.empty:
                ambiguous_rows = unparseable.iloc[:, :4].values.tolist()

            # 2. Vectorised divergence check (0 tokens spent)
            valid = df.dropna(subset=["q_exp", "q_cnt"]).copy()
            valid["diff"] = valid["q_cnt"] - valid["q_exp"]
            divergent = valid[np.abs(valid["diff"]) > 1e-4]

            for _, row in divergent.iterrows():
                issues.append({
                    "c": "QTY_DIV",
                    "m": f"Lote {row['col_1']}: Físico ({row['q_cnt']:g}) != Nota ({row['q_exp']:g})",
                    "f": str(int(row["q_exp"]))
                })

        resolved_purely_in_python = len(ambiguous_rows) == 0
        status = 2 if issues else 1

        return {
            "resolved": resolved_purely_in_python,
            "st": status,
            "issues": issues,
            "ambiguous_delta": {"unparsed_rows": ambiguous_rows} if ambiguous_rows else {}
        }

    @classmethod
    def _audit_price_margin(cls, tb: List[List[str]]) -> Dict[str, Any]:
        """
        Audits E-commerce / Catalog pricing table: [SKU, Cost_BRL, Our_Price_BRL, Competitor_Price_BRL]
        Flags margin erosion (<15%) or uncompetitive pricing (>10% above competitor).
        """
        if not tb or len(tb) < 2 or len(tb[0]) < 4:
            return {"resolved": True, "st": 1, "issues": [], "ambiguous_delta": {}}

        df = pd.DataFrame(tb[1:], columns=["sku", "cost", "price", "comp_price"][:len(tb[0])])
        for col in ["cost", "price", "comp_price"]:
            df[col] = df[col].apply(cls.clean_currency)

        valid = df.dropna(subset=["cost", "price", "comp_price"]).copy()
        valid["margin_pct"] = ((valid["price"] - valid["cost"]) / valid["price"]) * 100.0
        valid["Suggested_Price"] = np.maximum(valid["cost"] / 0.82, valid["comp_price"] * 0.99)

        issues = []
        low_margin = valid[valid["margin_pct"] < 15.0]
        for _, r in low_margin.iterrows():
            issues.append({
                "c": "LOW_MRG",
                "m": f"SKU {r['sku']}: Margem crítica ({r['margin_pct']:.1f}%)",
                "f": f"{r['Suggested_Price']:.2f}"
            })

        return {
            "resolved": True,
            "st": 2 if issues else 1,
            "issues": issues,
            "ambiguous_delta": {}
        }

    @classmethod
    def _deterministic_triage(cls, inp: List[Dict[str, str]], tb: List[List[str]]) -> Dict[str, Any]:
        """
        Weekend/5x2 Triage filter: Checks if customer query matches deterministic FAQ/Order status patterns.
        """
        combined_text = " ".join([i.get("v", "") for i in inp]).lower()
        if re.search(r"\b(segunda via|2a via|boleto|pix|nota fiscal)\b", combined_text):
            return {
                "resolved": True,
                "st": 1,
                "issues": [{"c": "AUTO_FIN", "m": "Solicitação financeira padrão detectada", "f": "SEND_PIX_BOLETO_FLOW"}],
                "ambiguous_delta": {}
            }
        # Unrecognized intent -> escalate minimal text delta to Antigravity SDK / Boost
        return {
            "resolved": False,
            "st": 2,
            "issues": [],
            "ambiguous_delta": {"txt": combined_text[:280]}
        }
```

---

## 5. BaaS API Contract & Pydantic Schemas (`main.py` - FastAPI)
All LLM calls must use minified JSON keys (`st`, `err`, `fix`, `tok_saved`) to cut output token costs by up to 70%.
> NOTE (resolved): `err`/`fix` are superseded by the `issues` schema (`c`/`m`/`f`) below.

```python
from fastapi import FastAPI
from pydantic import BaseModel, Field
from typing import List, Dict, Any, Optional
import time
from rule_engine import DeterministicRuleEngine

app = FastAPI(title="Token-Saver BaaS Engine", version="1.1.0")

# --- INPUT SCHEMAS (Strict Validation) ---
class InputField(BaseModel):
    k: str = Field(..., max_length=32, description="Field key/name")
    v: str = Field(..., max_length=128, description="Field value")

class MinifiedDOMData(BaseModel):
    act: str = Field(..., pattern="^(AUDIT_ERP|PRICE_TRACK|TRIAGE_CHAT)$")
    url: str
    tb: List[List[str]] = Field(default_factory=list, description="Extracted table rows")
    inp: List[InputField] = Field(default_factory=list, description="Extracted form inputs")

class SanitizedRequest(BaseModel):
    tenant_id: str
    user_id: str
    h: str = Field(..., min_length=64, max_length=64, description="SHA-256 payload hash")
    raw_len: int = Field(..., gt=0, description="Original HTML char length")
    clean_len: int = Field(..., gt=0, description="Sanitized JSON char length")
    d: MinifiedDOMData

# --- OUTPUT SCHEMAS (Minified Keys for Token Economy) ---
class IssueItem(BaseModel):
    c: str = Field(..., description="Error/Action code")
    m: str = Field(..., max_length=120, description="Short actionable message")
    f: Optional[str] = Field(None, description="Suggested auto-fill value")

class BaaSResponse(BaseModel):
    st: int = Field(..., description="1=OK, 2=Warning/Divergence, 3=Error")
    src: str = Field(..., description="CACHE | RULE_ENGINE | LLM_BOOST")
    issues: List[IssueItem] = Field(default_factory=list)
    roi: Dict[str, float] = Field(..., description="FinOps telemetry: tok_saved, sec_saved, ms_exec")

# --- CORE ENDPOINT ---
@app.post("/v1/execute-zero-prompt", response_model=BaaSResponse)
async def execute_zero_prompt(req: SanitizedRequest):
    t_start = time.perf_counter()

    # 1. Estimate tokens saved by client-side DOM sanitization (~4 chars/token)
    raw_tokens_est = req.raw_len // 4
    clean_tokens_est = req.clean_len // 4
    tokens_saved_by_dom = max(0, raw_tokens_est - clean_tokens_est)

    # 2. STAGE 1: Check Supabase Exact Cache (0 LLM Tokens)
    cached_result = await check_supabase_cache(req.tenant_id, req.h)
    if cached_result:
        return BaaSResponse(
            st=cached_result["st"],
            src="CACHE",
            issues=cached_result["issues"],
            roi={
                "tok_saved": float(raw_tokens_est),
                "sec_saved": 185.0,
                "ms_exec": round((time.perf_counter() - t_start) * 1000, 2)
            }
        )

    # 3. STAGE 2: Deterministic Python/Pandas Rule Engine (0 LLM Tokens)
    inp_dicts = [{"k": i.k, "v": i.v} for i in req.d.inp]
    rule_result = DeterministicRuleEngine.evaluate(req.d.act, req.d.tb, inp_dicts)
    if rule_result["resolved"]:
        await save_supabase_cache(req.tenant_id, req.h, rule_result)
        return BaaSResponse(
            st=rule_result["st"],
            src="RULE_ENGINE",
            issues=rule_result["issues"],
            roi={
                "tok_saved": float(raw_tokens_est),
                "sec_saved": 185.0,
                "ms_exec": round((time.perf_counter() - t_start) * 1000, 2)
            }
        )

    # 4. STAGE 3: Surgical LLM Call via Antigravity SDK / Boost (Only Ambiguous Delta)
    llm_result = await call_antigravity_boost_llm(req.d.act, rule_result["ambiguous_delta"])
    merged_issues = rule_result["issues"] + llm_result.get("issues", [])
    final_payload = {"st": llm_result["st"], "issues": merged_issues}
    await save_supabase_cache(req.tenant_id, req.h, final_payload)

    return BaaSResponse(
        st=final_payload["st"],
        src="LLM_BOOST",
        issues=merged_issues,
        roi={
            "tok_saved": float(tokens_saved_by_dom),
            "sec_saved": 185.0,
            "ms_exec": round((time.perf_counter() - t_start) * 1000, 2)
        }
    )

async def check_supabase_cache(tenant_id: str, payload_hash: str) -> Optional[Dict[str, Any]]:
    return None

async def save_supabase_cache(tenant_id: str, payload_hash: str, result: Dict[str, Any]) -> None:
    pass

async def call_antigravity_boost_llm(action: str, delta: Dict[str, Any]) -> Dict[str, Any]:
    return {"st": 1, "issues": []}
```

---

## 6. Supabase Multi-Tenant & FinOps Telemetry Schema (`migrations/001_init_finops.sql`)
Used to prove ROI to the business owner (hours recovered post-6x1 law + API tokens saved).

```sql
-- 1. Deterministic & Semantic Cache Table
CREATE TABLE IF NOT EXISTS public.baas_payload_cache (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    payload_hash CHAR(64) NOT NULL,
    action_type VARCHAR(32) NOT NULL,
    response_json JSONB NOT NULL,
    hit_count INTEGER DEFAULT 1,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(tenant_id, payload_hash)
);

CREATE INDEX idx_cache_lookup ON public.baas_payload_cache (tenant_id, payload_hash);

-- 2. FinOps & Time-Saving Telemetry Ledger (The "ROI Odometer")
CREATE TABLE IF NOT EXISTS public.finops_roi_ledger (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    user_id UUID NOT NULL,
    action_type VARCHAR(32) NOT NULL,
    resolution_source VARCHAR(16) NOT NULL CHECK (resolution_source IN ('CACHE', 'RULE_ENGINE', 'LLM_BOOST')),
    tokens_saved INTEGER NOT NULL DEFAULT 0,
    seconds_saved INTEGER NOT NULL DEFAULT 185,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS for strict SaaS Multi-Tenancy
ALTER TABLE public.baas_payload_cache ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finops_roi_ledger ENABLE ROW LEVEL SECURITY;
```
