import * as fs from 'fs';
import * as path from 'path';
import { CURATED_FISHED_PRODUCTS } from '../../../extension/src/data/curatedCapsuleProducts.ts';

const rootDir = process.cwd();
const migrationPath = path.resolve(rootDir, 'supabase/migrations/20261110000001_fortunato_affiliate_catalog_jsonb.sql');
const configTomlPath = path.resolve(rootDir, 'supabase/config.toml');

console.log('======================================================================');
console.log('  FORENSIC INTEGRITY AUDIT — MILESTONE 1 (SUPABASE MIGRATION & DDL)');
console.log('======================================================================\n');

let violations: string[] = [];
let passedChecks = 0;

function check(name: string, condition: boolean, detail: string) {
  if (condition) {
    passedChecks++;
    console.log(`[PASS] ${name}`);
  } else {
    violations.push(`${name}: ${detail}`);
    console.error(`[VIOLATION] ${name}: ${detail}`);
  }
}

// 1. File existence
check('Migration file exists', fs.existsSync(migrationPath), 'File not found at ' + migrationPath);
const sql = fs.readFileSync(migrationPath, 'utf8');

// 2. Facade / Dummy Implementation Detection
check('No empty/dummy function', !sql.includes('RETURN NULL;') && !sql.includes('RAISE EXCEPTION \'NotImplemented\''), 'Dummy function stub detected');
check('Real trigger function implementation', sql.includes('NEW.updated_at = NOW();') && sql.includes('RETURN NEW;'), 'Trigger function does not update timestamp');
check('Real trigger declaration', sql.includes('CREATE TRIGGER trg_fortunato_products_updated_at') && sql.includes('EXECUTE FUNCTION fortunato.set_updated_at();'), 'Trigger definition missing or invalid');

// 3. Schema & Table Structure
check('Schema fortunato created', /CREATE SCHEMA IF NOT EXISTS fortunato;/i.test(sql), 'CREATE SCHEMA missing');
check('Table fortunato.products created', /CREATE TABLE IF NOT EXISTS fortunato\.products/i.test(sql), 'CREATE TABLE products missing');
check('Table fortunato.affiliate_clicks created', /CREATE TABLE IF NOT EXISTS fortunato\.affiliate_clicks/i.test(sql), 'CREATE TABLE affiliate_clicks missing');

// 4. Columns in fortunato.products
const expectedColumns = [
  'id TEXT PRIMARY KEY',
  'title TEXT NOT NULL',
  'name TEXT NOT NULL',
  'slug TEXT NOT NULL UNIQUE',
  'pillar TEXT NOT NULL',
  'category TEXT NOT NULL CHECK (category IN (\'roupa\', \'calcado\', \'perfume\'))',
  'current_price NUMERIC(10,2) NOT NULL CHECK (current_price >= 0)',
  'lowest_price_90d NUMERIC(10,2) NOT NULL CHECK (lowest_price_90d >= 0)',
  'original_price NUMERIC(10,2) CHECK (original_price IS NULL OR original_price >= 0)',
  'clean_url TEXT NOT NULL',
  'affiliate_url TEXT NOT NULL',
  'image_url TEXT NOT NULL',
  'blog_article_url TEXT',
  'is_essential_checklist BOOLEAN NOT NULL DEFAULT false',
  'is_full BOOLEAN NOT NULL DEFAULT true',
  'seller_type TEXT NOT NULL CHECK (seller_type IN (\'mercadolider_platinum\', \'mercadolider_gold\', \'official_store\'))',
  'seller_name TEXT NOT NULL',
  'rating_average NUMERIC(2,1) NOT NULL CHECK (rating_average >= 0 AND rating_average <= 5.0)',
  'rating_count INTEGER NOT NULL CHECK (rating_count >= 0)',
  'coupon TEXT',
  'stylist_verdict TEXT NOT NULL',
  'gatilho_pre_compra TEXT NOT NULL',
  'especificacoes JSONB NOT NULL DEFAULT \'{}\'::jsonb',
  'is_active BOOLEAN NOT NULL DEFAULT true',
  'created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()',
  'updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()'
];

for (const col of expectedColumns) {
  const normCol = col.replace(/\s+/g, ' ').trim();
  const exists = sql.replace(/\s+/g, ' ').includes(normCol);
  check(`Column defined: ${col.split(' ')[0]}`, exists, `Expected column specification "${col}" not found`);
}

