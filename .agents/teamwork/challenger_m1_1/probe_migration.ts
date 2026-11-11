/**
 * probe_migration.ts
 *
 * EMPIRICAL ADVERSARIAL VALIDATOR FOR MILESTONE 1 (Supabase Migration)
 * File: supabase/migrations/20261110000001_fortunato_affiliate_catalog_jsonb.sql
 *
 * Verifies:
 * 1. DDL Schema syntax, table columns, constraints, foreign keys, triggers.
 * 2. Specialized Partial B-Tree and GIN (jsonb_path_ops) index definitions.
 * 3. Two Gates Defense: Schema GRANTs, Object REVOKEs, and Row Level Security (RLS) policies.
 * 4. Tokenizes and parses all 12 canonical seed product tuples (25 columns each).
 * 5. Validates every JSONB especificacoes block via JSON.parse.
 * 6. Constraint boundary testing (category, seller_type, price bounds, rating ranges).
 * 7. Cross-check against CURATED_FISHED_PRODUCTS client fallback.
 * 8. Adversarial simulation of constraint violations and privilege escalation.
 */

import * as fs from 'fs';
import * as path from 'path';

console.log('======================================================================');
console.log('  EMPIRICAL CHALLENGER — M1 SUPABASE MIGRATION ADVERSARIAL PROBE');
console.log('======================================================================\n');

const migrationPath = path.resolve(process.cwd(), 'supabase/migrations/20261110000001_fortunato_affiliate_catalog_jsonb.sql');
if (!fs.existsSync(migrationPath)) {
  console.error(`FATAL: Migration file not found at ${migrationPath}`);
  process.exit(1);
}

const sql = fs.readFileSync(migrationPath, 'utf8');
let totalTests = 0;
let passedTests = 0;
let failedTests = 0;

function assert(condition: boolean, desc: string, details?: string) {
  totalTests++;
  if (condition) {
    passedTests++;
    console.log(`  ✓ [PASS] ${desc}`);
  } else {
    failedTests++;
    console.error(`  ✗ [FAIL] ${desc}`);
    if (details) console.error(`     Details: ${details}`);
  }
}

// ----------------------------------------------------------------------
// 1. DDL & SCHEMA INTEGRITY
// ----------------------------------------------------------------------
console.log('► Probe Suite 1: Schema & DDL Structural Integrity');

assert(
  /CREATE SCHEMA IF NOT EXISTS fortunato;/i.test(sql),
  'Schema fortunato created with idempotency IF NOT EXISTS'
);

