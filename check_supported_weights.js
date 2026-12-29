const mongoose = require("mongoose");
require("dotenv").config({ path: "./backend/.env" });

async function check() {
  await mongoose.connect(process.env.MONGO_URI || "mongodb://127.0.0.1:27017/jewelpulse");
  const prods = await mongoose.connection
    .collection("jewelleries")
    .find({})
    .project({ name: 1, category: 1, material: 1, genderCategory: 1, supportedWeights: 1, minWeight: 1, maxWeight: 1 })
    .toArray();
  
  const withPresets = prods.filter((p) => Array.isArray(p.supportedWeights) && p.supportedWeights.length > 0);
  console.log("Total products:", prods.length);
  console.log("Products with supportedWeights presets:", withPresets.length);
  for (const p of withPresets) {
    console.log(`- ${p.name} (${p.category}): supportedWeights =`, p.supportedWeights, `minWeight = ${p.minWeight}, maxWeight = ${p.maxWeight}`);
  }
  process.exit(0);
}

check().catch(console.error);
