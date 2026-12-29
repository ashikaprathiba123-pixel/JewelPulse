const mongoose = require("mongoose");
require("dotenv").config({ path: require("path").join(__dirname, ".env") });

const User = require("./models/User");
const Jewellery = require("./models/Jewellery");
const Order = require("./models/Order");
const ExchangeRequest = require("./models/ExchangeRequest");
const ContactEnquiry = require("./models/ContactEnquiry");

const BASE = "http://localhost:5000/api";

let adminToken = "";
let customerToken = "";
let testCustomerId = "";

const results = [];

function assert(condition, testName, details = "") {
  if (condition) {
    console.log(`  ✓ PASS: ${testName}`);
    results.push({ testName, passed: true });
  } else {
    console.error(`  ✗ FAIL: ${testName} - ${details}`);
    results.push({ testName, passed: false, details });
  }
}

async function runTests() {
  console.log("\n========================================================");
  console.log("JEWELPULSE TEST SUITE: ADMIN MODULE & SHARED VARIANTS");
  console.log("========================================================\n");

  await mongoose.connect(process.env.MONGO_URI);

  // -----------------------------------------------------------
  // 1. SECURITY & ROLE-BASED ACCESS CONTROL
  // -----------------------------------------------------------
  console.log("1. SECURITY & ACCESS CONTROL");

  // Admin login
  const adminLogRes = await fetch(`${BASE}/admin/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "admin@jewelpulse.com",
      password: "Admin@JewelPulse2026!",
    }),
  });
  const adminLogData = await adminLogRes.json();
  assert(adminLogRes.status === 200 && adminLogData.success && adminLogData.token, "Admin login succeeds with authorized credentials");
  adminToken = adminLogData.token;

  // Create or login customer
  const custEmail = `test_customer_${Date.now()}@example.com`;
  const custMobile = `9${String(Date.now()).slice(-9)}`;
  const custRegRes = await fetch(`${BASE}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Radhika Test User",
      email: custEmail,
      mobile: custMobile,
      password: "Password@123",
    }),
  });
  const custRegData = await custRegRes.json();
  assert(custRegRes.status === 201 && custRegData.user?.role === "customer", "Public registration creates 'customer' role strictly");

  const custLogRes = await fetch(`${BASE}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: custEmail,
      password: "Password@123",
    }),
  });
  const custLogData = await custLogRes.json();
  customerToken = custLogData.token;
  testCustomerId = custLogData.user.id;

  // Verify ordinary customer CANNOT access admin endpoints
  const forbiddenRes = await fetch(`${BASE}/admin/dashboard-stats`, {
    headers: { Authorization: `Bearer ${customerToken}` },
  });
  assert(forbiddenRes.status === 403, "Customer token blocked from admin endpoints with 403 Forbidden");

  const unauthRes = await fetch(`${BASE}/admin/dashboard-stats`);
  assert(unauthRes.status === 401, "Unauthenticated requests blocked with 401 Unauthorized");

  // Admin accessing admin stats succeeds
  const adminStatsRes = await fetch(`${BASE}/admin/dashboard-stats`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  const adminStatsData = await adminStatsRes.json();
  assert(adminStatsRes.status === 200 && adminStatsData.success && adminStatsData.stats.totalJewellery > 0, "Admin authorized to access live MongoDB store analytics");

  // -----------------------------------------------------------
  // 2. JEWELLERY SIZES & VARIANTS CONFIGURATION (6 CATEGORIES)
  // -----------------------------------------------------------
  console.log("\n2. JEWELLERY SIZES & VARIANTS CONFIGURATION ACROSS METALS");

  // A. RINGS (Indian Ring Sizing)
  const ringProd = await Jewellery.findOne({ category: "Rings", material: "Gold" });
  assert(Boolean(ringProd), "Found Gold Ring product for testing");

  const updateRingRes = await fetch(`${BASE}/admin/jewellery/${ringProd._id}/variants`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({
      supportedRingSizes: [10, 12, 14, 16, 18, 22],
      supportedWeights: [2.5, 4, 5, 6, 8, 10, 12],
      minWeight: 2,
      maxWeight: 18,
    }),
  });
  const updateRingData = await updateRingRes.json();
  assert(updateRingRes.status === 200 && updateRingData.success, "Admin configured Indian Ring Sizes (10, 12, 14, 16, 18, 22)");

  // Verify persistence in MongoDB
  const ringFromDb = await Jewellery.findById(ringProd._id);
  assert(
    ringFromDb.supportedRingSizes.includes(22) && !ringFromDb.supportedRingSizes.includes(24),
    "Ring size changes persisted in MongoDB (size 22 enabled, size 24 disabled)"
  );

  // Customer API returns updated options
  const ringApiRes = await fetch(`${BASE}/jewellery/${ringProd._id}`);
  const ringApiData = await ringApiRes.json();
  assert(
    Array.isArray(ringApiData.supportedRingSizes) && ringApiData.supportedRingSizes.includes(14),
    "Customer product API returns updated Indian Ring Sizes"
  );

  // B. NECKLACES (Weight and Chain Length)
  const neckProd = await Jewellery.findOne({ category: "Necklaces", material: "Silver" });
  assert(Boolean(neckProd), "Found Silver Necklace product for testing");

  const updateNeckRes = await fetch(`${BASE}/admin/jewellery/${neckProd._id}/variants`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({
      supportedNecklaceLengths: ["16 inches", "18 inches", "20 inches", "24 inches"],
      supportedWeights: [15, 20, 25, 30, 45, 60],
      minWeight: 10,
      maxWeight: 150,
    }),
  });
  const updateNeckData = await updateNeckRes.json();
  assert(updateNeckRes.status === 200 && updateNeckData.success, "Admin configured Necklace lengths (16, 18, 20, 24 in) and weight up to 150g");

  const neckFromDb = await Jewellery.findById(neckProd._id);
  assert(neckFromDb.supportedNecklaceLengths.includes("24 inches"), "Necklace length '24 inches' persisted in MongoDB");

  // C. EARRINGS (Weight per pair)
  const earringProd = await Jewellery.findOne({ category: "Earrings", material: "Platinum" });
  assert(Boolean(earringProd), "Found Platinum Earrings product for testing");

  const updateEarringRes = await fetch(`${BASE}/admin/jewellery/${earringProd._id}/variants`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({
      supportedWeights: [3, 4, 6, 8, 12, 16],
      minWeight: 2,
      maxWeight: 35,
    }),
  });
  const updateEarringData = await updateEarringRes.json();
  assert(updateEarringRes.status === 200 && updateEarringData.success, "Admin configured Earrings weights (up to 35g per pair)");

  const earringFromDb = await Jewellery.findById(earringProd._id);
  assert(
    earringFromDb.supportedRingSizes.length === 0 && earringFromDb.supportedNecklaceLengths.length === 0,
    "Earrings have ring sizes and necklace lengths strictly empty (complete pair basis)"
  );

  // D. BANGLES (Indian Bangle Sizing)
  const bangleProd = await Jewellery.findOne({ category: "Bangles", material: "Gold" });
  assert(Boolean(bangleProd), "Found Gold Bangles product for testing");

  const updateBangleRes = await fetch(`${BASE}/admin/jewellery/${bangleProd._id}/variants`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({
      supportedBangleSizes: ["2.4", "2.6", "2.8"],
      supportedWeights: [18, 20, 24, 28, 35],
      minWeight: 10,
      maxWeight: 55,
    }),
  });
  const updateBangleData = await updateBangleRes.json();
  assert(updateBangleRes.status === 200 && updateBangleData.success, "Admin configured Indian Bangle Sizes (2.4, 2.6, 2.8) and weights");

  const bangleFromDb = await Jewellery.findById(bangleProd._id);
  assert(bangleFromDb.supportedBangleSizes.includes("2.6"), "Indian Bangle Size '2.6' persisted in MongoDB");

  // E. BRACELETS (Weight & Length)
  const braceletProd = await Jewellery.findOne({ category: "Bracelets", material: "Platinum" });
  assert(Boolean(braceletProd), "Found Platinum Bracelet product for testing");

  const updateBracRes = await fetch(`${BASE}/admin/jewellery/${braceletProd._id}/variants`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({
      supportedBraceletLengths: ["6.5 inches", "7 inches", "7.5 inches", "Adjustable"],
      supportedWeights: [6, 8, 10, 14, 18],
      minWeight: 4,
      maxWeight: 30,
    }),
  });
  const updateBracData = await updateBracRes.json();
  assert(updateBracRes.status === 200 && updateBracData.success, "Admin configured Bracelet lengths (6.5, 7, 7.5 in, Adjustable)");

  const bracFromDb = await Jewellery.findById(braceletProd._id);
  assert(bracFromDb.supportedBraceletLengths.includes("Adjustable"), "Bracelet length 'Adjustable' persisted in MongoDB");

  // F. BRIDAL SETS (Complete Set Weight)
  const bridalProd = await Jewellery.findOne({ category: "Bridal", material: "Gold" });
  assert(Boolean(bridalProd), "Found Bridal Set product for testing");

  const updateBridalRes = await fetch(`${BASE}/admin/jewellery/${bridalProd._id}/variants`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({
      supportedWeights: [60, 80, 100, 150, 200],
      minWeight: 40,
      maxWeight: 250,
    }),
  });
  const updateBridalData = await updateBridalRes.json();
  assert(updateBridalRes.status === 200 && updateBridalData.success, "Admin configured Bridal complete set weights (40g to 250g)");

  const bridalFromDb = await Jewellery.findById(bridalProd._id);
  assert(
    bridalFromDb.supportedRingSizes.length === 0 && bridalFromDb.supportedBangleSizes.length === 0,
    "Bridal set has no individual ring/bangle sizes (complete set representation)"
  );

  // -----------------------------------------------------------
  // 3. BACKEND ORDER VALIDATION FOR CONFIGURED VARIANTS
  // -----------------------------------------------------------
  console.log("\n3. SERVER-SIDE ORDER VALIDATION");

  const baseAddress = {
    customerName: "Radhika Sharma",
    mobile: "9845123456",
    address: "42 Lavelle Road, Shanthala Nagar",
    city: "Bengaluru",
    state: "Karnataka",
    pincode: "560001",
    paymentMethod: "cod",
  };

  // 1. Valid Ring Order: Size 14 (Enabled) -> Should SUCCEED
  const validRingOrderRes = await fetch(`${BASE}/orders`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${customerToken}`,
    },
    body: JSON.stringify({
      ...baseAddress,
      items: [
        {
          productId: ringProd._id,
          name: ringProd.name,
          purity: "22K",
          weight: 5,
          size: "Size 14",
          quantity: 1,
        },
      ],
    }),
  });
  const validRingOrderData = await validRingOrderRes.json();
  assert(validRingOrderRes.status === 201 && validRingOrderData.success, "Order placed successfully with enabled Indian ring size (Size 14)");

  // 2. Invalid Ring Order: Size 24 was DISABLED on this ring -> Should be REJECTED
  const invalidRingOrderRes = await fetch(`${BASE}/orders`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${customerToken}`,
    },
    body: JSON.stringify({
      ...baseAddress,
      items: [
        {
          productId: ringProd._id,
          name: ringProd.name,
          purity: "22K",
          weight: 5,
          size: "Size 24", // 24 was removed in earlier step!
          quantity: 1,
        },
      ],
    }),
  });
  const invalidRingOrderData = await invalidRingOrderRes.json();
  assert(
    invalidRingOrderRes.status === 400 && invalidRingOrderData.message?.includes("authorized Indian ring size"),
    "Server rejected order with unauthorized Indian ring size (Size 24)"
  );

  // 3. Invalid Weight Order: Exceeds product maxWeight (18g) -> Should be REJECTED
  const invalidWeightRes = await fetch(`${BASE}/orders`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${customerToken}`,
    },
    body: JSON.stringify({
      ...baseAddress,
      items: [
        {
          productId: ringProd._id,
          name: ringProd.name,
          purity: "22K",
          weight: 25, // Max is 18!
          size: "Size 14",
          quantity: 1,
        },
      ],
    }),
  });
  const invalidWeightData = await invalidWeightRes.json();
  assert(
    invalidWeightRes.status === 400 && invalidWeightData.message?.includes("must be between"),
    "Server rejected order exceeding product configured max weight (25g > 18g limit)"
  );

  // -----------------------------------------------------------
  // 4. INVENTORY PUBLICATION TOGGLE
  // -----------------------------------------------------------
  console.log("\n4. INVENTORY PUBLISH / UNPUBLISH TOGGLE");

  // Unpublish ringProd
  const unpubRes = await fetch(`${BASE}/admin/jewellery/${ringProd._id}/publish`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  const unpubData = await unpubRes.json();
  assert(unpubRes.status === 200 && unpubData.isPublished === false, "Admin successfully unpublished product");

  // Check customer collection: unpublished item should NOT be present
  const customerColRes = await fetch(`${BASE}/jewellery`);
  const customerColData = await customerColRes.json();
  const foundUnpublished = customerColData.some(p => String(p._id) === String(ringProd._id));
  assert(!foundUnpublished, "Unpublished product is hidden from customer Collection");

  // Re-publish ringProd
  const repubRes = await fetch(`${BASE}/admin/jewellery/${ringProd._id}/publish`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  const repubData = await repubRes.json();
  assert(repubRes.status === 200 && repubData.isPublished === true, "Admin re-published product");

  const customerColRes2 = await fetch(`${BASE}/jewellery`);
  const customerColData2 = await customerColRes2.json();
  const foundRePublished = customerColData2.some(p => String(p._id) === String(ringProd._id));
  assert(foundRePublished, "Re-published product is once again visible to customers in Collection");

  // -----------------------------------------------------------
  // 5. ORDERS & DELIVERIES MANAGEMENT
  // -----------------------------------------------------------
  console.log("\n5. ORDERS & DELIVERIES MANAGEMENT");

  const adminOrdersRes = await fetch(`${BASE}/admin/orders`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  const adminOrdersData = await adminOrdersRes.json();
  assert(adminOrdersRes.status === 200 && adminOrdersData.orders.length > 0, "Admin orders list retrieved from MongoDB");

  const placedOrder = validRingOrderData.order;
  const updateStatusRes = await fetch(`${BASE}/admin/orders/${placedOrder._id}/status`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({ orderStatus: "Processing" }),
  });
  const updateStatusData = await updateStatusRes.json();
  assert(updateStatusRes.status === 200 && updateStatusData.order.orderStatus === "Processing", "Admin updated order status to 'Processing'");

  // Deliveries endpoint
  const adminDelivRes = await fetch(`${BASE}/admin/deliveries`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  const adminDelivData = await adminDelivRes.json();
  assert(adminDelivRes.status === 200 && adminDelivData.deliveries.length > 0, "Admin deliveries endpoint shows customer delivery address & contact");

  // -----------------------------------------------------------
  // 6. CONTACT ENQUIRIES
  // -----------------------------------------------------------
  console.log("\n6. CONTACT ENQUIRIES");

  const postEnqRes = await fetch(`${BASE}/contact`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Meera Nair",
      email: "meera.nair@example.com",
      subject: "Custom Platinum Bangle Inquiry",
      message: "Please let me know if size 2.8 in 950 Platinum bangles can be made to order.",
    }),
  });
  const postEnqData = await postEnqRes.json();
  assert(postEnqRes.status === 201 && postEnqData.success, "Customer successfully submitted enquiry from Contact form");

  const getEnqRes = await fetch(`${BASE}/admin/enquiries`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  const getEnqData = await getEnqRes.json();
  const testEnq = getEnqData.enquiries.find(e => e.email === "meera.nair@example.com");
  assert(Boolean(testEnq), "Admin retrieved actual customer enquiry from MongoDB");

  const updateEnqRes = await fetch(`${BASE}/admin/enquiries/${testEnq._id}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({
      status: "In Progress",
      adminNotes: "Contacted customer on phone; design team reviewing custom platinum casting.",
    }),
  });
  const updateEnqData = await updateEnqRes.json();
  assert(updateEnqRes.status === 200 && updateEnqData.enquiry.status === "In Progress", "Admin updated enquiry status and added concierge response notes");

  // -----------------------------------------------------------
  // 7. EXCHANGE ASSESSMENT & AUDIT LOGS
  // -----------------------------------------------------------
  console.log("\n7. EXCHANGE MANAGEMENT & AUDIT TRAIL");

  const getExchRes = await fetch(`${BASE}/admin/exchanges`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  const getExchData = await getExchRes.json();
  assert(getExchRes.status === 200 && getExchData.exchanges.length > 0, "Admin retrieved live exchange requests");

  const sampleExch = getExchData.exchanges[0];
  const assessRes = await fetch(`${BASE}/admin/exchanges/${sampleExch._id}/assessment`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({
      status: "Approved",
      verifiedPurity: "22K (916 Hallmarked)",
      verifiedNetMetalWeight: sampleExch.grossWeight,
      finalAssessedValue: sampleExch.estimatedGrossMetalValue,
      approvedExchangeCredit: sampleExch.estimatedGrossMetalValue,
      reviewerNotes: "Verified under physical XRF assay and precision scale. No melt loss.",
      settlementStatus: "Credit Applied",
    }),
  });
  const assessData = await assessRes.json();
  assert(assessRes.status === 200 && assessData.exchange.status === "Approved", "Admin conducted physical inspection assessment and approved exchange credit");

  // Verify Audit Log was recorded
  const auditRes = await fetch(`${BASE}/admin/audit-logs`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  const auditData = await auditRes.json();
  assert(auditRes.status === 200 && auditData.logs.length > 0, "Administrative action audit trail logged in MongoDB");

  // -----------------------------------------------------------
  // 8. PRECIOUS METAL RATES INTEGRITY
  // -----------------------------------------------------------
  console.log("\n8. PRECIOUS METAL RATES INTEGRITY");

  const ratesRes = await fetch(`${BASE}/gold-rate`);
  const ratesData = await ratesRes.json();
  assert(
    ratesRes.status === 200 &&
    ratesData.goldRates?.["22K"] > 0 &&
    ratesData.silverRates?.["925"] > 0 &&
    ratesData.platinumRates?.["PT950"] > 0,
    "Goodreturns metal rates live: Gold, Silver, Platinum maintained strictly separate"
  );

  // SUMMARY
  console.log("\n========================================================");
  const total = results.length;
  const passed = results.filter(r => r.passed).length;
  const failed = total - passed;
  console.log(`TOTAL TESTS: ${total} | PASSED: ${passed} | FAILED: ${failed}`);
  console.log("========================================================\n");

  await mongoose.disconnect();
  process.exit(failed > 0 ? 1 : 0);
}

runTests().catch(err => {
  console.error("FATAL TEST ERROR:", err);
  process.exit(1);
});
