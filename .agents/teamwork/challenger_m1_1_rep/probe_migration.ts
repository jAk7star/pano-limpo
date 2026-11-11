/**
 * EMPIRICAL ADVERSARIAL CHALLENGE PROBE FOR MILESTONE 1
 * Targets: supabase/migrations/20261110000001_fortunato_affiliate_catalog_jsonb.sql
 * Validates DDL, Constraints, Indexes, Two Gates Defense (GRANTs + RLS), JSONB syntax, and Seed Data.
 */

import * as fs from 'fs';
import * as path from 'path';

interface ValidationResult {
  suite: string;
  probe: string;
  passed: boolean;
  error?: string;
  details?: any;
}

const results: ValidationResult[] = [];

function assertProbe(suite: string, probe: string, condition: boolean, errorMsg?: string, details?: any) {
  results.push({
    suite,
    probe,
    passed: condition,
    error: condition ? undefined : (errorMsg || 'Assertion failed'),
    details
  });
}

const migrationFilePath = path.resolve(process.cwd(), 'supabase/migrations/20261110000001_fortunato_affiliate_catalog_jsonb.sql');
const configTomlPath = path.resolve(process.cwd(), 'supabase/config.toml');

console.log('======================================================================');
console.log('  EMPIRICAL CHALLENGER PROBE — MILESTONE 1 (SUPABASE MIGRATION)        ');
console.log('======================================================================\n');

// 1. File existence and basic syntax
assertProbe('File System', 'Migration file exists', fs.existsSync(migrationFilePath), `File not found at ${migrationFilePath}`);
const sqlContent = fs.readFileSync(migrationFilePath, 'utf8');
assertProbe('File System', 'Migration file is non-empty (>1000 chars)', sqlContent.length > 1000, `File size is ${sqlContent.length}`);

// 2. Lexical & Structural Balance
function checkBalanced(text: string, openChar: string, closeChar: string): boolean {
  let depth = 0;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === openChar) depth++;
    else if (text[i] === closeChar) {
      depth--;
      if (depth < 0) return false;
    }
  }
  return depth === 0;
}

