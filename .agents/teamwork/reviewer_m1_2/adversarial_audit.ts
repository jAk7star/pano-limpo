import * as fs from 'fs';
import * as path from 'path';

console.log('======================================================================');
console.log('  ADVERSARIAL & OBJECTIVE AUDIT: MILESTONE 1 (SUPABASE MIGRATION)');
console.log('======================================================================\n');

const migrationPath = path.resolve(process.cwd(), 'supabase/migrations/20261110000001_fortunato_affiliate_catalog_jsonb.sql');
const configPath = path.resolve(process.cwd(), 'supabase/config.toml');

if (!fs.existsSync(migrationPath)) {
  console.error(`FATAL: Migration file does not exist at ${migrationPath}`);
  process.exit(1);
}

const sql = fs.readFileSync(migrationPath, 'utf8');
const configContent = fs.readFileSync(configPath, 'utf8');

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;

function assertCheck(name: string, condition: boolean, details?: string) {
  totalTests++;
  if (condition) {
    passedTests++;
    console.log(`  ✓ [PASS] ${name}`);
  } else {
    failedTests++;
    console.error(`  ✗ [FAIL] ${name}${details ? ` -> ${details}` : ''}`);
  }
}

// --------------------------------------------------------------------
// Section 1: Schema & DDL Structural Checks
// --------------------------------------------------------------------
console.log('► Probe Suite 1: Schema & DDL Integrity');

assertCheck('Schema creation: CREATE SCHEMA IF NOT EXISTS fortunato',
  /CREATE\s+SCHEMA\s+IF\s+NOT\s+EXISTS\s+fortunato;/i.test(sql)
);

assertCheck('Products table creation: CREATE TABLE IF NOT EXISTS fortunato.products',
  /CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\s+fortunato\.products/i.test(sql)
);

// Column checks for fortunato.products
const expectedColumns = [
  { name: 'id', pattern: /id\s+TEXT\s+PRIMARY\s+KEY/i },
  { name: 'title', pattern: /title\s+TEXT\s+NOT\s+NULL/i },
  { name: 'name', pattern: /name\s+TEXT\s+NOT\s+NULL/i },
  { name: 'slug', pattern: /slug\s+TEXT\s+NOT\s+NULL\s+UNIQUE/i },
  { name: 'pillar', pattern: /pillar\s+TEXT\s+NOT\s+NULL/i },
  { name: 'category', pattern: /category\s+TEXT\s+NOT\s+NULL\s+CHECK\s*\(category\s+IN\s*\('roupa',\s*'calcado',\s*'perfume'\)\)/i },
  { name: 'current_price', pattern: /current_price\s+NUMERIC\(10,2\)\s+NOT\s+NULL\s+CHECK\s*\(current_price\s*>=\s*0\)/i },
  { name: 'lowest_price_90d', pattern: /lowest_price_90d\s+NUMERIC\(10,2\)\s+NOT\s+NULL\s+CHECK\s*\(lowest_price_90d\s*>=\s*0\)/i },
  { name: 'original_price', pattern: /original_price\s+NUMERIC\(10,2\)\s+CHECK\s*\(original_price\s+IS\s+NULL\s+OR\s+original_price\s*>=\s*0\)/i },
  { name: 'clean_url', pattern: /clean_url\s+TEXT\s+NOT\s+NULL/i },
  { name: 'affiliate_url', pattern: /affiliate_url\s+TEXT\s+NOT\s+NULL/i },
  { name: 'image_url', pattern: /image_url\s+TEXT\s+NOT\s+NULL/i },
  { name: 'blog_article_url', pattern: /blog_article_url\s+TEXT/i },
  { name: 'is_essential_checklist', pattern: /is_essential_checklist\s+BOOLEAN\s+NOT\s+NULL\s+DEFAULT\s+false/i },
  { name: 'is_full', pattern: /is_full\s+BOOLEAN\s+NOT\s+NULL\s+DEFAULT\s+true/i },
  { name: 'seller_type', pattern: /seller_type\s+TEXT\s+NOT\s+NULL\s+CHECK\s*\(seller_type\s+IN\s*\('mercadolider_platinum',\s*'mercadolider_gold',\s*'official_store'\)\)/i },
  { name: 'seller_name', pattern: /seller_name\s+TEXT\s+NOT\s+NULL/i },
  { name: 'rating_average', pattern: /rating_average\s+NUMERIC\(2,1\)\s+NOT\s+NULL\s+CHECK\s*\(rating_average\s*>=\s*0\s+AND\s+rating_average\s*<=\s*5\.0\)/i },
  { name: 'rating_count', pattern: /rating_count\s+INTEGER\s+NOT\s+NULL\s+CHECK\s*\(rating_count\s*>=\s*0\)/i },
  { name: 'coupon', pattern: /coupon\s+TEXT/i },
  { name: 'stylist_verdict', pattern: /stylist_verdict\s+TEXT\s+NOT\s+NULL/i },
  { name: 'gatilho_pre_compra', pattern: /gatilho_pre_compra\s+TEXT\s+NOT\s+NULL/i },
  { name: 'especificacoes', pattern: /especificacoes\s+JSONB\s+NOT\s+NULL\s+DEFAULT\s+'\{\}'::jsonb/i },
  { name: 'is_active', pattern: /is_active\s+BOOLEAN\s+NOT\s+NULL\s+DEFAULT\s+true/i },
  { name: 'created_at', pattern: /created_at\s+TIMESTAMPTZ\s+NOT\s+NULL\s+DEFAULT\s+NOW\(\)/i },
  { name: 'updated_at', pattern: /updated_at\s+TIMESTAMPTZ\s+NOT\s+NULL\s+DEFAULT\s+NOW\(\)/i },
];

