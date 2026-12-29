const mongoose = require("mongoose");
require("dotenv").config({ path: "./backend/.env" });
const CategoryWeightConfig = require("./models/CategoryWeightConfig");
const { BASE_LIMITS } = require("./utils/seedWeightConfigs");

const METALS = ["Gold", "Silver", "Platinum"];

async function updateLabelsInDb() {
  await mongoose.connect(process.env.MONGO_URI || "mongodb://127.0.0.1:27017/jewelpulse");
  for (const metal of METALS) {
    for (const [gender, categories] of Object.entries(BASE_LIMITS)) {
      for (const cat of categories) {
        await CategoryWeightConfig.updateOne(
          { metal, gender, category: cat.category },
          { $set: { label: cat.label } }
        );
      }
    }
  }
  console.log("Updated category weight config labels in MongoDB.");
  process.exit(0);
}

updateLabelsInDb().catch(console.error);
