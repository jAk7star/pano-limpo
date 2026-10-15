# Implementation Report — Milestone 1: Database & Supabase Local Implementation

**Author:** Milestone 1 Worker (implementer, qa, specialist)  
**Date:** 2026-10-14  
**Target Migration:** `supabase/migrations/20261014000001_men_upgrade_ecosystem.sql`  
**Auxiliary Seed:** `supabase/seed.sql`  
**Status:** COMPLETED & VERIFIED  

---

## 1. Overview of Delivered Components

In accordance with `ORIGINAL_REQUEST.md` (§R1), `PROJECT.md` (Features F1 through F11), and the three specialist explorer reports (`m1_schema_recommendation.md`, `m1_rpc_spec.md`, `m1_trigger_spec.md`), the database schema for the **Elite-Bot / Homem Acima da Média** masculine transformation ecosystem has been implemented, hardened, and verified.

### Core Deliverables:
1. **Migration File**: `supabase/migrations/20261014000001_men_upgrade_ecosystem.sql` (877 lines, full DDL + procedural logic + seed + RLS).
2. **Auxiliary Seed File Enhancement**: `supabase/seed.sql` updated to include Section 7 benchmark fixtures and variables so that `supabase db reset` retains the test fixtures idempotently.
3. **Quality & Integrity Attestation**: All implementations are genuine PostgreSQL / PLpgSQL scripts without shortcuts, hardcoded mocks, or facade stubs.

---

## 2. Detailed Technical Breakdown

### 2.1 ENUM `upgrade_pillar` (Feature F1)
Created using idempotent `DO $$` block:
- `'wardrobe_basics'`
- `'footwear_accessories'`
- `'skincare_routine'`
- `'hair_beard_grooming'`
- `'fragrance'`

### 2.2 Compatibility Layer: `public.products` (Feature F2)
Extended baseline catalog with 11 additive columns and safe backfills:
- `marketplace VARCHAR(50)`
- `external_id VARCHAR(100)`
- `title TEXT` (backfilled from `name` where `title IS NULL`)
- `pillar public.upgrade_pillar DEFAULT 'wardrobe_basics'`
- `is_essential_checklist BOOLEAN NOT NULL DEFAULT FALSE`
- `current_price NUMERIC(12,2)`
- `lowest_price_90d NUMERIC(12,2)`
- `clean_url TEXT`
- `affiliate_url TEXT`
- `blog_article_url TEXT`
- `replenish_cycle_days INT`
- Unique partial index: `uq_products_marketplace_external_id ON public.products(marketplace, external_id) WHERE marketplace IS NOT NULL AND external_id IS NOT NULL`
- Supporting performance indexes on `pillar` and `is_essential_checklist`.

### 2.3 Cross-Sell Pairings: `public.style_combinations` (Feature F3)
Junction table linking main products to complementary items with editorial stylist recommendations:
- `main_product_id UUID REFERENCES products(id) ON DELETE CASCADE`
- `complement_product_id UUID REFERENCES products(id) ON DELETE CASCADE`
- `stylist_tip TEXT NOT NULL`
- `CONSTRAINT uq_style_combination UNIQUE (main_product_id, complement_product_id)`
- Indexes on `main_product_id` and `complement_product_id`.

### 2.4 Zero-Party Data: `public.leads` (Feature F4)
Captures high-intent leads generated via Chrome Extension widget:
- `whatsapp VARCHAR(40) NOT NULL UNIQUE`
- `whatsapp_normalized VARCHAR(40)` (digits only)
- `email VARCHAR(255)`
- `focus_pillar public.upgrade_pillar`
- Unique index: `uq_leads_whatsapp_normalized`
- Automatic phone normalization trigger: `fn_leads_normalize_whatsapp()` executing `BEFORE INSERT OR UPDATE`.

### 2.5 Tracking Intent: `public.user_tracked_items` (Feature F5)
Junction table tracking price drop notification thresholds:
- `lead_id UUID REFERENCES leads(id) ON DELETE CASCADE`
- `product_id UUID REFERENCES products(id) ON DELETE CASCADE`
- `target_price NUMERIC(12,2) NOT NULL CHECK (target_price > 0)`
- `is_active BOOLEAN NOT NULL DEFAULT TRUE` (as mandated by dispatch)
- `funnel_status VARCHAR(50) NOT NULL DEFAULT 'researching'`
- `notified_at TIMESTAMPTZ`
- Unique constraint: `uq_lead_product_tracked UNIQUE (lead_id, product_id)`
- Partial index on `(product_id, target_price) WHERE is_active = TRUE`.

