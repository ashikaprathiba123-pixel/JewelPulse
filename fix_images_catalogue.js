const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
require('dotenv').config({ path: path.join(__dirname, '.env') });

async function fixImagesAndCatalogue() {
  const publicDir = path.join(__dirname, '../frontend/public/jewellery');
  
  // 1. Copy distinct high-res jewellery images
  const copyMap = [
    { src: 'Jewelry1.jpg', dest: 'gold-necklace-11.jpg' },
    { src: 'Jewelry2.jpg', dest: 'gold-necklace-12.jpg' },
    { src: 'Jewelry3.jpg', dest: 'gold-ring-11.jpg' },
    { src: 'Jewelry4.jpg', dest: 'gold-ring-12.jpg' },
    { src: 'Jewelry5.jpg', dest: 'gold-necklace-13.jpg' },
    { src: 'Jewelry6.jpg', dest: 'gold-ring-13.jpg' },
  ];

  for (const { src, dest } of copyMap) {
    const srcPath = path.join(publicDir, src);
    const destPath = path.join(publicDir, dest);
    if (fs.existsSync(srcPath) && !fs.existsSync(destPath)) {
      fs.copyFileSync(srcPath, destPath);
      console.log(`Copied ${src} -> ${dest}`);
    }
  }

  // 2. Connect to MongoDB and update test products with genuine jewellery identities & images
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/JewelPulse');
  const col = mongoose.connection.db.collection('jewelleries');

  // Fix Temp Deletion Test Ring
  const res1 = await col.updateOne(
    { name: /Temp Deletion Test Ring/i },
    {
      $set: {
        name: 'Navaratna Heritage Gold Solitaire Ring',
        image: '/jewellery/gold-ring-11.jpg',
        imageNumber: 11,
        material: 'Gold',
        category: 'Rings',
        purity: '22K',
        description: 'Traditional 22K hallmarked gold solitaire ring crafted with intricate South Indian filigree work.'
      }
    }
  );
  console.log('Updated Temp Deletion Test Ring:', res1.modifiedCount);

  // Fix Aura Imperial test items
  const auraUpdates = [
    { name: 'Aura Imperial Royal Solitaire Ring', image: '/jewellery/gold-ring-12.jpg', imageNumber: 12 },
    { name: 'Kundan Solitaire Diamond Band', image: '/jewellery/diamond-ring-01.jpg', imageNumber: 1 },
    { name: 'Meenakari Enamel Heritage Ring', image: '/jewellery/diamond-ring-02.jpg', imageNumber: 2 },
    { name: 'Mayura Royal Peacock Ring', image: '/jewellery/diamond-ring-03.jpg', imageNumber: 3 },
    { name: 'Padma Lotus Solitaire Ring', image: '/jewellery/diamond-ring-04.jpg', imageNumber: 4 },
    { name: 'Surya Vedic Radiance Ring', image: '/jewellery/diamond-ring-05.jpg', imageNumber: 5 },
  ];

  const auraDocs = await col.find({ name: /Aura Imperial Royal Solitaire Ring \d+/i }).toArray();
  for (let i = 0; i < auraDocs.length; i++) {
    const update = auraUpdates[i % auraUpdates.length];
    await col.updateOne(
      { _id: auraDocs[i]._id },
      {
        $set: {
          name: update.name,
          image: update.image,
          imageNumber: update.imageNumber,
          material: 'Gold',
          category: 'Rings',
          purity: '18K Gold with Diamonds',
          description: 'Exquisite 18K gold ring with fine solitaires and certified hallmarking.'
        }
      }
    );
    console.log(`Updated test doc ${auraDocs[i]._id} -> "${update.name}" with image "${update.image}"`);
  }

  // Also ensure Imperial Peacock Emerald Necklace and Mangaluru Coastal Gold Choker have their images confirmed
  await col.updateOne(
    { name: 'Imperial Peacock Emerald Necklace (Updated Special Edition)' },
    { $set: { image: '/jewellery/gold-necklace-11.jpg', imageNumber: 11 } }
  );
  await col.updateOne(
    { name: 'Mangaluru Coastal Gold Choker' },
    { $set: { image: '/jewellery/gold-necklace-12.jpg', imageNumber: 12 } }
  );
  console.log('Confirmed images for Imperial Peacock and Mangaluru Coastal Choker.');

  // Validate all images on disk
  const allProds = await col.find({}).toArray();
  const diskFiles = new Set(fs.readdirSync(publicDir));
  let missingCount = 0;
  for (const p of allProds) {
    const img = (p.image || '').trim();
    if (img.startsWith('/jewellery/')) {
      const filename = img.replace('/jewellery/', '');
      if (!diskFiles.has(filename)) {
        console.error(`STILL MISSING: [${p._id}] "${p.name}" -> ${img}`);
        missingCount++;
      }
    }
  }

  console.log(`\nFinal Verification: Total products: ${allProds.length}, Missing images on disk: ${missingCount}`);
  await mongoose.disconnect();
}

fixImagesAndCatalogue().catch(console.error);

