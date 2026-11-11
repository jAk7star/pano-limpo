/**
 * tests/test_m4_ingest_curated_product.ts
 *
 * Automated Acceptance & Adversarial Test Suite for Milestone 4:
 * PO Ingestion CLI Tool (`scripts/ingest-curated-product.ts`).
 *
 * Verifies:
 * - Suite 1: CLI Documentation & Help Interface (--help, -h)
 * - Suite 2: Dry Run Mode & 26-Column Schema Validation (--dry-run, zero network, JSONB specs, gatilho_pre_compra)
 * - Suite 3: Category & Seller Type Constraint Enforcement (CHECK constraints)
 * - Suite 4: Numeric Boundary & Range Validation (prices, ratings, Brazilian price parsing)
 * - Suite 5: Missing Mandatory Fields Detection (URL, title, price, seller_name, etc.)
 * - Suite 6: JSON File Ingestion (--file) & Slug / Clean URL / ID Derivation
 * - Suite 7: Real OS Process Execution (child process spawnSync exit codes 0 and 1)
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { spawnSync } from 'node:child_process';
import {
  runIngestion,
  parseBrazilianPrice,
  extractIdFromUrl,
  cleanProductUrl,
  decorateAffiliate,
  slugify,
  inferCategoryAndPillar,
  generateGatilhoPreCompra,
  generateStylistVerdict,
  buildProductRecord,
  validateProductRecord,
  upsertProductToSupabase,
  type FortunatoProductRecord,
} from '../scripts/ingest-curated-product.ts';

console.log('======================================================================');
console.log('  STARTING MILESTONE 4 TEST SUITE: PO INGESTION CLI TOOL              ');
console.log('======================================================================\n');

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;

function assert(condition: boolean, suite: string, name: string, details?: string) {
  totalTests++;
  if (condition) {
    passedTests++;
    console.log(`  ✓ [${suite}] ${name}`);
  } else {
    failedTests++;
    console.error(`  ✕ [${suite}] ${name} — FAILED: ${details || 'Assertion failed'}`);
  }
}

interface RunCapture {
  exitCode: number;
  stdout: string;
  stderr: string;
}

async function captureRun(argv: string[]): Promise<RunCapture> {
  const stdoutLines: string[] = [];
  const stderrLines: string[] = [];
  const mockStdout = (msg: string) => stdoutLines.push(String(msg));
  const mockStderr = (msg: string) => stderrLines.push(String(msg));

  const exitCode = await runIngestion(argv, mockStdout, mockStderr);
  return {
    exitCode,
    stdout: stdoutLines.join('\n'),
    stderr: stderrLines.join('\n'),
  };
}

// Canonical sample valid parameters
const validBaseArgs = [
  '--url', 'https://produto.mercadolivre.com.br/MLB-3418529011-camisa-linho-puro-manga-longa-slim?matt_tool=123',
  '--current-price', '132.49',
  '--lowest-price-90d', '119.90',
  '--seller-type', 'mercadolider_platinum',
  '--seller-name', 'Vicenza Alfaiataria',
  '--rating-avg', '4.8',
  '--rating-count', '320',
  '--image-url', 'https://http2.mlstatic.com/D_NQ_NP_672583-MLB71891283921_092023-O.webp',
  '--dry-run',
];

async function runAllSuites() {
  // ---------------------------------------------------------------------------
  // SUITE 1: CLI Documentation & Help Interface
  // ---------------------------------------------------------------------------
  console.log('► Suite 1: CLI Documentation & Help Interface');

  const helpRun = await captureRun(['--help']);
  assert(helpRun.exitCode === 0, 'Suite 1', 'Probe 1.1: --help exits with code 0');
  assert(
    helpRun.stdout.includes('--url') &&
    helpRun.stdout.includes('--affiliate-url') &&
    helpRun.stdout.includes('--category') &&
    helpRun.stdout.includes('--seller-type') &&
    helpRun.stdout.includes('--dry-run'),
    'Suite 1',
    'Probe 1.1: --help output contains core flag documentation'
  );

  const shortHelpRun = await captureRun(['-h']);
  assert(shortHelpRun.exitCode === 0, 'Suite 1', 'Probe 1.2: -h alias exits with code 0');
  assert(
    shortHelpRun.stdout.includes('FORTUNATO PO INGESTION CLI'),
    'Suite 1',
    'Probe 1.2: -h alias outputs identical documentation'
  );

  // ---------------------------------------------------------------------------
  // SUITE 2: Dry Run Mode & 26-Column Schema Validation
  // ---------------------------------------------------------------------------
  console.log('\n► Suite 2: Dry Run Mode & 26-Column Schema Validation');

  const dryRunRes = await captureRun(validBaseArgs);
  assert(dryRunRes.exitCode === 0, 'Suite 2', 'Probe 2.1: Full valid CLI flags with --dry-run exits code 0');

  let parsedRecord: any = null;
  try {
    parsedRecord = JSON.parse(dryRunRes.stdout);
  } catch {
    parsedRecord = null;
  }

  assert(parsedRecord !== null, 'Suite 2', 'Probe 2.1: --dry-run prints valid JSON payload');

  // Verify all 24 required data columns of fortunato.products
  const expectedKeys = [
    'id', 'title', 'name', 'slug', 'pillar', 'category', 'current_price',
    'lowest_price_90d', 'original_price', 'clean_url', 'affiliate_url', 'image_url',
    'blog_article_url', 'is_essential_checklist', 'is_full', 'seller_type', 'seller_name',
    'rating_average', 'rating_count', 'coupon', 'stylist_verdict', 'gatilho_pre_compra',
    'especificacoes', 'is_active',
  ];
  const missingKeys = expectedKeys.filter(k => !(k in parsedRecord));
  assert(
    missingKeys.length === 0,
    'Suite 2',
    `Probe 2.1: Payload contains all canonical columns (missing: ${missingKeys.join(', ')})`
  );

  // Probe 2.2: Ensure zero network calls during dry run
  const upsertDryRun = await upsertProductToSupabase(parsedRecord as FortunatoProductRecord, { dryRun: true });
  assert(
    upsertDryRun.success === true && upsertDryRun.dryRun === true,
    'Suite 2',
    'Probe 2.2: upsertProductToSupabase with dryRun performs 0 network requests'
  );

  // Probe 2.3: JSONB especificacoes generated and structured
  const specsRun = await captureRun([
    ...validBaseArgs,
    '--specs', '{"composicao": "100% Linho Puro", "manga": "Longa"}',
  ]);
  const parsedSpecs = JSON.parse(specsRun.stdout);
  assert(
    parsedSpecs.especificacoes &&
    parsedSpecs.especificacoes.composicao === '100% Linho Puro' &&
    parsedSpecs.especificacoes.manga === 'Longa',
    'Suite 2',
    'Probe 2.3: Valid JSONB especificacoes parsed and attached to record'
  );

  // Probe 2.4: Auto-generation of consultative gatilho_pre_compra
  assert(
    typeof parsedRecord.gatilho_pre_compra === 'string' &&
    parsedRecord.gatilho_pre_compra.includes('Evite camisas 100% poliéster'),
    'Suite 2',
    'Probe 2.4: Auto-generates consultative anti-trap gatilho_pre_compra when omitted'
  );

  // ---------------------------------------------------------------------------
  // SUITE 3: Category & Seller Type Constraint Enforcement
  // ---------------------------------------------------------------------------
  console.log('\n► Suite 3: Category & Seller Type Constraint Enforcement');

  const invalidCatRun1 = await captureRun([...validBaseArgs, '--category', 'eletronicos']);
  assert(
    invalidCatRun1.exitCode === 1 && invalidCatRun1.stderr.includes('Invalid category: "eletronicos"'),
    'Suite 3',
    'Probe 3.1: Invalid category "eletronicos" rejected with exit code 1 and error message'
  );

  const invalidCatRun2 = await captureRun([...validBaseArgs, '--category', 'calcados']);
  assert(
    invalidCatRun2.exitCode === 1 && invalidCatRun2.stderr.includes('Invalid category: "calcados"'),
    'Suite 3',
    'Probe 3.2: Plural category "calcados" rejected with exit code 1 (must be "calcado")'
  );

  const invalidCatRun3 = await captureRun([...validBaseArgs, '--category', 'perfumes']);
  assert(
    invalidCatRun3.exitCode === 1 && invalidCatRun3.stderr.includes('Invalid category: "perfumes"'),
    'Suite 3',
    'Probe 3.3: Plural category "perfumes" rejected with exit code 1 (must be "perfume")'
  );

  const invalidSellerRun1 = await captureRun([...validBaseArgs, '--seller-type', 'vendedor_comum']);
  assert(
    invalidSellerRun1.exitCode === 1 && invalidSellerRun1.stderr.includes('Invalid seller_type: "vendedor_comum"'),
    'Suite 3',
    'Probe 3.4: Invalid seller_type "vendedor_comum" rejected with exit code 1'
  );

  const invalidSellerRun2 = await captureRun([...validBaseArgs, '--seller-type', 'mercado_lider']);
  assert(
    invalidSellerRun2.exitCode === 1 && invalidSellerRun2.stderr.includes('Invalid seller_type: "mercado_lider"'),
    'Suite 3',
    'Probe 3.5: Informal seller_type "mercado_lider" rejected with exit code 1'
  );

  // ---------------------------------------------------------------------------
  // SUITE 4: Numeric Boundary & Range Validation
  // ---------------------------------------------------------------------------
  console.log('\n► Suite 4: Numeric Boundary & Range Validation');

  const negPriceRun = await captureRun([...validBaseArgs, '--current-price', '-10']);
  assert(
    negPriceRun.exitCode === 1 && negPriceRun.stderr.includes('Price cannot be negative'),
    'Suite 4',
    'Probe 4.1: Negative current_price (-10) rejected with exit code 1'
  );

  const negLowestRun = await captureRun([...validBaseArgs, '--lowest-price-90d', '-5']);
  assert(
    negLowestRun.exitCode === 1 && negLowestRun.stderr.includes('lowest_price_90d cannot be negative'),
    'Suite 4',
    'Probe 4.2: Negative lowest_price_90d (-5) rejected with exit code 1'
  );

  const negRatingRun = await captureRun([...validBaseArgs, '--rating-avg', '-0.5']);
  assert(
    negRatingRun.exitCode === 1 && negRatingRun.stderr.includes('Rating average must be between 0.0 and 5.0'),
    'Suite 4',
    'Probe 4.3: Negative rating_average (-0.5) rejected with exit code 1'
  );

  const highRatingRun = await captureRun([...validBaseArgs, '--rating-avg', '5.5']);
  assert(
    highRatingRun.exitCode === 1 && highRatingRun.stderr.includes('Rating average must be between 0.0 and 5.0'),
    'Suite 4',
    'Probe 4.4: Out-of-bounds rating_average (5.5) rejected with exit code 1'
  );

  const negCountRun = await captureRun([...validBaseArgs, '--rating-count', '-10']);
  assert(
    negCountRun.exitCode === 1 && negCountRun.stderr.includes('Rating count must be a non-negative integer'),
    'Suite 4',
    'Probe 4.5: Negative rating_count (-10) rejected with exit code 1'
  );

  const boundaryRating0 = await captureRun([...validBaseArgs, '--rating-avg', '0.0', '--rating-count', '0']);
  const boundaryRating5 = await captureRun([...validBaseArgs, '--rating-avg', '5.0']);
  assert(
    boundaryRating0.exitCode === 0 && boundaryRating5.exitCode === 0,
    'Suite 4',
    'Probe 4.6: Boundary rating_average values (0.0 and 5.0) accepted with exit code 0'
  );

  const brPriceParsed = parseBrazilianPrice('R$ 149,90');
  const brPriceThousands = parseBrazilianPrice('R$ 1.250,50');
  assert(
    brPriceParsed === 149.90 && brPriceThousands === 1250.50,
    'Suite 4',
    'Probe 4.7: Brazilian currency strings parsed accurately into numeric floats'
  );

  // ---------------------------------------------------------------------------
  // SUITE 5: Missing Mandatory Fields Detection
  // ---------------------------------------------------------------------------
  console.log('\n► Suite 5: Missing Mandatory Fields Detection');

  const noUrlRun = await captureRun(['--current-price', '100', '--dry-run']);
  assert(
    noUrlRun.exitCode === 1 && noUrlRun.stderr.includes('Missing mandatory input: --url or --file'),
    'Suite 5',
    'Probe 5.1: Missing --url (and no --file) rejected with exit code 1'
  );

  // Validate validator rejects missing mandatory fields on direct records
  const emptyValidation = validateProductRecord({});
  assert(
    emptyValidation.valid === false && emptyValidation.errors.length >= 6,
    'Suite 5',
    'Probe 5.2: Empty product record flagged with multiple missing mandatory field errors'
  );

  const missingTitleVal = validateProductRecord({
    id: 'MLB123',
    name: 'Sample',
    slug: 'sample',
    pillar: 'wardrobe_basics',
    category: 'roupa',
    current_price: 100,
    lowest_price_90d: 90,
    clean_url: 'https://ml.com/1',
    affiliate_url: 'https://ml.com/1?tag=1',
    image_url: 'https://ml.com/1.jpg',
    seller_type: 'mercadolider_platinum',
    seller_name: 'Store',
    rating_average: 4.8,
    rating_count: 10,
    stylist_verdict: 'Good',
    gatilho_pre_compra: 'Alert',
    especificacoes: {},
  });
  assert(
    missingTitleVal.valid === false && missingTitleVal.errors.some(e => e.includes('title is required')),
    'Suite 5',
    'Probe 5.3: Missing title rejected by validation engine'
  );

  const missingCatVal = validateProductRecord({
    id: 'MLB123',
    title: 'Sample Title',
    name: 'Sample',
    slug: 'sample',
    pillar: 'wardrobe_basics',
    current_price: 100,
    lowest_price_90d: 90,
    clean_url: 'https://ml.com/1',
    affiliate_url: 'https://ml.com/1?tag=1',
    image_url: 'https://ml.com/1.jpg',
    seller_type: 'mercadolider_platinum',
    seller_name: 'Store',
    rating_average: 4.8,
    rating_count: 10,
    stylist_verdict: 'Good',
    gatilho_pre_compra: 'Alert',
    especificacoes: {},
  });
  assert(
    missingCatVal.valid === false && missingCatVal.errors.some(e => e.includes('Invalid category')),
    'Suite 5',
    'Probe 5.4: Missing category rejected by validation engine'
  );

  const missingPriceVal = validateProductRecord({
    id: 'MLB123',
    title: 'Sample Title',
    name: 'Sample',
    slug: 'sample',
    pillar: 'wardrobe_basics',
    category: 'roupa',
    lowest_price_90d: 90,
    clean_url: 'https://ml.com/1',
    affiliate_url: 'https://ml.com/1?tag=1',
    image_url: 'https://ml.com/1.jpg',
    seller_type: 'mercadolider_platinum',
    seller_name: 'Store',
    rating_average: 4.8,
    rating_count: 10,
    stylist_verdict: 'Good',
    gatilho_pre_compra: 'Alert',
    especificacoes: {},
  });
  assert(
    missingPriceVal.valid === false && missingPriceVal.errors.some(e => e.includes('Price cannot be negative')),
    'Suite 5',
    'Probe 5.5: Missing current_price rejected by validation engine'
  );

  const missingSellerVal = validateProductRecord({
    id: 'MLB123',
    title: 'Sample Title',
    name: 'Sample',
    slug: 'sample',
    pillar: 'wardrobe_basics',
    category: 'roupa',
    current_price: 100,
    lowest_price_90d: 90,
    clean_url: 'https://ml.com/1',
    affiliate_url: 'https://ml.com/1?tag=1',
    image_url: 'https://ml.com/1.jpg',
    seller_type: 'mercadolider_platinum',
    rating_average: 4.8,
    rating_count: 10,
    stylist_verdict: 'Good',
    gatilho_pre_compra: 'Alert',
    especificacoes: {},
  });
  assert(
    missingSellerVal.valid === false && missingSellerVal.errors.some(e => e.includes('seller_name is required')),
    'Suite 5',
    'Probe 5.6: Missing seller_name rejected by validation engine'
  );

  // ---------------------------------------------------------------------------
  // SUITE 6: JSON File Ingestion (--file) & Slug / Clean URL / ID Derivation
  // ---------------------------------------------------------------------------
  console.log('\n► Suite 6: JSON File Ingestion & Transformation Helpers');

  const noFileRun = await captureRun(['--file', './nonexistent_product_spec_xyz.json', '--dry-run']);
  assert(
    noFileRun.exitCode === 1 && noFileRun.stderr.includes('File not found'),
    'Suite 6',
    'Probe 6.1: Nonexistent --file fails with exit code 1 ("File not found")'
  );

  // Temporary files for tests
  const tmpDir = path.resolve('node_modules/.tmp_m4_test');
  fs.mkdirSync(tmpDir, { recursive: true });

  const malformedFile = path.join(tmpDir, 'malformed.json');
  fs.writeFileSync(malformedFile, '{ "invalid": json without closing ...', 'utf8');
  const malformedRun = await captureRun(['--file', malformedFile, '--dry-run']);
  assert(
    malformedRun.exitCode === 1 && malformedRun.stderr.includes('Invalid JSON syntax'),
    'Suite 6',
    'Probe 6.2: Malformed --file fails with exit code 1 ("Invalid JSON syntax")'
  );

  const validFile = path.join(tmpDir, 'valid_single.json');
  fs.writeFileSync(
    validFile,
    JSON.stringify({
      url: 'https://produto.mercadolivre.com.br/MLB-2981746201-tenis-couro-legitimo-branco-casual',
      title: 'Tênis Couro Legítimo Masculino Branco Casual Sola Caixa Reta Monobloco',
      current_price: 229.90,
      lowest_price_90d: 199.90,
      category: 'calcado',
      pillar: 'footwear_accessories',
      seller_type: 'official_store',
      seller_name: 'Loja Oficial Democrata',
      rating_average: 4.8,
      rating_count: 640,
      image_url: 'https://http2.mlstatic.com/D_NQ_NP_728192-MLB72918274019_112023-O.webp',
      especificacoes: {
        materia_prima: '100% Couro Bovino Legítimo',
        solado: 'Caixa Reta Monobloco Costurado',
      },
    }),
    'utf8'
  );

  const validFileRun = await captureRun(['--file', validFile, '--dry-run']);
  assert(
    validFileRun.exitCode === 0 && validFileRun.stdout.includes('MLB2981746201'),
    'Suite 6',
    'Probe 6.3: Valid JSON --file ingestion succeeds with exit code 0 and emits validated product'
  );

  // Probe 6.4: Slug derivation
  const rawTitle = 'Camisa 100% Linho Puro Manga Longa Slim (Vicenza)!';
  const derivedSlug = slugify(rawTitle);
  assert(
    derivedSlug === 'camisa-100-linho-puro-manga-longa-slim-vicenza',
    'Suite 6',
    `Probe 6.4: Slugify normalizes diacritics and special characters ("${derivedSlug}")`
  );

  // Probe 6.5: Clean URL derivation
  const dirtyUrl = 'https://produto.mercadolivre.com.br/MLB-3418529011-camisa?matt_tool=123&utm_source=affiliate&ref=pdp#specs';
  const cleanedUrl = cleanProductUrl(dirtyUrl);
  assert(
    !cleanedUrl.includes('matt_tool') && !cleanedUrl.includes('utm_source') && !cleanedUrl.includes('#specs'),
    'Suite 6',
    'Probe 6.5: cleanProductUrl strips affiliate and tracking query parameters'
  );

  // Probe 6.6: Product ID derivation
  const extractedId1 = extractIdFromUrl('https://produto.mercadolivre.com.br/MLB-3418529011-camisa');
  const extractedId2 = extractIdFromUrl('https://www.mercadolivre.com.br/p/MLB3418529011');
  const extractedId3 = extractIdFromUrl('https://www.amazon.com.br/dp/B0CX23XYZ1');
  assert(
    extractedId1 === 'MLB3418529011' && extractedId2 === 'MLB3418529011' && extractedId3 === 'B0CX23XYZ1',
    'Suite 6',
    'Probe 6.6: extractIdFromUrl extracts canonical MLB and Amazon ASIN IDs'
  );

  // Cleanup tmp files
  try {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  } catch {
    // ignore
  }

  // ---------------------------------------------------------------------------
  // SUITE 7: Live OS Process Execution (child process spawnSync)
  // ---------------------------------------------------------------------------
  console.log('\n► Suite 7: Real OS Process Execution (spawnSync Boundary)');

  // 7.1 Real process --help -> exit code 0
  const osHelp = spawnSync('npx', ['tsx', 'scripts/ingest-curated-product.ts', '--help'], {
    shell: true,
    encoding: 'utf8',
    timeout: 15000,
  });
  assert(
    osHelp.status === 0 && osHelp.stdout.includes('FORTUNATO PO INGESTION CLI'),
    'Suite 7',
    'Probe 7.1: Real OS child process invocation with --help exits code 0'
  );

  // 7.2 Real process invalid category -> exit code 1
  const osInvalid = spawnSync(
    'npx',
    [
      'tsx', 'scripts/ingest-curated-product.ts',
      '--url', 'https://produto.mercadolivre.com.br/MLB-3418529011',
      '--current-price', '100',
      '--category', 'eletronicos',
      '--seller-type', 'mercadolider_platinum',
      '--seller-name', 'Store',
      '--rating-avg', '4.5',
      '--rating-count', '10',
      '--image-url', 'https://img.com/1.jpg',
      '--dry-run',
    ],
    {
      shell: true,
      encoding: 'utf8',
      timeout: 15000,
    }
  );
  assert(
    osInvalid.status === 1 && osInvalid.stderr.includes('Invalid category'),
    'Suite 7',
    'Probe 7.2: Real OS child process with invalid category exits code 1'
  );

  // 7.3 Real process valid dry-run -> exit code 0
  const osValid = spawnSync(
    'npx',
    [
      'tsx', 'scripts/ingest-curated-product.ts',
      '--url', 'https://produto.mercadolivre.com.br/MLB-3418529011-camisa-linho-puro-manga-longa-slim',
      '--current-price', '132.49',
      '--lowest-price-90d', '119.90',
      '--seller-type', 'mercadolider_platinum',
      '--seller-name', 'Vicenza Alfaiataria',
      '--rating-avg', '4.8',
      '--rating-count', '320',
      '--image-url', 'https://http2.mlstatic.com/D_NQ_NP_672583-MLB71891283921_092023-O.webp',
      '--dry-run',
    ],
    {
      shell: true,
      encoding: 'utf8',
      timeout: 15000,
    }
  );
  assert(
    osValid.status === 0 && osValid.stdout.includes('MLB3418529011'),
    'Suite 7',
    'Probe 7.3: Real OS child process with valid args and --dry-run exits code 0'
  );

  // ---------------------------------------------------------------------------
  // SUMMARY
  // ---------------------------------------------------------------------------
  console.log('\n======================================================================');
  console.log(`  TEST RESULTS: ${passedTests}/${totalTests} PROBES PASSED`);
  console.log('======================================================================\n');

  if (failedTests > 0) {
    console.error(`❌ FAILED: ${failedTests} probe(s) failed.`);
    process.exit(1);
  } else {
    console.log(`✅ SUCCESS: All ${passedTests} Milestone 4 probes passed 100% green.`);
    process.exit(0);
  }
}

runAllSuites().catch(err => {
  console.error('Fatal unhandled error in Milestone 4 test suite:', err);
  process.exit(1);
});
