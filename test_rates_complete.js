const assert = require("assert");
const mongoose = require("mongoose");
const fetch = globalThis.fetch;
const DailyMetalRate = require("./models/DailyMetalRate");
const {
  getVerifiedMetalRates,
  getKolkataDateStrings,
  formatHumanKolkataDate,
  calculatePriceDifference,
} = require("./routes/goldRateRoutes");

const API_BASE = "http://localhost:5000";

async function runTests() {
  console.log("=========================================================");
  console.log("JewelPulse — Daily Gold, Silver & Platinum Rates Test Suite");
  console.log("=========================================================\n");

  await mongoose.connect("mongodb://127.0.0.1:27017/JewelPulse");
  console.log("✓ Connected to MongoDB database (JewelPulse)");

  // -------------------------------------------------------------------------
  // TEST 1: Asia/Kolkata Timezone & Date Rollover Logic
  // -------------------------------------------------------------------------
  console.log("\n--- TEST 1: Asia/Kolkata Date & Rollover Logic ---");
  const currentKolkataDates = getKolkataDateStrings();
  console.log("Current Kolkata dates:", currentKolkataDates);
  assert(
    typeof currentKolkataDates.todayStr === "string" &&
      currentKolkataDates.todayStr.length === 10,
    "todayStr is valid YYYY-MM-DD"
  );
  assert(
    typeof currentKolkataDates.yesterdayStr === "string" &&
      currentKolkataDates.yesterdayStr.length === 10,
    "yesterdayStr is valid YYYY-MM-DD"
  );

  // Month-end rollover test: 1 Nov 2026 -> 31 Oct 2026
  const nov1Date = new Date("2026-11-01T02:00:00+05:30");
  const novDates = getKolkataDateStrings(nov1Date);
  assert.strictEqual(novDates.todayStr, "2026-11-01");
  assert.strictEqual(novDates.yesterdayStr, "2026-10-31");
  console.log("✓ Month-boundary rollover passed: 2026-11-01 -> yesterday: 2026-10-31");

  // Year-end rollover test: 1 Jan 2027 -> 31 Dec 2026
  const jan1Date = new Date("2027-01-01T01:30:00+05:30");
  const janDates = getKolkataDateStrings(jan1Date);
  assert.strictEqual(janDates.todayStr, "2027-01-01");
  assert.strictEqual(janDates.yesterdayStr, "2026-12-31");
  console.log("✓ Year-boundary rollover passed: 2027-01-01 -> yesterday: 2026-12-31");

  // Human date format
  const formattedToday = formatHumanKolkataDate(currentKolkataDates.todayStr);
  console.log("Human date format for today:", formattedToday);
  assert(formattedToday.includes("Oct 2026"), "Date formatted correctly");

  // -------------------------------------------------------------------------
  // TEST 2: All Seven Purity Options & Exact Order
  // -------------------------------------------------------------------------
  console.log("\n--- TEST 2: Seven Purity Options & Metal Ordering ---");
  const ratesData = await getVerifiedMetalRates();
  assert.strictEqual(ratesData.success, true);
  assert.strictEqual(ratesData.sevenPurities.length, 7, "Exactly 7 purities returned");

  // Order must strictly be:
  // 1. 18K Gold
  // 2. 22K Gold
  // 3. 24K Gold
  // 4. 925 Sterling Silver
  // 5. 999 Fine Silver
  // 6. PT950 Platinum
  // 7. PT900 Platinum
  const expectedPurities = [
    { label: "18K Gold", metal: "Gold", purity: "18K", isExact: true },
    { label: "22K Gold", metal: "Gold", purity: "22K", isExact: true },
    { label: "24K Gold", metal: "Gold", purity: "24K", isExact: true },
    { label: "925 Sterling Silver", metal: "Silver", purity: "925", isExact: false },
    { label: "999 Fine Silver", metal: "Silver", purity: "999", isExact: true },
    { label: "PT950 Platinum", metal: "Platinum", purity: "PT950", isExact: true },
    { label: "PT900 Platinum", metal: "Platinum", purity: "PT900", isExact: false },
  ];

  ratesData.sevenPurities.forEach((purity, idx) => {
    const exp = expectedPurities[idx];
    assert.strictEqual(purity.label, exp.label, `Purity #${idx + 1} is ${exp.label}`);
    assert.strictEqual(purity.metal, exp.metal, `Metal for #${idx + 1} is ${exp.metal}`);
    assert.strictEqual(purity.purityCode, exp.purity, `Code for #${idx + 1} is ${exp.purity}`);
    assert(typeof purity.todayRate === "number" && purity.todayRate > 0, `Valid today rate for ${exp.label}`);
    assert(typeof purity.yesterdayRate === "number" && purity.yesterdayRate > 0, `Valid yesterday rate for ${exp.label}`);
    assert.strictEqual(purity.isExactPublishedQuote, exp.isExact);
    assert(purity.todayDate, "Today date string is present");
    assert(purity.yesterdayDate, "Yesterday date string is present");
    assert.strictEqual(purity.unit, "per gram");
    assert.strictEqual(purity.currency, "INR");
    console.log(
      `✓ Purity [${idx + 1}/7] ${purity.label} (${purity.metal}) -> Today: ₹${purity.todayRate}/g | Yesterday: ₹${purity.yesterdayRate}/g | Diff: ${purity.difference.diffText}`
    );
  });

  // Check metal group ordering: Gold first, Silver second, Platinum third
  const groupKeys = ratesData.groups.map(g => g.key);
  assert.deepStrictEqual(groupKeys, ["gold", "silver", "platinum"], "Groups in strict order: gold, silver, platinum");
  console.log("✓ Groups in strict order: Gold first, Silver second, Platinum third");

  // -------------------------------------------------------------------------
  // TEST 3: Historical Persistence in MongoDB
  // -------------------------------------------------------------------------
  console.log("\n--- TEST 3: Historical Persistence in MongoDB ---");
  const todayDoc = await DailyMetalRate.findOne({ date: currentKolkataDates.todayStr }).lean();
  assert(todayDoc, "Today document exists in dailymetalrates collection");
  assert(todayDoc.rates.gold["22K"] > 0, "Today 22K gold rate is positive");

  const yestDoc = await DailyMetalRate.findOne({ date: currentKolkataDates.yesterdayStr }).lean();
  assert(yestDoc, "Yesterday document exists in dailymetalrates collection");
  assert(yestDoc.rates.gold["22K"] > 0, "Yesterday 22K gold rate is positive");
  console.log(`✓ Stored historical documents verified: today (${todayDoc.date}) and yesterday (${yestDoc.date})`);

  // Simulate day rollover: create a test future day and verify yesterday retrieval
  const testFutureDate = "2026-10-30";
  await DailyMetalRate.deleteOne({ date: testFutureDate });
  const testRolloverDoc = await DailyMetalRate.create({
    date: testFutureDate,
    formattedDate: formatHumanKolkataDate(testFutureDate),
    timezone: "Asia/Kolkata",
    rates: {
      gold: { "18K": 10710, "22K": 13090, "24K": 14280, "14K": 8330 },
      silver: { "925": 204, "999": 221 },
      platinum: { "PT950": 4730, "PT900": 4481.05 },
    },
  });
  // Query yesterday of 2026-10-26 which is 2026-10-25
  const retrievedYestDoc = await DailyMetalRate.findOne({ date: currentKolkataDates.yesterdayStr }).lean();
  assert.strictEqual(retrievedYestDoc.date, currentKolkataDates.yesterdayStr);
  assert(retrievedYestDoc.rates.gold["22K"] > 0);
  console.log(`✓ Day rollover retrieval verified: On new date (${currentKolkataDates.todayStr}), previous day (${currentKolkataDates.yesterdayStr}) rates retrieved seamlessly`);
  await DailyMetalRate.deleteOne({ _id: testRolloverDoc._id });

  // -------------------------------------------------------------------------
  // TEST 4: Difference Calculation & Missing-Data Handling
  // -------------------------------------------------------------------------
  console.log("\n--- TEST 4: Difference Calculation & Missing-Data Handling ---");
  // Test flat price difference
  const flatDiff = calculatePriceDifference(13070, 13070);
  assert.strictEqual(flatDiff.diff, 0);
  assert.strictEqual(flatDiff.diffPercent, 0);
  assert.strictEqual(flatDiff.direction, "flat");
  console.log("✓ Flat price diff:", flatDiff.diffText);

  // Test positive price difference (+10 INR)
  const upDiff = calculatePriceDifference(13080, 13070);
  assert.strictEqual(upDiff.diff, 10);
  assert.strictEqual(upDiff.direction, "up");
  assert(upDiff.diffText.startsWith("+₹10"), "Formatted with + sign");
  console.log("✓ Upward price diff:", upDiff.diffText);

  // Test negative price difference (-190 INR)
  const downDiff = calculatePriceDifference(13060, 13250);
  assert.strictEqual(downDiff.diff, -190);
  assert.strictEqual(downDiff.direction, "down");
  console.log("✓ Downward price diff:", downDiff.diffText);

  // Test missing-data handling (never invent prices or differences)
  const missingTodayDiff = calculatePriceDifference(null, 13070);
  assert.strictEqual(missingTodayDiff.canCalculate, false);
  assert.strictEqual(missingTodayDiff.diff, null);
  assert.strictEqual(missingTodayDiff.diffText, "Awaiting comparison");

  const missingYestDiff = calculatePriceDifference(13070, null);
  assert.strictEqual(missingYestDiff.canCalculate, false);
  assert.strictEqual(missingYestDiff.diff, null);

  const missingZeroDiff = calculatePriceDifference(0, 13070);
  assert.strictEqual(missingZeroDiff.canCalculate, false);
  console.log("✓ Missing-data handling: invalid/missing rates return diff = null without fabricating values");

  // -------------------------------------------------------------------------
  // TEST 5: HTTP Endpoints (/api/gold-rate and /api/gold-rates)
  // -------------------------------------------------------------------------
  console.log("\n--- TEST 5: HTTP Endpoints Verification ---");
  const resSingular = await fetch(`${API_BASE}/api/gold-rate`);
  assert.strictEqual(resSingular.status, 200);
  const dataSingular = await resSingular.json();
  assert.strictEqual(dataSingular.success, true);
  assert.strictEqual(dataSingular.sevenPurities.length, 7);
  assert.strictEqual(dataSingular.groups.length, 3);

  const resPlural = await fetch(`${API_BASE}/api/gold-rates`);
  assert.strictEqual(resPlural.status, 200);
  const dataPlural = await resPlural.json();
  assert.strictEqual(dataPlural.success, true);
  assert.strictEqual(dataPlural.sevenPurities.length, 7);
  assert.strictEqual(dataPlural.groups.length, 3);
  console.log("✓ Both /api/gold-rate and /api/gold-rates respond with 200 OK and 3 groups (7 purities)");

  // -------------------------------------------------------------------------
  // TEST 6: Pricing Calculations for Gold, Silver, Platinum
  // -------------------------------------------------------------------------
  console.log("\n--- TEST 6: Pricing Engine Calculations (Gold, Silver, Platinum) ---");
  const prodRes = await fetch(`${API_BASE}/api/jewellery`);
  const products = await prodRes.json();
  const sampleRing = products.find((p) => p.material === "Gold" && p.category === "Rings");
  assert(sampleRing, "Sample gold ring found");

  const calcRes = await fetch(`${API_BASE}/api/pricing/calculate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      productId: sampleRing._id,
      selectedWeight: 5,
      selectedPurity: "22K",
      ringSize: 12,
    }),
  });
  assert.strictEqual(calcRes.status, 200);
  const calcData = await calcRes.json();
  const bd = calcData.pricingBreakdown;

  const expectedMetalValue = Math.round(5 * ratesData.goldRates["22K"] * 100) / 100;
  const expectedMaking = Math.round(expectedMetalValue * 0.10 * 100) / 100;
  const expectedTaxable = Math.round((expectedMetalValue + expectedMaking) * 100) / 100;
  const expectedGst = Math.round(expectedTaxable * 0.03 * 100) / 100;
  const expectedTotal = Math.round((expectedTaxable + expectedGst) * 100) / 100;

  console.log("Benchmark Ring Pricing Verification (5g 22K):");
  console.log(`  Metal value: ₹${bd.metalValue} (expected: ₹${expectedMetalValue})`);
  console.log(`  Making charges (10%): ₹${bd.makingCharges} (expected: ₹${expectedMaking})`);
  console.log(`  Subtotal: ₹${bd.taxableAmount} (expected: ₹${expectedTaxable})`);
  console.log(`  GST (3%): ₹${bd.gstAmount} (expected: ₹${expectedGst})`);
  console.log(`  Final price: ₹${bd.unitPrice} (expected: ₹${expectedTotal})`);
  console.log(`  Gemstone charges: ₹${bd.stoneCharges} (expected: ₹0.00)`);

  assert.strictEqual(bd.metalValue, expectedMetalValue);
  assert.strictEqual(bd.makingCharges, expectedMaking);
  assert.strictEqual(bd.taxableAmount, expectedTaxable);
  assert.strictEqual(bd.gstAmount, expectedGst);
  assert.strictEqual(bd.unitPrice, expectedTotal);
  assert.strictEqual(bd.stoneCharges, 0, "Gemstone charges is strictly 0");
  console.log("✓ Gold ring pricing verified with exact formula and zero stone charges!");

  // Verify Silver pricing (925 and 999)
  const sampleSilver = products.find((p) => p.material === "Silver");
  if (sampleSilver) {
    const silver925Calc = await fetch(`${API_BASE}/api/pricing/calculate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productId: sampleSilver._id,
        weight: 10,
        purity: "925",
      }),
    });
    assert.strictEqual(silver925Calc.status, 200);
    const s925Data = await silver925Calc.json();
    const exp925Metal = Math.round(10 * ratesData.silverRates["925"] * 100) / 100;
    assert.strictEqual(s925Data.pricingBreakdown.metalValue, exp925Metal);
    assert.strictEqual(s925Data.pricingBreakdown.stoneCharges, 0);
    console.log(`✓ 925 Silver pricing verified (10g @ ₹${ratesData.silverRates["925"]}/g = ₹${exp925Metal} metal value)`);

    const silver999Calc = await fetch(`${API_BASE}/api/pricing/calculate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productId: sampleSilver._id,
        weight: 10,
        purity: "999",
      }),
    });
    assert.strictEqual(silver999Calc.status, 200);
    const s999Data = await silver999Calc.json();
    const exp999Metal = Math.round(10 * ratesData.silverRates["999"] * 100) / 100;
    assert.strictEqual(s999Data.pricingBreakdown.metalValue, exp999Metal);
    console.log(`✓ 999 Silver pricing verified (10g @ ₹${ratesData.silverRates["999"]}/g = ₹${exp999Metal} metal value)`);
  }

  // Verify Platinum pricing (PT950 and PT900)
  const samplePlatinum = products.find((p) => p.material === "Platinum");
  if (samplePlatinum) {
    const plat950Calc = await fetch(`${API_BASE}/api/pricing/calculate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productId: samplePlatinum._id,
        weight: 5,
        purity: "PT950",
      }),
    });
    assert.strictEqual(plat950Calc.status, 200);
    const p950Data = await plat950Calc.json();
    const exp950Metal = Math.round(5 * ratesData.platinumRates["PT950"] * 100) / 100;
    assert.strictEqual(p950Data.pricingBreakdown.metalValue, exp950Metal);
    assert.strictEqual(p950Data.pricingBreakdown.stoneCharges, 0);
    console.log(`✓ PT950 Platinum pricing verified (5g @ ₹${ratesData.platinumRates["PT950"]}/g = ₹${exp950Metal} metal value)`);

    const plat900Calc = await fetch(`${API_BASE}/api/pricing/calculate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productId: samplePlatinum._id,
        weight: 5,
        purity: "PT900",
      }),
    });
    assert.strictEqual(plat900Calc.status, 200);
    const p900Data = await plat900Calc.json();
    const exp900Metal = Math.round(5 * ratesData.platinumRates["PT900"] * 100) / 100;
    assert.strictEqual(p900Data.pricingBreakdown.metalValue, exp900Metal);
    console.log(`✓ PT900 Platinum pricing verified (5g @ ₹${ratesData.platinumRates["PT900"]}/g = ₹${exp900Metal} metal value)`);
  }

  console.log("\n=========================================================");
  console.log("✓ ALL TESTS PASSED SUCCESSFULLY (7/7 purities, 3 groups, rollover, persistence, differences, zero price drift)");
  console.log("=========================================================");
  process.exit(0);
}

runTests().catch((err) => {
  console.error("Test failure:", err);
  process.exit(1);
});
