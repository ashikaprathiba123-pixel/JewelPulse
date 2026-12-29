const mongoose = require('mongoose');
const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.join(__dirname, '.env') });

async function inspectJewelleryFolder() {
  const publicJewelleryDir = path.join(__dirname, '../frontend/public/jewellery');
  const files = fs.readdirSync(publicJewelleryDir);
  console.log('Total files in frontend/public/jewellery:', files.length);

  // Group by prefix
  const groups = {};
  files.forEach(f => {
    const parts = f.split('-');
    const prefix = parts.slice(0, 2).join('-');
    groups[prefix] = (groups[prefix] || 0) + 1;
  });
  console.log('File groups in public/jewellery:', groups);

  // Check what gold-necklace and gold-ring files exist
  console.log('gold-necklace files:', files.filter(f => f.startsWith('gold-necklace')));
  console.log('gold-ring files:', files.filter(f => f.startsWith('gold-ring')));
  console.log('diamond-necklace files:', files.filter(f => f.startsWith('diamond-necklace')));
  console.log('diamond-ring files:', files.filter(f => f.startsWith('diamond-ring')));

  // Check the test products in MongoDB
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/JewelPulse');
  const col = mongoose.connection.db.collection('jewelleries');
  const testItems = await col.find({
    $or: [
      { name: /test/i },
      { name: /aura imperial/i },
      { name: /mangaluru/i },
      { name: /peacock/i }
    ]
  }).project({ name: 1, material: 1, category: 1, image: 1, createdAt: 1 }).toArray();

  console.log('\nSpecial / Test products in DB:', testItems);

  await mongoose.disconnect();
}

inspectJewelleryFolder().catch(console.error);