assertProbe('Lexical Structure', 'Balanced parentheses () in SQL', checkBalanced(sqlContent.replace(/'(?:''|[^'])*'/g, ''), '(', ')'));
const dollarQuoteMatches = sqlContent.match(/\$\$/g);
assertProbe('Lexical Structure', 'Balanced $$ function delimiter quotes', (dollarQuoteMatches?.length || 0) % 2 === 0);

// 3. Schema & Trigger DDL
assertProbe('DDL Schema', 'CREATE SCHEMA IF NOT EXISTS fortunato', sqlContent.includes('CREATE SCHEMA IF NOT EXISTS fortunato;'));
assertProbe('DDL Triggers', 'fortunato.set_updated_at() trigger function defined', /CREATE\s+OR\s+REPLACE\s+FUNCTION\s+fortunato\.set_updated_at\s*\(\s*\)/i.test(sqlContent));
assertProbe('DDL Triggers', 'trg_fortunato_products_updated_at trigger attached to fortunato.products', /CREATE\s+TRIGGER\s+trg_fortunato_products_updated_at\s+BEFORE\s+UPDATE\s+ON\s+fortunato\.products/i.test(sqlContent));

// 4. Products Table DDL & Strict Constraints
assertProbe('DDL Products Table', 'CREATE TABLE IF NOT EXISTS fortunato.products', /CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\s+fortunato\.products/i.test(sqlContent));

const requiredColumns = [
  { name: 'id', regex: /id\s+TEXT\s+PRIMARY\s+KEY/i },
  { name: 'title', regex: /title\s+TEXT\s+NOT\s+NULL/i },
  { name: 'name', regex: /name\s+TEXT\s+NOT\s+NULL/i },
  { name: 'slug', regex: /slug\s+TEXT\s+NOT\s+NULL\s+UNIQUE/i },
  { name: 'pillar', regex: /pillar\s+TEXT\s+NOT\s+NULL/i },
  { name: 'category', regex: /category\s+TEXT\s+NOT\s+NULL\s+CHECK\s*\(\s*category\s+IN\s*\(\s*'roupa'\s*,\s*'calcado'\s*,\s*'perfume'\s*\)\s*\)/i },
  { name: 'current_price', regex: /current_price\s+NUMERIC\(10,\s*2\)\s+NOT\s+NULL\s+CHECK\s*\(\s*current_price\s*>=\s*0\s*\)/i },
  { name: 'lowest_price_90d', regex: /lowest_price_90d\s+NUMERIC\(10,\s*2\)\s+NOT\s+NULL\s+CHECK\s*\(\s*lowest_price_90d\s*>=\s*0\s*\)/i },
  { name: 'original_price', regex: /original_price\s+NUMERIC\(10,\s*2\)\s+CHECK\s*\(\s*original_price\s+IS\s+NULL\s+OR\s+original_price\s*>=\s*0\s*\)/i },
  { name: 'clean_url', regex: /clean_url\s+TEXT\s+NOT\s+NULL/i },
  { name: 'affiliate_url', regex: /affiliate_url\s+TEXT\s+NOT\s+NULL/i },
  { name: 'image_url', regex: /image_url\s+TEXT\s+NOT\s+NULL/i },
  { name: 'blog_article_url', regex: /blog_article_url\s+TEXT/i },
  { name: 'is_essential_checklist', regex: /is_essential_checklist\s+BOOLEAN\s+NOT\s+NULL\s+DEFAULT\s+false/i },
  { name: 'is_full', regex: /is_full\s+BOOLEAN\s+NOT\s+NULL\s+DEFAULT\s+true/i },
  { name: 'seller_type', regex: /seller_type\s+TEXT\s+NOT\s+NULL\s+CHECK\s*\(\s*seller_type\s+IN\s*\(\s*'mercadolider_platinum'\s*,\s*'mercadolider_gold'\s*,\s*'official_store'\s*\)\s*\)/i },
  { name: 'seller_name', regex: /seller_name\s+TEXT\s+NOT\s+NULL/i },
  { name: 'rating_average', regex: /rating_average\s+NUMERIC\(2,\s*1\)\s+NOT\s+NULL\s+CHECK\s*\(\s*rating_average\s*>=\s*0\s+AND\s+rating_average\s*<=\s*5\.0\s*\)/i },
  { name: 'rating_count', regex: /rating_count\s+INTEGER\s+NOT\s+NULL\s+CHECK\s*\(\s*rating_count\s*>=\s*0\s*\)/i },
  { name: 'coupon', regex: /coupon\s+TEXT/i },
  { name: 'stylist_verdict', regex: /stylist_verdict\s+TEXT\s+NOT\s+NULL/i },
  { name: 'gatilho_pre_compra', regex: /gatilho_pre_compra\s+TEXT\s+NOT\s+NULL/i },
  { name: 'especificacoes', regex: /especificacoes\s+JSONB\s+NOT\s+NULL\s+DEFAULT\s+'\{\}'::jsonb/i },
  { name: 'is_active', regex: /is_active\s+BOOLEAN\s+NOT\s+NULL\s+DEFAULT\s+true/i },
  { name: 'created_at', regex: /created_at\s+TIMESTAMPTZ\s+NOT\s+NULL\s+DEFAULT\s+NOW\(\)/i },
  { name: 'updated_at', regex: /updated_at\s+TIMESTAMPTZ\s+NOT\s+NULL\s+DEFAULT\s+NOW\(\)/i }
];

for (const col of requiredColumns) {
  assertProbe('DDL Column Constraints', `Column fortunato.products.${col.name} matches specification`, col.regex.test(sqlContent));
}

// 5. Specialized Partial Indexes & GIN Index
const expectedIndexes = [
  { name: 'idx_fortunato_products_active', regex: /CREATE\s+INDEX\s+IF\s+NOT\s+EXISTS\s+idx_fortunato_products_active\s+ON\s+fortunato\.products\s*\(\s*is_active\s*\)\s+WHERE\s+is_active\s*=\s*true/i },
  { name: 'idx_fortunato_products_category', regex: /CREATE\s+INDEX\s+IF\s+NOT\s+EXISTS\s+idx_fortunato_products_category\s+ON\s+fortunato\.products\s*\(\s*category\s*\)\s+WHERE\s+is_active\s*=\s*true/i },
  { name: 'idx_fortunato_products_pillar', regex: /CREATE\s+INDEX\s+IF\s+NOT\s+EXISTS\s+idx_fortunato_products_pillar\s+ON\s+fortunato\.products\s*\(\s*pillar\s*\)\s+WHERE\s+is_active\s*=\s*true/i },
  { name: 'idx_fortunato_products_seller_type', regex: /CREATE\s+INDEX\s+IF\s+NOT\s+EXISTS\s+idx_fortunato_products_seller_type\s+ON\s+fortunato\.products\s*\(\s*seller_type\s*\)\s+WHERE\s+is_active\s*=\s*true/i },
  { name: 'idx_fortunato_products_checklist', regex: /CREATE\s+INDEX\s+IF\s+NOT\s+EXISTS\s+idx_fortunato_products_checklist\s+ON\s+fortunato\.products\s*\(\s*is_essential_checklist\s*\)\s+WHERE\s+is_essential_checklist\s*=\s*true\s+AND\s+is_active\s*=\s*true/i },
  { name: 'idx_fortunato_products_price', regex: /CREATE\s+INDEX\s+IF\s+NOT\s+EXISTS\s+idx_fortunato_products_price\s+ON\s+fortunato\.products\s*\(\s*current_price\s*\)\s+WHERE\s+is_active\s*=\s*true/i },
  { name: 'idx_fortunato_products_especificacoes (GIN jsonb_path_ops)', regex: /CREATE\s+INDEX\s+IF\s+NOT\s+EXISTS\s+idx_fortunato_products_especificacoes\s+ON\s+fortunato\.products\s+USING\s+GIN\s*\(\s*especificacoes\s+jsonb_path_ops\s*\)/i }
];

for (const idx of expectedIndexes) {
  assertProbe('Specialized Indices', `Index ${idx.name} correctly defined`, idx.regex.test(sqlContent));
}

// 6. Telemetry Table fortunato.affiliate_clicks
assertProbe('DDL Telemetry', 'CREATE TABLE IF NOT EXISTS fortunato.affiliate_clicks', /CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\s+fortunato\.affiliate_clicks/i.test(sqlContent));
assertProbe('DDL Telemetry', 'product_id FK REFERENCES fortunato.products(id) ON DELETE CASCADE', /product_id\s+TEXT\s+NOT\s+NULL\s+REFERENCES\s+fortunato\.products\s*\(\s*id\s*\)\s+ON\s+DELETE\s+CASCADE/i.test(sqlContent));
assertProbe('DDL Telemetry', 'source TEXT NOT NULL', /source\s+TEXT\s+NOT\s+NULL/i.test(sqlContent));
assertProbe('DDL Telemetry', 'clicked_at TIMESTAMPTZ DEFAULT NOW()', /clicked_at\s+TIMESTAMPTZ\s+NOT\s+NULL\s+DEFAULT\s+NOW\(\)/i.test(sqlContent));
assertProbe('DDL Telemetry', 'metadata JSONB DEFAULT \'{}\'::jsonb', /metadata\s+JSONB\s+DEFAULT\s+'\{\}'::jsonb/i.test(sqlContent));
assertProbe('DDL Telemetry', 'Telemetry indexes (product, clicked_at, source)',
  /idx_fortunato_clicks_product/i.test(sqlContent) &&
  /idx_fortunato_clicks_clicked_at/i.test(sqlContent) &&
  /idx_fortunato_clicks_source/i.test(sqlContent)
);

// 7. Two Gates Defense: Gate 1 (GRANTs)
assertProbe('Security: Gate 1 (GRANTs)', 'GRANT USAGE ON SCHEMA fortunato TO anon, authenticated, service_role', /GRANT\s+USAGE\s+ON\s+SCHEMA\s+fortunato\s+TO\s+anon,\s*authenticated,\s*service_role;/i.test(sqlContent));
assertProbe('Security: Gate 1 (GRANTs)', 'GRANT SELECT ON fortunato.products TO anon, authenticated', /GRANT\s+SELECT\s+ON\s+fortunato\.products\s+TO\s+anon,\s*authenticated;/i.test(sqlContent));
assertProbe('Security: Gate 1 (GRANTs)', 'GRANT ALL ON fortunato.products TO service_role', /GRANT\s+ALL\s+ON\s+fortunato\.products\s+TO\s+service_role;/i.test(sqlContent));
assertProbe('Security: Gate 1 (GRANTs)', 'REVOKE ALL ON fortunato.affiliate_clicks FROM anon, authenticated', /REVOKE\s+ALL\s+ON\s+fortunato\.affiliate_clicks\s+FROM\s+anon,\s*authenticated;/i.test(sqlContent));
assertProbe('Security: Gate 1 (GRANTs)', 'GRANT INSERT ON fortunato.affiliate_clicks TO anon, authenticated', /GRANT\s+INSERT\s+ON\s+fortunato\.affiliate_clicks\s+TO\s+anon,\s*authenticated;/i.test(sqlContent));
assertProbe('Security: Gate 1 (GRANTs)', 'GRANT ALL ON fortunato.affiliate_clicks TO service_role', /GRANT\s+ALL\s+ON\s+fortunato\.affiliate_clicks\s+TO\s+service_role;/i.test(sqlContent));

// Adversarial Security Check: Confirm anon/authenticated NEVER granted SELECT, UPDATE, DELETE on affiliate_clicks
const dangerousGrants = [
  /GRANT\s+(?:ALL|SELECT|UPDATE|DELETE).*\s+ON\s+fortunato\.affiliate_clicks\s+TO\s+[^;]*(?:anon|authenticated)/i,
  /GRANT\s+(?:ALL|INSERT|UPDATE|DELETE).*\s+ON\s+fortunato\.products\s+TO\s+[^;]*(?:anon|authenticated)/i
];
for (const dg of dangerousGrants) {
  assertProbe('Adversarial Security: Gate 1 Privileges', `Forbidden privilege not granted (${dg.source.slice(0, 45)})`, !dg.test(sqlContent));
}

// 8. Two Gates Defense: Gate 2 (RLS)
assertProbe('Security: Gate 2 (RLS)', 'ALTER TABLE fortunato.products ENABLE ROW LEVEL SECURITY', /ALTER\s+TABLE\s+fortunato\.products\s+ENABLE\s+ROW\s+LEVEL\s+SECURITY;/i.test(sqlContent));
assertProbe('Security: Gate 2 (RLS)', 'ALTER TABLE fortunato.affiliate_clicks ENABLE ROW LEVEL SECURITY', /ALTER\s+TABLE\s+fortunato\.affiliate_clicks\s+ENABLE\s+ROW\s+LEVEL\s+SECURITY;/i.test(sqlContent));
assertProbe('Security: Gate 2 (RLS)', 'Policy "Public read active products" checks (is_active = true)',
  /CREATE\s+POLICY\s+"Public read active products"\s+ON\s+fortunato\.products\s+FOR\s+SELECT\s+TO\s+anon,\s*authenticated\s+USING\s*\(\s*is_active\s*=\s*true\s*\);/i.test(sqlContent)
);
assertProbe('Security: Gate 2 (RLS)', 'Policy "Service role full control on products"',
  /CREATE\s+POLICY\s+"Service role full control on products"\s+ON\s+fortunato\.products\s+FOR\s+ALL\s+TO\s+service_role\s+USING\s*\(\s*true\s*\)\s+WITH\s+CHECK\s*\(\s*true\s*\);/i.test(sqlContent)
);
assertProbe('Security: Gate 2 (RLS)', 'Policy "Anon and auth insert affiliate click" permits INSERT WITH CHECK (true)',
  /CREATE\s+POLICY\s+"Anon and auth insert affiliate click"\s+ON\s+fortunato\.affiliate_clicks\s+FOR\s+INSERT\s+TO\s+anon,\s*authenticated\s+WITH\s+CHECK\s*\(\s*true\s*\);/i.test(sqlContent)
);
assertProbe('Security: Gate 2 (RLS)', 'Policy "Service role full control on affiliate clicks"',
  /CREATE\s+POLICY\s+"Service role full control on affiliate clicks"\s+ON\s+fortunato\.affiliate_clicks\s+FOR\s+ALL\s+TO\s+service_role\s+USING\s*\(\s*true\s*\)\s+WITH\s+CHECK\s*\(\s*true\s*\);/i.test(sqlContent)
);

// Adversarial Check: Ensure NO SELECT policy on affiliate_clicks for anon/authenticated
const unauthorizedClicksSelectPolicy = /CREATE\s+POLICY.*ON\s+fortunato\.affiliate_clicks\s+FOR\s+(?:SELECT|ALL)\s+TO\s+[^;]*(?:anon|authenticated)/i;
assertProbe('Adversarial Security: Gate 2 Blind Telemetry', 'Zero SELECT or ALL policies on affiliate_clicks for anon/auth', !unauthorizedClicksSelectPolicy.test(sqlContent));

// 9. Parse and Validate ALL 12 Seed Records
console.log('\n--- EXTRACTING & DEEP-PARSING SEED DATA ---');

// Extract the INSERT block:
const insertMatch = sqlContent.match(/INSERT\s+INTO\s+fortunato\.products\s*\(([\s\S]*?)\)\s*VALUES([\s\S]*?)ON\s+CONFLICT\s*\(\s*id\s*\)\s*DO\s+UPDATE\s+SET/i);
assertProbe('Seed Ingestion', 'INSERT INTO fortunato.products block detected', !!insertMatch);

if (insertMatch) {
  const rawCols = insertMatch[1].split(',').map(s => s.trim());
  const valuesBody = insertMatch[2].trim();

  // Parse tuples: each tuple is enclosed in parentheses: ( ... ),
  // We can match them by looking for lines starting with '(' followed by content until matching ')'
  const tupleRegex = /\(\s*'MLB\d+'[\s\S]*?\n\)/g;
  const rawTuples = valuesBody.match(tupleRegex) || [];

  assertProbe('Seed Ingestion', `Exactly 12 seed records found (found: ${rawTuples.length})`, rawTuples.length === 12);

  const parsedRecords: any[] = [];
  const requiredSeedIds = [
    'MLB3418529011', 'MLB3892716492', 'MLB3219847120', 'MLB3654129871',
    'MLB2981746201', 'MLB3129487190', 'MLB2891472910', 'MLB3198274019',
    'MLB3401928471', 'MLB3091827419', 'MLB3301928471', 'MLB2691820491'
  ];

  const seenIds = new Set<string>();
  const seenSlugs = new Set<string>();

  for (let idx = 0; idx < rawTuples.length; idx++) {
    const tupleStr = rawTuples[idx];
    
    // Extract ID
    const idMatch = tupleStr.match(/'(MLB\d+)'/);
    const id = idMatch ? idMatch[1] : `UNKNOWN_${idx}`;
    seenIds.add(id);

    // Extract JSONB block
    const jsonbMatch = tupleStr.match(/'(\{[^']*\})'::jsonb/);
    let jsonbParsed: any = null;
    let jsonbValid = false;
    let jsonbError = '';

    if (jsonbMatch) {
      try {
        jsonbParsed = JSON.parse(jsonbMatch[1]);
        jsonbValid = true;
      } catch (err: any) {
        jsonbError = err.message;
      }
    }

    assertProbe('Seed JSONB Validation', `Record [${id}] JSONB especificacoes parses cleanly with JSON.parse`, jsonbValid, jsonbError);

    // Extract Category
    const catMatch = tupleStr.match(/'(roupa|calcado|perfume)'/);
    const category = catMatch ? catMatch[1] : null;
    assertProbe('Seed Category Check', `Record [${id}] category is one of ('roupa', 'calcado', 'perfume')`, !!category);

    // Extract Seller Type
    const sellerTypeMatch = tupleStr.match(/'(mercadolider_platinum|mercadolider_gold|official_store)'/);
    const sellerType = sellerTypeMatch ? sellerTypeMatch[1] : null;
    assertProbe('Seed Seller Type Check', `Record [${id}] seller_type is valid MercadoLivre tier`, !!sellerType);

    // Extract Prices
    const priceMatches = tupleStr.match(/(\d+\.\d{2})/g);
    assertProbe('Seed Prices', `Record [${id}] has valid numeric prices`, !!priceMatches && priceMatches.length >= 2);
    if (priceMatches && priceMatches.length >= 2) {
      const currentPrice = parseFloat(priceMatches[0]);
      const lowest90d = parseFloat(priceMatches[1]);
      assertProbe('Seed Prices', `Record [${id}] current_price (${currentPrice}) >= 0`, currentPrice >= 0);
      assertProbe('Seed Prices', `Record [${id}] lowest_price_90d (${lowest90d}) >= 0`, lowest90d >= 0);
      assertProbe('Seed Prices', `Record [${id}] lowest_price_90d (${lowest90d}) <= current_price (${currentPrice})`, lowest90d <= currentPrice);
    }

    // Extract Rating
    const ratingMatch = tupleStr.match(/\b([345]\.\d)\b/);
    assertProbe('Seed Rating', `Record [${id}] rating_average is between 0.0 and 5.0`, !!ratingMatch && parseFloat(ratingMatch[1]) >= 0 && parseFloat(ratingMatch[1]) <= 5.0);

    // Extract URLs
    const cleanUrlMatch = tupleStr.match(/'(https:\/\/produto\.mercadolivre\.com\.br\/MLB-[^']+)'/);
    assertProbe('Seed Clean URL', `Record [${id}] has clean Mercado Livre product URL`, !!cleanUrlMatch);

    const affiliateUrlMatch = tupleStr.match(/'(https:\/\/produto\.mercadolivre\.com\.br\/MLB-[^']*\?matt_tool=elitebot)'/);
    assertProbe('Seed Affiliate URL', `Record [${id}] has affiliate URL tagged with matt_tool=elitebot`, !!affiliateUrlMatch);

    // Extract Slug
    const slugMatch = tupleStr.match(/'([a-z0-9-]+)'/g);
    // Find slug among matches
    let slug = '';
    if (slugMatch) {
      for (const sm of slugMatch) {
        const val = sm.replace(/'/g, '');
        if (val.includes('-') && !val.startsWith('http') && !val.startsWith('MLB')) {
          slug = val;
          break;
        }
      }
    }
    assertProbe('Seed Slug', `Record [${id}] has valid unique slug (${slug})`, slug.length > 0 && !seenSlugs.has(slug));
    if (slug) seenSlugs.add(slug);

    // Check Stylist Verdict & Gatilho Pre-Compra
    assertProbe('Seed Stylist Verdict', `Record [${id}] has authoritative stylist_verdict`, tupleStr.includes('Fibra pura') || tupleStr.includes('mistura nobre') || tupleStr.includes('Corte slim') || tupleStr.includes('Silhueta') || tupleStr.includes('Sola reta') || tupleStr.includes('Trama encorpada') || tupleStr.includes('Construção blaqueada') || tupleStr.includes('Ombreira leve') || tupleStr.includes('Tecido com tecnologia') || tupleStr.includes('Cano médio') || tupleStr.includes('Textura suede') || tupleStr.includes('Acorde Black Code'));
    assertProbe('Seed Gatilho Pre-Compra', `Record [${id}] contains consultative "Evite" or "Substitua" advice`, tupleStr.includes('Evite') || tupleStr.includes('Substitua'));

    // Check Envio Full
    assertProbe('Seed Envio Full', `Record [${id}] has is_full = true`, tupleStr.includes('true,') || tupleStr.includes('true\n'));

    // Specific JSONB Schema Attributes by Category
    if (jsonbParsed) {
      if (category === 'roupa') {
        assertProbe('Seed JSONB Attributes', `Record [${id} (${category})] contains materia_prima or composicao`, !!(jsonbParsed.materia_prima || jsonbParsed.composicao));
      } else if (category === 'calcado') {
        assertProbe('Seed JSONB Attributes', `Record [${id} (${category})] contains materia_prima and solado`, !!(jsonbParsed.materia_prima && jsonbParsed.solado));
      } else if (category === 'perfume') {
        assertProbe('Seed JSONB Attributes', `Record [${id} (${category})] contains familia_olfativa and volume`, !!(jsonbParsed.familia_olfativa && jsonbParsed.volume));
      }
    }
  }

  // Check all required 12 IDs present
  for (const reqId of requiredSeedIds) {
    assertProbe('Seed Set Coverage', `Required Triplo Filtro seed ID ${reqId} is present`, seenIds.has(reqId));
  }
}

