const connectDB = require("./config/db");

const UNIFIED_TABLE = {
  gold: { rings: 10, necklaces: 15, earrings: 12, bangles: 12, bracelets: 10, bridal: 15 },
  silver: { rings: 10, necklaces: 15, earrings: 12, bangles: 12, bracelets: 10, bridal: 15 },
  platinum: { rings: 12, necklaces: 15, earrings: 12, bangles: 12, bracelets: 12, bridal: 15 },
  diamond: { rings: 10, necklaces: 15, earrings: 12, bangles: 12, bracelets: 10, bridal: 15 },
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

function getBaseWeightsForCategory(catKey) {
  switch (catKey) {
    case "rings":
    case "earrings":
      return [2, 3, 3.5, 4, 4.5, 5, 6, 7, 8, 9, 10];
    case "necklaces":
      return [10, 12, 15, 17.5, 18.5, 20, 22, 25, 26.5, 28, 30];
    case "bangles":
      return [16, 18, 19.5, 20, 22, 24, 25, 26.5, 28, 30];
    case "bracelets":
      return [8, 10, 10.5, 11, 11.5, 12, 12.5, 13, 14, 15, 16];
    case "bridal":
      return [40, 50, 55, 56, 58, 60, 62, 65, 70, 75, 78, 80, 85];
    default:
      return [2, 3, 3.5, 4, 4.5, 5, 6, 7, 8, 9, 10];
  }
}

(async () => {
  await connectDB();
  const Jewellery = require("./models/Jewellery");

  const products = await Jewellery.find({}).lean();
  console.log(`Starting migration for ${products.length} products...`);

  let updatedCount = 0;
  for (const p of products) {
    const matKey = String(p.material || "gold").toLowerCase();
    const catKey = getCatKey(p.category);
    const makingPct = UNIFIED_TABLE[matKey]?.[catKey] ?? 10;

    const baseWeights = getBaseWeightsForCategory(catKey);
    const weightSet = new Set(baseWeights);
    if (p.weight && Number(p.weight) > 0) {
      weightSet.add(Number(p.weight));
    }
    const supportedWeights = Array.from(weightSet).sort((a, b) => a - b);

    await Jewellery.updateOne(
      { _id: p._id },
      {
        $set: {
          makingPercentage: makingPct,
          supportedWeights: supportedWeights,
        },
      }
    );
    updatedCount++;
  }

  console.log(`Migration complete! Updated ${updatedCount} products with unified making charges and supported weights.`);
  process.exit(0);
})();
