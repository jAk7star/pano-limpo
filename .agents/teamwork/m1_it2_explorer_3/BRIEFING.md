# BRIEFING — 2026-10-14T21:52:00Z

## Mission
Formulate exact PL/pgSQL remediation patches for `upsert_discovered_product` (ON CONFLICT concurrency race condition) and Brazilian phone number normalization across RPCs and triggers.

## 🔒 My Identity
- Archetype: explorer
- Roles: RPC Concurrency & Phone Normalization Specialist
- Working directory: c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\m1_it2_explorer_3\
- Original parent: a8315362-1fe3-49a9-be08-9e1aa02735be
- Milestone: Milestone 1 Iteration 2

## 🔒 Key Constraints
- Read-only investigation — do NOT implement / modify source code directly
- Only write metadata, reports, and plans to own folder (.agents/teamwork/m1_it2_explorer_3/)
- Keep BRIEFING.md under 100 lines and preserve 🔒 sections

## Current Parent
- Conversation ID: a8315362-1fe3-49a9-be08-9e1aa02735be
- Updated: 2026-10-14T21:44:20Z

## Investigation State
- **Explored paths**:
  - `supabase/migrations/20261014000001_men_upgrade_ecosystem.sql` (RPCs, triggers, indexes)
  - `supabase/migrations/20261012000001_init_supabase.sql` (Base tables, constraints)
  - `tests/e2e_harness.ts` & `tests/tier2_boundary_corner.test.ts` (Mock DB, BVA 1)
  - `c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\m1_challenger_1\challenge_report.md`
- **Key findings**:
  - `upsert_discovered_product` lacks partial index target on INSERT: `ON CONFLICT (marketplace, external_id) WHERE marketplace IS NOT NULL AND external_id IS NOT NULL DO UPDATE ...`
  - Brazilian phone normalization requires stripping `55` only when length is 12 or 13 digits to prevent corruption of Area Code 55 (Santa Maria / RS).
  - Lead trigger `fn_leads_normalize_whatsapp` must set both `NEW.whatsapp` and `NEW.whatsapp_normalized` to prevent 23505 collision with `ON CONFLICT (whatsapp)`.
- **Unexplored areas**: Non-Brazilian international numbers (outside current project scope).

## Key Decisions Made
- Formulated `fn_normalize_brazil_phone` as centralized immutable helper in PL/pgSQL.
- Added defense-in-depth: `ON CONFLICT` speculative insertion + `EXCEPTION WHEN unique_violation` fallback.
- Formulated exact drop-in patches in `remediation_plan.md` and hard handoff in `handoff.md`.

## Artifact Index
- DISPATCH.md — Dispatch history
- progress.md — Liveness heartbeat
- remediation_plan.md — Detailed PL/pgSQL analysis and proposed patches
- handoff.md — 5-component handoff report