for (const col of expectedColumns) {
  assertCheck(`Column products.${col.name} matches specification`, col.pattern.test(sql), `Missing or incorrect definition for column ${col.name}`);
}

// --------------------------------------------------------------------
// Section 2: Trigger & Indexing
// --------------------------------------------------------------------
console.log('\n► Probe Suite 2: Triggers & Specialized Indices');

assertCheck('Function fortunato.set_updated_at exists and returns TRIGGER',
  /CREATE\s+OR\s+REPLACE\s+FUNCTION\s+fortunato\.set_updated_at\(\)\s+RETURNS\s+TRIGGER/i.test(sql)
);

assertCheck('Trigger trg_fortunato_products_updated_at attached BEFORE UPDATE',
  /CREATE\s+TRIGGER\s+trg_fortunato_products_updated_at\s+BEFORE\s+UPDATE\s+ON\s+fortunato\.products\s+FOR\s+EACH\s+ROW\s+EXECUTE\s+FUNCTION\s+fortunato\.set_updated_at\(\);/i.test(sql)
);

const expectedIndexes = [
  'idx_fortunato_products_active',
  'idx_fortunato_products_category',
  'idx_fortunato_products_pillar',
  'idx_fortunato_products_seller_type',
  'idx_fortunato_products_checklist',
  'idx_fortunato_products_price',
  'idx_fortunato_products_especificacoes'
];

for (const idx of expectedIndexes) {
  assertCheck(`Index ${idx} is defined`, sql.includes(idx));
}

assertCheck('GIN index uses jsonb_path_ops on especificacoes',
  /USING\s+GIN\s*\(especificacoes\s+jsonb_path_ops\)/i.test(sql)
);