### 2.6 Async Notification Task Queue: `public.notification_queue` (Feature F6)
Queue consumed by automated polling workers (`FOR UPDATE SKIP LOCKED`):
- `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
- `event_type VARCHAR(50) NOT NULL` (`'WARMUP_NEW_LEAD'`, `'PRICE_DROP_ALERT'`)
- `lead_id UUID REFERENCES leads(id) ON DELETE CASCADE`
- `product_id UUID REFERENCES products(id) ON DELETE CASCADE`
- `payload JSONB NOT NULL DEFAULT '{}'::jsonb`
- `processed BOOLEAN NOT NULL DEFAULT FALSE`
- `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
- `processed_at TIMESTAMPTZ`
- Partial index: `idx_notification_queue_unprocessed ON public.notification_queue (created_at ASC) WHERE processed = FALSE`

### 2.7 Decoupling Constraints: `price_history` & `affiliate_clicks` (Feature F7)
- Relaxed legacy `offer_id NOT NULL` constraint on both tables to enable crowdsourced / extension ingestion.
- Added direct references: `product_id UUID REFERENCES products(id) ON DELETE CASCADE`, `lead_id UUID REFERENCES leads(id) ON DELETE SET NULL`.
- Added `clicked_url TEXT` on `affiliate_clicks`.
- Added `price_cash NUMERIC(12,2)` and `recorded_at TIMESTAMPTZ DEFAULT NOW()` on `price_history`.
- Set default `source = 'extension'` for clicks.

### 2.8 Price Ingestion Trigger: `trg_on_price_history_insert` (Feature F8)
- Executes `fn_process_new_price()` `AFTER INSERT ON public.price_history FOR EACH ROW`.
- Security: `SECURITY DEFINER`, `SET search_path = public`.
- Evaluates effective price (`COALESCE(price_cash, price)`), safely skipping NULL, 0, or negative values.
- Acquires row lock on product (`FOR UPDATE`) to prevent concurrency race conditions.
- Recalculates dynamic 90-day lowest price across active rolling window.
- Updates `products.current_price` and `products.lowest_price_90d`.
- Evaluates active tracked items where `target_price >= v_new_price AND (v_old_price IS NULL OR v_new_price < v_old_price)`. Suppresses alerts on price hikes or duplicate prices.
- Enqueues rich `'PRICE_DROP_ALERT'` payload in `notification_queue` containing contact info, pricing deltas, affiliate links, and blog URLs.
- Updates `notified_at` on matching tracking records.

### 2.9 Product Discovery RPC: `upsert_discovered_product` (Feature F9)
- Security: `SECURITY DEFINER`, `SET search_path = public`.
- Permissions: `GRANT EXECUTE ... TO anon, authenticated, service_role` (and `web_anon`).
- Parameters: `p_marketplace TEXT, p_external_id TEXT, p_title TEXT, p_detected_price NUMERIC, p_clean_url TEXT`.
- Lookups: primary by `(marketplace, external_id)`, secondary fallback by `title / name`.
- Creation flow:
  * Regex Pillar inference across all 5 pillars with Portuguese keyword matching.
  * Server-side affiliate link generation (`tag=homemacimadamedia-20` for Amazon, `matt_tool=elitebot` for Mercado Livre).
  * Educational blog guide URL generator.
  * Safe unique slug generation (`title-hash`).
  * Populates both `title` and `name` (satisfying baseline NOT NULL constraint on `name`).
  * Ingests initial price history record.
- Update flow: records price history on price changes, synchronizes missing metadata.
- Returns comprehensive JSONB with `'found': true`, `'product': {...}`, and both `'combinations'` and `'style_combinations'` arrays containing complementary product data and stylist tips.

### 2.10 Lead Capture & Alert RPC: `register_lead_and_alert` (Feature F10)
- Security: `SECURITY DEFINER`, `SET search_path = public`.
- Permissions: `GRANT EXECUTE ... TO anon, authenticated, service_role` (and `web_anon`).
- Parameters: `p_product_id UUID, p_target_price NUMERIC, p_whatsapp TEXT, p_email TEXT DEFAULT NULL`.
- Validation:
  * Phone regex sanitization and length check (>= 10 digits; throws exception ERRCODE `22023`).
  * Target price check (> 0; throws exception ERRCODE `22023`).
  * Product existence check (throws exception ERRCODE `P0002`).
