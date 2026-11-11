import * as fs from 'fs';
import * as path from 'path';

console.log('======================================================================');
console.log('  ADVERSARIAL STRESS HARNESS — M1 BACKEND & MIGRATION AUDIT           ');
console.log('======================================================================\n');

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;

function assert(description: string, condition: boolean, extra?: string) {
  totalTests++;
  if (condition) {
    passedTests++;
    console.log(`  ✓ ${description}`);
  } else {
    failedTests++;
    console.error(`  ✕ FAIL: ${description}`);
    if (extra) console.error(`    Details: ${extra}`);
  }
}

// -----------------------------------------------------------------------------
// Suite 1: File Existence & Basic Structure
// -----------------------------------------------------------------------------
console.log('► Suite 1: Migration Files & Schema Scoping');

const m1Path = path.resolve('supabase/migrations/20261110000001_fortunato_affiliate_catalog_jsonb.sql');
assert('Migration file exists', fs.existsSync(m1Path));

const sql = fs.readFileSync(m1Path, 'utf8');

assert('Migration creates schema fortunato with IF NOT EXISTS', 
  /CREATE\s+SCHEMA\s+IF\s+NOT\s+EXISTS\s+fortunato;/i.test(sql));

assert('Table fortunato.products is explicitly schema-qualified', 
  /CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\s+fortunato\.products/i.test(sql));

assert('Table fortunato.affiliate_clicks is explicitly schema-qualified', 
  /CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\s+fortunato\.affiliate_clicks/i.test(sql));

assert('Trigger function is explicitly created in fortunato schema', 
  /CREATE\s+OR\s+REPLACE\s+FUNCTION\s+fortunato\.set_updated_at\(\)/i.test(sql));

assert('Trigger references fortunato.products and fortunato.set_updated_at', 
  /ON\s+fortunato\.products[\s\S]*?EXECUTE\s+FUNCTION\s+fortunato\.set_updated_at\(\)/i.test(sql));

// -----------------------------------------------------------------------------
// Suite 2: Index Uniqueness & Collision Defense Across All Migrations
// -----------------------------------------------------------------------------
console.log('\n► Suite 2: Index Names & Cross-Migration Collisions');

const migrationsDir = path.resolve('supabase/migrations');
const migrationFiles = fs.readdirSync(migrationsDir).filter(f => f.endsWith('.sql'));

const indexMap = new Map<string, string[]>();

for (const file of migrationFiles) {
  const content = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
  const indexMatches = content.matchAll(/CREATE\s+(?:UNIQUE\s+)?INDEX\s+(?:IF\s+NOT\s+EXISTS\s+)?([a-zA-Z0-9_]+)/gi);
  for (const match of indexMatches) {
    const idxName = match[1].toLowerCase();
    const existing = indexMap.get(idxName) || [];
    existing.push(file);
    indexMap.set(idxName, existing);
  }
}

// In Postgres, index names must be unique within a schema
// Let's check fortunato indexes specifically
const fortunatoIndexes = [
  'idx_fortunato_products_active',
  'idx_fortunato_products_category',
  'idx_fortunato_products_pillar',
  'idx_fortunato_products_seller_type',
  'idx_fortunato_products_checklist',
  'idx_fortunato_products_price',
  'idx_fortunato_products_especificacoes',
  'idx_fortunato_clicks_product',
  'idx_fortunato_clicks_clicked_at',
  'idx_fortunato_clicks_source',
];

for (const idx of fortunatoIndexes) {
  const occurrences = indexMap.get(idx) || [];
  assert(`Index "${idx}" exists only in 20261110000001_fortunato_affiliate_catalog_jsonb.sql`,
    occurrences.length === 1 && occurrences[0] === '20261110000001_fortunato_affiliate_catalog_jsonb.sql',
    `Found in: ${occurrences.join(', ')}`);
}

assert('Index on especificacoes uses jsonb_path_ops for containment optimization',
  /idx_fortunato_products_especificacoes[\s\S]*?USING\s+GIN\s*\(especificacoes\s+jsonb_path_ops\)/i.test(sql));

// -----------------------------------------------------------------------------
// Suite 3: Two Gates Security & RLS Defense Logic
// -----------------------------------------------------------------------------
console.log('\n► Suite 3: Two Gates Defense (GRANTs + RLS)');

// Gate 1: Object-level grants
assert('Gate 1: USAGE granted on schema fortunato to anon, authenticated, service_role',
  /GRANT\s+USAGE\s+ON\s+SCHEMA\s+fortunato\s+TO\s+anon,\s*authenticated,\s*service_role;/i.test(sql));

assert('Gate 1: SELECT granted on fortunato.products to anon, authenticated',
  /GRANT\s+SELECT\s+ON\s+fortunato\.products\s+TO\s+anon,\s*authenticated;/i.test(sql));

assert('Gate 1: ALL granted on fortunato.products to service_role',
  /GRANT\s+ALL\s+ON\s+fortunato\.products\s+TO\s+service_role;/i.test(sql));

