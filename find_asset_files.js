const fs = require('fs');
const path = require('path');

function searchFiles(dir, pattern) {
  let results = [];
  if (!fs.existsSync(dir)) return results;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results = results.concat(searchFiles(full, pattern));
    } else if (pattern.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

console.log('Necklace files in frontend/public:');
console.log(searchFiles(path.join(__dirname, '../frontend/public'), /necklace|choker/i));

console.log('Ring files in frontend/public:');
console.log(searchFiles(path.join(__dirname, '../frontend/public'), /ring/i).slice(0, 20));

