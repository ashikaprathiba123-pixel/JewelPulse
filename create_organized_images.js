const fs = require('fs');
const path = require('path');

const baseDir = path.join(__dirname, '..', 'frontend', 'public', 'jewellery');

const MAP = {
  gold: {
    women: {
      rings: ['gold-ring-01.jpg', 'gold-ring-02.jpg', 'gold-ring-03.jpg'],
      necklaces: ['gold-necklace-01.jpg', 'gold-necklace-02.jpg', 'gold-necklace-03.jpg'],
      earrings: ['gold-earring-01.jpg', 'gold-earring-02.jpg', 'gold-earring-03.jpg'],
      bangles: ['gold-bangle-01.jpg', 'gold-bangle-02.jpg', 'gold-bangle-03.jpg'],
      bracelets: ['gold-bracelet-01.jpg', 'gold-bracelet-02.jpg', 'gold-bracelet-03.jpg'],
      'bridal-sets': ['gold-bridal-01.jpg', 'gold-bridal-02.jpg', 'gold-bridal-03.jpg'],
    },
    men: {
      rings: ['gold-ring-04.jpg', 'gold-ring-05.jpg', 'gold-ring-06.jpg'],
      chains: ['gold-necklace-04.jpg', 'gold-necklace-05.jpg', 'gold-necklace-06.jpg'],
      bracelets: ['gold-bracelet-04.jpg', 'gold-bracelet-05.jpg', 'gold-bracelet-06.jpg'],
      pendants: ['gold-necklace-07.jpg', 'gold-necklace-08.jpg', 'gold-necklace-09.jpg'],
      cufflinks: ['gold-earring-04.jpg', 'gold-earring-05.jpg', 'gold-earring-06.jpg'],
    }
  },
  silver: {
    women: {
      rings: ['silver-ring-01.jpg', 'silver-ring-02.jpg', 'silver-ring-03.jpg'],
      necklaces: ['silver-necklace-01.jpg', 'silver-necklace-02.jpg', 'silver-necklace-03.jpg'],
      earrings: ['silver-earring-01.jpg', 'silver-earring-02.jpg', 'silver-earring-03.jpg'],
      bangles: ['silver-bangle-01.jpg', 'silver-bangle-02.jpg', 'silver-bangle-03.jpg'],
      bracelets: ['silver-bracelet-01.jpg', 'silver-bracelet-02.jpg', 'silver-bracelet-03.jpg'],
      'bridal-sets': ['silver-bridal-01.jpg', 'silver-bridal-02.jpg', 'silver-bridal-03.jpg'],
    },
    men: {
      rings: ['silver-ring-04.jpg', 'silver-ring-05.jpg', 'silver-ring-06.jpg'],
      chains: ['silver-necklace-04.jpg', 'silver-necklace-05.jpg', 'silver-necklace-06.jpg'],
      bracelets: ['silver-bracelet-04.jpg', 'silver-bracelet-05.jpg', 'silver-bracelet-06.jpg'],
      pendants: ['silver-necklace-07.jpg', 'silver-necklace-08.jpg', 'silver-necklace-09.jpg'],
      cufflinks: ['silver-earring-04.jpg', 'silver-earring-05.jpg', 'silver-earring-06.jpg'],
    }
  },
  platinum: {
    women: {
      rings: ['platinum-ring-01.jpg', 'platinum-ring-02.jpg', 'platinum-ring-03.jpg'],
      necklaces: ['platinum-necklace-01.jpg', 'platinum-necklace-02.jpg', 'platinum-necklace-03.jpg'],
      earrings: ['platinum-earring-01.jpg', 'platinum-earring-02.jpg', 'platinum-earring-03.jpg'],
      bangles: ['platinum-bangle-01.jpg', 'platinum-bangle-02.jpg', 'platinum-bangle-03.jpg'],
      bracelets: ['platinum-bracelet-01.jpg', 'platinum-bracelet-02.jpg', 'platinum-bracelet-03.jpg'],
      'bridal-sets': ['platinum-bridal-01.jpg', 'platinum-bridal-02.jpg', 'platinum-bridal-03.jpg'],
    },
    men: {
      rings: ['platinum-ring-04.jpg', 'platinum-ring-05.jpg', 'platinum-ring-06.jpg'],
      chains: ['platinum-necklace-04.jpg', 'platinum-necklace-05.jpg', 'platinum-necklace-06.jpg'],
      bracelets: ['platinum-bracelet-04.jpg', 'platinum-bracelet-05.jpg', 'platinum-bracelet-06.jpg'],
      pendants: ['platinum-necklace-07.jpg', 'platinum-necklace-08.jpg', 'platinum-necklace-09.jpg'],
      cufflinks: ['platinum-earring-04.jpg', 'platinum-earring-05.jpg', 'platinum-earring-06.jpg'],
    }
  }
};

const FILE_NAMES = {
  women: {
    rings: ['womenring1.jpg', 'womenring2.jpg', 'womenring3.jpg'],
    necklaces: ['womennecklace1.jpg', 'womennecklace2.jpg', 'womennecklace3.jpg'],
    earrings: ['womenearring1.jpg', 'womenearring2.jpg', 'womenearring3.jpg'],
    bangles: ['womenbangle1.jpg', 'womenbangle2.jpg', 'womenbangle3.jpg'],
    bracelets: ['womenbracelet1.jpg', 'womenbracelet2.jpg', 'womenbracelet3.jpg'],
    'bridal-sets': ['womenbridal1.jpg', 'womenbridal2.jpg', 'womenbridal3.jpg'],
  },
  men: {
    rings: ['menring1.jpg', 'menring2.jpg', 'menring3.jpg'],
    chains: ['menchain1.jpg', 'menchain2.jpg', 'menchain3.jpg'],
    bracelets: ['menbracelet1.jpg', 'menbracelet2.jpg', 'menbracelet3.jpg'],
    pendants: ['menpendant1.jpg', 'menpendant2.jpg', 'menpendant3.jpg'],
    cufflinks: ['mencufflink1.jpg', 'mencufflink2.jpg', 'mencufflink3.jpg'],
  }
};

let copiedCount = 0;
let errors = [];

for (const metal of ['gold', 'silver', 'platinum']) {
  for (const gender of ['women', 'men']) {
    for (const category of Object.keys(MAP[metal][gender])) {
      const targetDir = path.join(baseDir, metal, gender, category);
      if (!fs.existsSync(targetDir)) {
        fs.mkdirSync(targetDir, { recursive: true });
      }

      const sourceFiles = MAP[metal][gender][category];
      const targetFileNames = FILE_NAMES[gender][category];

      for (let i = 0; i < 3; i++) {
        const srcFile = sourceFiles[i];
        const destFile = targetFileNames[i];
        const srcPath = path.join(baseDir, srcFile);
        const destPath = path.join(targetDir, destFile);

        if (!fs.existsSync(srcPath)) {
          errors.push(`Missing source file: ${srcPath}`);
          continue;
        }

        fs.copyFileSync(srcPath, destPath);
        copiedCount++;
      }
    }
  }
}

console.log(`✓ Copied ${copiedCount} files into organized folders.`);
if (errors.length > 0) {
  console.error('Errors encountered:', errors);
} else {
  console.log('✓ All 99 files copied successfully with 0 errors.');
}

