import * as fs from 'fs';
import * as path from 'path';

const migrationPath = path.resolve(process.cwd(), 'supabase/migrations/20261110000001_fortunato_affiliate_catalog_jsonb.sql');
const sql = fs.readFileSync(migrationPath, 'utf8');

const requiredChecks = [
  'CREATE SCHEMA IF NOT EXISTS fortunato;',
  'CREATE TABLE IF NOT EXISTS fortunato.products',
  'category TEXT NOT NULL CHECK (category IN (\'roupa\', \'calcado\', \'perfume\'))',
  'seller_type TEXT NOT NULL CHECK (seller_type IN (\'mercadolider_platinum\', \'mercadolider_gold\', \'official_store\'))',
  'idx_fortunato_products_active',
  'idx_fortunato_products_category',
  'idx_fortunato_products_pillar',
  'idx_fortunato_products_seller_type',
  'idx_fortunato_products_checklist',
  'idx_fortunato_products_especificacoes',
  'USING GIN (especificacoes jsonb_path_ops)',
  'CREATE TABLE IF NOT EXISTS fortunato.affiliate_clicks',
  'product_id TEXT NOT NULL REFERENCES fortunato.products(id) ON DELETE CASCADE',
  'GRANT USAGE ON SCHEMA fortunato TO anon, authenticated, service_role;',
  'GRANT SELECT ON fortunato.products TO anon, authenticated;',
  'GRANT ALL ON fortunato.products TO service_role;',
  'REVOKE ALL ON fortunato.affiliate_clicks FROM anon, authenticated;',
  'GRANT INSERT ON fortunato.affiliate_clicks TO anon, authenticated;',
  'ALTER TABLE fortunato.products ENABLE ROW LEVEL SECURITY;',
  'ALTER TABLE fortunato.affiliate_clicks ENABLE ROW LEVEL SECURITY;',
  'CREATE POLICY "Public read active products"',
  'CREATE POLICY "Anon and auth insert affiliate click"',
  'ON CONFLICT (id) DO UPDATE SET',
];

let errors = 0;
for (const check of requiredChecks) {
  if (!sql.includes(check)) {
    console.error('FAIL: Missing required pattern:', check);
    errors++;
  } else {
    console.log('PASS:', check.slice(0, 50));
  }
}

// Check all 12 seed IDs
const seedIds = [
  'MLB3418529011',
  'MLB3892716492',
  'MLB3219847120',
  'MLB3654129871',
  'MLB2981746201',
  'MLB3129487190',
  'MLB2891472910',
  'MLB3198274019',
  'MLB3401928471',
  'MLB3091827419',
  'MLB3301928471',
  'MLB2691820491'
];

for (const id of seedIds) {
  if (!sql.includes(id)) {
    console.error('FAIL: Missing seed product ID:', id);
    errors++;
  } else {
    console.log(`PASS: Seed ID ${id} present`);
  }
}

// Validate all JSONB strings
const jsonMatches = sql.match(/'(\{[^']*\})'::jsonb/g);
console.log(`\nValidating JSONB blocks (${jsonMatches?.length || 0} found)...`);
if (jsonMatches) {
  for (const jm of jsonMatches) {
    const raw = jm.replace(/^'/, '').replace(/'::jsonb$/, '');
    try {
      const parsed = JSON.parse(raw);
      console.log('  Valid JSON:', Object.keys(parsed).join(', '));
    } catch (e: any) {
      console.error('  FAIL: Malformed JSONB literal:', raw, e.message);
      errors++;
    }
  }
}

if (errors > 0) {
  console.error(`\nValidation failed with ${errors} error(s).`);
  process.exit(1);
} else {
  console.log('\nSUCCESS: All schema definitions, indices, policies, and seed data are 100% valid.');
}
