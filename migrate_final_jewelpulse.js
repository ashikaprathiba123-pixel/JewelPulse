const connectDB = require("./config/db");

const UNIFIED_MAKING_CHARGES = {
  gold: { rings: 10, necklaces: 15, earrings: 12, bangles: 12, bracelets: 10, bridal: 15 },
  silver: { rings: 10, necklaces: 15, earrings: 12, bangles: 12, bracelets: 10, bridal: 15 },
  platinum: { rings: 12, necklaces: 15, earrings: 12, bangles: 12, bracelets: 12, bridal: 15 },
};

function getCatKey(category) {
  const c = String(category || "").toLowerCase();
  if (c.includes("earring")) return "earrings";
  if (c.includes("ring")) return "rings";
  if (c.includes("necklace")) return "necklaces";
  if (c.includes("bangle")) return "bangles";
  if (c.includes("bracelet")) return "bracelets";
  if (c.includes("bridal")) return "bridal";
  return "rings";
}

function getSupportedWeights(material, catKey) {
  const mat = String(material || "gold").toLowerCase();
  
  if (catKey === "necklaces") {
    if (mat === "gold") {
      return [5, 10, 15, 20, 25, 30, 40, 50];
    }
    // Silver and Platinum necklaces preserve existing weights
    return [10, 12, 15, 17.5, 18.5, 20, 22, 25, 26.5, 28, 30];
  }

  if (catKey === "earrings") {
    return [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  }

  if (catKey === "bracelets") {
    if (mat === "gold") {
      return [3, 5, 6, 8, 12, 16, 20];
    } else if (mat === "silver") {
      return [3, 5, 8, 10, 12, 16];
    } else if (mat === "platinum") {
      return [5, 8, 10, 12, 16];
    }
    return [3, 5, 6, 8, 12, 16, 20];
  }

  if (catKey === "bridal") {
    return [20, 40, 80, 150, 200, 250];
  }

  if (catKey === "bangles") {
    return [16, 18, 19.5, 20, 22, 24, 25, 26.5, 28, 30];
  }

  // Rings
  return [2, 3, 3.5, 4, 4.5, 5, 6, 7, 8, 9, 10];
}

(async () => {
  try {
    await connectDB();
    const Jewellery = require("./models/Jewellery");

    const products = await Jewellery.find({}).lean();
    console.log(`Starting migration for ${products.length} products...`);

    let updatedCount = 0;
    for (const p of products) {
      const matKey = String(p.material || "gold").toLowerCase();
      const catKey = getCatKey(p.category);
      const makingPct = UNIFIED_MAKING_CHARGES[matKey]?.[catKey] ?? 10;
      const weights = getSupportedWeights(matKey, catKey);

      // Ensure default weight is reasonable and valid
      let defaultWeight = Number(p.weight || 0);
      if (defaultWeight <= 0 || !weights.includes(defaultWeight)) {
        // Pick the closest or a middle weight from supported weights
        defaultWeight = weights[Math.floor(weights.length / 2)] || weights[0];
      }

      await Jewellery.updateOne(
        { _id: p._id },
        {
          $set: {
            makingPercentage: makingPct,
            supportedWeights: weights,
            weight: defaultWeight
          },
        }
      );
      updatedCount++;
    }

    console.log(`Migration complete! Updated ${updatedCount} products with specified weights and making charges.`);
    process.exit(0);
  } catch (err) {
    console.error("Migration failed:", err);
    process.exit(1);
  }
})();
