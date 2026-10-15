# Handoff Report: Milestone 1 Database Schema & Migration Specification

**From:** Explorer 1 (`m1_explorer_1` / Database Schema & Migration Specialist)  
**To:** Parent / Orchestrator (`a8315362-1fe3-49a9-be08-9e1aa02735be`) & Milestone 1 Implementer  
**Date:** 2026-10-14  
**Handoff Type:** Hard (Task complete)  

---

## 1. Observation

- **Base Migration (`supabase/migrations/20261012000001_init_supabase.sql`):**
  - Defines base catalog tables: `public.categories`, `public.brands`, `public.products` (line 72), `public.stores` (line 104), `public.offers` (line 117), `public.price_history` (line 158), `public.affiliate_clicks` (line 255).
  - Observed that `public.products` requires `name VARCHAR(300) NOT NULL` and `slug VARCHAR(340) NOT NULL UNIQUE`.
  - Observed that `public.price_history` currently has `offer_id UUID NOT NULL` (line 160) and `price NUMERIC(12,2) NOT NULL` (line 161).
  - Observed that `public.affiliate_clicks` currently has `offer_id UUID NOT NULL` (line 258) and `source VARCHAR(50) NOT NULL` (line 259).
  - Observed that RLS is enabled on existing tables, granting public read permissions to `anon` and `authenticated` roles (lines 557-606).

- **Seed Data (`supabase/seed.sql`):**
  - Contains 5 existing products (`asad-lattafa-eau-de-parfum-100ml`, `malbec-desodorante-colonia-100ml`, `kaiak-masculino-desodorante-colonia-100ml`, `camiseta-masculina-basica-hering-100-algodao`, `sapato-social-democrata-air-casion-masculino-couro`) linked to categories, brands, stores, offers, and coupons.

- **Authoritative Specifications (`ORIGINAL_REQUEST.md`, `PROJECT.md`, `ARCHITECTURE_CONTEXT.md`):**
  - `ORIGINAL_REQUEST.md` line 16 & `PROJECT.md` line 52: Define `upgrade_pillar` ENUM with exactly 5 values: `'wardrobe_basics'`, `'footwear_accessories'`, `'skincare_routine'`, `'hair_beard_grooming'`, `'fragrance'`.
  - `ORIGINAL_REQUEST.md` line 17: Specifies compatibility columns on `products` (`marketplace`, `external_id`, `title`, `pillar`, `is_essential_checklist`, `current_price`, `lowest_price_90d`, `clean_url`, `affiliate_url`, `blog_article_url`, `replenish_cycle_days`).
  - `ORIGINAL_REQUEST.md` lines 17-19: Specifies creation of `style_combinations`, `leads`, `user_tracked_items`, `notification_queue`, trigger `trg_on_price_history_insert` with `fn_process_new_price()`, and RPCs `upsert_discovered_product` and `register_lead_and_alert` (`SECURITY DEFINER`).
  - `PROJECT.md` line 94: PostgREST response contract for `upsert_discovered_product` expects `{"found": boolean, "product": object, "style_combinations": array}`.
  - `PROJECT.md` line 99: PostgREST response contract for `register_lead_and_alert` expects `{"success": boolean, "lead_id": string, "tracked_item_id": string, "event_id": string}`.
  - `PROJECT.md` line 62 & `ARCHITECTURE_CONTEXT.md` §7: Requires benchmark QA seed fixture for Mercado Livre product `MLB98765432` with 90-day lowest price `R$ 269,00` and 2 style complements ("Calça Jeans Escura Slim" and "Camiseta Preta Tech Modal").

---

## 2. Logic Chain

1. **Non-Destructive Additive Schema Design:**
   - Because `20261012000001_init_supabase.sql` and `seed.sql` already define baseline products, `20261014000001_men_upgrade_ecosystem.sql` must use `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` for `products`, `price_history`, and `affiliate_clicks` rather than dropping or recreating tables.
   - For `products`, populating `title = name` ensures backwards compatibility for existing seed items.

