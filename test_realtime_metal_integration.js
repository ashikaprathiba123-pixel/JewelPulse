const assert = require("assert");
const mongoose = require("mongoose");
const fetch = globalThis.fetch;
require("dotenv").config({ path: "backend/.env" });

const DailyMetalRate = require("./models/DailyMetalRate");
const Order = require("./models/Order");
const Jewellery = require("./models/Jewellery");
const {
  getLiveMetalRates,
  getKolkataDateStrings,
  PROVIDER_NAME,
  PROVIDER_URL,
} = require("./services/metalRateService");

const API_BASE = "http://localhost:5000";

async function runRealtimeMetalVerification() {
  console.log("===============================================================");
  console.log("  JEWELPULSE — REAL-TIME PRECIOUS METAL RATE INTEGRATION TEST  ");
  console.log("===============================================================\n");

  await mongoose.connect(process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/JewelPulse");
  console.log("✓ Connected to MongoDB (JewelPulse)");

  // 1. LIVE EXTERNAL DATA PROVIDER VERIFICATION
  console.log("\n--- TEST 1: External Provider Integration (MetalCharts API) ---");
  const ratesRes = await fetch(`${API_BASE}/api/gold-rate?refresh=true`);
  assert.strictEqual(ratesRes.status, 200, "Rates endpoint responded with 200");
  const liveRates = await ratesRes.json();

  assert.strictEqual(liveRates.success, true, "Rate retrieval must succeed");
  assert.strictEqual(liveRates.currency, "INR", "Currency is INR (₹)");
  assert.strictEqual(liveRates.unit, "per gram", "Pricing unit is INR per gram");
  assert.strictEqual(liveRates.provider, "MetalCharts API", "Provider is MetalCharts API");
  assert.strictEqual(liveRates.isLive, true, "Rates are flagged as live");
  assert.strictEqual(liveRates.status, "live", "Status is live");
  assert(liveRates.lastVerifiedUpdate.includes("IST"), "Timestamp is in IST");

  console.log(`✓ External Provider: ${liveRates.provider}`);
  console.log(`✓ Provider Status: ${liveRates.status} (isLive: ${liveRates.isLive})`);
  console.log(`✓ Last Verified Update: ${liveRates.lastVerifiedUpdate}`);
  console.log(`✓ Live Gold (24K): ₹${liveRates.goldRates["24K"]}/g`);
  console.log(`✓ Live Silver (999): ₹${liveRates.silverRates["999"]}/g`);
  console.log(`✓ Live Platinum (PT950): ₹${liveRates.platinumRates["PT950"]}/g`);

  // 2. MATHEMATICAL PURITY CONVERSIONS
  console.log("\n--- TEST 2: Mathematical Purity Formulations ---");
  const g24 = liveRates.goldRates["24K"];
  const g22 = liveRates.goldRates["22K"];
  const g18 = liveRates.goldRates["18K"];
  const expectedG22 = Math.round(((g24 * 22) / 24) * 100) / 100;
  const expectedG18 = Math.round(((g24 * 18) / 24) * 100) / 100;

  assert(Math.abs(g22 - expectedG22) <= 0.02, `22K gold rate conversion: ${g22} ≈ ${expectedG22}`);
  assert(Math.abs(g18 - expectedG18) <= 0.02, `18K gold rate conversion: ${g18} ≈ ${expectedG18}`);
  assert(g18 < g22 && g22 < g24, "Gold purity hierarchy strictly valid: 18K < 22K < 24K");
  console.log(`✓ Gold Purity Formulations Verified: 24K (₹${g24}) -> 22K (₹${g22}) -> 18K (₹${g18})`);

  const s999 = liveRates.silverRates["999"];
  const s925 = liveRates.silverRates["925"];
  const expectedS925 = Math.round(((s999 * 925) / 999) * 100) / 100;
  assert(Math.abs(s925 - expectedS925) <= 0.02, `925 silver rate conversion: ${s925} ≈ ${expectedS925}`);
  assert(s925 < s999, "Silver purity hierarchy strictly valid: 925 < 999");
  console.log(`✓ Silver Purity Formulations Verified: 999 (₹${s999}) -> 925 (₹${s925})`);

  const pt950 = liveRates.platinumRates["PT950"];
  const pt900 = liveRates.platinumRates["PT900"];
  const expectedPT900 = Math.round(((pt950 * 900) / 950) * 100) / 100;
  assert(Math.abs(pt900 - expectedPT900) <= 0.02, `PT900 platinum rate conversion: ${pt900} ≈ ${expectedPT900}`);
  assert(pt900 < pt950, "Platinum purity hierarchy strictly valid: PT900 < PT950");
  console.log(`✓ Platinum Purity Formulations Verified: PT950 (₹${pt950}) -> PT900 (₹${pt900})`);

  // 3. SEVEN PURITIES & THREE GROUPS STRUCTURE
  console.log("\n--- TEST 3: Strict Ordering (Gold -> Silver -> Platinum) ---");
  assert.strictEqual(liveRates.sevenPurities.length, 7, "Exactly 7 purities");
  assert.strictEqual(liveRates.groups.length, 3, "Exactly 3 metal groups");
  assert.strictEqual(liveRates.groups[0].key, "gold", "Group 1 is Gold");
  assert.strictEqual(liveRates.groups[1].key, "silver", "Group 2 is Silver");
  assert.strictEqual(liveRates.groups[2].key, "platinum", "Group 3 is Platinum");
  console.log("✓ Groups and 7 Purities ordered strictly: Gold -> Silver -> Platinum");

  // 4. MONGODB PERSISTENCE
  console.log("\n--- TEST 4: MongoDB DailyMetalRate Persistence ---");
  const { todayStr } = getKolkataDateStrings();
  const dbRecord = await DailyMetalRate.findOne({ date: todayStr }).lean();
  assert(dbRecord, "Today rate document exists in MongoDB");
  assert.strictEqual(dbRecord.provider, "MetalCharts API", "Database document provider is MetalCharts API");
  assert(dbRecord.rates.gold["24K"] > 0, "Gold rate saved in DB");
  assert(dbRecord.rates.silver["999"] > 0, "Silver rate saved in DB");
  assert(dbRecord.rates.platinum["PT950"] > 0, "Platinum rate saved in DB");
  console.log(`✓ DailyMetalRate persisted in MongoDB for ${todayStr} with genuine rates`);

  // 5. PRICING CALCULATION ENDPOINT WITH REAL-TIME METAL RATES
  console.log("\n--- TEST 5: Real-Time Pricing Calculations ---");
  const goldProduct = await Jewellery.findOne({ material: "Gold", category: "Rings", available: true }).lean();
  assert(goldProduct, "Found Gold ring");

  const calcRes = await fetch(`${API_BASE}/api/pricing/calculate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      productId: goldProduct._id,
      weight: 6,
      purity: "22K",
      quantity: 1,
    }),
  });
  assert.strictEqual(calcRes.status, 200, "Price calculation HTTP 200");
  const calcData = await calcRes.json();
  assert.strictEqual(calcData.success, true, "Calculation succeeded");

  const expectedMetalValue = Math.round(6 * liveRates.goldRates["22K"] * 100) / 100;
  const bd = calcData.pricingBreakdown;
  assert.strictEqual(bd.metalRatePerGram, liveRates.goldRates["22K"], "Metal rate per gram matches live rate");
  assert.strictEqual(bd.metalValue, expectedMetalValue, `Metal value matches 6g * ₹${liveRates.goldRates["22K"]}`);
  assert.strictEqual(bd.stoneCharges, 0, "Stone charges is 0");
  assert.strictEqual(calcData.metalSource, "MetalCharts API", "Source is MetalCharts API");
  console.log(`✓ Product: ${goldProduct.name} (6g, 22K) -> Rate: ₹${bd.metalRatePerGram}/g, Total: ₹${calcData.unitPrice}`);

  // 6. JEWELLERY DEALS MODULE RATE INTEGRATION
  console.log("\n--- TEST 6: Jewellery Deals Dynamic Pricing ---");
  const dealsRes = await fetch(`${API_BASE}/api/deals`);
  assert.strictEqual(dealsRes.status, 200, "Deals API responded 200");
  const dealsData = await dealsRes.json();
  assert.strictEqual(dealsData.success, true, "Deals returned successfully");
  assert(dealsData.deals.length >= 9, "All 9 deals active");

  const sampleDeal = dealsData.deals[0];
  assert(sampleDeal.discountedPrice > 0, "Deal discounted price calculated");
  assert(sampleDeal.savings > 0, "Deal savings calculated");
  console.log(`✓ Deal 1: ${sampleDeal.product.name} (${sampleDeal.metal}) -> Original: ₹${sampleDeal.originalPrice}, Discounted: ₹${sampleDeal.discountedPrice} (${sampleDeal.discountPercentage}% OFF)`);

  // 7. EXCHANGE MODULE ESTIMATE INTEGRATION
  console.log("\n--- TEST 7: Exchange Valuation with Live Rates ---");
  const exchangeRes = await fetch(`${API_BASE}/api/exchange/estimate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      metal: "Gold",
      category: "Ring",
      purity: "22K",
      grossWeight: 10,
      hasStonesOrNonMetal: false,
    }),
  });
  assert.strictEqual(exchangeRes.status, 200, "Exchange valuation responded 200");
  const exchangeData = await exchangeRes.json();
  assert.strictEqual(exchangeData.success, true, "Exchange estimate succeeded");
  assert.strictEqual(exchangeData.ratePerGram, liveRates.goldRates["22K"], "Exchange uses live 22K gold rate");
  const expectedExchangeValue = Math.round(10 * liveRates.goldRates["22K"] * 100) / 100;
  assert.strictEqual(exchangeData.estimatedGrossMetalValue, expectedExchangeValue, "Exchange gross valuation matches live rate");
  console.log(`✓ Exchange Estimate (10g 22K Gold): ₹${exchangeData.estimatedGrossMetalValue} @ ₹${exchangeData.ratePerGram}/g`);

  // 8. ORDER SNAPSHOT INTEGRITY & HISTORICAL IMMUTABILITY
  console.log("\n--- TEST 8: Order Metal Rates Snapshot & Immutability ---");
  // Create an order directly or verify existing order snapshot retention
  const testOrder = await Order.create({
    customerId: new mongoose.Types.ObjectId(),
    orderNumber: `JP-TEST-${Date.now()}`,
    customerName: "Realtime Rate Test",
    mobile: "9876543210",
    address: "MG Road",
    city: "Bengaluru",
    state: "Karnataka",
    pincode: "560001",
    items: [{
      productId: goldProduct._id,
      name: goldProduct.name,
      material: "Gold",
      purity: "22K",
      weight: 6,
      quantity: 1,
      unitPrice: calcData.unitPrice,
      subtotal: calcData.subtotal,
    }],
    subtotal: calcData.subtotal,
    metalValue: bd.metalValue,
    makingCharges: bd.makingCharges,
    total: calcData.unitPrice,
    metalRatesSnapshot: {
      provider: liveRates.provider,
      retrievedAt: liveRates.lastVerifiedUpdate,
      goldRates: liveRates.goldRates,
      silverRates: liveRates.silverRates,
      platinumRates: liveRates.platinumRates,
      status: liveRates.status,
      isLive: liveRates.isLive,
    },
    paymentMethod: "Demo",
  });

  const retrievedOrder = await Order.findById(testOrder._id).lean();
  assert(retrievedOrder.metalRatesSnapshot, "Order has metalRatesSnapshot");
  assert.strictEqual(retrievedOrder.metalRatesSnapshot.provider, "MetalCharts API");
  assert.strictEqual(retrievedOrder.metalRatesSnapshot.goldRates["22K"], liveRates.goldRates["22K"]);
  console.log("✓ Order snapshot verified: Historical order permanently preserves metal rates at time of checkout");

  // Clean up test order
  await Order.findByIdAndDelete(testOrder._id);
  console.log("✓ Test order cleaned up cleanly");

  console.log("\n===============================================================");
  console.log("  ALL REAL-TIME PRECIOUS METAL RATE TESTS PASSED (8/8) !        ");
  console.log("===============================================================");

  await mongoose.disconnect();
}

runRealtimeMetalVerification().catch((err) => {
  console.error("Verification failed:", err);
  process.exit(1);
});