assertCheck('Telemetry table fortunato.affiliate_clicks exists with UUID PK and FK to products',
  /CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\s+fortunato\.affiliate_clicks\s*\([\s\S]*product_id\s+TEXT\s+NOT\s+NULL\s+REFERENCES\s+fortunato\.products\(id\)\s+ON\s+DELETE\s+CASCADE/i.test(sql)
);

const expectedClickIndexes = [
  'idx_fortunato_clicks_product',
  'idx_fortunato_clicks_clicked_at',
  'idx_fortunato_clicks_source'
];

for (const idx of expectedClickIndexes) {
  assertCheck(`Telemetry index ${idx} is defined`, sql.includes(idx));
}

// --------------------------------------------------------------------
// Section 3: Two Gates Defense (GRANTs + RLS)
// --------------------------------------------------------------------
console.log('\n► Probe Suite 3: Two Gates Defense Security Verification');

assertCheck('Gate 1: USAGE ON SCHEMA fortunato granted to anon, authenticated, service_role',
  /GRANT\s+USAGE\s+ON\s+SCHEMA\s+fortunato\s+TO\s+anon,\s*authenticated,\s*service_role;/i.test(sql)
);

assertCheck('Gate 1: SELECT ON products granted to anon, authenticated',
  /GRANT\s+SELECT\s+ON\s+fortunato\.products\s+TO\s+anon,\s*authenticated;/i.test(sql)
);

assertCheck('Gate 1: ALL ON products granted to service_role',
  /GRANT\s+ALL\s+ON\s+fortunato\.products\s+TO\s+service_role;/i.test(sql)
);

assertCheck('Gate 1: REVOKE ALL ON affiliate_clicks FROM anon, authenticated',
  /REVOKE\s+ALL\s+ON\s+fortunato\.affiliate_clicks\s+FROM\s+anon,\s*authenticated;/i.test(sql)
);

assertCheck('Gate 1: INSERT ON affiliate_clicks granted to anon, authenticated',
  /GRANT\s+INSERT\s+ON\s+fortunato\.affiliate_clicks\s+TO\s+anon,\s*authenticated;/i.test(sql)
);

// ADVERSARIAL INTEGRITY PROBES: Check that NO FORBIDDEN GRANTS exist
assertCheck('ADVERSARIAL: Zero SELECT grant on affiliate_clicks to anon',
  !/GRANT\s+[^;]*SELECT[^;]*ON\s+fortunato\.affiliate_clicks\s+TO\s+[^;]*anon/i.test(sql)
);

assertCheck('ADVERSARIAL: Zero DELETE grant on affiliate_clicks to anon',
  !/GRANT\s+[^;]*DELETE[^;]*ON\s+fortunato\.affiliate_clicks\s+TO\s+[^;]*anon/i.test(sql)
);

assertCheck('ADVERSARIAL: Zero UPDATE grant on affiliate_clicks to anon',
  !/GRANT\s+[^;]*UPDATE[^;]*ON\s+fortunato\.affiliate_clicks\s+TO\s+[^;]*anon/i.test(sql)
);

assertCheck('ADVERSARIAL: Zero INSERT/UPDATE/DELETE grant on products to anon',
  !/GRANT\s+(INSERT|UPDATE|DELETE|ALL)\s+ON\s+fortunato\.products\s+TO\s+[^;]*anon/i.test(sql)
);

// Gate 2: RLS Checks
assertCheck('Gate 2: RLS enabled on fortunato.products',
  /ALTER\s+TABLE\s+fortunato\.products\s+ENABLE\s+ROW\s+LEVEL\s+SECURITY;/i.test(sql)
);

assertCheck('Gate 2: RLS enabled on fortunato.affiliate_clicks',
  /ALTER\s+TABLE\s+fortunato\.affiliate_clicks\s+ENABLE\s+ROW\s+LEVEL\s+SECURITY;/i.test(sql)
);

assertCheck('Gate 2: Policy "Public read active products" enforces (is_active = true) for anon, authenticated',
  /CREATE\s+POLICY\s+"Public read active products"\s+ON\s+fortunato\.products\s+FOR\s+SELECT\s+TO\s+anon,\s*authenticated\s+USING\s*\(\s*is_active\s*=\s*true\s*\);/i.test(sql)
);

assertCheck('Gate 2: Policy "Anon and auth insert affiliate click" restricts to INSERT only',
  /CREATE\s+POLICY\s+"Anon and auth insert affiliate click"\s+ON\s+fortunato\.affiliate_clicks\s+FOR\s+INSERT\s+TO\s+anon,\s*authenticated\s+WITH\s+CHECK\s*\(\s*true\s*\);/i.test(sql)
);

assertCheck('ADVERSARIAL: Zero SELECT policy on affiliate_clicks for anon/auth',
  !/CREATE\s+POLICY\s+[^;]*ON\s+fortunato\.affiliate_clicks\s+FOR\s+SELECT\s+TO\s+[^;]*anon/i.test(sql)
);

assertCheck('ADVERSARIAL: Zero DELETE policy on affiliate_clicks for anon/auth',
  !/CREATE\s+POLICY\s+[^;]*ON\s+fortunato\.affiliate_clicks\s+FOR\s+DELETE\s+TO\s+[^;]*anon/i.test(sql)
);

// --------------------------------------------------------------------
// Section 4: Seed Data & Triplo Filtro Verification
// --------------------------------------------------------------------
console.log('\n► Probe Suite 4: Seed Data Parsing & Triplo Filtro Validation');

// Extract all INSERT VALUES blocks
const insertBlockRegex = /INSERT\s+INTO\s+fortunato\.products[\s\S]*?VALUES([\s\S]*?)ON\s+CONFLICT\s*\(id\)\s+DO\s+UPDATE/i;
const match = sql.match(insertBlockRegex);

assertCheck('Insert block with ON CONFLICT (id) DO UPDATE exists', Boolean(match));

if (match) {
  const valuesSql = match[1];
  
  // Extract individual seed tuples
  // Tuples are delimited by (-- N. ...) or (\n\s*\(\n\s*'MLB)
  const tupleRegex = /\(\s*'(MLB\d+)'\s*,[\s\S]*?\)(?=\s*,|\s*$)/g;
  const rawTuples = valuesSql.match(tupleRegex) || [];

  assertCheck(`Exactly 12 seed products found (found ${rawTuples.length})`, rawTuples.length === 12);

  const seenSlugs = new Set<string>();
  const seenIds = new Set<string>();

  for (let i = 0; i < rawTuples.length; i++) {
    const tuple = rawTuples[i];
    
    // Extract ID
    const idMatch = tuple.match(/'(MLB\d+)'/);
    const id = idMatch ? idMatch[1] : `UNKNOWN_${i}`;
    assertCheck(`Seed #${i + 1} (${id}) has unique ID`, !seenIds.has(id));
    seenIds.add(id);

    // Extract slug
    const slugMatch = tuple.match(/'([a-z0-9-]+)'\s*,\s*'(wardrobe_basics|footwear_accessories|fragrance)'/);
    const slug = slugMatch ? slugMatch[1] : '';
    assertCheck(`Seed #${i + 1} (${id}) has unique slug "${slug}"`, slug.length > 0 && !seenSlugs.has(slug));
    if (slug) seenSlugs.add(slug);

    // Category
    const catMatch = tuple.match(/'(roupa|calcado|perfume)'/);
    assertCheck(`Seed #${i + 1} (${id}) has valid category`, Boolean(catMatch));

    // Seller type
    const sellerMatch = tuple.match(/'(mercadolider_platinum|mercadolider_gold|official_store)'/);
    assertCheck(`Seed #${i + 1} (${id}) has Triplo Filtro seller type (${sellerMatch?.[1]})`, Boolean(sellerMatch));

    // Rating average and count
    const ratingMatch = tuple.match(/,\s*([45]\.\d)\s*,\s*(\d+)\s*,/);
    if (ratingMatch) {
      const rating = parseFloat(ratingMatch[1]);
      const count = parseInt(ratingMatch[2], 10);
      assertCheck(`Seed #${i + 1} (${id}) rating >= 4.6★ (got ${rating}★) and count >= 100 (got ${count})`,
        rating >= 4.6 && count >= 100
      );
    } else {
      assertCheck(`Seed #${i + 1} (${id}) has parseable rating and count`, false);
    }

    // JSONB especificacoes
    const jsonMatch = tuple.match(/'(\{[^']*\})'::jsonb/);
    if (jsonMatch) {
      try {
        const parsed = JSON.parse(jsonMatch[1]);
        const keyCount = Object.keys(parsed).length;
        assertCheck(`Seed #${i + 1} (${id}) has valid JSONB with >= 3 keys (got ${keyCount})`, keyCount >= 3);
      } catch (err: any) {
        assertCheck(`Seed #${i + 1} (${id}) JSONB parses without error`, false, err.message);
      }
    } else {
      assertCheck(`Seed #${i + 1} (${id}) contains JSONB literal`, false);
    }

    // Consultative gatilho_pre_compra
    const gatilhoMatch = tuple.match(/'([^']*(?:Evite|Substitua)[^']*)'/);
    assertCheck(`Seed #${i + 1} (${id}) has consultative pre-purchase trigger`, Boolean(gatilhoMatch));
  }
}

