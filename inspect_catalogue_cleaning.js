const mongoose = require('mongoose');
const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.join(__dirname, '.env') });

async function inspectCatalogue() {
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/JewelPulse');
  const col = mongoose.connection.db.collection('jewelleries');
  
  const testDocs = await col.find({
    $or: [
      { name: /test/i },
      { name: /aura imperial/i }
    ]
  }).toArray();
  console.log(`Found ${testDocs.length} test products:`);
  testDocs.forEach(d => console.log(`  - [${d._id}] "${d.name}" | image: ${d.image}`));

  // Check what the actual genuine products are
  const allProds = await col.find({}).toArray();
  console.log(`Total products currently in DB: ${allProds.length}`);

  // Check how many have images that actually exist on disk:
  const publicJewelleryDir = path.join(__dirname, '../frontend/public/jewellery');
  const backendUploadsDir = path.join(__dirname, 'uploads');
  const diskFiles = new Set(fs.readdirSync(publicJewelleryDir));
  const uploadFiles = fs.existsSync(backendUploadsDir) ? new Set(fs.readdirSync(backendUploadsDir)) : new Set();

  console.log(`\nValidating images for all ${allProds.length} products...`);
  const missing = [];
  const valid = [];

  for (const p of allProds) {
    const img = (p.image || '').trim();
    let exists = false;
    if (img.startsWith('/jewellery/')) {
      const filename = img.replace('/jewellery/', '');
      exists = diskFiles.has(filename);
    } else if (img.startsWith('/uploads/')) {
      const filename = img.replace('/uploads/', '');
      exists = uploadFiles.has(filename);
    } else if (img.startsWith('http://') || img.startsWith('https://')) {
      exists = true; // remote URL
    }

    if (exists) {
      valid.push(p);
    } else {
      missing.push({ id: p._id, name: p.name, material: p.material, category: p.category, image: p.image });
    }
  }

  console.log(`Valid images on disk: ${valid.length}`);
  console.log(`Missing images on disk: ${missing.length}`);
  console.log('Missing items details:', missing);

  await mongoose.disconnect();
}

inspectCatalogue().catch(console.error);

