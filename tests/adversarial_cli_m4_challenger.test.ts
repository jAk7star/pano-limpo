/**
 * tests/adversarial_cli_m4_challenger.test.ts
 *
 * EMPIRICAL ADVERSARIAL CHALLENGER SUITE for Milestone 4:
 * PO Ingestion CLI Tool (`scripts/ingest-curated-product.ts`).
 *
 * Stress-tests:
 * 1. Command-line injection vectors, quotes, weird UTF-8 characters, HTML/JS injection payloads
 * 2. Boundary values for prices: exactly 0.00, formatted currency ("R$ 0,00", "R$ 1.999,90"), negative prices (-0.01, -100)
 * 3. Boundary values for ratings: 0.0, 5.0, 5.01, -0.01, non-numeric values, rating_count bounds
 * 4. Category case variations and unallowed categories
 * 5. Non-existent files, empty files, malformed JSON files, JSON primitives, mixed valid/invalid batch arrays
 * 6. URL variations, non-HTTP URLs, Mercado Livre / Amazon canonical ID derivation and affiliate decoration
 * 7. Specs JSON parsing, malformed JSON, arrays vs objects, deep nesting
 * 8. Real child process spawning (spawnSync) verifying true OS exit codes 0 and 1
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
  type FortunatoProductRecord,
} from '../scripts/ingest-curated-product.ts';

console.log('======================================================================');
console.log('  CHALLENGER ADVERSARIAL SUITE: PO INGESTION CLI STRESS-TEST          ');
console.log('======================================================================\n');

let totalProbes = 0;
let passedProbes = 0;
let failedProbes = 0;

function assert(condition: boolean, section: string, probeName: string, failureDetail?: string) {
  totalProbes++;
  if (condition) {
    passedProbes++;
    console.log(`  ✓ [${section}] ${probeName}`);
  } else {
    failedProbes++;
    console.error(`  ✕ [${section}] ${probeName} — FAILED: ${failureDetail || 'Assertion condition failed'}`);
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

const canonicalValidArgs = [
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

async function runAdversarialProbes() {
  // ---------------------------------------------------------------------------
  // SECTION 1: Adversarial Characters, Quotes, UTF-8 & Injections
  // ---------------------------------------------------------------------------
  console.log('► Section 1: Adversarial Characters, Quotes, UTF-8 & Injection Vectors');

  // Probe 1.1: Slugify handles emojis, special symbols, multiple hyphens, quotes
  const emojiSlug = slugify('👔 Camisa Linho 100% Puro — Edição Especial & Chique / R$ 100! 🚀');
  assert(
    emojiSlug === 'camisa-linho-100-puro-edicao-especial-e-chique-r-100' && !emojiSlug.includes('🚀'),
    'Section 1',
    'Probe 1.1: Slugify safely sanitizes emojis, quotes, currency symbols, and em-dashes'
  );

  // Probe 1.2: Slugify empty / null string falls back to id
  const fallbackSlug = slugify('', 'MLB999888');
  assert(
    fallbackSlug === 'produto-mlb999888',
    'Section 1',
    'Probe 1.2: Slugify fallback ID when title is empty string'
  );

  // Probe 1.3: SQL / Script injection payloads in title & seller_name
  const injectionRun = await captureRun([
    ...canonicalValidArgs,
    '--title', "Camisa Oxford ' OR 1=1; DROP TABLE fortunato.products; -- <script>alert('xss')</script>",
    '--seller-name', "L'Officiel & Sons \"Premium\" Stores",
  ]);
  assert(injectionRun.exitCode === 0, 'Section 1', 'Probe 1.3: Ingestion survives SQL/HTML injection vectors without crash');
  const injectionParsed = JSON.parse(injectionRun.stdout);
  assert(
    injectionParsed.title.includes("DROP TABLE") && injectionParsed.seller_name.includes("L'Officiel & Sons \"Premium\" Stores"),
    'Section 1',
    'Probe 1.4: Ingestion preserves literal text without syntax or JSON corruption'
  );

  // ---------------------------------------------------------------------------
  // SECTION 2: Price Boundary & Format Stress
  // ---------------------------------------------------------------------------
  console.log('\n► Section 2: Price Boundary & Format Stress');

  // Probe 2.1: Exactly 0.00 price is valid (boundary condition current_price >= 0)
  const zeroPrice = parseBrazilianPrice('0.00');
  const zeroPriceBr = parseBrazilianPrice('R$ 0,00');
  const zeroPriceInt = parseBrazilianPrice(0);
  assert(
    zeroPrice === 0 && zeroPriceBr === 0 && zeroPriceInt === 0,
    'Section 2',
    'Probe 2.1: Exactly 0.00 is parsed as 0 across formats'
  );

  const zeroPriceRun = await captureRun([
    ...canonicalValidArgs,
    '--current-price', 'R$ 0,00',
    '--lowest-price-90d', '0.00',
  ]);
  assert(
    zeroPriceRun.exitCode === 0 && JSON.parse(zeroPriceRun.stdout).current_price === 0,
    'Section 2',
    'Probe 2.2: CLI accepts valid boundary price 0.00 with exit code 0'
  );

  // Probe 2.3: Formatted Brazilian thousands and decimals
  const thousandPrice = parseBrazilianPrice('R$ 1.999,90');
  const tenThousandPrice = parseBrazilianPrice('R$ 12.345,67');
  const usThousandPrice = parseBrazilianPrice('1,999.90');
  assert(
    thousandPrice === 1999.90 && tenThousandPrice === 12345.67 && usThousandPrice === 1999.90,
    'Section 2',
    'Probe 2.3: Brazilian and international thousand/decimal separators parse accurately'
  );

  // Probe 2.4: Boundary negative prices (-0.01, -100, -R$ 10,00)
  const negSmallPrice = parseBrazilianPrice('-0.01');
  const negHundredPrice = parseBrazilianPrice('-100');
  const negPrefixedPrice = parseBrazilianPrice('-R$ 10,00');
  assert(
    negSmallPrice === -0.01 && negHundredPrice === -100 && negPrefixedPrice === -10,
    'Section 2',
    'Probe 2.4: parseBrazilianPrice preserves negative signs for boundary enforcement'
  );

  const negSmallRun = await captureRun([...canonicalValidArgs, '--current-price', '-0.01']);
  assert(
    negSmallRun.exitCode === 1 && negSmallRun.stderr.includes('Price cannot be negative'),
    'Section 2',
    'Probe 2.5: Boundary negative price -0.01 rejected with exit code 1'
  );

  const negHundredRun = await captureRun([...canonicalValidArgs, '--current-price', '-100']);
  assert(
    negHundredRun.exitCode === 1 && negHundredRun.stderr.includes('Price cannot be negative'),
    'Section 2',
    'Probe 2.6: Negative price -100 rejected with exit code 1'
  );

  // Probe 2.7: Negative original_price
  const negOriginalRun = await captureRun([...canonicalValidArgs, '--original-price', '-15.50']);
  assert(
    negOriginalRun.exitCode === 1 && negOriginalRun.stderr.includes('original_price cannot be negative'),
    'Section 2',
    'Probe 2.7: Negative original_price rejected with exit code 1'
  );

  // Probe 2.8: Non-numeric price strings
  const textPriceRun = await captureRun([...canonicalValidArgs, '--current-price', 'gratis']);
  assert(
    textPriceRun.exitCode === 1 && textPriceRun.stderr.includes('Price cannot be negative'),
    'Section 2',
    'Probe 2.8: Non-numeric price string "gratis" rejected with exit code 1'
  );

  // ---------------------------------------------------------------------------
  // SECTION 3: Rating Boundary & Edge Case Stress
  // ---------------------------------------------------------------------------
  console.log('\n► Section 3: Rating Boundary & Edge Case Stress');

  // Probe 3.1: Boundary 0.0 rating and 0 reviews
  const zeroRatingRun = await captureRun([
    ...canonicalValidArgs,
    '--rating-avg', '0.0',
    '--rating-count', '0',
  ]);
  assert(
    zeroRatingRun.exitCode === 0 && JSON.parse(zeroRatingRun.stdout).rating_average === 0,
    'Section 3',
    'Probe 3.1: Boundary rating 0.0 with count 0 accepted with exit code 0'
  );

  // Probe 3.2: Boundary 5.0 rating
  const fiveRatingRun = await captureRun([...canonicalValidArgs, '--rating-avg', '5.0']);
  assert(
    fiveRatingRun.exitCode === 0 && JSON.parse(fiveRatingRun.stdout).rating_average === 5.0,
    'Section 3',
    'Probe 3.2: Boundary rating 5.0 accepted with exit code 0'
  );

  // Probe 3.3: Boundary rating 5.01
  const overRatingRun = await captureRun([...canonicalValidArgs, '--rating-avg', '5.01']);
  assert(
    overRatingRun.exitCode === 1 && overRatingRun.stderr.includes('Rating average must be between 0.0 and 5.0'),
    'Section 3',
    'Probe 3.3: Out-of-bounds rating 5.01 rejected with exit code 1'
  );

  // Probe 3.4: Boundary rating -0.01
  const underRatingRun = await captureRun([...canonicalValidArgs, '--rating-avg', '-0.01']);
  assert(
    underRatingRun.exitCode === 1 && underRatingRun.stderr.includes('Rating average must be between 0.0 and 5.0'),
    'Section 3',
    'Probe 3.4: Negative rating -0.01 rejected with exit code 1'
  );

  // Probe 3.5: Non-numeric rating
  const nonNumRatingRun = await captureRun([...canonicalValidArgs, '--rating-avg', 'excelente']);
  assert(
    nonNumRatingRun.exitCode === 1 && nonNumRatingRun.stderr.includes('Rating average must be between 0.0 and 5.0'),
    'Section 3',
    'Probe 3.5: Non-numeric rating string rejected with exit code 1'
  );

  // Probe 3.6: Non-integer rating_count
  const floatCountRun = await captureRun([...canonicalValidArgs, '--rating-count', '12.5']);
  assert(
    floatCountRun.exitCode === 1 && floatCountRun.stderr.includes('Rating count must be a non-negative integer'),
    'Section 3',
    'Probe 3.6: Float rating_count (12.5) rejected with exit code 1'
  );

  // ---------------------------------------------------------------------------
  // SECTION 4: Category Case Variations & Unallowed Categories
  // ---------------------------------------------------------------------------
  console.log('\n► Section 4: Category Case Variations & Unallowed Categories');

  // Probe 4.1: Uppercase category rejected (strict CHECK constraint matching PostgreSQL)
  const upperCatRun = await captureRun([...canonicalValidArgs, '--category', 'ROUPA']);
  assert(
    upperCatRun.exitCode === 1 && upperCatRun.stderr.includes('Invalid category: "ROUPA"'),
    'Section 4',
    'Probe 4.1: Uppercase category "ROUPA" rejected with exit code 1'
  );

  // Probe 4.2: Title-case category rejected
  const titleCatRun = await captureRun([...canonicalValidArgs, '--category', 'Calcado']);
  assert(
    titleCatRun.exitCode === 1 && titleCatRun.stderr.includes('Invalid category: "Calcado"'),
    'Section 4',
    'Probe 4.2: Titlecase category "Calcado" rejected with exit code 1'
  );

  // Probe 4.3: Unallowed categories
  const unallowedCatRun = await captureRun([...canonicalValidArgs, '--category', 'relogio']);
  assert(
    unallowedCatRun.exitCode === 1 && unallowedCatRun.stderr.includes('Invalid category: "relogio"'),
    'Section 4',
    'Probe 4.3: Unallowed category "relogio" rejected with exit code 1'
  );

  // Probe 4.4: Auto-infer category when omitted from title
  const autoInferFragrance = await captureRun([
    '--url', 'https://produto.mercadolivre.com.br/MLB-456789-perfume-masculino-amadeirado-edp',
    '--current-price', '250',
    '--seller-type', 'official_store',
    '--seller-name', 'Natura Oficial',
    '--rating-avg', '4.9',
    '--rating-count', '500',
    '--image-url', 'https://img.com/p.jpg',
    '--dry-run',
  ]);
  assert(
    autoInferFragrance.exitCode === 0 && JSON.parse(autoInferFragrance.stdout).category === 'perfume',
    'Section 4',
    'Probe 4.4: When category omitted, correctly infers "perfume" from title'
  );

  // ---------------------------------------------------------------------------
  // SECTION 5: File Edge Cases: Non-Existent, Empty, Malformed, Primitives
  // ---------------------------------------------------------------------------
  console.log('\n► Section 5: Non-Existent, Empty, Malformed & Primitive JSON Files');

  const tmpTestDir = path.resolve('node_modules/.tmp_m4_adversarial');
  fs.mkdirSync(tmpTestDir, { recursive: true });

  // Probe 5.1: Non-existent file
  const missingFileRun = await captureRun(['--file', path.join(tmpTestDir, 'not_found.json'), '--dry-run']);
  assert(
    missingFileRun.exitCode === 1 && missingFileRun.stderr.includes('File not found'),
    'Section 5',
    'Probe 5.1: Non-existent file fails with exit code 1'
  );

  // Probe 5.2: 0-byte empty file
  const emptyFile = path.join(tmpTestDir, 'empty.json');
  fs.writeFileSync(emptyFile, '', 'utf8');
  const emptyFileRun = await captureRun(['--file', emptyFile, '--dry-run']);
  assert(
    emptyFileRun.exitCode === 1 && emptyFileRun.stderr.includes('Invalid JSON syntax'),
    'Section 5',
    'Probe 5.2: 0-byte empty file fails with exit code 1'
  );

  // Probe 5.3: JSON primitive (string "not-an-object")
  const primitiveFile = path.join(tmpTestDir, 'primitive.json');
  fs.writeFileSync(primitiveFile, '"just a string"', 'utf8');
  const primitiveFileRun = await captureRun(['--file', primitiveFile, '--dry-run']);
  assert(
    primitiveFileRun.exitCode === 1 && primitiveFileRun.stderr.includes('Invalid JSON structure'),
    'Section 5',
    'Probe 5.3: JSON primitive string in file fails with exit code 1'
  );

  // Probe 5.4: JSON null in file
  const nullFile = path.join(tmpTestDir, 'null.json');
  fs.writeFileSync(nullFile, 'null', 'utf8');
  const nullFileRun = await captureRun(['--file', nullFile, '--dry-run']);
  assert(
    nullFileRun.exitCode === 1 && nullFileRun.stderr.includes('Invalid JSON structure'),
    'Section 5',
    'Probe 5.4: JSON null in file fails with exit code 1'
  );

  // Probe 5.5: Batch JSON array with 1 valid and 1 invalid item
  const batchFile = path.join(tmpTestDir, 'batch_mixed.json');
  fs.writeFileSync(
    batchFile,
    JSON.stringify([
      {
        url: 'https://produto.mercadolivre.com.br/MLB-1111111111-camisa-linho',
        title: 'Camisa Linho',
        current_price: 150,
        category: 'roupa',
        seller_type: 'mercadolider_platinum',
        seller_name: 'Store A',
        rating_average: 4.8,
        rating_count: 50,
        image_url: 'https://img.com/1.jpg',
      },
      {
        url: 'https://produto.mercadolivre.com.br/MLB-2222222222-calca-sarja',
        title: 'Calça Sarja',
        current_price: -50, // INVALID negative price
        category: 'roupa',
        seller_type: 'mercadolider_platinum',
        seller_name: 'Store B',
        rating_average: 4.8,
        rating_count: 50,
        image_url: 'https://img.com/2.jpg',
      },
    ]),
    'utf8'
  );
  const batchMixedRun = await captureRun(['--file', batchFile, '--dry-run']);
  assert(
    batchMixedRun.exitCode === 1 && batchMixedRun.stderr.includes('[Item 2] Price cannot be negative'),
    'Section 5',
    'Probe 5.5: Batch array with 1 valid and 1 invalid fails with exit code 1 and specifies [Item 2]'
  );

  // ---------------------------------------------------------------------------
  // SECTION 6: URL Variations, Canonical ID & Tracking Parameter Scrubbing
  // ---------------------------------------------------------------------------
  console.log('\n► Section 6: URL Variations & Parameter Scrubbing');

  // Probe 6.1: Non-HTTP URL rejected
  const nonHttpRun = await captureRun([...canonicalValidArgs, '--clean-url', 'ftp://mercadolivre.com/MLB123']);
  assert(
    nonHttpRun.exitCode === 1 && nonHttpRun.stderr.includes('clean_url is required and must be a valid HTTP(S) URL'),
    'Section 6',
    'Probe 6.1: Non-HTTP URL (ftp://) rejected with exit code 1'
  );

  // Probe 6.2: Mercado Livre URL with multiple tracking parameters
  const mlbDirty = 'https://produto.mercadolivre.com.br/MLB-3418529011-camisa-linho?matt_tool=678&utm_source=google&gclid=CjwKCAiA&ref=pdp_share';
  const mlbClean = cleanProductUrl(mlbDirty);
  assert(
    !mlbClean.includes('matt_tool') && !mlbClean.includes('utm_source') && !mlbClean.includes('gclid') && mlbClean.startsWith('https://produto.mercadolivre.com.br/MLB-3418529011'),
    'Section 6',
    'Probe 6.2: cleanProductUrl scrubs tracking params from Mercado Livre URL'
  );

  // Probe 6.3: Amazon URL canonical ASIN derivation and clean link
  const amazonDirty = 'https://www.amazon.com.br/dp/B0CX23XYZ1?ref_=nav_signin&pf_rd_r=XYZ';
  const amazonClean = cleanProductUrl(amazonDirty);
  const amazonAffiliate = decorateAffiliate(amazonClean);
  assert(
    amazonClean === 'https://www.amazon.com.br/dp/B0CX23XYZ1' && amazonAffiliate.includes('tag=homemacimadamedia-20'),
    'Section 6',
    'Probe 6.3: Amazon URL cleaned to /dp/ASIN and decorated with affiliate tag'
  );

  // ---------------------------------------------------------------------------
  // SECTION 7: Specs JSON Stress & Validation
  // ---------------------------------------------------------------------------
  console.log('\n► Section 7: Specs JSON Stress & Validation');

  // Probe 7.1: Invalid JSON in --specs flag
  const badSpecsRun = await captureRun([...canonicalValidArgs, '--specs', '{invalid: json without quotes}']);
  assert(
    badSpecsRun.exitCode === 1 && badSpecsRun.stderr.includes('Invalid JSON syntax in --specs'),
    'Section 7',
    'Probe 7.1: Malformed JSON syntax in --specs rejected with exit code 1'
  );

  // Probe 7.2: JSON Array in --specs rejected (must be JSON Object for Postgres JSONB column)
  const arraySpecsRun = await captureRun([...canonicalValidArgs, '--specs', '["item1", "item2"]']);
  assert(
    arraySpecsRun.exitCode === 1 && arraySpecsRun.stderr.includes('especificacoes is required and must be a valid JSON object'),
    'Section 7',
    'Probe 7.2: Array passed as --specs rejected with exit code 1'
  );

  // Probe 7.3: Deeply nested valid specs accepted
  const deepSpecsRun = await captureRun([
    ...canonicalValidArgs,
    '--specs', '{"tecido": {"composicao": "100% Algodão Pima", "gramatura": "220g/m²"}, "detalhes": {"gola": "Redonda canelada"}}',
  ]);
  assert(
    deepSpecsRun.exitCode === 0 && JSON.parse(deepSpecsRun.stdout).especificacoes.tecido.composicao === '100% Algodão Pima',
    'Section 7',
    'Probe 7.3: Deeply nested JSON object in --specs parsed successfully with exit code 0'
  );

  // ---------------------------------------------------------------------------
  // SECTION 8: Real OS Process Spawning (spawnSync) on Windows Powershell
  // ---------------------------------------------------------------------------
  console.log('\n► Section 8: Real OS Process Spawning (spawnSync)');

  // Probe 8.1: Real process execution with boundary price 0.00 -> exit code 0
  const procZeroPrice = spawnSync(
    'npx',
    [
      'tsx', 'scripts/ingest-curated-product.ts',
      '--url', 'https://produto.mercadolivre.com.br/MLB-3418529011-camisa-linho',
      '--current-price', '0.00',
      '--lowest-price-90d', '0.00',
      '--seller-type', 'mercadolider_platinum',
      '--seller-name', 'Vicenza',
      '--rating-avg', '4.5',
      '--rating-count', '10',
      '--image-url', 'https://img.com/1.jpg',
      '--dry-run',
    ],
    { shell: true, encoding: 'utf8', timeout: 15000 }
  );
  assert(
    procZeroPrice.status === 0 && procZeroPrice.stdout.includes('"current_price": 0'),
    'Section 8',
    'Probe 8.1: Real OS child process with boundary price 0.00 exits code 0'
  );

  // Probe 8.2: Real process execution with negative price -10 -> exit code 1
  const procNegPrice = spawnSync(
    'npx',
    [
      'tsx', 'scripts/ingest-curated-product.ts',
      '--url', 'https://produto.mercadolivre.com.br/MLB-3418529011-camisa-linho',
      '--current-price', '-10',
      '--seller-type', 'mercadolider_platinum',
      '--seller-name', 'Vicenza',
      '--rating-avg', '4.5',
      '--rating-count', '10',
      '--image-url', 'https://img.com/1.jpg',
      '--dry-run',
    ],
    { shell: true, encoding: 'utf8', timeout: 15000 }
  );
  assert(
    procNegPrice.status === 1 && procNegPrice.stderr.includes('Price cannot be negative'),
    'Section 8',
    'Probe 8.2: Real OS child process with negative price exits code 1'
  );

  // Probe 8.3: Real process execution with out-of-range rating 5.01 -> exit code 1
  const procHighRating = spawnSync(
    'npx',
    [
      'tsx', 'scripts/ingest-curated-product.ts',
      '--url', 'https://produto.mercadolivre.com.br/MLB-3418529011-camisa-linho',
      '--current-price', '100',
      '--seller-type', 'mercadolider_platinum',
      '--seller-name', 'Vicenza',
      '--rating-avg', '5.01',
      '--rating-count', '10',
      '--image-url', 'https://img.com/1.jpg',
      '--dry-run',
    ],
    { shell: true, encoding: 'utf8', timeout: 15000 }
  );
  assert(
    procHighRating.status === 1 && procHighRating.stderr.includes('Rating average must be between 0.0 and 5.0'),
    'Section 8',
    'Probe 8.3: Real OS child process with rating 5.01 exits code 1'
  );

  // Cleanup
  try {
    fs.rmSync(tmpTestDir, { recursive: true, force: true });
  } catch {
    // ignore
  }

  // ---------------------------------------------------------------------------
  // SUMMARY
  // ---------------------------------------------------------------------------
  console.log('\n======================================================================');
  console.log(`  ADVERSARIAL CHALLENGE RESULTS: ${passedProbes}/${totalProbes} PROBES PASSED`);
  console.log('======================================================================\n');

  if (failedProbes > 0) {
    console.error(`❌ FAILED: ${failedProbes} adversarial probe(s) failed.`);
    process.exit(1);
  } else {
    console.log(`✅ VERDICT: APPROVE — All ${passedProbes} adversarial probes passed 100% green.`);
    process.exit(0);
  }
}

runAdversarialProbes().catch(err => {
  console.error('Fatal unhandled error in adversarial probe suite:', err);
  process.exit(1);
});
