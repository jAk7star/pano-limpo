## 2026-11-10T21:56:07Z
You are Worker 1 (Backend & Supabase Migrations Specialist).
Working directory: c:\Users\Vaio\Documents\Elite-Bot
Your state folder: c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\worker_m1\
Path to ORIGINAL_REQUEST.md: c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\ORIGINAL_REQUEST.md
Path to PROJECT.md: c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\orchestrator_affiliate\PROJECT.md
Path to Explorer 1 handoff: c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\explorer_survey_1\handoff.md

You MUST read ORIGINAL_REQUEST.md and Explorer 1's handoff before starting work.

MANDATORY INTEGRITY WARNING:
DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A teamwork_auditor will independently verify your work. Integrity violations WILL be detected and your work WILL be rejected.

EXCLUSIVE WRITE OWNERSHIP:
- You exclusively own:
  `supabase/migrations/20261110000001_fortunato_affiliate_catalog_jsonb.sql`
  and optionally updating `schemas` in `supabase/config.toml` to include "fortunato".
  Do NOT modify extension or content script files.

TASK OBJECTIVE:
Implement Milestone 1 (R1 from ORIGINAL_REQUEST.md):
1. Create `supabase/migrations/20261110000001_fortunato_affiliate_catalog_jsonb.sql`.
2. Ensure the schema `fortunato` is created (`CREATE SCHEMA IF NOT EXISTS fortunato;`).
3. Create table `fortunato.products` with:
   - `id` (TEXT PRIMARY KEY)
   - `title` (TEXT NOT NULL)
   - `name` (TEXT NOT NULL)
   - `slug` (TEXT UNIQUE)
   - `pillar` (TEXT NOT NULL)
   - `category` (TEXT NOT NULL CHECK (category IN ('roupa', 'calcado', 'perfume')))
   - `current_price` (NUMERIC(10,2) NOT NULL)
   - `lowest_price_90d` (NUMERIC(10,2) NOT NULL)
   - `original_price` (NUMERIC(10,2))
   - `clean_url` (TEXT NOT NULL)
   - `affiliate_url` (TEXT NOT NULL)
   - `image_url` (TEXT NOT NULL)
   - `blog_article_url` (TEXT)
   - `is_essential_checklist` (BOOLEAN DEFAULT false)
   - `is_full` (BOOLEAN DEFAULT true)
   - `seller_type` (TEXT NOT NULL CHECK (seller_type IN ('mercadolider_platinum', 'mercadolider_gold', 'official_store')))
   - `seller_name` (TEXT NOT NULL)
   - `rating_average` (NUMERIC(2,1) NOT NULL)
   - `rating_count` (INTEGER NOT NULL)
   - `coupon` (TEXT)
   - `stylist_verdict` (TEXT NOT NULL)
   - `gatilho_pre_compra` (TEXT NOT NULL)
   - `especificacoes` (JSONB DEFAULT '{}'::jsonb)
   - `is_active` (BOOLEAN DEFAULT true)
   - `created_at` (TIMESTAMPTZ DEFAULT now())
   - `updated_at` (TIMESTAMPTZ DEFAULT now())
4. Setup `set_updated_at` trigger on `fortunato.products`.
5. Create specialized indices:
   - Partial B-Tree indexes: `idx_fortunato_products_active`, `idx_fortunato_products_category`, `idx_fortunato_products_pillar`, `idx_fortunato_products_seller_type`, `idx_fortunato_products_checklist`.
   - GIN index on `especificacoes` using `jsonb_path_ops`:
     `CREATE INDEX idx_fortunato_products_especificacoes ON fortunato.products USING gin (especificacoes jsonb_path_ops);`
6. Create table `fortunato.affiliate_clicks`:
   - `id` (UUID PRIMARY KEY DEFAULT gen_random_uuid())
   - `product_id` (TEXT NOT NULL REFERENCES fortunato.products(id) ON DELETE CASCADE)
   - `source` (TEXT NOT NULL)
   - `reason` (TEXT)
   - `clicked_url` (TEXT)
   - `lead_id` (UUID)
   - `offer_id` (UUID)
   - `clicked_at` (TIMESTAMPTZ DEFAULT now())
7. Two Gates Defense (Strict GRANTs + RLS):
   - GRANT USAGE on schema `fortunato` to `anon`, `authenticated`, `service_role`.
   - `fortunato.products`:
     - Enable RLS.
     - `anon` and `authenticated`: GRANT SELECT.
     - RLS policy: SELECT allowed only WHERE `is_active = true`.
     - `service_role`: GRANT ALL, RLS policy unrestricted.
   - `fortunato.affiliate_clicks`:
     - Enable RLS.
     - `anon` and `authenticated`: GRANT INSERT only. REVOKE SELECT, UPDATE, DELETE.
     - RLS policy: INSERT allowed WITH CHECK (true). NO SELECT policy for anon/authenticated.
     - `service_role`: GRANT ALL, RLS policy unrestricted.
8. Canonical Seeds:
   - Insert all 12 Triplo Filtro products from `curatedCapsuleProducts.ts` (detailed in Explorer 1's handoff) with `ON CONFLICT (id) DO UPDATE SET ...`.
   - Populate `especificacoes` JSONB and `gatilho_pre_compra` with rich authentic values.

VERIFICATION:
- Verify SQL syntax and completeness.
- Execute test command `npx tsx tests/e2e_harness.ts` to ensure no regressions.
- Document changes, commands, and verification in `handoff.md`.

OUTPUT:
- Write your handoff report to `c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\worker_m1\handoff.md`.
- Keep heartbeat in `c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\worker_m1\progress.md`.
- When done, send a message to orchestrator.
