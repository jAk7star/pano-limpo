import * as fs from 'fs';
import * as path from 'path';

const sqlPath = path.resolve(process.cwd(), 'supabase/migrations/20261110000001_fortunato_affiliate_catalog_jsonb.sql');
const sql = fs.readFileSync(sqlPath, 'utf8');

// Extract the INSERT block
const insertMatch = sql.match(/INSERT INTO fortunato\.products\s*\([\s\S]*?\)\s*VALUES\s*([\s\S]*?)\s*ON CONFLICT/);
if (!insertMatch) {
  console.error('FAIL: Could not locate INSERT block');
  process.exit(1);
}

const valuesBlock = insertMatch[1];
// Split by rows: each row starts with ( and ends with ), or )
const rowMatches = valuesBlock.split(/\n\s*--\s*\d+\.\s*/).slice(1);

console.log(`Found ${rowMatches.length} seed product sections.`);

rowMatches.forEach((row, i) => {
  const lines = row.trim().split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('--'));
  console.log(`\n================ Product #${i + 1} ================`);
  // Print each field
  const mlbMatch = row.match(/'(MLB\d+)'/);
  const id = mlbMatch ? mlbMatch[1] : 'UNKNOWN';
  console.log(`ID: ${id}`);
  
  // Look for gatilho_pre_compra
  const gatilhoMatch = row.match(/'((?:Evite|Substitua)[^']+)'/);
  if (gatilhoMatch) {
    console.log(`Gatilho (${gatilhoMatch[1].length} chars): ${gatilhoMatch[1]}`);
  } else {
    console.log(`Gatilho: NOT FOUND`);
  }

  // Look for especificacoes jsonb
  const jsonbMatch = row.match(/'(\{[^']+\})'::jsonb/);
  if (jsonbMatch) {
    try {
      const parsed = JSON.parse(jsonbMatch[1]);
      console.log(`Especificacoes JSON (${Object.keys(parsed).length} keys):`, JSON.stringify(parsed));
    } catch (e: any) {
      console.error(`Especificacoes JSON ERROR:`, e.message);
    }
  } else {
    console.log(`Especificacoes: NOT FOUND`);
  }

  // Look for affiliate_url
  const affiliateMatch = row.match(/'(https:\/\/produto\.mercadolivre\.com\.br\/MLB[^']*\?matt_tool=[^']+)'/);
  if (affiliateMatch) {
    console.log(`Affiliate URL: ${affiliateMatch[1]}`);
  } else {
    console.log(`Affiliate URL pattern: NOT MATCHED`);
  }
});
