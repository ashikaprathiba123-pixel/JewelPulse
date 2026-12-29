const fs = require('fs');
const path = require('path');

const dir = path.join(__dirname, '..', 'frontend', 'public', 'jewellery');

const checkFiles = [
  // Gold
  'womanbangle1.jpg', 'womanbracelet1.jpg', 'womanbridal1.jpg', 'womanbridalset1.jpg',
  'menchain1.jpg', 'menbracelet1.jpg', 'menpendant1.jpg',
  'gold-bangle-01.jpg', 'gold-bracelet-01.jpg', 'gold-bridal-01.jpg',

  // Silver
  'womanbangleS1.jpg', 'womanbraceletS1.jpg', 'womanbridalS1.jpg', 'womanbridalsetS1.jpg',
  'menchainS1.jpg', 'menbraceletS1.jpg', 'menpendantS1.jpg',
  'silver-bangle-01.jpg', 'silver-bracelet-01.jpg', 'silver-bridal-01.jpg',

  // Platinum
  'womanbangleP1.jpg', 'womanbraceletP1.jpg', 'womanbridalP1.jpg', 'womanbridalsetP1.jpg',
  'menchainP1.jpg', 'menbraceletP1.jpg', 'menpendantP1.jpg',
  'platinum-bangle-01.jpg', 'platinum-bracelet-01.jpg', 'platinum-bridal-01.jpg'
];

console.log('--- Checking Jewellery Image Files ---');
const found = [];
const missing = [];

for (const f of checkFiles) {
  const p = path.join(dir, f);
  if (fs.existsSync(p)) {
    found.push(f);
  } else {
    missing.push(f);
  }
}

console.log('Found (' + found.length + '):', found);
console.log('Missing (' + missing.length + '):', missing);

