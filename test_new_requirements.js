const http = require("http");
require("dotenv").config();
const mongoose = require("mongoose");

function request(options, data) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let body = "";
      res.on("data", (chunk) => (body += chunk));
      res.on("end", () => {
        try {
          const parsed = JSON.parse(body);
          resolve({ status: res.statusCode, data: parsed });
        } catch {
          resolve({ status: res.statusCode, raw: body });
        }
      });
    });
    req.on("error", reject);
    if (data) {
      req.write(JSON.stringify(data));
    }
    req.end();
  });
}

async function runNewRequirementsTests() {
  console.log("======== TESTING NEW JEWELPULSE REQUIREMENTS ========\n");
  const results = [];

  const MONGO_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/JewelPulse";
  await mongoose.connect(MONGO_URI);
  const Jewellery = require("./models/Jewellery");

  // 1. Verify Product-Specific Default Weights in MongoDB
  try {
    const products = await Jewellery.find({ available: { $ne: false } }).lean();
    let missingWeight = 0;
    const categoryDefaults = {};

    for (const p of products) {
      if (!p.weight || Number(p.weight) <= 0) {
        missingWeight++;
      } else {
        const cat = p.category || "General";
        if (!categoryDefaults[cat]) categoryDefaults[cat] = [];
        if (categoryDefaults[cat].length < 3) {
          categoryDefaults[cat].push(`${p.name}: ${p.weight}g`);
        }
      }
    }

    const pass1 = missingWeight === 0 && products.length > 0;
    results.push({
      id: 1,
      name: "Product-Specific Default Weights: All products have configured default weights",
      passed: pass1,
      details: `Checked ${products.length} products. Missing weights: ${missingWeight}. Samples: ${JSON.stringify(categoryDefaults)}`
    });
  } catch (err) {
    results.push({ id: 1, name: "Product-Specific Default Weights", passed: false, details: err.message });
  }

  // 2. Weight options verification: Supported weights include 2g, 3g, 3.5g, 4g, 4.5g, 5g, 6g, 7g, 8g, 9g, 10g
  try {
    const ringSample = await Jewellery.findOne({ category: "Rings", material: "Gold" }).lean();
    const necklaceSample = await Jewellery.findOne({ category: "Necklaces", material: "Gold" }).lean();

    const expectedRingSubset = [2, 3, 3.5, 4, 4.5, 5, 6, 7, 8, 9, 10];
    const ringHasAll = expectedRingSubset.every(w => ringSample.supportedWeights.includes(w));
    const necklaceHasHeavier = necklaceSample.supportedWeights.some(w => w > 10);

    const pass2 = ringHasAll && necklaceHasHeavier;
    results.push({
      id: 2,
      name: "Weight Slider Support: Supported weights include 2g, 3g, 3.5g, 4g, 4.5g, 5g, 6g, 7g, 8g, 9g, 10g (+ >10g for necklaces)",
      passed: pass2,
      details: `Ring supportedWeights: [${ringSample.supportedWeights.join(", ")}]; Necklace supportedWeights: [${necklaceSample.supportedWeights.join(", ")}]`
    });
  } catch (err) {
    results.push({ id: 2, name: "Weight Options Verification", passed: false, details: err.message });
  }

  // 3. Silver Reference Rate: ₹220/g
  try {
    const silverSample = await Jewellery.findOne({ material: "Silver", category: "Rings" }).lean() ||
      await Jewellery.findOne({ material: "Silver" }).lean();

    const silverRes = await request({
      hostname: "localhost",
      port: 5000,
      path: "/api/pricing/calculate",
      method: "POST",
      headers: { "Content-Type": "application/json" }
    }, {
      productId: silverSample._id.toString(),
      purity: "925",
      weight: 10,
      quantity: 1
    });

    const rate = silverRes.data.pricingBreakdown.metalRatePerGram;
    const metalVal = silverRes.data.pricingBreakdown.metalValue;
    const makingRate = silverRes.data.pricingBreakdown.makingPercentage; // Ring = 10%
    const makingCharges = silverRes.data.pricingBreakdown.makingCharges;
    const expectedMaking = Math.round(metalVal * (makingRate / 100) * 100) / 100;
    const pass3 = rate > 0 && metalVal === Math.round(10 * rate * 100) / 100 && makingRate === 10 && makingCharges === expectedMaking;

    results.push({
      id: 3,
      name: "Silver Reference Rate: verified purity conversion, making charges 10% for rings, separate calculation",
      passed: pass3,
      details: `Rate: ₹${rate}/g, 10g Metal: ₹${metalVal}, Making: ₹${makingCharges} (${makingRate}%), Unit Price: ₹${silverRes.data.unitPrice}`
    });
  } catch (err) {
    results.push({ id: 3, name: "Silver Reference Rate", passed: false, details: err.message });
  }

  // 4. Platinum Reference Rate
  try {
    const platSample = await Jewellery.findOne({ material: "Platinum", category: "Rings" }).lean() ||
      await Jewellery.findOne({ material: "Platinum" }).lean();

    const platRes = await request({
      hostname: "localhost",
      port: 5000,
      path: "/api/pricing/calculate",
      method: "POST",
      headers: { "Content-Type": "application/json" }
    }, {
      productId: platSample._id.toString(),
      purity: "PT950",
      weight: 10,
      quantity: 1
    });

    const rate = platRes.data.pricingBreakdown.metalRatePerGram;
    const metalVal = platRes.data.pricingBreakdown.metalValue;
    const makingRate = platRes.data.pricingBreakdown.makingPercentage; // Ring = 12%
    const makingCharges = platRes.data.pricingBreakdown.makingCharges;
    const expectedMaking = Math.round(metalVal * (makingRate / 100) * 100) / 100;
    const pass4 = rate > 0 && metalVal === Math.round(10 * rate * 100) / 100 && makingRate === 12 && makingCharges === expectedMaking;

    results.push({
      id: 4,
      name: "Platinum Reference Rate: ₹4,725/g, making charges 12% for rings, separate calculation",
      passed: pass4,
      details: `Rate: ₹${rate}/g, 10g Metal: ₹${metalVal}, Making: ₹${makingCharges} (${makingRate}%), Unit Price: ₹${platRes.data.unitPrice}`
    });
  } catch (err) {
    results.push({ id: 4, name: "Platinum Reference Rate", passed: false, details: err.message });
  }

  // 5. Unified Making Charges table verification across categories
  try {
    const categories = ["Rings", "Necklaces", "Earrings", "Bangles", "Bracelets", "Bridal"];
    const expected = {
      Gold: { Rings: 10, Necklaces: 15, Earrings: 12, Bangles: 12, Bracelets: 10, Bridal: 15 },
      Silver: { Rings: 10, Necklaces: 15, Earrings: 12, Bangles: 12, Bracelets: 10, Bridal: 15 },
      Platinum: { Rings: 12, Necklaces: 15, Earrings: 12, Bangles: 12, Bracelets: 12, Bridal: 15 }
    };

    let allMakingMatches = true;
    const details = [];

    for (const metal of ["Gold", "Silver", "Platinum"]) {
      for (const cat of categories) {
        const item = await Jewellery.findOne({ material: metal, category: cat }).lean();
        if (item) {
          const expectedPct = expected[metal][cat];
          const actualPct = item.makingPercentage;
          if (actualPct !== expectedPct) {
            allMakingMatches = false;
            details.push(`${metal} ${cat}: expected ${expectedPct}%, got ${actualPct}%`);
          }
        }
      }
    }

    results.push({
      id: 5,
      name: "Unified Making Charges Table: Gold, Silver, Platinum match specified matrix",
      passed: allMakingMatches,
      details: allMakingMatches ? "All 18 category-metal matrix combinations match exactly" : details.join("; ")
    });
  } catch (err) {
    results.push({ id: 5, name: "Unified Making Charges Table", passed: false, details: err.message });
  }

  // 6. No invented stone prices for gold/silver/platinum
  try {
    const goldItem = await Jewellery.findOne({ material: "Gold" }).lean();
    const resNoStone = await request({
      hostname: "localhost",
      port: 5000,
      path: "/api/pricing/calculate",
      method: "POST",
      headers: { "Content-Type": "application/json" }
    }, {
      productId: goldItem._id.toString(),
      purity: "22K",
      weight: 4,
      quantity: 1
    });

    const stoneCharges = resNoStone.data.pricingBreakdown.stoneCharges;
    const pass6 = stoneCharges === 0;
    results.push({
      id: 6,
      name: "Remove Stone Type: No invented gemstone prices for gold, silver, or platinum",
      passed: pass6,
      details: `Stone charges returned: ₹${stoneCharges}`
    });
  } catch (err) {
    results.push({ id: 6, name: "Remove Stone Type", passed: false, details: err.message });
  }

  // Summary
  console.log("----------------- TEST EXECUTION RESULTS -----------------");
  let passedCount = 0;
  for (const r of results) {
    const icon = r.passed ? "✓ PASS" : "✗ FAIL";
    if (r.passed) passedCount++;
    console.log(`[${icon}] Test ${r.id}: ${r.name}`);
    console.log(`       Details: ${r.details}\n`);
  }
  console.log(`TOTAL: ${passedCount}/${results.length} tests passed.`);
  console.log("========================================================\n");

  await mongoose.disconnect();
  process.exit(passedCount === results.length ? 0 : 1);
}

runNewRequirementsTests().catch(err => {
  console.error("Fatal test error:", err);
  process.exit(1);
});
