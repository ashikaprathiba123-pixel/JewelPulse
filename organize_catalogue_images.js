const fs = require('fs');
const path = require('path');

const baseDir = path.join(__dirname, '..', 'frontend', 'public', 'jewellery');

// Directory structure requested by user:
// jewellery/<material>/<gender>/<category>/
const STRUCTURE = {
  women: [
    { cat: 'rings', prefix: 'womenring' },
    { cat: 'necklaces', prefix: 'womennecklace' },
    { cat: 'earrings', prefix: 'womenearring' },
    { cat: 'bangles', prefix: 'womenbangle' },
    { cat: 'bracelets', prefix: 'womenbracelet' },
    { cat: 'bridal-sets', prefix: 'womenbridal' },
  ],
  men: [
    { cat: 'rings', prefix: 'menring' },
    { cat: 'chains', prefix: 'menchain' },
    { cat: 'bracelets', prefix: 'menbracelet' },
    { cat: 'pendants', prefix: 'menpendant' },
    { cat: 'cufflinks', prefix: 'mencufflink' },
  ]
};

const MATERIALS = ['gold', 'silver', 'platinum'];

// Find existing root images to map
const rootFiles = fs.readdirSync(baseDir).filter(f => {
  const p = path.join(baseDir, f);
  return fs.statSync(p).isFile();
});

console.log(`Total files in root jewellery folder: ${rootFiles.length}`);

// Helper to find existing matching files
function getAvailableFiles(metal, type) {
  return rootFiles.filter(f => {
    const l = f.toLowerCase();
    return l.startsWith(metal) && l.includes(type) && (l.endsWith('.jpg') || l.endsWith('.png'));
  });
}

// Check source pools
console.log('Gold rings:', getAvailableFiles('gold', 'ring').length);
console.log('Gold necklaces:', getAvailableFiles('gold', 'necklace').length);
console.log('Gold earrings:', getAvailableFiles('gold', 'earring').length);
console.log('Gold bangles:', getAvailableFiles('gold', 'bangle').length);
console.log('Gold bracelets:', getAvailableFiles('gold', 'bracelet').length);
console.log('Gold bridal:', getAvailableFiles('gold', 'bridal').length);

console.log('Silver rings:', getAvailableFiles('silver', 'ring').length);
console.log('Silver necklaces:', getAvailableFiles('silver', 'necklace').length);
console.log('Silver earrings:', getAvailableFiles('silver', 'earring').length);
console.log('Silver bangles:', getAvailableFiles('silver', 'bangle').length);
console.log('Silver bracelets:', getAvailableFiles('silver', 'bracelet').length);
console.log('Silver bridal:', getAvailableFiles('silver', 'bridal').length);

console.log('Platinum rings:', getAvailableFiles('platinum', 'ring').length);
console.log('Platinum necklaces:', getAvailableFiles('platinum', 'necklace').length);
console.log('Platinum earrings:', getAvailableFiles('platinum', 'earring').length);
console.log('Platinum bangles:', getAvailableFiles('platinum', 'bangle').length);
console.log('Platinum bracelets:', getAvailableFiles('platinum', 'bracelet').length);
console.log('Platinum bridal:', getAvailableFiles('platinum', 'bridal').length);

