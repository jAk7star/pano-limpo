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

targetFiles.forEach(f => {
  const content = fs.readFileSync(path.resolve(f), 'utf8');
  console.log(`\n=== Checking clickable non-button elements in: ${f} ===`);
  
  let i = 0;
  while (i < content.length) {
    const match = content.slice(i).match(/<(div|span|section|article)\b/);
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
        if (char === '\\') { j += 2; continue; }
        if (char === inQuotes) inQuotes = null;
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
    
    if (fullTag.includes('onClick=') || fullTag.includes('role="button"')) {
      const hasFocus = fullTag.includes('focus-visible:') || fullTag.includes('tabIndex=') || fullTag.includes('tabindex=');
      console.log(`  Line ${lineNum} <${tag} ${fullTag.includes('role="button"') ? 'role="button"' : 'with onClick'}>:`);
      console.log(`    has tabIndex: ${fullTag.includes('tabIndex') || fullTag.includes('tabindex')}`);
      console.log(`    has onKeyDown: ${fullTag.includes('onKeyDown')}`);
      console.log(`    has focus-visible: ${fullTag.includes('focus-visible:')}`);
      console.log(`    Snippet: ${fullTag.substring(0, 140).replace(/\s+/g, ' ')}...`);
    }

    i = j + 1;
  }
});
