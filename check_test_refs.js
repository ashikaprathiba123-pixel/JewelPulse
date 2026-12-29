const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

async function checkTestRefs() {
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/JewelPulse');
  const Jewellery = mongoose.connection.db.collection('jewelleries');
  const Order = mongoose.connection.db.collection('orders');
  const Review = mongoose.connection.db.collection('reviews');

  const testItems = await Jewellery.find({
    $or: [
      { name: /test/i },
      { name: /aura imperial/i }
    ]
  }).toArray();
  const testIds = testItems.map(t => t._id);
  const testNames = testItems.map(t => t.name);

  console.log(`Found ${testItems.length} test items in jewelleries.`);

  const ordersRef = await Order.find({
    $or: [
      { 'items.productId': { $in: testIds } },
      { 'items.jewelleryId': { $in: testIds } },
      { 'items.name': { $in: testNames } }
    ]
  }).toArray();
  console.log(`Orders referencing test items: ${ordersRef.length}`);

  const reviewsRef = await Review.find({
    $or: [
      { productId: { $in: testIds } },
      { jewelleryId: { $in: testIds } }
    ]
  }).toArray();
  console.log(`Reviews referencing test items: ${reviewsRef.length}`);

  await mongoose.disconnect();
}

checkTestRefs().catch(console.error);

