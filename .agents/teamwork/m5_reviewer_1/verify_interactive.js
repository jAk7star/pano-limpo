const fs = require('fs');
const path = require('path');

const targetFiles = [
  'extension/src/popup/components/ExpandedDashboard.tsx',
  'extension/src/popup/Popup.tsx',
  'extension/src/popup/components/SeedProductShowcase.tsx',
  'extension/src/popup/components/Header.tsx',
  'extension/src/popup/components/ProductHero.tsx',
  'extension/src/popup/components/PriceAlertForm.tsx',
  'extension/src/popup/components/SavedProductsList.tsx',
  'extension/src/popup/components/KeywordSuggestions.tsx',
  'extension/src/popup/components/SizeSelector.tsx',
  'extension/src/popup/components/StoreComparison.tsx'
];

let grandTotalInteractive = 0;
let grandTotalIssues = 0;

targetFiles.forEach(f => {
  const content = fs.readFileSync(path.resolve(f), 'utf8');
  console.log(`\n=== Analyzing: ${f} ===`);
  
  let i = 0;
  let fileIssues = 0;
  let fileCount = 0;

  while (i < content.length) {
    const match = content.slice(i).match(/<(button|a|input|select)\b/);
    if (!match) break;
    const startIdx = i + match.index;
    const tag = match[1];
    
    // Find matching end of opening tag '>'
    let j = startIdx + tag.length + 1;
    let inQuotes = null;
    let inBraces = 0;
    while (j < content.length) {
      const char = content[j];
      if (inQuotes) {
        if (char === '\\') {
          j += 2;
          continue;
        }
        if (char === inQuotes) {
          inQuotes = null;
        }
      } else {
        if (char === '"' || char === "'" || char === '`') {
          inQuotes = char;
        } else if (char === '{') {
          inBraces++;
        } else if (char === '}') {
          inBraces--;
        } else if (char === '>' && inBraces === 0) {
          break;
        }
      }
      j++;
    }
    const fullTag = content.substring(startIdx, j + 1);
    const lineNum = content.substring(0, startIdx).split('\n').length;
    fileCount++;
    grandTotalInteractive++;

    const hasRing = fullTag.includes('focus-visible:ring-2') && fullTag.includes('focus-visible:ring-[#C85A32]');
    const hasOutlineNone = fullTag.includes('focus-visible:outline-none') || fullTag.includes('outline-none');
    
    if (!hasRing || !hasOutlineNone) {
      console.log(`  Line ${lineNum} <${tag}>:`);
      if (!hasRing) console.log(`    - Missing focus-visible ring`);
      if (!hasOutlineNone) console.log(`    - Missing focus-visible outline-none`);
      console.log(`    Snippet: ${fullTag.substring(0, 140).replace(/\s+/g, ' ')}...`);
      fileIssues++;
      grandTotalIssues++;
    }

    i = j + 1;
  }
  console.log(`Summary for ${f}: ${fileCount} interactive elements, ${fileIssues} issues.`);
});

console.log(`\n==================================================`);
console.log(`GRAND TOTAL: ${grandTotalInteractive} interactive elements checked.`);
console.log(`TOTAL ISSUES: ${grandTotalIssues}`);
console.log(`==================================================`);
