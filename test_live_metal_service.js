const mongoose = require("mongoose");
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, ".env") });

const { getLiveMetalRates } = require("./services/metalRateService");

async function main() {
  try {
    await mongoose.connect(process.env.MONGO_URI || "mongodb://127.0.0.1:27017/JewelPulse");
    console.log("Connected to MongoDB");

    const rates = await getLiveMetalRates({ forceRefresh: true });
    console.log("Success:", rates.success);
    console.log("Provider:", rates.provider);
    console.log("Is Live:", rates.isLive);
    console.log("Status:", rates.status);
    console.log("Stale Warning:", rates.staleWarning);
    console.log("Gold Rates (INR/g):", rates.goldRates);
    console.log("Silver Rates (INR/g):", rates.silverRates);
    console.log("Platinum Rates (INR/g):", rates.platinumRates);
    console.log("Last Verified Update:", rates.lastVerifiedUpdate);
    console.log("Seven Purities count:", rates.sevenPurities.length);

    console.log("\nSample Purity Card (24K Gold):", {
      label: rates.sevenPurities[2].label,
      todayRate: rates.sevenPurities[2].todayRate,
      diff: rates.sevenPurities[2].difference,
    });

    console.log("\nSample Purity Card (925 Silver):", {
      label: rates.sevenPurities[3].label,
      todayRate: rates.sevenPurities[3].todayRate,
      diff: rates.sevenPurities[3].difference,
    });

    console.log("\nSample Purity Card (PT950 Platinum):", {
      label: rates.sevenPurities[5].label,
      todayRate: rates.sevenPurities[5].todayRate,
      diff: rates.sevenPurities[5].difference,
    });

    await mongoose.disconnect();
    console.log("\nDisconnected from MongoDB cleanly.");
  } catch (err) {
    console.error("Test error:", err);
    process.exit(1);
  }
}

main();