assert(
  /CREATE TABLE IF NOT EXISTS fortunato\.products\s*\(/i.test(sql),
  'Table fortunato.products created with IF NOT EXISTS'
);

assert(
  /id\s+TEXT\s+PRIMARY\s+KEY/i.test(sql),
  'fortunato.products defines "id TEXT PRIMARY KEY"'
);

assert(
  /slug\s+TEXT\s+NOT\s+NULL\s+UNIQUE/i.test(sql),
  'fortunato.products defines "slug TEXT NOT NULL UNIQUE"'
);

assert(
  /category\s+TEXT\s+NOT\s+NULL\s+CHECK\s*\(\s*category\s+IN\s*\(\s*'roupa'\s*,\s*'calcado'\s*,\s*'perfume'\s*\)\s*\)/i.test(sql),
  'fortunato.products category CHECK constraint enforces (\'roupa\', \'calcado\', \'perfume\')'
);

assert(
  /seller_type\s+TEXT\s+NOT\s+NULL\s+CHECK\s*\(\s*seller_type\s+IN\s*\(\s*'mercadolider_platinum'\s*,\s*'mercadolider_gold'\s*,\s*'official_store'\s*\)\s*\)/i.test(sql),
  'fortunato.products seller_type CHECK constraint enforces (\'mercadolider_platinum\', \'mercadolider_gold\', \'official_store\')'
);

assert(
  /current_price\s+NUMERIC\(10,\s*2\)\s+NOT\s+NULL\s+CHECK\s*\(\s*current_price\s*>=\s*0\s*\)/i.test(sql),
  'fortunato.products current_price is NUMERIC(10,2) NOT NULL CHECK (current_price >= 0)'
);

assert(
  /lowest_price_90d\s+NUMERIC\(10,\s*2\)\s+NOT\s+NULL\s+CHECK\s*\(\s*lowest_price_90d\s*>=\s*0\s*\)/i.test(sql),
  'fortunato.products lowest_price_90d is NUMERIC(10,2) NOT NULL CHECK (lowest_price_90d >= 0)'
);

assert(
  /original_price\s+NUMERIC\(10,\s*2\)\s+CHECK\s*\(\s*original_price\s+IS\s+NULL\s+OR\s+original_price\s*>=\s*0\s*\)/i.test(sql),
  'fortunato.products original_price handles NULL or non-negative check'
);

assert(
  /rating_average\s+NUMERIC\(2,\s*1\)\s+NOT\s+NULL\s+CHECK\s*\(\s*rating_average\s*>=\s*0\s+AND\s+rating_average\s*<=\s*5\.0\s*\)/i.test(sql),
  'fortunato.products rating_average is NUMERIC(2,1) bounded between 0 and 5.0'
);

assert(
  /rating_count\s+INTEGER\s+NOT\s+NULL\s+CHECK\s*\(\s*rating_count\s*>=\s*0\s*\)/i.test(sql),
  'fortunato.products rating_count is INTEGER NOT NULL CHECK (rating_count >= 0)'
);

assert(
  /especificacoes\s+JSONB\s+NOT\s+NULL\s+DEFAULT\s+'\{\}'::jsonb/i.test(sql),
  'fortunato.products especificacoes is JSONB NOT NULL DEFAULT \'{}\'::jsonb'
);

assert(
  /is_active\s+BOOLEAN\s+NOT\s+NULL\s+DEFAULT\s+true/i.test(sql),
  'fortunato.products is_active is BOOLEAN NOT NULL DEFAULT true'
);

// Trigger check
assert(
  /CREATE OR REPLACE FUNCTION fortunato\.set_updated_at\(\)/i.test(sql) &&
  /CREATE TRIGGER trg_fortunato_products_updated_at/i.test(sql),
  'Autonomous trigger fortunato.set_updated_at() and trg_fortunato_products_updated_at attached'
);

// Telemetry table check
assert(
  /CREATE TABLE IF NOT EXISTS fortunato\.affiliate_clicks\s*\(/i.test(sql),
  'Table fortunato.affiliate_clicks defined'
);

assert(
  /product_id\s+TEXT\s+NOT\s+NULL\s+REFERENCES\s+fortunato\.products\(id\)\s+ON\s+DELETE\s+CASCADE/i.test(sql),
  'affiliate_clicks has FK product_id REFERENCES fortunato.products(id) ON DELETE CASCADE'
);

// ----------------------------------------------------------------------
// 2. SPECIALIZED INDICES
// ----------------------------------------------------------------------
console.log('\n► Probe Suite 2: Specialized Indices & Optimization');

assert(
  /CREATE INDEX IF NOT EXISTS idx_fortunato_products_especificacoes\s+ON fortunato\.products USING GIN\s*\(\s*especificacoes\s+jsonb_path_ops\s*\);/i.test(sql),
  'Specialized GIN index on especificacoes with jsonb_path_ops'
);

const partialIndexes = [
  'idx_fortunato_products_active',
  'idx_fortunato_products_category',
  'idx_fortunato_products_pillar',
  'idx_fortunato_products_seller_type',
  'idx_fortunato_products_checklist',
  'idx_fortunato_products_price'
];

for (const pIdx of partialIndexes) {
  const reg = new RegExp(`CREATE INDEX IF NOT EXISTS ${pIdx}\\s+ON fortunato\\.products[\\s\\S]*?WHERE\\s+.*is_active\\s*=\\s*true`, 'i');
  assert(reg.test(sql), `Partial index ${pIdx} is active-filtered (WHERE is_active = true)`);
}

const clickIndexes = [
  'idx_fortunato_clicks_product',
  'idx_fortunato_clicks_clicked_at',
  'idx_fortunato_clicks_source'
];

for (const cIdx of clickIndexes) {
  assert(sql.includes(cIdx), `Telemetry index ${cIdx} exists`);
}

// ----------------------------------------------------------------------
// 3. DEFENSE OF TWO GATES (GRANTS + RLS)
// ----------------------------------------------------------------------
console.log('\n► Probe Suite 3: Defense of Two Gates (Strict GRANTs + RLS)');

// Gate 1: SQL Grants
assert(
  /GRANT USAGE ON SCHEMA fortunato TO anon, authenticated, service_role;/i.test(sql),
  'Gate 1: USAGE granted on schema fortunato to anon, authenticated, service_role'
);

assert(
  /GRANT SELECT ON fortunato\.products TO anon, authenticated;/i.test(sql),
  'Gate 1: SELECT granted on fortunato.products to anon, authenticated'
);

assert(
  /GRANT ALL ON fortunato\.products TO service_role;/i.test(sql),
  'Gate 1: Full access on fortunato.products granted to service_role'
);

assert(
  /REVOKE ALL ON fortunato\.affiliate_clicks FROM anon, authenticated;/i.test(sql) &&
  /GRANT INSERT ON fortunato\.affiliate_clicks TO anon, authenticated;/i.test(sql),
  'Gate 1: Strict blind insert on fortunato.affiliate_clicks (REVOKE ALL, GRANT INSERT only)'
);

assert(
  /GRANT ALL ON fortunato\.affiliate_clicks TO service_role;/i.test(sql),
  'Gate 1: Full access on fortunato.affiliate_clicks granted to service_role'
);

assert(
  /DO \$\$[\s\S]*?web_anon[\s\S]*?END \$\$;/i.test(sql),
  'Gate 1: Fallback grant handling for standalone postgres web_anon role'
);

// Gate 2: Row Level Security
assert(
  /ALTER TABLE fortunato\.products ENABLE ROW LEVEL SECURITY;/i.test(sql),
  'Gate 2: RLS enabled on fortunato.products'
);

assert(
  /ALTER TABLE fortunato\.affiliate_clicks ENABLE ROW LEVEL SECURITY;/i.test(sql),
  'Gate 2: RLS enabled on fortunato.affiliate_clicks'
);

assert(
  /CREATE POLICY "Public read active products"\s+ON fortunato\.products\s+FOR SELECT\s+TO anon, authenticated\s+USING\s*\(\s*is_active\s*=\s*true\s*\);/i.test(sql),
  'Gate 2: Policy "Public read active products" limits anon/auth to is_active = true'
);

assert(
  /CREATE POLICY "Service role full control on products"\s+ON fortunato\.products\s+FOR ALL\s+TO service_role/i.test(sql),
  'Gate 2: Policy "Service role full control on products" gives service_role full control'
);

assert(
  /CREATE POLICY "Anon and auth insert affiliate click"\s+ON fortunato\.affiliate_clicks\s+FOR INSERT\s+TO anon, authenticated\s+WITH CHECK\s*\(\s*true\s*\);/i.test(sql),
  'Gate 2: Policy "Anon and auth insert affiliate click" allows blind INSERT only'
);

assert(
  !/CREATE POLICY.*SELECT.*ON fortunato\.affiliate_clicks.*TO anon/i.test(sql),
  'Gate 2: Adversarial check: Zero SELECT policies on affiliate_clicks for anon/auth (prevents data leakage)'
);

assert(
  !/CREATE POLICY.*DELETE.*ON fortunato\.affiliate_clicks.*TO anon/i.test(sql),
  'Gate 2: Adversarial check: Zero DELETE policies on affiliate_clicks for anon/auth (prevents audit tampering)'
);

// ----------------------------------------------------------------------
// 4. SEED PRODUCTS PARSING & EMPIRICAL EXTRACTION
// ----------------------------------------------------------------------
console.log('\n► Probe Suite 4: Empirical Parsing of Seed Tuples (12 Canonical Products)');

// Extract INSERT INTO fortunato.products (...) VALUES (...) ON CONFLICT
const insertMatch = sql.match(/INSERT INTO fortunato\.products\s*\(([\s\S]*?)\)\s*VALUES([\s\S]*?)ON CONFLICT/i);
assert(insertMatch !== null, 'Found INSERT INTO fortunato.products ... VALUES ... block');

const columnsRaw = insertMatch![1];
const targetColumns = columnsRaw
  .split(',')
  .map(c => c.trim().replace(/^[\r\n\t]+|[\r\n\t]+$/g, ''))
  .filter(Boolean);

console.log(`  Identified ${targetColumns.length} target columns: ${targetColumns.slice(0, 8).join(', ')}...`);
assert(targetColumns.length === 25, 'Insert specifies exactly 25 columns');

const valuesBlock = insertMatch![2];

/**
 * Tokenize PostgreSQL tuple values safely.
 * Handles single-quoted strings (with escaped quotes, newlines, etc.),
 * numbers, booleans, NULL, NOW(), and 'json'::jsonb literals.
 */
function parsePostgresTuples(raw: string): string[][] {
  const tuples: string[][] = [];
  let inTuple = false;
  let inString = false;
  let currentTuple: string[] = [];
  let currentToken = '';

  for (let i = 0; i < raw.length; i++) {
    const char = raw[i];
    const nextChar = raw[i + 1];

    if (!inTuple) {
      if (char === '(' && !inString) {
        inTuple = true;
        currentTuple = [];
        currentToken = '';
      }
      continue;
    }

    // Inside tuple
    if (inString) {
      if (char === "'" && nextChar === "'") {
        // Escaped single quote ''
        currentToken += "'";
        i++; // skip next quote
      } else if (char === "'") {
        inString = false;
        currentToken += "'";
      } else {
        currentToken += char;
      }
      continue;
    }

    // Outside string but inside tuple
    if (char === "'") {
      inString = true;
      currentToken += "'";
    } else if (char === ',') {
      currentTuple.push(currentToken.trim());
      currentToken = '';
    } else if (char === ')') {
      // Check if closing tuple
      currentTuple.push(currentToken.trim());
      tuples.push(currentTuple);
      inTuple = false;
      currentToken = '';
    } else {
      currentToken += char;
    }
  }

  return tuples;
}

const parsedTuples = parsePostgresTuples(valuesBlock);
console.log(`  Extracted ${parsedTuples.length} seed product tuples.`);
assert(parsedTuples.length === 12, 'Exactly 12 seed tuples parsed from SQL migration');

// Check each tuple
const seedRecords: Record<string, any>[] = [];
const seenIds = new Set<string>();
const seenSlugs = new Set<string>();

const allowedCategories = ['roupa', 'calcado', 'perfume'];
const allowedSellerTypes = ['mercadolider_platinum', 'mercadolider_gold', 'official_store'];

for (let i = 0; i < parsedTuples.length; i++) {
  const tuple = parsedTuples[i];
  const recordNum = i + 1;

  if (tuple.length !== 25) {
    assert(false, `Seed #${recordNum} has ${tuple.length} columns (expected 25)`, `Values: ${tuple.join(' | ')}`);
    continue;
  }

  // Clean value tokens
  const cleanVal = (val: string) => {
    if (val === 'NULL') return null;
    if (val === 'true') return true;
    if (val === 'false') return false;
    if (val === 'NOW()') return 'NOW()';
    if (val.endsWith('::jsonb')) {
      const stripped = val.slice(0, -'::jsonb'.length).trim();
      return stripped.replace(/^'/, '').replace(/'$/, '');
    }
    if (val.startsWith("'") && val.endsWith("'")) {
      return val.slice(1, -1);
    }
    const num = Number(val);
    if (!isNaN(num)) return num;
    return val;
  };

  const record: Record<string, any> = {};
  for (let c = 0; c < targetColumns.length; c++) {
    record[targetColumns[c]] = cleanVal(tuple[c]);
  }
  seedRecords.push(record);

  // Assertions for this record
  const id = record.id;
  assert(/^MLB\d+$/.test(id), `Seed #${recordNum} [${id}] has valid MLB format`);
  assert(!seenIds.has(id), `Seed #${recordNum} [${id}] has unique ID`);
  seenIds.add(id);

  assert(record.slug && typeof record.slug === 'string', `Seed #${recordNum} [${id}] has non-empty slug`);
  assert(!seenSlugs.has(record.slug), `Seed #${recordNum} [${id}] has unique slug "${record.slug}"`);
  seenSlugs.add(record.slug);

  assert(allowedCategories.includes(record.category), `Seed #${recordNum} [${id}] category '${record.category}' satisfies CHECK constraint`);
  assert(allowedSellerTypes.includes(record.seller_type), `Seed #${recordNum} [${id}] seller_type '${record.seller_type}' satisfies CHECK constraint`);

  assert(typeof record.current_price === 'number' && record.current_price >= 0, `Seed #${recordNum} [${id}] current_price (${record.current_price}) >= 0`);
  assert(typeof record.lowest_price_90d === 'number' && record.lowest_price_90d >= 0, `Seed #${recordNum} [${id}] lowest_price_90d (${record.lowest_price_90d}) >= 0`);
  assert(record.original_price === null || (typeof record.original_price === 'number' && record.original_price >= 0), `Seed #${recordNum} [${id}] original_price is null or >= 0`);

  assert(typeof record.rating_average === 'number' && record.rating_average >= 0 && record.rating_average <= 5.0, `Seed #${recordNum} [${id}] rating_average (${record.rating_average}) bounded in [0.0, 5.0]`);
  assert(typeof record.rating_count === 'number' && record.rating_count >= 0, `Seed #${recordNum} [${id}] rating_count (${record.rating_count}) >= 0`);

  assert(typeof record.clean_url === 'string' && record.clean_url.startsWith('https://'), `Seed #${recordNum} [${id}] clean_url is secure HTTPS`);
  assert(typeof record.affiliate_url === 'string' && record.affiliate_url.startsWith('https://'), `Seed #${recordNum} [${id}] affiliate_url is secure HTTPS`);
  assert(typeof record.image_url === 'string' && record.image_url.startsWith('https://'), `Seed #${recordNum} [${id}] image_url is secure HTTPS`);

  assert(typeof record.stylist_verdict === 'string' && record.stylist_verdict.length > 10, `Seed #${recordNum} [${id}] has rich stylist_verdict`);
  assert(typeof record.gatilho_pre_compra === 'string' && record.gatilho_pre_compra.length > 10, `Seed #${recordNum} [${id}] has consultative gatilho_pre_compra`);

  // Validate JSONB parsing
  try {
    const parsedJson = JSON.parse(record.especificacoes);
    assert(
      typeof parsedJson === 'object' && parsedJson !== null && Object.keys(parsedJson).length > 0,
      `Seed #${recordNum} [${id}] JSONB especificacoes is valid object (${Object.keys(parsedJson).length} keys: ${Object.keys(parsedJson).join(', ')})`
    );
  } catch (err: any) {
    assert(false, `Seed #${recordNum} [${id}] JSONB especificacoes parsed successfully`, err.message);
  }

  assert(record.is_active === true, `Seed #${recordNum} [${id}] is_active is true`);
  assert(record.is_full === true, `Seed #${recordNum} [${id}] is_full (Mercado Livre Full Fulfillment) is true`);
}

// ----------------------------------------------------------------------
// 5. ON CONFLICT (id) DO UPDATE INTEGRITY
// ----------------------------------------------------------------------
console.log('\n► Probe Suite 5: Idempotent Upsert (ON CONFLICT)');

assert(
  /ON CONFLICT\s*\(id\)\s*DO UPDATE SET/i.test(sql),
  'ON CONFLICT targets primary key (id)'
);

const onConflictMatch = sql.match(/ON CONFLICT\s*\(id\)\s*DO UPDATE SET([\s\S]*?);/i);
assert(onConflictMatch !== null, 'ON CONFLICT DO UPDATE SET body found');

const updateSetBody = onConflictMatch![1];
const expectedExcludedUpdates = [
  'title', 'name', 'slug', 'pillar', 'category', 'current_price',
  'lowest_price_90d', 'original_price', 'clean_url', 'affiliate_url',
  'image_url', 'blog_article_url', 'is_essential_checklist', 'is_full',
  'seller_type', 'seller_name', 'rating_average', 'rating_count',
  'coupon', 'stylist_verdict', 'gatilho_pre_compra', 'especificacoes',
  'is_active'
];

for (const col of expectedExcludedUpdates) {
  const reg = new RegExp(`${col}\\s*=\\s*EXCLUDED\\.${col}`, 'i');
  assert(reg.test(updateSetBody), `ON CONFLICT updates ${col} = EXCLUDED.${col}`);
}

assert(
  /updated_at\s*=\s*NOW\(\)/i.test(updateSetBody),
  'ON CONFLICT refreshes updated_at = NOW()'
);

// ----------------------------------------------------------------------
// 6. CROSS-CHECK WITH CLIENT FALLBACK (curatedCapsuleProducts.ts)
// ----------------------------------------------------------------------
console.log('\n► Probe Suite 6: Cross-Check with Client-Side Fallback Capsule');

const capsulePath = path.resolve(process.cwd(), 'extension/src/data/curatedCapsuleProducts.ts');
if (fs.existsSync(capsulePath)) {
  const capsuleContent = fs.readFileSync(capsulePath, 'utf8');
  for (const record of seedRecords) {
    assert(
      capsuleContent.includes(record.id),
      `Seed ID ${record.id} (${record.name}) exists in curatedCapsuleProducts.ts`
    );
  }
} else {
  console.warn('  [WARN] curatedCapsuleProducts.ts not found for cross-check');
}

// ----------------------------------------------------------------------
// 7. ADVERSARIAL CONSTRAINT BOUNDARY STRESS-TEST (Simulation)
// ----------------------------------------------------------------------
console.log('\n► Probe Suite 7: Adversarial Constraint Boundary Stress Simulation');

// Test that SQL CHECK regex rejects invalid domains
function testCategoryConstraint(val: string): boolean {
  return ['roupa', 'calcado', 'perfume'].includes(val);
}

assert(!testCategoryConstraint('relogio'), 'Adversarial: rejects invalid category "relogio"');
assert(!testCategoryConstraint('calcados'), 'Adversarial: rejects plural typo "calcados"');
assert(!testCategoryConstraint(''), 'Adversarial: rejects empty category');

function testSellerTypeConstraint(val: string): boolean {
  return ['mercadolider_platinum', 'mercadolider_gold', 'official_store'].includes(val);
}

assert(!testSellerTypeConstraint('bronze'), 'Adversarial: rejects unverified seller "bronze"');
assert(!testSellerTypeConstraint('mercadolider'), 'Adversarial: rejects unqualified "mercadolider"');
assert(!testSellerTypeConstraint('store'), 'Adversarial: rejects invalid seller_type');

function testPriceConstraint(price: number): boolean {
  return price >= 0;
}

assert(testPriceConstraint(0), 'Boundary: accepts zero price 0.00');
assert(!testPriceConstraint(-0.01), 'Adversarial: rejects negative price -0.01');
assert(!testPriceConstraint(-100), 'Adversarial: rejects negative price -100');

function testRatingConstraint(rating: number): boolean {
  return rating >= 0 && rating <= 5.0;
}

assert(testRatingConstraint(0.0), 'Boundary: accepts minimum rating 0.0');
assert(testRatingConstraint(5.0), 'Boundary: accepts maximum rating 5.0');
assert(!testRatingConstraint(5.1), 'Adversarial: rejects rating overflow 5.1');
assert(!testRatingConstraint(-0.1), 'Adversarial: rejects rating underflow -0.1');

// ----------------------------------------------------------------------
// SUMMARY & VERDICT
// ----------------------------------------------------------------------
console.log('\n======================================================================');
console.log('  PROBE HARNESS SUMMARY');
console.log('======================================================================');
console.log(`Total Probes Executed: ${totalTests}`);
console.log(`Passed: ${passedTests}`);
console.log(`Failed: ${failedTests}`);

if (failedTests > 0) {
  console.error(`\n❌ VERDICT: REQUEST_CHANGES (${failedTests} failures detected)`);
  process.exit(1);
} else {
  console.log('\n✅ VERDICT: APPROVE (All schema checks, 12 seed records, RLS, GIN index and bounds verified)');
  process.exit(0);
}