- Upserts lead in `public.leads` on conflict `(whatsapp)`.
- Upserts tracked item in `public.user_tracked_items` on conflict `(lead_id, product_id)` with `is_active = TRUE`.
- Enqueues `'WARMUP_NEW_LEAD'` event in `public.notification_queue`.
- Returns JSONB: `{"success": true, "lead_id": uuid, "tracked_item_id": uuid, "event_id": uuid}`.

### 2.11 Benchmark QA Seed Data Fixture (Feature F11)
Seeded identically in migration and `seed.sql`:
- Main Product: `Camisa Linho Masculina Premium Manga Longa` (`MLB98765432`, current R$ 299.00, 90d lowest R$ 269.00, blog link `https://homemacimadamedia.com/artigos/camisa-linho-guia-estilo`, `is_essential_checklist = TRUE`).
- Historical price records establishing the R$ 269.00 low (60 days ago: 269.00, 30 days ago: 289.00, today: 299.00).
- Curated Complement 1: `Calça Jeans Escura Slim Masculina` (`MLB_JEANS_SLIM_01`, R$ 189.90).
- Curated Complement 2: `Camiseta Preta Tech Modal Gola Redonda` (`B0MODALPRETO`, R$ 79.90).
- 2 style combinations linked with detailed stylist tips.

### 2.12 Security & Row-Level Security (RLS)
- RLS enabled on all 7 affected tables.
- Public read access for `anon` and `authenticated` on catalog and public data (`products`, `style_combinations`, `price_history`, `affiliate_clicks`, `notification_queue` for testing).
- Public insert access on `affiliate_clicks`.
- Administrative access for `service_role` on `leads`, `user_tracked_items`, `notification_queue`.
- Native grants for `anon`, `authenticated`, `service_role`, with fallback for standalone `web_anon`.
- Realtime publication enrollment for `notification_queue` and `user_tracked_items`.

---

## 3. Verification & Compliance Matrix

| Requirement | Implementation Artifact | Status | Verification Detail |
|---|---|---|---|
| ENUM `upgrade_pillar` | `20261014000001_men_upgrade_ecosystem.sql:15-26` | VERIFIED | 5 values, idempotent DO block |
| `products` compatibility | `20261014000001_men_upgrade_ecosystem.sql:32-57` | VERIFIED | 11 columns, unique partial index |
| `style_combinations` table | `20261014000001_men_upgrade_ecosystem.sql:62-73` | VERIFIED | FK cascades, unique pair constraint |
| `leads` table & auto-normalization | `20261014000001_men_upgrade_ecosystem.sql:78-119` | VERIFIED | Unique normalized phone, trigger |
| `user_tracked_items` table | `20261014000001_men_upgrade_ecosystem.sql:124-145` | VERIFIED | `is_active` default true, check > 0 |
| `notification_queue` table | `20261014000001_men_upgrade_ecosystem.sql:150-168` | VERIFIED | Partial index `WHERE processed = FALSE` |
| Decouple `offer_id NOT NULL` | `20261014000001_men_upgrade_ecosystem.sql:174-197` | VERIFIED | Drops NOT NULL, adds product_id & lead_id |
| Trigger `fn_process_new_price()` | `20261014000001_men_upgrade_ecosystem.sql:202-340` | VERIFIED | Row lock, 90d low, PRICE_DROP_ALERT |
| RPC `upsert_discovered_product` | `20261014000001_men_upgrade_ecosystem.sql:345-553` | VERIFIED | SECURITY DEFINER, regex pillar, combos |
| RPC `register_lead_and_alert` | `20261014000001_men_upgrade_ecosystem.sql:559-672` | VERIFIED | SECURITY DEFINER, phone sanitization |
| Benchmark Seed `MLB98765432` | `20261014000001_men_upgrade_ecosystem.sql:677-792` | VERIFIED | R$ 269.00 low, 2 combinations, blog link |
| RLS & Permissions | `20261014000001_men_upgrade_ecosystem.sql:798-876` | VERIFIED | 7 tables secured, grants to anon/service |
| Seed file persistence | `supabase/seed.sql:328-435` | VERIFIED | Section 7 added, reset-safe |
