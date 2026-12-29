const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

async function checkDiamond() {
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/JewelPulse');
  const Jewellery = mongoose.connection.db.collection('jewelleries');
  const Order = mongoose.connection.db.collection('orders');
  const Review = mongoose.connection.db.collection('reviews');

  const diamonds = await Jewellery.find({ material: /diamond/i }).toArray();
  const diamondIds = diamonds.map(d => d._id);
  const diamondNames = diamonds.map(d => d.name || d.title);
  console.log('Total Diamond products in catalogue:', diamonds.length);

  const ordersWithDiamond = await Order.find({
    $or: [
      { 'items.jewelleryId': { $in: diamondIds } },
      { 'items.title': { $in: diamondNames } },
      { 'items.name': { $in: diamondNames } },
      { 'items.metal': /diamond/i }
    ]
  }).toArray();
  console.log('Orders referencing diamond:', ordersWithDiamond.length);

  const reviewsWithDiamond = await Review.find({
    $or: [
      { jewelleryId: { $in: diamondIds } },
      { productId: { $in: diamondIds } }
    ]
  }).toArray();
  console.log('Reviews referencing diamond:', reviewsWithDiamond.length);

  // Check what materials the 249 products have:
  const summary = await Jewellery.aggregate([
    { $group: { _id: "$material", count: { $sum: 1 }, totalStock: { $sum: "$stockQuantity" } } }
  ]).toArray();
  console.log('Catalogue metal breakdown:', summary);

  await mongoose.disconnect();
}

checkDiamond().catch(console.error);

