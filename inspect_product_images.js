const mongoose = require('mongoose');
const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.join(__dirname, '.env') });

async function inspectImages() {
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/JewelPulse');
  const col = mongoose.connection.db.collection('jewelleries');
  const total = await col.countDocuments();
  console.log('Total products:', total);

  const missingImage = await col.countDocuments({
    $or: [{ image: null }, { image: '' }, { image: { $exists: false } }]
  });
  console.log('Products with empty or null image field:', missingImage);

  const samples = await col.find({}).project({ name: 1, material: 1, category: 1, image: 1, imageNumber: 1 }).limit(15).toArray();
  console.log('First 15 products:');
  samples.forEach(s => console.log(`  - [${s.material}] ${s.category}: "${s.name}" -> image: "${s.image}" (imageNumber: ${s.imageNumber})`));

  // Check how many have http vs /jewellery/ vs /uploads/ vs others
  const all = await col.find({}).toArray();
  let httpCount = 0;
  let uploadsCount = 0;
  let jewelleryCount = 0;
  let otherCount = 0;
  const invalidOrUnreachable = [];

  for (const p of all) {
    const img = (p.image || '').trim();
    if (img.startsWith('http://') || img.startsWith('https://')) httpCount++;
    else if (img.startsWith('/uploads/')) uploadsCount++;
    else if (img.startsWith('/jewellery/')) jewelleryCount++;
    else otherCount++;
  }

  console.log(`Image types breakdown:\n  - HTTP URLs: ${httpCount}\n  - /uploads/: ${uploadsCount}\n  - /jewellery/: ${jewelleryCount}\n  - Other/Empty: ${otherCount}`);

  // Check physical files on disk:
  const publicJewelleryDir = path.join(__dirname, '../frontend/public/jewellery');
  const backendUploadsDir = path.join(__dirname, 'uploads');
  const frontendPublicDir = path.join(__dirname, '../frontend/public');

  console.log('frontend/public/jewellery exists:', fs.existsSync(publicJewelleryDir));
  if (fs.existsSync(publicJewelleryDir)) {
    const jFiles = fs.readdirSync(publicJewelleryDir);
    console.log(`Found ${jFiles.length} files in frontend/public/jewellery.`);
    console.log('Sample files in public/jewellery:', jFiles.slice(0, 10));
  }

  console.log('backend/uploads exists:', fs.existsSync(backendUploadsDir));
  if (fs.existsSync(backendUploadsDir)) {
    const uFiles = fs.readdirSync(backendUploadsDir);
    console.log(`Found ${uFiles.length} files in backend/uploads.`);
  }

  await mongoose.disconnect();
}

inspectImages().catch(console.error);

