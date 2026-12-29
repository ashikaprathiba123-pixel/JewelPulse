const mongoose = require('mongoose');
const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.join(__dirname, '.env') });

async function checkImageFiles() {
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/JewelPulse');
  const col = mongoose.connection.db.collection('jewelleries');
  const products = await col.find({}).toArray();

  const publicJewelleryDir = path.join(__dirname, '../frontend/public/jewellery');
  const backendUploadsDir = path.join(__dirname, 'uploads');
  const missingOnDisk = [];
  const existingOnDisk = [];

  for (const p of products) {
    const img = (p.image || '').trim();
    let diskPath = null;
    if (img.startsWith('/jewellery/')) {
      const rel = img.replace('/jewellery/', '');
      diskPath = path.join(publicJewelleryDir, rel);
    } else if (img.startsWith('/uploads/')) {
      const rel = img.replace('/uploads/', '');
      diskPath = path.join(backendUploadsDir, rel);
    }

    if (diskPath) {
      if (fs.existsSync(diskPath)) {
        existingOnDisk.push({ id: p._id, name: p.name, img });
      } else {
        missingOnDisk.push({ id: p._id, name: p.name, material: p.material, category: p.category, img, diskPath });
      }
    } else {
      missingOnDisk.push({ id: p._id, name: p.name, material: p.material, category: p.category, img, diskPath: 'none' });
    }
  }

  console.log(`Summary:\n  - Images existing on disk: ${existingOnDisk.length}\n  - Missing on disk: ${missingOnDisk.length}`);
  if (missingOnDisk.length > 0) {
    console.log('First 15 missing images:', missingOnDisk.slice(0, 15));
  }

  await mongoose.disconnect();
}

checkImageFiles().catch(console.error);

