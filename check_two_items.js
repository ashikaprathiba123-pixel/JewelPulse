const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

async function checkTwoItems() {
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/JewelPulse');
  const col = mongoose.connection.db.collection('jewelleries');
  const items = await col.find({
    name: { $in: ['Imperial Peacock Emerald Necklace (Updated Special Edition)', 'Mangaluru Coastal Gold Choker'] }
  }).toArray();
  console.log(JSON.stringify(items, null, 2));
  await mongoose.disconnect();
}

checkTwoItems().catch(console.error);

