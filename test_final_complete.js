require("dotenv").config();
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");

const MONGO_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/JewelPulse";
const JWT_SECRET = process.env.JWT_SECRET || "jewelpulse_local_secret_2026_Use_A_Long_Random_Value";
const API_BASE = "http://localhost:5000";

async function runTests() {
  console.log("==================================================");
  console.log("   JEWELPULSE FINAL COMPLETE VERIFICATION SUITE   ");
  console.log("==================================================");

  let passed = 0;
  let failed = 0;

  function assert(condition, testName, details = "") {
    if (condition) {
      console.log(`  [PASS] ${testName}`);
      passed++;
    } else {
      console.error(`  [FAIL] ${testName} - ${details}`);
      failed++;
    }
  }

  await mongoose.connect(MONGO_URI);
  console.log("Connected to MongoDB successfully.\n");

  const Jewellery = mongoose.connection.collection("jewelleries");
  const Order = mongoose.connection.collection("orders");
  const User = mongoose.connection.collection("users");

  // -----------------------------------------------------------------
  // 1. Collection Options - Database & Category check
  // -----------------------------------------------------------------
  console.log("--- TEST GROUP 1: Collection Options & Database Weights ---");
  const goldNecklaces = await Jewellery.find({ material: "Gold", category: "Necklaces" }).toArray();
  assert(goldNecklaces.length > 0, "Gold Necklaces exist in database");
  const gnWeights = goldNecklaces[0].supportedWeights;
  assert(
    JSON.stringify(gnWeights) === JSON.stringify([5, 10, 15, 20, 25, 30, 40, 50]),
    "Req 2: Gold Necklaces have exact weights [5, 10, 15, 20, 25, 30, 40, 50]g",
    `Found: ${JSON.stringify(gnWeights)}`
  );

  const goldEarrings = await Jewellery.find({ material: "Gold", category: "Earrings" }).toArray();
  const silverEarrings = await Jewellery.find({ material: "Silver", category: "Earrings" }).toArray();
  const platEarrings = await Jewellery.find({ material: "Platinum", category: "Earrings" }).toArray();
  const reqEarringWeights = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  assert(
    JSON.stringify(goldEarrings[0]?.supportedWeights) === JSON.stringify(reqEarringWeights) &&
    JSON.stringify(silverEarrings[0]?.supportedWeights) === JSON.stringify(reqEarringWeights) &&
    JSON.stringify(platEarrings[0]?.supportedWeights) === JSON.stringify(reqEarringWeights),
    "Req 3: Earrings (Gold, Silver, Platinum) have exact weights [1..10]g"
  );

  const goldBracelets = await Jewellery.find({ material: "Gold", category: "Bracelets" }).toArray();
  const silverBracelets = await Jewellery.find({ material: "Silver", category: "Bracelets" }).toArray();
  const platBracelets = await Jewellery.find({ material: "Platinum", category: "Bracelets" }).toArray();
  assert(
    JSON.stringify(goldBracelets[0]?.supportedWeights) === JSON.stringify([3, 5, 6, 8, 12, 16, 20]),
    "Req 7: Gold bracelets weights [3, 5, 6, 8, 12, 16, 20]g"
  );
  assert(
    JSON.stringify(silverBracelets[0]?.supportedWeights) === JSON.stringify([3, 5, 8, 10, 12, 16]),
    "Req 7: Silver bracelets weights [3, 5, 8, 10, 12, 16]g"
  );
  assert(
    JSON.stringify(platBracelets[0]?.supportedWeights) === JSON.stringify([5, 8, 10, 12, 16]),
    "Req 7: Platinum bracelets weights [5, 8, 10, 12, 16]g"
  );

  const bridalSets = await Jewellery.find({ category: "Bridal" }).toArray();
  const reqBridalWeights = [20, 40, 80, 150, 200, 250];
  const bridalWeightsOk = bridalSets.every(
    (b) => JSON.stringify(b.supportedWeights) === JSON.stringify(reqBridalWeights)
  );
  assert(bridalWeightsOk, "Req 8: Bridal sets have exact weights [20, 40, 80, 150, 200, 250]g");

  // -----------------------------------------------------------------
  // 2. Pricing Engine & Making Charges
  // -----------------------------------------------------------------
  console.log("\n--- TEST GROUP 2: Pricing Engine & Making Charges ---");
  // Test Pricing API endpoint
  // 18K Gold Necklace (weight 10g, rate 10694):
  // Metal value = 10 * 10694 = 106,940
  // Making charge = 15% = 16,041
  const gnProduct = goldNecklaces[0];
  const priceRes = await fetch(`${API_BASE}/api/pricing/calculate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      productId: String(gnProduct._id),
      purity: "18K",
      weight: 10,
      quantity: 1,
    }),
  });
  const priceData = await priceRes.json();
  assert(priceData.success === true, "Pricing API responded successfully");
  assert(priceData.pricingBreakdown?.metalValue === 106940, "Req 11: Metal value is ₹106,940 (10g * ₹10,694)");
  assert(priceData.pricingBreakdown?.makingCharges === 16041, "Req 11: Necklace making charge is 15% (₹16,041)");
  const expectedGst = Math.round(priceData.pricingBreakdown?.taxableAmount * 0.03 * 100) / 100;
  const expectedUnitPrice = Math.round((priceData.pricingBreakdown?.taxableAmount + expectedGst) * 100) / 100;
  assert(priceData.pricingBreakdown?.gstAmount === expectedGst, `Req 11: 3% GST on taxable amount is ₹${expectedGst}`);
  assert(priceData.unitPrice === expectedUnitPrice, `Req 11: Unit price is ₹${expectedUnitPrice}`);

  // Test Bridal Set pricing (no gemstone charges)
  const bridalProduct = bridalSets[0];
  const bridalPriceRes = await fetch(`${API_BASE}/api/pricing/calculate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      productId: String(bridalProduct._id),
      purity: "22K",
      weight: 40,
      quantity: 1,
      stoneType: "Diamond",
    }),
  });
  const bridalData = await bridalPriceRes.json();
  assert(bridalData.stoneCharges === 0, "Req 8: Bridal set has 0 gemstone charges even if stoneType is passed");

  // Test Manual Decimal Weight (Req 9: e.g. 4.2g or 4.5g)
  const decimalPriceRes = await fetch(`${API_BASE}/api/pricing/calculate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      productId: String(goldEarrings[0]._id),
      purity: "22K",
      weight: 4.5,
      quantity: 1,
    }),
  });
  const decimalData = await decimalPriceRes.json();
  assert(
    decimalData.success === true && decimalData.pricingBreakdown?.metalValue === Math.round(4.5 * 13070 * 100) / 100,
    "Req 9: Manual decimal weight (4.5g) calculates accurately"
  );

  // -----------------------------------------------------------------
  // 3. User Authentication for Orders Testing
  // -----------------------------------------------------------------
  console.log("\n--- TEST GROUP 3: Authentication & Order Validation ---");
  // Find or create test customer user
  let testUser = await User.findOne({ email: "test.customer@jewelpulse.com" });
  if (!testUser) {
    const insertRes = await User.insertOne({
      name: "Priya Sharma",
      email: "test.customer@jewelpulse.com",
      mobile: "9876543210",
      role: "customer",
      createdAt: new Date(),
    });
    testUser = { _id: insertRes.insertedId, name: "Priya Sharma", email: "test.customer@jewelpulse.com", role: "customer" };
  }
  const token = jwt.sign(
    { id: String(testUser._id), email: testUser.email, role: testUser.role || "customer", name: testUser.name },
    JWT_SECRET,
    { expiresIn: "7d" }
  );

  // Test 3A: Placeholder recipient name rejection
  const placeholderOrderRes = await fetch(`${API_BASE}/api/orders`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      customerName: "test",
      mobile: "9876543210",
      address: "123 MG Road, Bengaluru",
      city: "Bengaluru",
      state: "Karnataka",
      pincode: "560001",
      paymentMethod: "cod",
      items: [{ productId: String(goldEarrings[0]._id), quantity: 1, weight: 3, purity: "22K" }],
    }),
  });
  const placeholderData = await placeholderOrderRes.json();
  assert(
    placeholderOrderRes.status === 400 && placeholderData.message.toLowerCase().includes("recipient"),
    "Req 13: Backend rejects placeholder recipient name 'test'"
  );

  // Test 3B: Non-Karnataka state rejection
  const nonKarnatakaRes = await fetch(`${API_BASE}/api/orders`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      customerName: "Priya Sharma",
      mobile: "9876543210",
      address: "Marine Drive, Mumbai",
      city: "Mumbai",
      state: "Maharashtra",
      pincode: "400020",
      paymentMethod: "cod",
      items: [{ productId: String(goldEarrings[0]._id), quantity: 1, weight: 3, purity: "22K" }],
    }),
  });
  const nonKaData = await nonKarnatakaRes.json();
  assert(
    nonKarnatakaRes.status === 400 && nonKaData.message.includes("Karnataka"),
    "Req 12: Backend enforces Karnataka-only checkout restriction"
  );

  // Test 3C: Invalid PIN code outside Karnataka range (e.g. 110001)
  const badPinRes = await fetch(`${API_BASE}/api/orders`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      customerName: "Priya Sharma",
      mobile: "9876543210",
      address: "123 MG Road, Bengaluru",
      city: "Bengaluru",
      state: "Karnataka",
      pincode: "110001",
      paymentMethod: "cod",
      items: [{ productId: String(goldEarrings[0]._id), quantity: 1, weight: 3, purity: "22K" }],
    }),
  });
  const badPinData = await badPinRes.json();
  assert(
    badPinRes.status === 400 && badPinData.message.includes("Karnataka PIN code"),
    "Req 13: Backend rejects non-Karnataka PIN code (110001)"
  );

  // Test 3D: Invalid mobile number
  const badMobileRes = await fetch(`${API_BASE}/api/orders`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      customerName: "Priya Sharma",
      mobile: "12345",
      address: "123 MG Road, Bengaluru",
      city: "Bengaluru",
      state: "Karnataka",
      pincode: "560001",
      paymentMethod: "cod",
      items: [{ productId: String(goldEarrings[0]._id), quantity: 1, weight: 3, purity: "22K" }],
    }),
  });
  assert(badMobileRes.status === 400, "Req 14: Backend rejects invalid mobile number '12345'");

  // Test 3E: Missing payment method
  const noPaymentRes = await fetch(`${API_BASE}/api/orders`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      customerName: "Priya Sharma",
      mobile: "9876543210",
      address: "123 MG Road, Bengaluru",
      city: "Bengaluru",
      state: "Karnataka",
      pincode: "560001",
      paymentMethod: "",
      items: [{ productId: String(goldEarrings[0]._id), quantity: 1, weight: 3, purity: "22K" }],
    }),
  });
  assert(noPaymentRes.status === 400, "Req 15: Backend blocks order with missing payment method");

  // Test 3F: Ring size validation (Rings require size 10..24)
  const goldRings = await Jewellery.find({ material: "Gold", category: "Rings" }).toArray();
  const ringNoSizeRes = await fetch(`${API_BASE}/api/orders`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      customerName: "Priya Sharma",
      mobile: "9876543210",
      address: "123 MG Road, Bengaluru",
      city: "Bengaluru",
      state: "Karnataka",
      pincode: "560001",
      paymentMethod: "cod",
      items: [{ productId: String(goldRings[0]._id), quantity: 1, weight: 4, purity: "22K", size: "" }],
    }),
  });
  const ringNoSizeData = await ringNoSizeRes.json();
  assert(
    ringNoSizeRes.status === 400 && ringNoSizeData.message.includes("ring size"),
    "Req 4: Backend requires valid Indian ring size (10, 12, 14, 16, 18, 20, 22, 24)"
  );

  // Test 3G: Bangle size validation (Bangles require 2-2 to 2-12)
  const goldBangles = await Jewellery.find({ material: "Gold", category: "Bangles" }).toArray();
  const bangleBadSizeRes = await fetch(`${API_BASE}/api/orders`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      customerName: "Priya Sharma",
      mobile: "9876543210",
      address: "123 MG Road, Bengaluru",
      city: "Bengaluru",
      state: "Karnataka",
      pincode: "560001",
      paymentMethod: "cod",
      items: [{ productId: String(goldBangles[0]._id), quantity: 1, weight: 15, purity: "22K", size: "7 inches" }],
    }),
  });
  const bangleBadData = await bangleBadSizeRes.json();
  assert(
    bangleBadSizeRes.status === 400 && bangleBadData.message.includes("Bangle Size"),
    "Req 5: Backend requires valid Bangle Size (2-2, 2-4, 2-6, 2-8, 2-10, 2-12)"
  );

  // Test 3H: Bracelet size validation (Bracelets require 6 to 8 inches)
  const braceletBadSizeRes = await fetch(`${API_BASE}/api/orders`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      customerName: "Priya Sharma",
      mobile: "9876543210",
      address: "123 MG Road, Bengaluru",
      city: "Bengaluru",
      state: "Karnataka",
      pincode: "560001",
      paymentMethod: "cod",
      items: [{ productId: String(goldBracelets[0]._id), quantity: 1, weight: 8, purity: "22K", size: "2-4" }],
    }),
  });
  const braceletBadData = await braceletBadSizeRes.json();
  assert(
    braceletBadSizeRes.status === 400 && braceletBadData.message.includes("Bracelet Size"),
    "Req 6: Backend requires valid Bracelet Size (6, 6.5, 7, 7.5, or 8 inches)"
  );

  // -----------------------------------------------------------------
  // 4. Successful Order Creation & Order Confirmation Data
  // -----------------------------------------------------------------
  console.log("\n--- TEST GROUP 4: Successful Order Placement & Data Integrity ---");
  // Place a valid order with Ring (Size 14), Earrings (no size), and Bangle (Size 2-4)
  const validOrderRes = await fetch(`${API_BASE}/api/orders`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      customerName: "Priya Sharma",
      mobile: "+91 9876543210", // test +91 normalization
      address: "Flat 402, Prestige Tower, Indiranagar",
      city: "Bengaluru",
      state: "Karnataka",
      pincode: "560038",
      paymentMethod: "cod",
      items: [
        {
          productId: String(goldRings[0]._id),
          quantity: 1,
          weight: 4,
          purity: "22K",
          size: "14",
        },
        {
          productId: String(goldEarrings[0]._id),
          quantity: 1,
          weight: 3,
          purity: "22K",
          // Req 3: no size for earrings!
        },
        {
          productId: String(goldBangles[0]._id),
          quantity: 1,
          weight: 15,
          purity: "22K",
          size: "2-4",
        },
      ],
    }),
  });

  const orderResult = await validOrderRes.json();
  assert(orderResult.success === true, "Req 10/18: Valid multi-category order placed successfully");

  const createdOrder = orderResult.order;
  assert(createdOrder.shipping === 0, "Req 12: Shipping is ₹0 (Free)");
  assert(createdOrder.state === "Karnataka", "Req 12: State is stored as 'Karnataka'");
  assert(createdOrder.mobile === "9876543210", "Req 14: Mobile number normalized without +91 prefix");
  assert(createdOrder.paymentStatus === "Pending (Cash on Delivery)", "Req 15: Payment status is 'Pending (Cash on Delivery)'");

  // Check items saved in MongoDB
  const savedRing = createdOrder.items.find((it) => it.productId === String(goldRings[0]._id));
  const savedEarring = createdOrder.items.find((it) => it.productId === String(goldEarrings[0]._id));
  const savedBangle = createdOrder.items.find((it) => it.productId === String(goldBangles[0]._id));

  assert(savedRing?.size === "Size 14", "Req 4: Saved ring size is 'Size 14'");
  assert(savedEarring?.size === "", "Req 3: Saved earring has empty size (no ring size)");
  assert(savedBangle?.size === "2-4", "Req 5: Saved bangle size is '2-4'");

  // -----------------------------------------------------------------
  // 5. View My Order Endpoint Data
  // -----------------------------------------------------------------
  console.log("\n--- TEST GROUP 5: View My Orders Endpoint ---");
  const myOrdersRes = await fetch(`${API_BASE}/api/orders/my-orders`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const myOrdersData = await myOrdersRes.json();
  assert(myOrdersData.success === true && Array.isArray(myOrdersData.orders), "Req 17: /api/orders/my-orders returns orders array");
  const latestOrder = myOrdersData.orders.find((o) => o.orderNumber === createdOrder.orderNumber);
  assert(latestOrder !== undefined, "Req 17: Latest placed order appears in customer's order history");
  assert(Boolean(latestOrder?.estimatedDeliveryDate), "Req 17: Estimated delivery date is accurately present");
  assert(Number(latestOrder?.taxes) > 0, "Req 17: Taxes (GST) breakdown is accurately saved and returned");
  assert(Number(latestOrder?.makingCharges) > 0, "Req 17: Making charges breakdown is accurately saved and returned");

  console.log("\n==================================================");
  console.log(`TOTAL TESTS: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}`);
  console.log("==================================================");

  await mongoose.disconnect();
  process.exit(failed > 0 ? 1 : 0);
}

runTests().catch((err) => {
  console.error("Test execution failed:", err);
  process.exit(1);
});
