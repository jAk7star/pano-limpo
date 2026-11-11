## 2026-11-10T23:56:53Z
You are explorer_m4_1_gen3.
Working directory: c:\Users\Vaio\Documents\Elite-Bot
Your state folder: c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\explorer_m4_1_gen3\

MANDATORY: Read c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\ORIGINAL_REQUEST.md before starting work. Do NOT skip this step.
Read project scope at c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\orchestrator_affiliate_gen3\PROJECT.md.
Read predecessor handoff at c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\orchestrator_affiliate_gen2\handoff.md.

MISSION: Technical exploration and architecture design for Milestone 4: PO Ingestion CLI tool (`scripts/ingest-curated-product.ts`).

Scope & Tasks:
1. Inspect `supabase/migrations/20261110000001_fortunato_affiliate_catalog_jsonb.sql` to map all columns, CHECK constraints, and defaults of `fortunato.products`:
   - id, title, name, slug, pillar, category ('roupa' | 'calcado' | 'perfume')
   - current_price, lowest_price_90d, original_price
   - clean_url, affiliate_url, image_url, blog_article_url
   - is_essential_checklist, is_full
   - seller_type ('mercadolider_platinum' | 'mercadolider_gold' | 'official_store'), seller_name
   - rating_average (0.0 to 5.0), rating_count (>= 0)
   - coupon, stylist_verdict, gatilho_pre_compra
   - especificacoes (JSONB)
   - is_active (boolean)
2. Inspect `extension/src/services/api.ts` to examine the Supabase Cloud endpoint (`https://vkqzbedbobqaregtdcbz.supabase.co`), anon key (`sb_publishable_fUY2x3zERoVVTsdnZM10yQ__82yxoHV`), and PostgREST schema headers (`Accept-Profile: fortunato`, `Content-Profile: fortunato`).
3. Design CLI interface and argument parsing in TypeScript:
   - CLI flags: `--url`, `--affiliate-url`, `--title`, `--name`, `--slug`, `--category`, `--pillar`, `--price`, `--lowest-price-90d`, `--original-price`, `--image-url`, `--blog-url`, `--is-essential-checklist`, `--is-full`, `--seller-type`, `--seller-name`, `--rating-avg`, `--rating-count`, `--coupon`, `--stylist-verdict`, `--gatilho-pre-compra`, `--specs` (JSON string or key-value), `--file` (JSON input file), `--dry-run`, `--help`, `--service-key`.
   - Validation logic ensuring strict adherence to CHECK constraints before any network request.
   - PostgREST atomic upsert using native `fetch` with `Prefer: resolution=merge-duplicates,return=representation`.
4. Document the recommended architecture, schema mappings, and step-by-step implementation plan for the Worker in `c:\Users\Vaio\Documents\Elite-Bot\.agents\teamwork\explorer_m4_1_gen3\handoff.md`.

You are READ-ONLY. Do not modify or write source files. Communicate completion back to your orchestrator via send_message.