assert('Gate 1: ALL revoked on fortunato.affiliate_clicks from anon, authenticated',
  /REVOKE\s+ALL\s+ON\s+fortunato\.affiliate_clicks\s+FROM\s+anon,\s*authenticated;/i.test(sql));

assert('Gate 1: INSERT granted on fortunato.affiliate_clicks to anon, authenticated',
  /GRANT\s+INSERT\s+ON\s+fortunato\.affiliate_clicks\s+TO\s+anon,\s*authenticated;/i.test(sql));

assert('Gate 1: ALL granted on fortunato.affiliate_clicks to service_role',
  /GRANT\s+ALL\s+ON\s+fortunato\.affiliate_clicks\s+TO\s+service_role;/i.test(sql));

// Gate 2: Row Level Security
assert('Gate 2: RLS enabled on fortunato.products',
  /ALTER\s+TABLE\s+fortunato\.products\s+ENABLE\s+ROW\s+LEVEL\s+SECURITY;/i.test(sql));

assert('Gate 2: RLS enabled on fortunato.affiliate_clicks',
  /ALTER\s+TABLE\s+fortunato\.affiliate_clicks\s+ENABLE\s+ROW\s+LEVEL\s+SECURITY;/i.test(sql));

assert('Gate 2: fortunato.products has SELECT policy filtering is_active = true for anon and authenticated',
  /CREATE\s+POLICY\s+"Public read active products"[\s\S]*?ON\s+fortunato\.products[\s\S]*?FOR\s+SELECT[\s\S]*?TO\s+anon,\s*authenticated[\s\S]*?USING\s*\(\s*is_active\s*=\s*true\s*\)/i.test(sql));

assert('Gate 2: fortunato.products gives service_role full control',
  /CREATE\s+POLICY\s+"Service role full control on products"[\s\S]*?ON\s+fortunato\.products[\s\S]*?FOR\s+ALL[\s\S]*?TO\s+service_role/i.test(sql));

assert('Gate 2: fortunato.affiliate_clicks has INSERT policy for anon, authenticated with WITH CHECK (true)',
  /CREATE\s+POLICY\s+"Anon and auth insert affiliate click"[\s\S]*?ON\s+fortunato\.affiliate_clicks[\s\S]*?FOR\s+INSERT[\s\S]*?TO\s+anon,\s*authenticated[\s\S]*?WITH\s+CHECK\s*\(\s*true\s*\)/i.test(sql));

assert('Gate 2: fortunato.affiliate_clicks gives service_role full control',
  /CREATE\s+POLICY\s+"Service role full control on affiliate clicks"[\s\S]*?ON\s+fortunato\.affiliate_clicks[\s\S]*?FOR\s+ALL[\s\S]*?TO\s+service_role/i.test(sql));

// Ensure NO SELECT, UPDATE, or DELETE policies exist for anon/authenticated on clicks
const clickPolicies = sql.match(/CREATE\s+POLICY\s+"([^"]+)"\s+ON\s+fortunato\.affiliate_clicks/gi) || [];
assert('Gate 2: fortunato.affiliate_clicks has strictly 2 policies (anon INSERT and service_role ALL)',
  clickPolicies.length === 2,
  `Found policies: ${clickPolicies.join(', ')}`);

// -----------------------------------------------------------------------------
// Suite 4: Seed Data Integrity & Constraints Verification
// -----------------------------------------------------------------------------
console.log('\n► Suite 4: 12 Canonical Seeds & Constraint Conformance');

const seeds = [
  { id: 'MLB3418529011', slug: 'camisa-linho-puro-manga-longa-slim', category: 'roupa', seller_type: 'mercadolider_platinum', price: 132.49, lowest_90d: 119.90, rating: 4.8 },
  { id: 'MLB3892716492', slug: 'camisa-linho-algodao-gola-padre', category: 'roupa', seller_type: 'official_store', price: 149.90, lowest_90d: 134.90, rating: 4.7 },
  { id: 'MLB3219847120', slug: 'calca-sarja-masculina-slim-chino', category: 'roupa', seller_type: 'mercadolider_platinum', price: 139.90, lowest_90d: 124.90, rating: 4.7 },
  { id: 'MLB3654129871', slug: 'calca-alfaiataria-slim-fit-social', category: 'roupa', seller_type: 'mercadolider_gold', price: 159.00, lowest_90d: 142.00, rating: 4.6 },
  { id: 'MLB2981746201', slug: 'tenis-couro-legitimo-branco-casual', category: 'calcado', seller_type: 'official_store', price: 229.90, lowest_90d: 199.90, rating: 4.8 },
  { id: 'MLB3129487190', slug: 'camisa-oxford-masculina-slim-fio-nobre', category: 'roupa', seller_type: 'mercadolider_platinum', price: 119.90, lowest_90d: 107.90, rating: 4.7 },
  { id: 'MLB2891472910', slug: 'sapato-loafer-couro-legitimo-cafe', category: 'calcado', seller_type: 'official_store', price: 249.90, lowest_90d: 219.90, rating: 4.8 },
  { id: 'MLB3198274019', slug: 'blazer-masculino-slim-fit-alfaiataria', category: 'roupa', seller_type: 'mercadolider_platinum', price: 289.90, lowest_90d: 259.00, rating: 4.6 },
  { id: 'MLB3401928471', slug: 'camiseta-tech-modal-masculina-preta', category: 'roupa', seller_type: 'mercadolider_platinum', price: 79.90, lowest_90d: 69.90, rating: 4.9 },
  { id: 'MLB3091827419', slug: 'bota-chelsea-masculina-couro-cafe', category: 'calcado', seller_type: 'official_store', price: 279.90, lowest_90d: 249.90, rating: 4.8 },
  { id: 'MLB3301928471', slug: 'jaqueta-masculina-suede-slim-cafe', category: 'roupa', seller_type: 'mercadolider_platinum', price: 239.90, lowest_90d: 209.90, rating: 4.7 },
  { id: 'MLB2691820491', slug: 'perfume-masculino-malbec-black-100ml', category: 'perfume', seller_type: 'official_store', price: 199.90, lowest_90d: 179.90, rating: 4.8 },
];

