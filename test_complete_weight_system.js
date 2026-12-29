const mongoose = require("mongoose");
require("dotenv").config({ path: "./backend/.env" });
const CategoryWeightConfig = require("./models/CategoryWeightConfig");
const {
  BASE_LIMITS,
  getProductWeightConfig,
  validateCustomerWeight,
  validateJewelleryWeight,
  getProductAvailableWeights,
  clearWeightConfigCache,
} = require("./utils/weightLimits");
const http = require("http");

const EXPECTED_WOMEN_SPECS = {
  Rings: { min: 1, max: 20, label: "Weight per Ring" },
  Necklaces: { min: 5, max: 200, label: "Weight per Necklace" },
  Earrings: { min: 1, max: 40, label: "Weight per Earring" },
  Bangles: { min: 2, max: 60, label: "Weight per Bangle" },
  Bracelets: { min: 2, max: 40, label: "Weight per Bracelet" },
  "Bridal Sets": { min: 20, max: 300, label: "Weight per Bridal Set" },
};

const EXPECTED_MEN_SPECS = {
  Rings: { min: 2, max: 30, label: "Weight per Ring" },
  Chains: { min: 3, max: 100, label: "Weight per Chain" },
  Bracelets: { min: 3, max: 50, label: "Weight per Bracelet" },
  Pendants: { min: 1, max: 30, label: "Weight per Pendant" },
  Cufflinks: { min: 2, max: 20, label: "Weight per Cufflink" },
};

