const connectDB = require("./config/db");
const mongoose = require("mongoose");
const Jewellery = require("./models/Jewellery");

const CATEGORY_LIMITS = {
  Rings: { min: 1, max: 20, unit: "per ring" },
  Necklaces: { min: 2, max: 200, unit: "per necklace" },
  Earrings: { min: 1, max: 40, unit: "per pair" },
  Bangles: { min: 2, max: 60, unit: "per bangle" },
  Bracelets: { min: 2, max: 40, unit: "per bracelet" },
  Bridal: { min: 20, max: 300, unit: "per complete set" },
};

// Curated realistic distinct weight ladders for each category
const DISTINCT_WEIGHT_LADDERS = {
  Rings: [3.2, 4.0, 4.5, 5.0, 5.8, 6.5, 7.2, 8.4, 9.6, 11.0],
  Necklaces: [14.0, 18.5, 22.0, 26.5, 31.0, 36.5, 42.0, 48.5, 56.0, 68.0],
  Earrings: [2.8, 3.6, 4.5, 5.4, 6.2, 7.2, 8.5, 10.0, 11.8, 14.2],
  Bangles: [18.0, 19.5, 21.0, 22.5, 24.0, 26.0, 28.0, 30.5, 33.0, 36.5],
  Bracelets: [5.2, 6.8, 8.2, 9.8, 11.5, 13.2, 15.0, 17.2, 19.5, 22.0],
  Bridal: [65, 85, 110, 135, 160, 185, 210, 235, 260, 285],
};

function generateSupportedWeights(category, defaultWeight) {
  const limits = CATEGORY_LIMITS[category] || { min: 1, max: 50 };
  let baseArray;

  if (category === "Rings") {
    baseArray = [2, 3, 3.5, 4, 4.5, 5, 6, 7, 8, 9, 10, 12, 14, 16];
  } else if (category === "Necklaces") {
    baseArray = [10, 15, 20, 25, 30, 35, 40, 50, 60, 75, 100];
  } else if (category === "Earrings") {
    baseArray = [2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 18];
  } else if (category === "Bangles") {
    baseArray = [16, 18, 19.5, 20, 22, 24, 25, 26.5, 28, 30, 35, 40];
  } else if (category === "Bracelets") {
    baseArray = [4, 6, 8, 10, 12, 14, 16, 18, 20, 25];
  } else if (category === "Bridal") {
    baseArray = [40, 60, 80, 100, 125, 150, 175, 200, 225, 250, 275, 300];
  } else {
    baseArray = [2, 4, 6, 8, 10, 12, 15, 20];
  }

  // Include defaultWeight and filter within category min-max
  const set = new Set(baseArray);
  if (defaultWeight) set.add(Number(defaultWeight));
  return Array.from(set)
    .filter((w) => w >= limits.min && w <= limits.max)
    .sort((a, b) => a - b);
}

async function run() {
  await connectDB();
  console.log("Connected to MongoDB.");

  const materials = ["Gold", "Silver", "Platinum", "Diamond"];
  const categories = ["Rings", "Necklaces", "Earrings", "Bangles", "Bracelets", "Bridal"];

  let totalUpdated = 0;

  for (const material of materials) {
    for (const category of categories) {
      const items = await Jewellery.find({ material, category }).sort({ createdAt: 1, _id: 1 });
      const ladder = DISTINCT_WEIGHT_LADDERS[category];
      const limits = CATEGORY_LIMITS[category];

      // Track already used weights in this material & category to guarantee uniqueness
      const usedWeights = new Set();

      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        let chosenWeight;

        // If the item already has a valid weight that is unique in this group and within limits, check if we can keep it
        const currentWt = Number(item.weight);
        if (
          Number.isFinite(currentWt) &&
          currentWt >= limits.min &&
          currentWt <= limits.max &&
          !usedWeights.has(currentWt) &&
          // Bridal items were all 150; earrings were all 6; rings were mostly 5 - reassign ladder for shared defaults
          !(category === "Bridal" && currentWt === 150) &&
          !(category === "Earrings" && currentWt === 6) &&
          !(category === "Bracelets" && currentWt === 8) &&
          !(category === "Necklaces" && currentWt === 25)
        ) {
          chosenWeight = currentWt;
        } else {
          // Assign from ladder
          chosenWeight = ladder[i % ladder.length];
          // If collision still exists, adjust slightly
          while (usedWeights.has(chosenWeight)) {
            chosenWeight = Math.round((chosenWeight + 0.3) * 10) / 10;
          }
        }

        usedWeights.add(chosenWeight);

        const supported = generateSupportedWeights(category, chosenWeight);

        await Jewellery.updateOne(
          { _id: item._id },
          {
            $set: {
              weight: chosenWeight,
              weightUnit: limits.unit,
              weightNeedsReview: false,
              supportedWeights: supported,
            },
          }
        );

        totalUpdated++;
      }
    }
  }

  console.log(`Successfully updated ${totalUpdated} jewellery products with individual weights and correct units!`);

  // Verify unique weights per category
  console.log("\nVerifying uniqueness of weights per material and category:");
  for (const material of ["Gold", "Silver", "Platinum"]) {
    for (const category of categories) {
      const items = await Jewellery.find({ material, category }).lean();
      const weights = items.map((x) => x.weight);
      const uniqueCount = new Set(weights).size;
      const units = [...new Set(items.map((x) => x.weightUnit))];
      console.log(`- ${material} ${category}: total=${items.length}, uniqueWeights=${uniqueCount}, unit=${units.join(", ")}, weights=[${weights.join(", ")}]`);
    }
  }

  await mongoose.disconnect();
  console.log("\nDisconnected from MongoDB.");
}

run().catch((err) => {
  console.error("Migration error:", err);
  process.exit(1);
});
