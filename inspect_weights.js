const connectDB = require("./config/db");

(async () => {
  await connectDB();
  const Jewellery = require("./models/Jewellery");

  const total = await Jewellery.countDocuments();
  console.log("Total products:", total);

  const materials = await Jewellery.aggregate([
    { $group: { _id: { material: "$material", category: "$category" }, count: { $sum: 1 }, sampleWeights: { $addToSet: "$weight" }, samplePrices: { $addToSet: "$price" } } }
  ]);
  console.log("Groups:", JSON.stringify(materials, null, 2));

  // Check some specific rings:
  const goldRings = await Jewellery.find({ material: "Gold", category: "Rings" }).limit(8).lean();
  console.log("\nGold Rings Sample:");
  goldRings.forEach(r => {
    console.log(`- ${r.name}: weight=${r.weight}g, price=₹${r.price}, supportedWeights=${JSON.stringify(r.supportedWeights)}, makingPercentage=${r.makingPercentage}%`);
  });

  const necklaces = await Jewellery.find({ material: "Gold", category: "Necklaces" }).limit(5).lean();
  console.log("\nGold Necklaces Sample:");
  necklaces.forEach(n => {
    console.log(`- ${n.name}: weight=${n.weight}g, price=₹${n.price}, supportedWeights=${JSON.stringify(n.supportedWeights)}, makingPercentage=${n.makingPercentage}%`);
  });

  await mongoose.disconnect();
})();