async function runTests() {
  console.log("=================================================");
  console.log("JEWELPULSE WEIGHT CUSTOMIZATION SYSTEM VALIDATION");
  console.log("=================================================\n");

  await mongoose.connect(process.env.MONGO_URI || "mongodb://127.0.0.1:27017/JewelPulse");
  console.log("✓ Connected to MongoDB.");

  // Test 1: Verify MongoDB CategoryWeightConfig documents
  console.log("\n[TEST 1] Verifying CategoryWeightConfig collection in MongoDB...");
  const configs = await CategoryWeightConfig.find({}).lean();
  console.log(`Found ${configs.length} category weight configuration records in MongoDB.`);

  let mongoPassed = true;
  for (const [catName, spec] of Object.entries(EXPECTED_WOMEN_SPECS)) {
    for (const metal of ["Gold", "Silver", "Platinum"]) {
      const match = configs.find(
        (c) => c.metal === metal && c.gender === "Women" && c.category.toLowerCase().includes(catName.toLowerCase())
      );
      if (!match) {
        console.error(`✗ Missing MongoDB config for Women's ${metal} ${catName}`);
        mongoPassed = false;
      } else if (match.label !== spec.label || match.minWeight !== spec.min || match.maxWeight !== spec.max) {
        console.error(
          `✗ Mismatch in MongoDB for Women's ${metal} ${catName}: expected label="${spec.label}", min=${spec.min}, max=${spec.max}; got label="${match.label}", min=${match.minWeight}, max=${match.maxWeight}`
        );
        mongoPassed = false;
      }
    }
  }

  for (const [catName, spec] of Object.entries(EXPECTED_MEN_SPECS)) {
    for (const metal of ["Gold", "Silver", "Platinum"]) {
      const match = configs.find(
        (c) => c.metal === metal && c.gender === "Men" && c.category.toLowerCase().includes(catName.toLowerCase())
      );
      if (!match) {
        console.error(`✗ Missing MongoDB config for Men's ${metal} ${catName}`);
        mongoPassed = false;
      } else if (match.label !== spec.label || match.minWeight !== spec.min || match.maxWeight !== spec.max) {
        console.error(
          `✗ Mismatch in MongoDB for Men's ${metal} ${catName}: expected label="${spec.label}", min=${spec.min}, max=${spec.max}; got label="${match.label}", min=${match.minWeight}, max=${match.maxWeight}`
        );
        mongoPassed = false;
      }
    }
  }

  if (mongoPassed) {
    console.log("✓ ALL MongoDB CategoryWeightConfig records strictly match required labels and limits.");
  }

  // Test 2: Verify zero products with hardcoded preset restrictions
  console.log("\n[TEST 2] Verifying no products have hardcoded preset weight restrictions...");
  const coll = mongoose.connection.collection("jewelleries");
  const prodsWithPresets = await coll.countDocuments({
    supportedWeights: { $exists: true, $not: { $size: 0 } },
  });
  console.log(`Products with non-empty supportedWeights: ${prodsWithPresets}`);
  if (prodsWithPresets === 0) {
    console.log("✓ No products restricted by hardcoded supportedWeights presets in MongoDB.");
  } else {
    console.error(`✗ Found ${prodsWithPresets} products with presets!`);
  }

  // Test 3: Verify getProductAvailableWeights covers full configured range
  console.log("\n[TEST 3] Verifying getProductAvailableWeights covers full range without preset clipping...");
  const mockNecklace = { name: "Test Temple Necklace", category: "Necklaces", material: "Gold", genderCategory: "Women" };
  const necklaceConfig = getProductWeightConfig(mockNecklace);
  const necklaceWeights = getProductAvailableWeights(mockNecklace, necklaceConfig);
  console.log(`Necklace config: min=${necklaceConfig.min}g, max=${necklaceConfig.max}g, label="${necklaceConfig.label}"`);
  console.log(`Available slider weights span: ${necklaceWeights[0]}g to ${necklaceWeights[necklaceWeights.length - 1]}g (${necklaceWeights.length} ticks)`);
  if (necklaceWeights[0] === 5 && necklaceWeights[necklaceWeights.length - 1] === 200) {
    console.log("✓ Necklaces span complete range from 5g to 200g (not restricted to 22g or 35g).");
  } else {
    console.error(`✗ Necklaces do not cover 5g to 200g! Got min=${necklaceWeights[0]}, max=${necklaceWeights[necklaceWeights.length - 1]}`);
  }

  const mockRing = { name: "Test Solitaire Ring", category: "Rings", material: "Gold", genderCategory: "Women" };
  const ringConfig = getProductWeightConfig(mockRing);
  const ringWeights = getProductAvailableWeights(mockRing, ringConfig);
  console.log(`Ring config: min=${ringConfig.min}g, max=${ringConfig.max}g, label="${ringConfig.label}"`);
  console.log(`Available ring weights: [${ringWeights.slice(0, 5).join(", ")}, ..., ${ringWeights.slice(-3).join(", ")}]`);
  if (ringWeights[0] === 1 && ringWeights[ringWeights.length - 1] === 20) {
    console.log("✓ Rings span complete range from 1g to 20g.");
  } else {
    console.error("✗ Ring weights do not cover 1g to 20g!");
  }

  // Test 4: Verify validateCustomerWeight
  console.log("\n[TEST 4] Verifying customer weight validation logic...");
  const valEmpty = validateCustomerWeight("", necklaceConfig);
  const valZero = validateCustomerWeight(0, necklaceConfig);
  const valBelow = validateCustomerWeight(4.5, necklaceConfig);
  const valAbove = validateCustomerWeight(205, necklaceConfig);
  const valValid = validateCustomerWeight(55, necklaceConfig);

  console.log(`Empty weight valid: ${valEmpty.valid} (Error: "${valEmpty.error}")`);
  console.log(`Zero weight valid: ${valZero.valid} (Error: "${valZero.error}")`);
  console.log(`4.5g (below 5g min) valid: ${valBelow.valid} (Error: "${valBelow.error}")`);
  console.log(`205g (above 200g max) valid: ${valAbove.valid} (Error: "${valAbove.error}")`);
  console.log(`55g (within 5-200g) valid: ${valValid.valid}`);

  if (!valEmpty.valid && !valZero.valid && !valBelow.valid && !valAbove.valid && valValid.valid) {
    console.log("✓ All boundary validations passed successfully.");
  } else {
    console.error("✗ Validation checks failed!");
  }

  // Test 5: Verify Backend API GET /api/weight-configs
  console.log("\n[TEST 5] Testing GET /api/weight-configs API endpoint...");
  const apiPromise = new Promise((resolve, reject) => {
    http.get("http://localhost:5000/api/weight-configs", (res) => {
      let data = "";
      res.on("data", (chunk) => (data += chunk));
      res.on("end", () => {
        try {
          const parsed = JSON.parse(data);
          resolve({ status: res.statusCode, body: parsed });
        } catch (e) {
          reject(e);
        }
      });
    }).on("error", reject);
  });

  try {
    const res = await apiPromise;
    console.log(`GET /api/weight-configs returned HTTP ${res.status}, success=${res.body?.success}, count=${res.body?.count}`);
    if (res.status === 200 && res.body?.success && res.body?.count >= 40) {
      console.log("✓ Backend API /api/weight-configs is online and returning configurations.");
    } else {
      console.error("✗ API returned unexpected payload:", res.body);
    }
  } catch (err) {
    console.error("✗ Failed to call GET /api/weight-configs:", err.message);
  }

  console.log("\n=================================================");
  console.log("TEST RUN COMPLETED");
  console.log("=================================================");
  process.exit(0);
}

runTests().catch((err) => {
  console.error("Error during test run:", err);
  process.exit(1);
});
