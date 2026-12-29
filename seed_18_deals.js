const mongoose = require('./node_modules/mongoose');
const dotenv = require('./node_modules/dotenv');
dotenv.config({ path: 'backend/.env' });

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/JewelPulse';

const TARGET_DEAL_SPEC = [
  // 1. GOLD COLLECTION (6 products: 3 Women's, 3 Men's)
  { metal: "Gold", gender: "Women", category: "Bangles", order: 1, productName: "Padma Lotus Carved 22K Gold Kangan" },
  { metal: "Gold", gender: "Women", category: "Bracelets", order: 2, productName: "Golden Embrace Charm Bracelet" },
  { metal: "Gold", gender: "Women", category: "Bridal Sets", order: 3, productName: "Maharani Royal Heritage Gold Bridal Set" },
  { metal: "Gold", gender: "Men", category: "Chains", order: 4, productName: "Royal Curb Solid Gold Chain" },
  { metal: "Gold", gender: "Men", category: "Bracelets", order: 5, productName: "Vanguard Bold Figaro Gold Bracelet" },
  { metal: "Gold", gender: "Men", category: "Pendants", order: 6, productName: "Omkara Sacred Vedic Gold Pendant" },

  // 2. SILVER COLLECTION (6 products: 3 Women's, 3 Men's)
  { metal: "Silver", gender: "Women", category: "Bangles", order: 7, productName: "Matsya Coastal Engraved Silver Kangan" },
  { metal: "Silver", gender: "Women", category: "Bracelets", order: 8, productName: "Moonlight Link Sterling Bracelet" },
  { metal: "Silver", gender: "Women", category: "Bridal Sets", order: 9, productName: "Rajkumari Silver Heritage Bridal Set" },
  { metal: "Silver", gender: "Men", category: "Chains", order: 10, productName: "Nordic Heavy Curb Silver Chain" },
  { metal: "Silver", gender: "Men", category: "Bracelets", order: 11, productName: "Shiva Rudraksha Heavy Silver Kada" },
  { metal: "Silver", gender: "Men", category: "Pendants", order: 12, productName: "Gautama Zen Medallion Silver Pendant" },

  // 3. PLATINUM COLLECTION (6 products: 3 Women's, 3 Men's)
  { metal: "Platinum", gender: "Women", category: "Bangles", order: 13, productName: "Kalyani Sleek Modern Platinum Bangle" },
  { metal: "Platinum", gender: "Women", category: "Bracelets", order: 14, productName: "Imperial Link Pavé Platinum Bracelet" },
  { metal: "Platinum", gender: "Women", category: "Bridal Sets", order: 15, productName: "Sultana Platinum Haute Joaillerie Bridal Set" },
  { metal: "Platinum", gender: "Men", category: "Chains", order: 16, productName: "Apex Platinum Solid Curb Chain" },
  { metal: "Platinum", gender: "Men", category: "Bracelets", order: 17, productName: "Commander Solid Block Platinum Bracelet" },
  { metal: "Platinum", gender: "Men", category: "Pendants", order: 18, productName: "Vektor Geometric Prism Platinum Pendant" },
];

async function seed18Deals() {
  await mongoose.connect(MONGO_URI);
  const db = mongoose.connection.db;

  console.log('--- Dropping legacy deals indexes if present ---');
  try {
    await db.collection('deals').dropIndex('metal_1_category_1');
    console.log('✓ Dropped legacy index metal_1_category_1');
  } catch (e) {
    console.log('Legacy index metal_1_category_1 not present or already dropped');
  }

  // Clear existing deals
  await db.collection('deals').deleteMany({});
  console.log('✓ Cleared old deals collection');

  const createdDeals = [];

  for (const spec of TARGET_DEAL_SPEC) {
    const product = await db.collection('jewelleries').findOne({ name: spec.productName });
    if (!product) {
      console.error(`Product not found: ${spec.productName}`);
      continue;
    }

    const doc = {
      productId: product._id,
      metal: spec.metal,
      gender: spec.gender,
      category: spec.category,
      discountPercentage: 10,
      active: true,
      displayOrder: spec.order,
      badge: '10% OFF DEAL',
      highlightNote: `Special 10% Off on ${spec.metal} ${spec.category} · ${spec.gender}'s Collection`,
      createdAt: new Date(),
      updatedAt: new Date(),
      __v: 0
    };

    await db.collection('deals').insertOne(doc);
    createdDeals.push({
      metal: spec.metal,
      gender: spec.gender,
      category: spec.category,
      name: product.name,
      image: product.image,
      price: product.price
    });
  }

  console.log(`\n✓ Successfully created ${createdDeals.length} deals in MongoDB!`);
  console.log('\n--- 18 JEWELLERY DEALS SUMMARY ---');
  createdDeals.forEach((d, i) => {
    console.log(`${i+1}. [${d.metal} - ${d.gender}] ${d.category}: ${d.name} (${d.image}) - ₹${d.price}`);
  });

  await mongoose.disconnect();
}

seed18Deals().catch(console.error);

