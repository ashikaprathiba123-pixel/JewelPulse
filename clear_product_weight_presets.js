const mongoose = require("mongoose");
require("dotenv").config({ path: "./backend/.env" });

async function clearPresets() {
  await mongoose.connect(process.env.MONGO_URI || "mongodb://127.0.0.1:27017/JewelPulse");
  const coll = mongoose.connection.collection("jewelleries");
  
  const result = await coll.updateMany({}, { $set: { supportedWeights: [] } });
  console.log(`Cleared supportedWeights presets from ${result.modifiedCount} products.`);
  
  const remaining = await coll.countDocuments({ supportedWeights: { $exists: true, $not: { $size: 0 } } });
  console.log(`Remaining products with presets: ${remaining}`);
  process.exit(0);
}

clearPresets().catch((err) => {
  console.error("Error clearing presets:", err);
  process.exit(1);
});