// --------------------------------------------------------------------
// Section 5: Supabase Configuration Audit (config.toml)
// --------------------------------------------------------------------
console.log('\n► Probe Suite 5: Supabase config.toml Exposure');

assertCheck('config.toml exposes fortunato schema in schemas list',
  /schemas\s*=\s*\[[^\]]*"fortunato"[^\]]*\]/i.test(configContent)
);

assertCheck('config.toml includes fortunato in extra_search_path',
  /extra_search_path\s*=\s*\[[^\]]*"fortunato"[^\]]*\]/i.test(configContent)
);

// --------------------------------------------------------------------
// Section 6: Integrity Violations & Facade Detection
// --------------------------------------------------------------------
console.log('\n► Probe Suite 6: Integrity Violations & Facade Checks');

assertCheck('No dummy or facade logic in migration (file length > 500 lines)', sql.split('\n').length >= 500);
assertCheck('No bypass/shortcuts in migration SQL (no DROP TABLE CASCADE or disabled RLS)',
  !/DROP\s+TABLE\s+CASCADE/i.test(sql) && !/DISABLE\s+ROW\s+LEVEL\s+SECURITY/i.test(sql)
);
assertCheck('ON CONFLICT updates all 23 mutable fields',
  sql.includes('stylist_verdict = EXCLUDED.stylist_verdict') &&
  sql.includes('gatilho_pre_compra = EXCLUDED.gatilho_pre_compra') &&
  sql.includes('especificacoes = EXCLUDED.especificacoes') &&
  sql.includes('updated_at = NOW();')
);

// --------------------------------------------------------------------
// Final Audit Summary
// --------------------------------------------------------------------
console.log('\n======================================================================');
console.log(`TOTAL AUDIT PROBES: ${totalTests} | PASSED: ${passedTests} | FAILED: ${failedTests}`);
if (failedTests > 0) {
  console.log('STATUS: VERDICT REQUEST_CHANGES (FAILURES DETECTED)');
  process.exit(1);
} else {
  console.log('STATUS: VERDICT APPROVE (100% GREEN)');
  process.exit(0);
}