// 10. ON CONFLICT (id) DO UPDATE SET Verification
const onConflictMatch = sqlContent.match(/ON\s+CONFLICT\s*\(\s*id\s*\)\s*DO\s+UPDATE\s+SET([\s\S]*?);/i);
assertProbe('Idempotence DDL', 'ON CONFLICT (id) DO UPDATE SET block defined', !!onConflictMatch);
if (onConflictMatch) {
  const updateAssignments = onConflictMatch[1].split(',').map(s => s.trim());
  const updatedColumns = updateAssignments.map(a => a.split('=')[0].trim());
  
  const expectedUpdateCols = [
    'title', 'name', 'slug', 'pillar', 'category', 'current_price', 'lowest_price_90d',
    'original_price', 'clean_url', 'affiliate_url', 'image_url', 'blog_article_url',
    'is_essential_checklist', 'is_full', 'seller_type', 'seller_name', 'rating_average',
    'rating_count', 'coupon', 'stylist_verdict', 'gatilho_pre_compra', 'especificacoes',
    'is_active', 'updated_at'
  ];

  for (const expCol of expectedUpdateCols) {
    assertProbe('Idempotence DO UPDATE', `DO UPDATE sets column ${expCol}`, updatedColumns.includes(expCol));
  }
}

// 11. Supabase Config.toml Schema Exposure
assertProbe('Config Toml', 'supabase/config.toml exists', fs.existsSync(configTomlPath));
if (fs.existsSync(configTomlPath)) {
  const tomlContent = fs.readFileSync(configTomlPath, 'utf8');
  assertProbe('Config Toml', 'schemas array exposes "fortunato"', /schemas\s*=\s*\[[^\]]*"fortunato"[^\]]*\]/.test(tomlContent));
  assertProbe('Config Toml', 'extra_search_path exposes "fortunato"', /extra_search_path\s*=\s*\[[^\]]*"fortunato"[^\]]*\]/.test(tomlContent));
}

// 12. Summarize Probes
console.log('\n======================================================================');
console.log('  PROBE RUNNER RESULTS SUMMARY                                        ');
console.log('======================================================================\n');

let passedCount = 0;
let failedCount = 0;
const failures: ValidationResult[] = [];

for (const r of results) {
  if (r.passed) {
    passedCount++;
  } else {
    failedCount++;
    failures.push(r);
    console.error(`❌ [FAIL] [${r.suite}] ${r.probe}: ${r.error}`);
  }
}

console.log(`\nTotal Probes Executed: ${results.length}`);
console.log(`Passed: ${passedCount}`);
console.log(`Failed: ${failedCount}`);

if (failedCount > 0) {
  console.error('\nSTATUS: VERDICT: REQUEST_CHANGES — Empirical probes detected failures.');
  process.exit(1);
} else {
  console.log('\n✅ STATUS: VERDICT: APPROVE — 100% Empirical probes passed without errors.');
  process.exit(0);
}
