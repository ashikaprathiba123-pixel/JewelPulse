const connectDB = require("./config/db");

(async () => {
  await connectDB();
  const Jewellery = require("./models/Jewellery");

  const pricedProducts = await Jewellery.find({ price: { $gt: 0 } }).lean();
  console.log("Count of products with price > 0:", pricedProducts.length);
  pricedProducts.slice(0, 10).forEach(p => {
    console.log(`- ${p.name} (${p.material} ${p.category}): price=₹${p.price}, weight=${p.weight}g, purity=${p.purity}`);
  });

  const zeroPriced = await Jewellery.countDocuments({ price: 0 });
  console.log("Count of products with price == 0:", zeroPriced);

  // Check if any products have names mentioning 51,000 or 61,000
  const search51 = await Jewellery.find({ $or: [{ price: 51000 }, { price: 61000 }] }).lean();
  console.log("Products with exact price 51000 or 61000:", search51.length);

  // Check all distinct weights for rings
  const ringWeights = await Jewellery.distinct("weight", { category: "Rings" });
  console.log("Distinct ring weights in DB:", ringWeights.sort((a,b)=>a-b));

  const necklaceWeights = await Jewellery.distinct("weight", { category: "Necklaces" });
  console.log("Distinct necklace weights in DB:", necklaceWeights.sort((a,b)=>a-b));

  process.exit(0);
})();
