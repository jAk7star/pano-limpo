# ZeroPrompt BaaS – Strict Grounding Rule (Anti-Hallucination)

Source of truth: `.agents/references/contexto_referencia_antigravity-v2.md`.
Applies to: Chrome MV3 extension, `DOMSanitizer.js`, `rule_engine.py`, `main.py`, `migrations/001_init_finops.sql`.
Does NOT apply to the Elite-Bot price-comparator extension.

1. Do NOT invent endpoints, tables, columns, or JSON keys that are not in the reference.
   Only endpoint: `POST /v1/execute-zero-prompt`.
   Only tables: `baas_payload_cache`, `finops_roi_ledger`.
2. Never rename or expand the minified keys:
   - request: `h`, `act`, `tb`, `inp`, `url`, `k`, `v`, `d`, `raw_len`, `clean_len`
   - response: `st`, `src`, `issues`, `roi`
   - issue items: `c`, `m`, `f`
   - roi: `tok_saved`, `sec_saved`, `ms_exec`
   - The Section 5 mention of `err`/`fix` is superseded by the `issues` schema; do not use `err`/`fix`.
3. Stage order is fixed: Cache -> DeterministicRuleEngine (Pandas/NumPy) -> LLM.
   The LLM (`/antigravity SDK` with `/boost`) receives ONLY `rule_result["ambiguous_delta"]`.
   Never send raw `tb`/`inp`/DOM to the LLM.
4. Performance gates:
   - DOMSanitizer under 50ms and 85%+ char reduction (profile with Chrome DevTools MCP).
   - Cache hit under 30ms.
5. If a task needs something the reference does not define, STOP and ask. Do not improvise.
6. If the reference contradicts itself, flag it and ask before coding.
