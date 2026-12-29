require('dotenv').config({ path: require('path').join(__dirname, '.env') });
const mongoose = require('mongoose');
const Order = require('./models/Order');

async function testCollectedAnalytics() {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/JewelPulse');

  const VALID_REVENUE_MATCH = {
    orderStatus: { $ne: "Cancelled" },
    $or: [
      { paymentStatus: { $in: ["Paid", "Verified (Sandbox Payment)"] } },
      { paymentMethod: { $regex: /cod|cash on delivery/i }, orderStatus: "Delivered" }
    ]
  };

  // 1. Metal sales
  const metalAgg = await Order.aggregate([
    { $match: VALID_REVENUE_MATCH },
    { $unwind: "$items" },
    {
      $group: {
        _id: { $toLower: { $ifNull: ["$items.material", { $ifNull: ["$items.metal", "gold"] }] } },
        revenue: { $sum: { $ifNull: ["$items.itemTotal", { $multiply: [{ $ifNull: ["$items.price", 0] }, { $ifNull: ["$items.quantity", 1] }] }] } },
        unitsSold: { $sum: { $ifNull: ["$items.quantity", 1] } }
      }
    }
  ]);
  console.log('--- COLLECTED METAL SALES (178 orders) ---', metalAgg);

  // 2. Category sales
  const catAgg = await Order.aggregate([
    { $match: VALID_REVENUE_MATCH },
    { $unwind: "$items" },
    {
      $group: {
        _id: {
          $cond: [
            { $eq: ["$items.category", "Bridal"] },
            "Bridal Sets",
            { $ifNull: ["$items.category", "Jewellery"] }
          ]
        },
        revenue: { $sum: { $ifNull: ["$items.itemTotal", { $multiply: [{ $ifNull: ["$items.price", 0] }, { $ifNull: ["$items.quantity", 1] }] }] } },
        unitsSold: { $sum: { $ifNull: ["$items.quantity", 1] } }
      }
    },
    { $sort: { unitsSold: -1 } },
    { $limit: 8 }
  ]);
  console.log('--- COLLECTED TOP CATEGORIES (178 orders) ---', catAgg);

  // 3. Top products
  const prodAgg = await Order.aggregate([
    { $match: VALID_REVENUE_MATCH },
    { $unwind: "$items" },
    {
      $group: {
        _id: { $ifNull: ["$items.name", "$items.title"] },
        image: { $first: "$items.image" },
        metal: { $first: { $ifNull: ["$items.material", "$items.metal"] } },
        category: { $first: "$items.category" },
        unitsSold: { $sum: { $ifNull: ["$items.quantity", 1] } },
        revenue: { $sum: { $ifNull: ["$items.itemTotal", { $multiply: [{ $ifNull: ["$items.price", 0] }, { $ifNull: ["$items.quantity", 1] }] }] } }
      }
    },
    { $sort: { unitsSold: -1, revenue: -1 } },
    { $limit: 5 }
  ]);
  console.log('--- COLLECTED TOP PRODUCTS (178 orders) ---', prodAgg);

  await mongoose.disconnect();
}

testCollectedAnalytics().catch(console.error);
