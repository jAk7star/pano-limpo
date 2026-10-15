# Orchestration Plan: Elite-Bot / Homem Acima da Média

## Overview
Deliver the complete, integrated Elite-Bot / Homem Acima da Média ecosystem according to ORIGINAL_REQUEST.md.
Pattern: Project Pattern with Dual Track (Implementation Track + E2E Testing Track).

## Milestones & Phases

### Phase 0: Survey & Scope Mapping
- Dispatch 3 Explorers in parallel:
  - Explorer 1: Inspect database requirements, existing supabase schema/migrations if any, and RPC contracts.
  - Explorer 2: Inspect extension/ structure, Manifest V3 setup, Shadow DOM UI, and messaging bus.
  - Explorer 3: Inspect automation/ requirements, n8n workflow specs, OpenClaw integration, and Docker networking.
- Aggregate reports into Feature Inventory in `PROJECT.md` and test architecture in `TEST_INFRA.md`.

### Phase 1: Track A - E2E Testing Suite
- Design test harness and test suites across 4 Tiers:
  - Tier 1: Feature coverage (Supabase RPCs, extension messaging contracts, queue polling logic)
  - Tier 2: Boundary & Corner cases (malformed input, missing fields, zero/negative prices, concurrency)
  - Tier 3: Cross-feature combinations (Extension triggers RPC -> writes to queue -> consumer processes)
  - Tier 4: Real-world end-to-end scenarios (Product discovery -> price drop alert -> lead notification)
- Publish `TEST_READY.md`.

### Phase 2: Track B - Implementation Milestones
- **M1: Database & RPCs in Supabase Local**
  - Migrations in `supabase/migrations/`
  - ENUM `upgrade_pillar`
  - Tables: `products`, `style_combinations`, `leads`, `user_tracked_items`, `notification_queue`, `affiliate_clicks`
  - Trigger `trg_on_price_history_insert` + `fn_process_new_price()`
  - RPCs `upsert_discovered_product` and `register_lead_and_alert` (SECURITY DEFINER, anon/auth grants)
  - Iteration loop: Explorer -> Worker -> Reviewers (2) -> Challengers (2) -> Forensic Auditor -> Gate.
- **M2: Chrome Extension MV3**
  - Open Shadow DOM injection `#ham-upgrade-host` with `:host { all: initial; }`
  - Widget UI (current price, lowest 90d price, blog link, style combinations)
  - WhatsApp lead capture form with validation
  - Service worker handling `CHECK_PRODUCT`, `TRACK_ITEM`, `GET_CHECKLIST`, `LOG_AFFILIATE_CLICK`
  - PostgREST/RPC communication with `SUPABASE_ANON_KEY`
  - Clean TypeScript compilation & MV3 validation (no inline scripts)
  - Iteration loop: Explorer -> Worker -> Reviewers (2) -> Challengers (2) -> Forensic Auditor -> Gate.
- **M3: Automation Pipeline & Queue Consumer**
  - Notification queue polling consumer (30s interval) for `WARMUP_NEW_LEAD` and `PRICE_DROP_ALERT`
  - OpenClaw artifacts (`openclaw_soul.md` and `supabase_stylist_skill.js` with `host.docker.internal`)
  - n8n workflow (`n8n_queue_workflow.json` with `FOR UPDATE SKIP LOCKED`)
  - Iteration loop: Explorer -> Worker -> Reviewers (2) -> Challengers (2) -> Forensic Auditor -> Gate.
- **M4: Final E2E Test Suite & Adversarial Hardening**
  - Phase 1: 100% pass of Tiers 1-4 tests against running integration.
  - Phase 2: Adversarial coverage hardening (Tier 5) with Challengers and Workers.

### Phase 3: Audit & Delivery
- Final Forensic Audit check across all components.
- Prepare comprehensive handoff report.
- Report completion to Sentinel / Parent Agent via `send_message`.