// 5. Specialized Indexes
const expectedIndexes = [
  'idx_fortunato_products_active',
  'idx_fortunato_products_category',
  'idx_fortunato_products_pillar',
  'idx_fortunato_products_seller_type',
  'idx_fortunato_products_checklist',
  'idx_fortunato_products_price',
  'idx_fortunato_products_especificacoes',
  'idx_fortunato_clicks_product',
  'idx_fortunato_clicks_clicked_at',
  'idx_fortunato_clicks_source'
];

for (const idx of expectedIndexes) {
  check(`Index defined: ${idx}`, sql.includes(idx), `Missing expected index ${idx}`);
}

check('GIN index uses jsonb_path_ops', sql.includes('USING GIN (especificacoes jsonb_path_ops)'), 'GIN index missing jsonb_path_ops operator class');

// 6. Two Gates Defense (Strict GRANTs + RLS)
// Gate 1: Privileges
check('GRANT USAGE on schema', sql.includes('GRANT USAGE ON SCHEMA fortunato TO anon, authenticated, service_role;'), 'Schema usage grant missing');
check('GRANT SELECT on products to anon/auth', sql.includes('GRANT SELECT ON fortunato.products TO anon, authenticated;'), 'SELECT grant on products missing');
check('GRANT ALL on products to service_role', sql.includes('GRANT ALL ON fortunato.products TO service_role;'), 'Service role grant on products missing');
check('REVOKE ALL on affiliate_clicks from anon/auth', sql.includes('REVOKE ALL ON fortunato.affiliate_clicks FROM anon, authenticated;'), 'Revoke on affiliate_clicks missing');
check('GRANT INSERT on affiliate_clicks to anon/auth', sql.includes('GRANT INSERT ON fortunato.affiliate_clicks TO anon, authenticated;'), 'INSERT grant on affiliate_clicks missing');
check('GRANT ALL on affiliate_clicks to service_role', sql.includes('GRANT ALL ON fortunato.affiliate_clicks TO service_role;'), 'Service role grant on affiliate_clicks missing');

// Ensure NO SELECT on affiliate_clicks granted to anon
const hasIllegalSelectClick = /GRANT\s+.*(ALL|SELECT).*\s+ON\s+(TABLE\s+)?fortunato\.affiliate_clicks\s+TO\s+.*(anon|authenticated)/i.test(sql);
check('No SELECT grant on affiliate_clicks for anon/auth', !hasIllegalSelectClick, 'Illegal SELECT grant found on affiliate_clicks for anon or authenticated');

// Gate 2: Row Level Security
check('RLS enabled on products', sql.includes('ALTER TABLE fortunato.products ENABLE ROW LEVEL SECURITY;'), 'RLS not enabled on products');
check('RLS enabled on affiliate_clicks', sql.includes('ALTER TABLE fortunato.affiliate_clicks ENABLE ROW LEVEL SECURITY;'), 'RLS not enabled on affiliate_clicks');

check('Policy: Public read active products', sql.includes('CREATE POLICY "Public read active products"') && sql.includes('USING (is_active = true)'), 'Public read policy missing or unconstrained');
check('Policy: Service role full control on products', sql.includes('CREATE POLICY "Service role full control on products"') && sql.includes('TO service_role'), 'Service role policy on products missing');
check('Policy: Anon and auth insert affiliate click', sql.includes('CREATE POLICY "Anon and auth insert affiliate click"') && sql.includes('FOR INSERT'), 'Anon insert policy on affiliate_clicks missing');
check('Policy: Service role full control on clicks', sql.includes('CREATE POLICY "Service role full control on affiliate clicks"') && sql.includes('TO service_role'), 'Service role policy on clicks missing');

// Verify NO SELECT policy for anon on affiliate_clicks
const hasSelectPolicyClicks = /CREATE\s+POLICY\s+.*ON\s+fortunato\.affiliate_clicks\s+FOR\s+SELECT\s+TO\s+.*(anon|authenticated)/i.test(sql);
check('No SELECT policy on affiliate_clicks for anon/auth', !hasSelectPolicyClicks, 'Illegal SELECT RLS policy found on affiliate_clicks');

// 7. Seed Data Integrity vs curatedCapsuleProducts.ts
check('Seeds use ON CONFLICT DO UPDATE', sql.includes('ON CONFLICT (id) DO UPDATE SET'), 'Seed upsert missing ON CONFLICT DO UPDATE');
check('Seeds update updated_at timestamp', sql.includes('updated_at = NOW();'), 'Seed update does not touch updated_at');

