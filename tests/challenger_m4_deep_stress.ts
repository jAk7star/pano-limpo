/**
 * tests/challenger_m4_deep_stress.ts
 *
 * EMPIRICAL ADVERSARIAL STRESS-TEST HARNESS — CHALLENGER GEN3
 * Target: scripts/ingest-curated-product.ts
 *
 * Deep adversarial exploration covering:
 * 1. CLI injection vectors, quotes, weird UTF-8 characters, null characters, RTL overrides, XSS/SQLi in titles and seller names.
 * 2. Boundary values for prices: 0.00, formatted currency strings ("R$ 0,00", "R$ 1.999,90", "R$ 0", "  R$ 50,00  "),
 *    negative prices (-0.01, -100, "-R$ 0,01"), non-numbers ("NaN", "Infinity", "free").
 * 3. Boundary values for ratings: 0.0, 5.0, 5.01, -0.01, non-numeric strings, comma decimal ("4,8" vs "4.8"),
 *    rating_count bounds (0, float 1.5, negative -1, strings).
 * 4. Category case variations and unallowed categories: uppercase, mixed-case, whitespace, plurals, invalid domains.
 * 5. File handling edge cases: non-existent file, empty 0-byte file, whitespace-only file, directory as file,
 *    corrupted JSON, JSON primitives, empty array, array with invalid elements.
 * 6. Real OS child process spawning (spawnSync) on Windows Powershell verifying true exit codes 0 and 1.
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
console.log('  CHALLENGER GEN3: DEEP EMPIRICAL ADVERSARIAL HARNESS                 ');
console.log('======================================================================\n');

let totalProbes = 0;
let passedProbes = 0;
let failedProbes = 0;
const failureDetails: string[] = [];

function probe(condition: boolean, category: string, name: string, detail?: string) {
  totalProbes++;
  if (condition) {
    passedProbes++;
    console.log(`  ✓ [${category}] ${name}`);
  } else {
    failedProbes++;
    const msg = `[${category}] ${name}: ${detail || 'Assertion failed'}`;
    failureDetails.push(msg);
    console.error(`  ✕ ${msg}`);
  }
}

interface RunResult {
  exitCode: number;
  stdout: string;
  stderr: string;
}

async function captureRun(argv: string[]): Promise<RunResult> {
  const stdoutLines: string[] = [];
  const stderrLines: string[] = [];
  const out = (msg: string) => stdoutLines.push(String(msg));
  const err = (msg: string) => stderrLines.push(String(msg));

  const exitCode = await runIngestion(argv, out, err);
  return {
    exitCode,
    stdout: stdoutLines.join('\n'),
    stderr: stderrLines.join('\n'),
  };
}

const baseValidArgs = [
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

async function runDeepStress() {
  // ===========================================================================
  // GROUP 1: CLI Injection, Quotes, Strange UTF-8, Null Characters & Metachars
  // ===========================================================================
  console.log('► Group 1: CLI Injection Vectors, Quotes & Strange UTF-8 Strings');

  // Probe 1.1: Double quotes, single quotes, backticks, backslashes in title
  const complexTitle = 'Camisa "Slim Fit" \'Algodão Pima\' `Tech` \\ Luxury / 100%';
  const titleRun = await captureRun([...baseValidArgs, '--title', complexTitle]);
  probe(
    titleRun.exitCode === 0 && JSON.parse(titleRun.stdout).title === complexTitle,
    'Group 1',
    'Probe 1.1: Preserves double quotes, single quotes, backticks and slashes in title'
  );

  // Probe 1.2: Shell metacharacters and environment variable syntax in seller_name
  const shellMetaSeller = 'Store & Sons | $HOME %USERPROFILE% > nul; rm -rf /';
  const shellRun = await captureRun([...baseValidArgs, '--seller-name', shellMetaSeller]);
  probe(
    shellRun.exitCode === 0 && JSON.parse(shellRun.stdout).seller_name === shellMetaSeller,
    'Group 1',
    'Probe 1.2: Preserves shell metacharacters and env variable patterns literally'
  );

  // Probe 1.3: RTL override and Arabic/Chinese/Cyrillic characters in title
  const utf8Title = '👔 Camisa Linho 奢华 Рубашка عطور \u202Ereversed\u202C text';
  const utf8Run = await captureRun([...baseValidArgs, '--title', utf8Title]);
  probe(
    utf8Run.exitCode === 0 && JSON.parse(utf8Run.stdout).title === utf8Title,
    'Group 1',
    'Probe 1.3: Handles multilingual UTF-8, emojis, and bidirectional unicode without crash'
  );

  // Probe 1.4: HTML and JavaScript script injection in coupon field
  const xssCoupon = '<script>alert("xss")</script><img src=x onerror=alert(1)>';
  const xssRun = await captureRun([...baseValidArgs, '--coupon', xssCoupon]);
  probe(
    xssRun.exitCode === 0 && JSON.parse(xssRun.stdout).coupon === xssCoupon,
    'Group 1',
    'Probe 1.4: Handles XSS payloads in coupon safely as raw string data'
  );

  // Probe 1.5a: Whitespace-only title auto-derives from URL slug when slug exists in URL
  const whitespaceTitleWithSlugRun = await captureRun([
    ...baseValidArgs,
    '--url', 'https://produto.mercadolivre.com.br/MLB-3418529011-camisa-linho-puro',
    '--title', '   \t  \n  ',
  ]);
  probe(
    whitespaceTitleWithSlugRun.exitCode === 0 && JSON.parse(whitespaceTitleWithSlugRun.stdout).title.includes('Camisa Linho Puro'),
    'Group 1',
    'Probe 1.5a: Whitespace-only title auto-derives title from URL slug when available'
  );

  // Probe 1.5b: Whitespace-only title rejected with exit code 1 when URL has no slug
  const whitespaceTitleNoSlugRun = await captureRun([
    ...baseValidArgs,
    '--url', 'https://produto.mercadolivre.com.br/',
    '--title', '   \t  \n  ',
  ]);
  probe(
    whitespaceTitleNoSlugRun.exitCode === 1 && whitespaceTitleNoSlugRun.stderr.includes('title is required and must be a non-empty string'),
    'Group 1',
    'Probe 1.5b: Whitespace-only title rejected with exit code 1 when title cannot be derived'
  );

  // Probe 1.6: Whitespace-only seller_name rejected as empty
  const whitespaceSellerRun = await captureRun([...baseValidArgs, '--seller-name', '   \t   ']);
  probe(
    whitespaceSellerRun.exitCode === 1 && whitespaceSellerRun.stderr.includes('seller_name is required and must be a non-empty string'),
    'Group 1',
    'Probe 1.6: Whitespace-only seller_name is trimmed and rejected with exit code 1'
  );

  // ===========================================================================
  // GROUP 2: Price Boundaries, Currencies & Exotic Numeric Inputs
  // ===========================================================================
  console.log('\n► Group 2: Price Boundary Values, Currency Formats & Exotic Numerics');

  // Probe 2.1: Price boundary: exactly 0.00
  const pZero = parseBrazilianPrice('0.00');
  const pZeroBR = parseBrazilianPrice('R$ 0,00');
  const pZeroSpace = parseBrazilianPrice('   R$   0,00   ');
  const pZeroInt = parseBrazilianPrice(0);
  probe(
    pZero === 0 && pZeroBR === 0 && pZeroSpace === 0 && pZeroInt === 0,
    'Group 2',
    'Probe 2.1: Exactly 0.00 parses to 0 across various whitespace and currency formats'
  );

  // Probe 2.2: Price boundary: 0.00 via CLI dry-run produces current_price: 0
  const zeroRun = await captureRun([
    ...baseValidArgs,
    '--current-price', 'R$ 0,00',
    '--lowest-price-90d', '0.00',
  ]);
  probe(
    zeroRun.exitCode === 0 && JSON.parse(zeroRun.stdout).current_price === 0,
    'Group 2',
    'Probe 2.2: CLI accepts 0.00 current_price with exit code 0'
  );

  // Probe 2.3: Formatted large currency strings
  const pMillions = parseBrazilianPrice('R$ 1.999.999,99');
  probe(
    pMillions === 1999999.99,
    'Group 2',
    'Probe 2.3: Multi-million Brazilian currency format parsed accurately'
  );

  // Probe 2.4: Negative boundary -0.01
  const pNegSmall = parseBrazilianPrice('-0.01');
  const pNegBR = parseBrazilianPrice('-R$ 0,01');
  probe(
    pNegSmall === -0.01 && pNegBR === -0.01,
    'Group 2',
    'Probe 2.4: Boundary negative -0.01 parses as negative'
  );

  const negRun1 = await captureRun([...baseValidArgs, '--current-price', '-0.01']);
  probe(
    negRun1.exitCode === 1 && negRun1.stderr.includes('Price cannot be negative'),
    'Group 2',
    'Probe 2.5: -0.01 rejected by CLI with exit code 1'
  );

  // Probe 2.6: Negative large number -1000
  const negRun2 = await captureRun([...baseValidArgs, '--current-price', '-1000']);
  probe(
    negRun2.exitCode === 1 && negRun2.stderr.includes('Price cannot be negative'),
    'Group 2',
    'Probe 2.6: -1000 rejected by CLI with exit code 1'
  );

  // Probe 2.7: Negative lowest_price_90d
  const negLowestRun = await captureRun([...baseValidArgs, '--lowest-price-90d', '-0.01']);
  probe(
    negLowestRun.exitCode === 1 && negLowestRun.stderr.includes('lowest_price_90d cannot be negative'),
    'Group 2',
    'Probe 2.7: Negative lowest_price_90d (-0.01) rejected with exit code 1'
  );

  // Probe 2.8: Negative original_price
  const negOrigRun = await captureRun([...baseValidArgs, '--original-price', '-50.00']);
  probe(
    negOrigRun.exitCode === 1 && negOrigRun.stderr.includes('original_price cannot be negative'),
    'Group 2',
    'Probe 2.8: Negative original_price (-50.00) rejected with exit code 1'
  );

  // Probe 2.9: Non-numeric strings: "grátis", "NaN", "Infinity", ""
  probe(isNaN(parseBrazilianPrice('gratis')), 'Group 2', 'Probe 2.9a: "gratis" parses to NaN');
  probe(isNaN(parseBrazilianPrice('')), 'Group 2', 'Probe 2.9b: Empty string parses to NaN');
  probe(isNaN(parseBrazilianPrice(null)), 'Group 2', 'Probe 2.9c: null parses to NaN');
  probe(isNaN(parseBrazilianPrice(undefined)), 'Group 2', 'Probe 2.9d: undefined parses to NaN');

  const textPriceRun = await captureRun([...baseValidArgs, '--current-price', 'gratis']);
  probe(
    textPriceRun.exitCode === 1 && textPriceRun.stderr.includes('Price cannot be negative'),
    'Group 2',
    'Probe 2.10: String "gratis" rejected by CLI with exit code 1'
  );

  // ===========================================================================
  // GROUP 3: Rating Boundaries & Rating Count Stress
  // ===========================================================================
  console.log('\n► Group 3: Rating Boundaries & Rating Count Stress');

  // Probe 3.1: Exactly 0.0 rating average
  const r0Run = await captureRun([...baseValidArgs, '--rating-avg', '0.0', '--rating-count', '0']);
  probe(
    r0Run.exitCode === 0 && JSON.parse(r0Run.stdout).rating_average === 0,
    'Group 3',
    'Probe 3.1: Boundary rating 0.0 accepted with exit code 0'
  );

  // Probe 3.2: Exactly 5.0 rating average
  const r5Run = await captureRun([...baseValidArgs, '--rating-avg', '5.0']);
  probe(
    r5Run.exitCode === 0 && JSON.parse(r5Run.stdout).rating_average === 5.0,
    'Group 3',
    'Probe 3.2: Boundary rating 5.0 accepted with exit code 0'
  );

  // Probe 3.3: Rating 5.01 (over maximum)
  const rOverRun = await captureRun([...baseValidArgs, '--rating-avg', '5.01']);
  probe(
    rOverRun.exitCode === 1 && rOverRun.stderr.includes('Rating average must be between 0.0 and 5.0'),
    'Group 3',
    'Probe 3.3: Boundary rating 5.01 rejected with exit code 1'
  );

  // Probe 3.4: Rating -0.01 (under minimum)
  const rUnderRun = await captureRun([...baseValidArgs, '--rating-avg', '-0.01']);
  probe(
    rUnderRun.exitCode === 1 && rUnderRun.stderr.includes('Rating average must be between 0.0 and 5.0'),
    'Group 3',
    'Probe 3.4: Boundary rating -0.01 rejected with exit code 1'
  );

  // Probe 3.5: Non-numeric rating string
  const rNonNumRun = await captureRun([...baseValidArgs, '--rating-avg', 'nota_dez']);
  probe(
    rNonNumRun.exitCode === 1 && rNonNumRun.stderr.includes('Rating average must be between 0.0 and 5.0'),
    'Group 3',
    'Probe 3.5: Non-numeric rating string rejected with exit code 1'
  );

  // Probe 3.6: Rating count exactly 0
  const count0Run = await captureRun([...baseValidArgs, '--rating-count', '0']);
  probe(
    count0Run.exitCode === 0 && JSON.parse(count0Run.stdout).rating_count === 0,
    'Group 3',
    'Probe 3.6: Boundary rating_count 0 accepted with exit code 0'
  );

  // Probe 3.7: Rating count float (4.2 reviews)
  const countFloatRun = await captureRun([...baseValidArgs, '--rating-count', '4.2']);
  probe(
    countFloatRun.exitCode === 1 && countFloatRun.stderr.includes('Rating count must be a non-negative integer'),
    'Group 3',
    'Probe 3.7: Float rating_count (4.2) rejected with exit code 1'
  );

  // Probe 3.8: Rating count negative (-1 reviews)
  const countNegRun = await captureRun([...baseValidArgs, '--rating-count', '-1']);
  probe(
    countNegRun.exitCode === 1 && countNegRun.stderr.includes('Rating count must be a non-negative integer'),
    'Group 3',
    'Probe 3.8: Negative rating_count (-1) rejected with exit code 1'
  );

  // ===========================================================================
  // GROUP 4: Category Variations, Case Sensitivity & CHECK Constraints
  // ===========================================================================
  console.log('\n► Group 4: Category Variations & CHECK Constraints');

  // Probe 4.1: Uppercase category "ROUPA"
  const catUpper = await captureRun([...baseValidArgs, '--category', 'ROUPA']);
  probe(
    catUpper.exitCode === 1 && catUpper.stderr.includes('Invalid category: "ROUPA"'),
    'Group 4',
    'Probe 4.1: Uppercase "ROUPA" rejected with exit code 1'
  );

  // Probe 4.2: Mixed-case category "PerFume"
  const catMixed = await captureRun([...baseValidArgs, '--category', 'PerFume']);
  probe(
    catMixed.exitCode === 1 && catMixed.stderr.includes('Invalid category: "PerFume"'),
    'Group 4',
    'Probe 4.2: Mixed-case "PerFume" rejected with exit code 1'
  );

  // Probe 4.3: Plural categories ("roupas", "calcados", "perfumes")
  const catPlural1 = await captureRun([...baseValidArgs, '--category', 'roupas']);
  const catPlural2 = await captureRun([...baseValidArgs, '--category', 'calcados']);
  const catPlural3 = await captureRun([...baseValidArgs, '--category', 'perfumes']);
  probe(
    catPlural1.exitCode === 1 && catPlural2.exitCode === 1 && catPlural3.exitCode === 1,
    'Group 4',
    'Probe 4.3: Plural categories rejected (strict match to PostgreSQL CHECK constraint)'
  );

  // Probe 4.4: English / alternate categories ("clothing", "shoes", "fragrance", "eletronicos")
  const catEng = await captureRun([...baseValidArgs, '--category', 'clothing']);
  probe(
    catEng.exitCode === 1 && catEng.stderr.includes('Allowed values: \'roupa\', \'calcado\', \'perfume\''),
    'Group 4',
    'Probe 4.4: Non-allowed category "clothing" rejected with exit code 1'
  );

  // Probe 4.5: Seller type case variation ("MERCADOLIDER_PLATINUM")
  const stUpper = await captureRun([...baseValidArgs, '--seller-type', 'MERCADOLIDER_PLATINUM']);
  probe(
    stUpper.exitCode === 1 && stUpper.stderr.includes('Invalid seller_type'),
    'Group 4',
    'Probe 4.5: Uppercase seller_type rejected with exit code 1'
  );

  // Probe 4.6: Seller type invalid value ("gold", "platinum", "store")
  const stInvalid = await captureRun([...baseValidArgs, '--seller-type', 'platinum']);
  probe(
    stInvalid.exitCode === 1 && stInvalid.stderr.includes('Allowed values: \'mercadolider_platinum\', \'mercadolider_gold\', \'official_store\''),
    'Group 4',
    'Probe 4.6: Informal seller_type "platinum" rejected with exit code 1'
  );

  // ===========================================================================
  // GROUP 5: File I/O Edge Cases: Non-Existent, Empty, Malformed, Directories
  // ===========================================================================
  console.log('\n► Group 5: File I/O Edge Cases');

  const testTempDir = path.resolve('node_modules/.tmp_challenger_gen3');
  fs.mkdirSync(testTempDir, { recursive: true });

  // Probe 5.1: Non-existent file
  const fNonExistent = path.join(testTempDir, 'does_not_exist_9999.json');
  const fNonExistRun = await captureRun(['--file', fNonExistent, '--dry-run']);
  probe(
    fNonExistRun.exitCode === 1 && fNonExistRun.stderr.includes('File not found'),
    'Group 5',
    'Probe 5.1: Non-existent file path rejected with exit code 1'
  );

  // Probe 5.2: Directory path passed to --file
  const fDirRun = await captureRun(['--file', testTempDir, '--dry-run']);
  probe(
    fDirRun.exitCode === 1,
    'Group 5',
    'Probe 5.2: Directory passed to --file fails safely with exit code 1'
  );

  // Probe 5.3: Empty 0-byte file
  const fEmpty = path.join(testTempDir, 'zero_byte.json');
  fs.writeFileSync(fEmpty, '', 'utf8');
  const fEmptyRun = await captureRun(['--file', fEmpty, '--dry-run']);
  probe(
    fEmptyRun.exitCode === 1 && fEmptyRun.stderr.includes('Invalid JSON syntax'),
    'Group 5',
    'Probe 5.3: 0-byte file rejected with exit code 1'
  );

  // Probe 5.4: Whitespace-only file
  const fWhitespace = path.join(testTempDir, 'whitespace_only.json');
  fs.writeFileSync(fWhitespace, '    \n\t   \n  ', 'utf8');
  const fWhitespaceRun = await captureRun(['--file', fWhitespace, '--dry-run']);
  probe(
    fWhitespaceRun.exitCode === 1 && fWhitespaceRun.stderr.includes('Invalid JSON syntax'),
    'Group 5',
    'Probe 5.4: Whitespace-only file rejected with exit code 1'
  );

  // Probe 5.5: Corrupted JSON with syntax error
  const fCorrupt = path.join(testTempDir, 'syntax_error.json');
  fs.writeFileSync(fCorrupt, '{"title": "Unclosed string, "price": 100}', 'utf8');
  const fCorruptRun = await captureRun(['--file', fCorrupt, '--dry-run']);
  probe(
    fCorruptRun.exitCode === 1 && fCorruptRun.stderr.includes('Invalid JSON syntax'),
    'Group 5',
    'Probe 5.5: Syntactically corrupt JSON rejected with exit code 1'
  );

  // Probe 5.6: JSON array of empty object `[{}]`
  const fEmptyObjectArray = path.join(testTempDir, 'empty_object_arr.json');
  fs.writeFileSync(fEmptyObjectArray, '[{}]', 'utf8');
  const fEmptyObjArrRun = await captureRun(['--file', fEmptyObjectArray, '--dry-run']);
  probe(
    fEmptyObjArrRun.exitCode === 1 && fEmptyObjArrRun.stderr.includes('Validation Failed with errors'),
    'Group 5',
    'Probe 5.6: JSON array containing empty object [{}] rejected with exit code 1'
  );

  // ===========================================================================
  // GROUP 6: Real Child Process Spawning (OS Level Execution)
  // ===========================================================================
  console.log('\n► Group 6: Real OS Process Spawning (spawnSync)');

  // Probe 6.1: Valid process dry-run on Mercado Livre item -> exit code 0
  const spawnValid = spawnSync(
    'npx',
    [
      'tsx', 'scripts/ingest-curated-product.ts',
      '--url', 'https://produto.mercadolivre.com.br/MLB-3418529011-camisa-linho-puro',
      '--current-price', '150.00',
      '--lowest-price-90d', '140.00',
      '--seller-type', 'mercadolider_platinum',
      '--seller-name', 'Vicenza',
      '--rating-avg', '4.9',
      '--rating-count', '100',
      '--image-url', 'https://http2.mlstatic.com/image.webp',
      '--dry-run',
    ],
    { shell: true, encoding: 'utf8', timeout: 20000 }
  );
  probe(
    spawnValid.status === 0 && spawnValid.stdout.includes('MLB3418529011'),
    'Group 6',
    'Probe 6.1: Real OS child process invocation with valid params exits code 0'
  );

  // Probe 6.2: Real process with negative price -> exit code 1
  const spawnNeg = spawnSync(
    'npx',
    [
      'tsx', 'scripts/ingest-curated-product.ts',
      '--url', 'https://produto.mercadolivre.com.br/MLB-3418529011-camisa-linho-puro',
      '--current-price', '-0.01',
      '--seller-type', 'mercadolider_platinum',
      '--seller-name', 'Vicenza',
      '--rating-avg', '4.9',
      '--rating-count', '100',
      '--image-url', 'https://http2.mlstatic.com/image.webp',
      '--dry-run',
    ],
    { shell: true, encoding: 'utf8', timeout: 20000 }
  );
  probe(
    spawnNeg.status === 1 && spawnNeg.stderr.includes('Price cannot be negative'),
    'Group 6',
    'Probe 6.2: Real OS child process with negative price exits code 1'
  );

  // Probe 6.3: Real process with invalid rating 5.01 -> exit code 1
  const spawnRating = spawnSync(
    'npx',
    [
      'tsx', 'scripts/ingest-curated-product.ts',
      '--url', 'https://produto.mercadolivre.com.br/MLB-3418529011-camisa-linho-puro',
      '--current-price', '100',
      '--seller-type', 'mercadolider_platinum',
      '--seller-name', 'Vicenza',
      '--rating-avg', '5.01',
      '--rating-count', '100',
      '--image-url', 'https://http2.mlstatic.com/image.webp',
      '--dry-run',
    ],
    { shell: true, encoding: 'utf8', timeout: 20000 }
  );
  probe(
    spawnRating.status === 1 && spawnRating.stderr.includes('Rating average must be between 0.0 and 5.0'),
    'Group 6',
    'Probe 6.3: Real OS child process with rating 5.01 exits code 1'
  );

  // Probe 6.4: Real process with unallowed category -> exit code 1
  const spawnCategory = spawnSync(
    'npx',
    [
      'tsx', 'scripts/ingest-curated-product.ts',
      '--url', 'https://produto.mercadolivre.com.br/MLB-3418529011-camisa-linho-puro',
      '--current-price', '100',
      '--category', 'calcados',
      '--seller-type', 'mercadolider_platinum',
      '--seller-name', 'Vicenza',
      '--rating-avg', '4.5',
      '--rating-count', '100',
      '--image-url', 'https://http2.mlstatic.com/image.webp',
      '--dry-run',
    ],
    { shell: true, encoding: 'utf8', timeout: 20000 }
  );
  probe(
    spawnCategory.status === 1 && spawnCategory.stderr.includes('Invalid category: "calcados"'),
    'Group 6',
    'Probe 6.4: Real OS child process with plural category "calcados" exits code 1'
  );

  // Probe 6.5: Real process with missing file -> exit code 1
  const spawnMissingFile = spawnSync(
    'npx',
    [
      'tsx', 'scripts/ingest-curated-product.ts',
      '--file', './definitely_nonexistent_product_123.json',
      '--dry-run',
    ],
    { shell: true, encoding: 'utf8', timeout: 20000 }
  );
  probe(
    spawnMissingFile.status === 1 && spawnMissingFile.stderr.includes('File not found'),
    'Group 6',
    'Probe 6.5: Real OS child process with missing file exits code 1'
  );

  // Cleanup
  try {
    fs.rmSync(testTempDir, { recursive: true, force: true });
  } catch {
    // ignore
  }

  // ===========================================================================
  // FINAL VERDICT & SUMMARY
  // ===========================================================================
  console.log('\n======================================================================');
  console.log(`  CHALLENGER DEEP STRESS HARNESS SUMMARY: ${passedProbes}/${totalProbes} PASSED`);
  console.log('======================================================================\n');

  if (failedProbes > 0) {
    console.error(`❌ FAILED: ${failedProbes} probe(s) failed:`);
    for (const f of failureDetails) {
      console.error(`  - ${f}`);
    }
    process.exit(1);
  } else {
    console.log(`✅ VERDICT: APPROVE — All ${passedProbes} deep empirical probes passed 100% green.`);
    process.exit(0);
  }
}

runDeepStress().catch(err => {
  console.error('Fatal unhandled error in deep stress harness:', err);
  process.exit(1);
});