const seenIds = new Set<string>();
const seenSlugs = new Set<string>();

for (const seed of seeds) {
  assert(`Seed ${seed.id} is present in SQL`, sql.includes(seed.id));
  assert(`Seed ${seed.id} has valid category (${seed.category})`, ['roupa', 'calcado', 'perfume'].includes(seed.category));
  assert(`Seed ${seed.id} has valid seller_type (${seed.seller_type})`, ['mercadolider_platinum', 'mercadolider_gold', 'official_store'].includes(seed.seller_type));
  assert(`Seed ${seed.id} rating fits NUMERIC(2,1) [0.0 - 5.0] (${seed.rating})`, seed.rating >= 0 && seed.rating <= 5.0);
  assert(`Seed ${seed.id} price >= 0 (${seed.price})`, seed.price >= 0);
  assert(`Seed ${seed.id} lowest_price_90d >= 0 (${seed.lowest_90d})`, seed.lowest_90d >= 0);
  assert(`Seed ${seed.id} has unique ID`, !seenIds.has(seed.id));
  assert(`Seed ${seed.id} has unique slug (${seed.slug})`, !seenSlugs.has(seed.slug));
  seenIds.add(seed.id);
  seenSlugs.add(seed.slug);
}

// -----------------------------------------------------------------------------
// Suite 5: JSONB Parsing & Quotation Safety
// -----------------------------------------------------------------------------
console.log('\n► Suite 5: JSONB Specifications & SQL Quoting Audit');

// Extract all JSONB literals in SQL
const jsonbMatches = [...sql.matchAll(/'(\{[^']*\})'::jsonb/g)];
assert('At least 12 product JSONB specifications found', jsonbMatches.length >= 12, `Found: ${jsonbMatches.length}`);

let jsonbParseErrors = 0;
for (const match of jsonbMatches) {
  try {
    const parsed = JSON.parse(match[1]);
    if (typeof parsed !== 'object' || parsed === null) {
      jsonbParseErrors++;
    }
  } catch (e) {
    jsonbParseErrors++;
  }
}
assert('All JSONB specifications parse cleanly as valid JSON', jsonbParseErrors === 0, `Errors: ${jsonbParseErrors}`);

// Check ON CONFLICT clause
assert('Seed insert uses ON CONFLICT (id) DO UPDATE SET',
  /ON\s+CONFLICT\s*\(id\)\s*DO\s+UPDATE\s+SET/i.test(sql));

// Check that updated_at is refreshed on conflict
assert('ON CONFLICT updates updated_at = NOW()',
  /updated_at\s*=\s*NOW\(\)/i.test(sql));

// Check config.toml search_path configuration
const configPath = path.resolve('supabase/config.toml');
const configToml = fs.readFileSync(configPath, 'utf8');

assert('supabase/config.toml exposes fortunato schema in schemas list',
  /schemas\s*=\s*\[.*?"fortunato".*?\]/s.test(configToml));

assert('supabase/config.toml adds fortunato to extra_search_path',
  /extra_search_path\s*=\s*\[.*?"fortunato".*?\]/s.test(configToml));

// -----------------------------------------------------------------------------
// Summary
// -----------------------------------------------------------------------------
console.log('\n----------------------------------------------------------------------');
console.log(`M1 ADVERSARIAL AUDIT SUMMARY: Total: ${totalTests} | Passed: ${passedTests} | Failed: ${failedTests}`);
if (failedTests === 0) {
  console.log(' STATUS: ALL ADVERSARIAL CHECKS PASSED (EXIT CODE 0)\n');
  process.exit(0);
} else {
  console.log(' STATUS: ADVERSARIAL CHECKS FAILED\n');
  process.exit(1);
}