console.log(`\nValidating 12 Canonical Seed Products against curatedCapsuleProducts.ts...`);
const slugs = new Set<string>();

for (const prod of CURATED_FISHED_PRODUCTS) {
  const hasId = sql.includes(`'${prod.id}'`);
  check(`Seed ID present: ${prod.id}`, hasId, `Product ID ${prod.id} not found in migration`);

  const hasCleanUrl = sql.includes(prod.url);
  check(`Seed URL clean: ${prod.id}`, hasCleanUrl, `Clean URL mismatch for ${prod.id}`);

  const hasSeller = sql.includes(`'${prod.sellerName}'`);
  check(`Seed seller: ${prod.id} (${prod.sellerName})`, hasSeller, `Seller name mismatch for ${prod.id}`);

  const hasRating = sql.includes(`${prod.ratingAverage.toFixed(1)}`);
  check(`Seed rating: ${prod.id} (${prod.ratingAverage})`, hasRating, `Rating mismatch for ${prod.id}`);

  const hasPrice = sql.includes(`${prod.price.toFixed(2)}`);
  check(`Seed price: ${prod.id} (R$ ${prod.price})`, hasPrice, `Current price mismatch for ${prod.id}`);

  const hasLowestPrice = sql.includes(`${prod.lowestPrice90d.toFixed(2)}`);
  check(`Seed lowest price: ${prod.id} (R$ ${prod.lowestPrice90d})`, hasLowestPrice, `Lowest price mismatch for ${prod.id}`);
}

// 8. Extract and validate JSONB payloads from seeds
check('Table products has DEFAULT \'{}\'::jsonb', sql.includes('especificacoes JSONB NOT NULL DEFAULT \'{}\'::jsonb'), 'Products table missing default {} for especificacoes');
check('Table affiliate_clicks has DEFAULT \'{}\'::jsonb', sql.includes('metadata JSONB DEFAULT \'{}\'::jsonb'), 'Clicks table missing default {} for metadata');

const jsonMatches = sql.match(/'(\{[^']*\})'::jsonb/g) || [];
console.log(`\nFound ${jsonMatches.length} total JSONB blocks in migration SQL`);

// Filter out column defaults '{}'
const seedJsonbMatches = jsonMatches.filter(m => m !== "'{}'::jsonb");
check('All 12 products have rich JSONB especificacoes', seedJsonbMatches.length === 12, `Expected exactly 12 seed JSONB blocks, found ${seedJsonbMatches.length}`);

for (let i = 0; i < seedJsonbMatches.length; i++) {
  const raw = seedJsonbMatches[i].replace(/^'/, '').replace(/'::jsonb$/, '');
  try {
    const parsed = JSON.parse(raw);
    const keys = Object.keys(parsed);
    check(`Seed JSONB block ${i + 1} valid (${keys.join(', ')})`, keys.length >= 2, `JSONB payload too shallow: ${raw}`);
  } catch (err: any) {
    violations.push(`Seed JSONB block ${i + 1} malformed: ${err.message}`);
    console.error(`[VIOLATION] Seed JSONB block ${i + 1} malformed:`, err.message);
  }
}

// 9. Inspect config.toml
if (fs.existsSync(configTomlPath)) {
  const config = fs.readFileSync(configTomlPath, 'utf8');
  check('config.toml exposes fortunato schema', config.includes('"fortunato"') && config.includes('schemas = ['), 'Schema fortunato not exposed in config.toml');
  check('config.toml adds fortunato to extra_search_path', config.includes('"fortunato"') && config.includes('extra_search_path = ['), 'extra_search_path missing fortunato');
} else {
  violations.push('config.toml not found');
}

// Summary
console.log('\n======================================================================');
console.log(`AUDIT EXECUTION SUMMARY:`);
console.log(`- Passed Checks: ${passedChecks}`);
console.log(`- Violations Found: ${violations.length}`);
console.log('======================================================================');

if (violations.length > 0) {
  console.error('\nVERDICT: INTEGRITY VIOLATION');
  console.error('Details of violations:');
  violations.forEach((v, idx) => console.error(`  ${idx + 1}. ${v}`));
  process.exit(1);
} else {
  console.log('\nVERDICT: CLEAN');
  console.log('All PostgreSQL DDL, Two Gates Defense, and 12 Curated Seeds passed with 100% integrity.');
  process.exit(0);
}