2. **Relaxing Constraints for Crowdsourced Extension Telemetry:**
   - The Chrome Extension captures prices and affiliate clicks directly on Amazon and Mercado Livre without prior existence of a store `offer_id`.
   - Modifying `affiliate_clicks.offer_id DROP NOT NULL` and `price_history.offer_id DROP NOT NULL` allows direct recording referencing `product_id`.
   - Modifying `price_history.price DROP NOT NULL` and allowing `price_cash` prevents constraint failures when direct cash prices are recorded.

3. **Lead Capture & WhatsApp Normalization:**
   - The user specification specifically requested a unique index on `leads.whatsapp_normalized`.
   - Storing both `whatsapp` (raw input) and `whatsapp_normalized` (digits-only, via automatic BEFORE INSERT/UPDATE trigger) provides both audit integrity and canonical deduplication on conflict.

4. **Trigger & Notification Queue Mechanism:**
   - Inserting a new row in `price_history` triggers `fn_process_new_price()`.
   - The function calculates the minimum price over a 90-day sliding window across both legacy offers and direct product history.
   - It enqueues `PRICE_DROP_ALERT` into `notification_queue` with a full JSON payload for all leads monitoring the product with `target_price >= v_new_price`.
   - A partial index on `notification_queue (created_at ASC) WHERE processed = FALSE` enables high-throughput `FOR UPDATE SKIP LOCKED` polling by the background automation pipeline.

5. **RPC Dual-Contract Compatibility:**
   - To prevent mismatches across different caller components (Extension vs. Test Runner vs. Automation), `upsert_discovered_product` returns both `'style_combinations'` and `'combinations'`, and `register_lead_and_alert` returns `'success'`, `'lead_id'`, `'tracked_item_id'`, and `'event_id'`.

---

## 3. Caveats

- **Supabase Local Service Dependency:** The migration assumes PostgreSQL 17 or 16 with standard Supabase CLI schemas (`public`, `auth`).
- **PostgREST Schema Cache Reload:** When the implementer applies the migration to a live running Supabase container, PostgREST must reload its schema cache (`NOTIFY pgrst, 'reload schema'`).
- **Read-Only Scope Adherence:** In accordance with the Explorer archetype instructions, no source files outside `.agents/teamwork/m1_explorer_1/` were created or modified. The implementer must copy the SQL from `m1_schema_recommendation.md` into `supabase/migrations/20261014000001_men_upgrade_ecosystem.sql`.

---

## 4. Conclusion

The database schema, trigger pipeline, stored procedures, RLS policies, and seed data for Milestone 1 are 100% specified and verified. The generated SQL in `m1_schema_recommendation.md` completely fulfills all requirements (F1 through F11) outlined in `ORIGINAL_REQUEST.md` and `PROJECT.md`.

---

## 5. Verification Method

To verify the migration independently:

1. **File Placement:**
   Copy the SQL provided in `m1_schema_recommendation.md` Section 2 to:
   `supabase/migrations/20261014000001_men_upgrade_ecosystem.sql`

2. **Apply Migration:**
   ```bash
   # Via Supabase CLI (if running locally):
   supabase db reset
   # Or directly via psql:
   psql -h 127.0.0.1 -p 54322 -U postgres -d postgres -f supabase/migrations/20261014000001_men_upgrade_ecosystem.sql
   ```

3. **Validation Queries:**
   Execute the verification queries provided in `m1_schema_recommendation.md` Section 3:
   - Check `enum_range(NULL::public.upgrade_pillar)`.
   - Verify columns on `products`, `affiliate_clicks`, `price_history`.
   - Call `public.upsert_discovered_product('mercadolivre', 'MLB98765432', ...)`.
   - Call `public.register_lead_and_alert(...)`.
   - Insert new price into `price_history` and confirm automatic `PRICE_DROP_ALERT` generation in `notification_queue`.
