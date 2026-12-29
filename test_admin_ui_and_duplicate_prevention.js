const mongoose = require("mongoose");
require("dotenv").config({ path: require("path").join(__dirname, ".env") });

const BASE = "http://localhost:5000/api";
let adminToken = "";
let customerToken = "";
let testCustomerId = "";

const results = [];
function assert(cond, name, details = "") {
  if (cond) {
    console.log(`  ✓ PASS: ${name}`);
    results.push({ name, passed: true });
  } else {
    console.error(`  ✗ FAIL: ${name} - ${details}`);
    results.push({ name, passed: false, details });
  }
}

async function runVerification() {
  console.log("\n========================================================");
  console.log("JEWELPULSE TEST: ADMIN UI STATS & DUPLICATE PREVENTION");
  console.log("========================================================\n");

  await mongoose.connect(process.env.MONGO_URI);

  // 1. Admin Login & Token
  const adminLoginRes = await fetch(`${BASE}/admin/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "admin@jewelpulse.com", password: "Admin@JewelPulse2026!" }),
  });
  const adminLoginData = await adminLoginRes.json();
  assert(adminLoginRes.status === 200 && adminLoginData.token, "Admin login generates valid JWT token");
  adminToken = adminLoginData.token;

  // 2. Dashboard Live Stats Verification (10 Required Statistics)
  console.log("\n--- 1. DASHBOARD LIVE DATABASE STATS ---");
  const statsRes = await fetch(`${BASE}/admin/dashboard-stats`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  const statsData = await statsRes.json();
  assert(statsRes.status === 200 && statsData.success, "GET /api/admin/dashboard-stats succeeds");
  
  const s = statsData.stats;
  assert(typeof s.grossRevenue === "number" && s.grossRevenue >= 0, `1. Gross Revenue present (₹${s.grossRevenue})`);
  assert(typeof s.totalJewellerySold === "number" && s.totalJewellerySold >= 0, `2. Total Jewellery Sold present (${s.totalJewellerySold} pieces)`);
  assert(typeof s.totalOrders === "number" && s.totalOrders > 0, `3. Total Orders present (${s.totalOrders} distinct orders)`);
  assert(typeof s.registeredCustomers === "number" && s.registeredCustomers > 0, `4. Registered Customers present (${s.registeredCustomers} accounts)`);
  assert(typeof s.jewelleryCatalogue === "object" && s.jewelleryCatalogue.total > 0, `5. Jewellery Catalogue present (${s.jewelleryCatalogue.total} designs, ${s.jewelleryCatalogue.published} published)`);
  assert(typeof s.pendingOrders === "number", `6. Pending Orders present (${s.pendingOrders})`);
  assert(typeof s.ordersProcessing === "number", `7. Orders Processing present (${s.ordersProcessing})`);
  assert(typeof s.shippedOrders === "number", `8. Shipped Orders present (${s.shippedOrders})`);
  assert(typeof s.deliveredOrders === "number", `9. Delivered Orders present (${s.deliveredOrders})`);
  assert(typeof s.pendingExchangeRequests === "number", `10. Pending Exchange Requests present (${s.pendingExchangeRequests})`);

  // 3. Customer Duplicate Email Prevention
  console.log("\n--- 2. CUSTOMER REGISTRATION DUPLICATE PREVENTION ---");
  const uniqueEmail = `dup_test_${Date.now()}@jewelpulse.luxury`;
  const reg1 = await fetch(`${BASE}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Duplicate Tester",
      email: uniqueEmail,
      mobile: "9123456780",
      password: "StrongPassword1@",
    }),
  });
  const reg1Data = await reg1.json();
  assert(reg1.status === 201, "First customer registration succeeds (HTTP 201)");

  // Attempt duplicate registration with exact same email (using valid alphabetical name)
  const reg2 = await fetch(`${BASE}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Duplicate Tester Two",
      email: uniqueEmail,
      mobile: "9123456781",
      password: "StrongPassword1@",
    }),
  });
  const reg2Data = await reg2.json();
  assert(reg2.status === 409, "Duplicate customer email registration rejected with HTTP 409 Conflict");

  // Login as this customer
  const loginRes = await fetch(`${BASE}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: uniqueEmail, password: "StrongPassword1@" }),
  });
  const loginData = await loginRes.json();
  customerToken = loginData.token;
  testCustomerId = loginData.user.id;

  // 4. Contact Enquiry Duplicate Prevention & Idempotency
  console.log("\n--- 3. CONTACT ENQUIRIES DUPLICATE PREVENTION ---");
  const contactPayload = {
    name: "Aaditya Rao",
    email: "aaditya.rao@example.com",
    subject: `Enquiry Bridal Set ${Date.now()}`,
    message: "Kindly share the hallmarked diamond certification and custom sizing details.",
  };

  const contact1 = await fetch(`${BASE}/contact`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(contactPayload),
  });
  const contact1Data = await contact1.json();
  assert(contact1.status === 201 && contact1Data.success, "First contact enquiry created (HTTP 201)");

  // Second rapid submission (simulating double click)
  const contact2 = await fetch(`${BASE}/contact`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(contactPayload),
  });
  const contact2Data = await contact2.json();
  assert(
    (contact2.status === 200 || contact2.status === 201) && contact2Data.isDuplicatePrevented === true && String(contact2Data.enquiryId) === String(contact1Data.enquiryId),
    "Rapid duplicate contact enquiry prevented: returns existing enquiryId without creating duplicate record"
  );

  // 5. Exchange Request Duplicate Prevention & Idempotency
  console.log("\n--- 4. EXCHANGE REQUEST DUPLICATE PREVENTION ---");
  const uniqueExchMobile = "9" + Math.floor(100000000 + Math.random() * 900000000);
  const exchangePayload = {
    customerName: "Radhika Kulkarni",
    mobile: uniqueExchMobile,
    email: "radhika.k@example.com",
    metal: "Gold",
    category: "Necklace",
    purity: "22K",
    grossWeight: 45.5,
    hasStonesOrNonMetal: false,
    purpose: "Direct Credit",
  };

  const exch1 = await fetch(`${BASE}/exchange/request`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(exchangePayload),
  });
  const exch1Data = await exch1.json();
  assert(exch1.status === 201 && exch1Data.success, "First exchange request created (HTTP 201)");

  // Immediate double-click exchange request
  const exch2 = await fetch(`${BASE}/exchange/request`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(exchangePayload),
  });
  const exch2Data = await exch2.json();
  assert(
    exch2.status === 200 && exch2Data.isDuplicatePrevented === true && exch2Data.requestNumber === exch1Data.requestNumber,
    "Rapid duplicate exchange request prevented: returns existing requestNumber without creating duplicate MongoDB record"
  );

  // 6. Order Placement Duplicate Prevention
  console.log("\n--- 5. ORDER PLACEMENT DUPLICATE PREVENTION ---");
  const Jewellery = require("./models/Jewellery");
  const ringProduct = await Jewellery.findOne({ category: "Rings" });
  assert(Boolean(ringProduct), "Found ring product for order testing");
  ringProduct.stockQuantity = 50;
  await ringProduct.save();
  const orderPayload = {
    customerName: "Aaditya Rao",
    mobile: "9845112233",
    address: "No 42, Brigade Road",
    city: "Bangalore",
    state: "Karnataka",
    pincode: "560025",
    paymentMethod: "UPI",
    items: [
      {
        _id: ringProduct._id.toString(),
        name: ringProduct.name,
        category: ringProduct.category,
        material: ringProduct.material,
        purity: ringProduct.purity,
        weight: ringProduct.weight,
        size: "Size 14",
        quantity: 1,
      },
    ],
  };

  const order1 = await fetch(`${BASE}/orders`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${customerToken}` },
    body: JSON.stringify(orderPayload),
  });
  const order1Data = await order1.json();
  assert(order1.status === 201 && order1Data.success, "First order placed successfully (HTTP 201)");

  // Immediate double-click order placement
  const order2 = await fetch(`${BASE}/orders`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${customerToken}` },
    body: JSON.stringify(orderPayload),
  });
  const order2Data = await order2.json();
  assert(
    order2.status === 200 && order2Data.isDuplicatePrevented === true && order2Data.order.orderNumber === order1Data.order.orderNumber,
    "Rapid duplicate order submission prevented: returns existing order without placing duplicate purchase"
  );

  // 7. Stock Quantity Management & Validation
  console.log("\n--- 6. STOCK MANAGEMENT & VALIDATION ---");
  // Negative stock should be rejected
  const negStockRes = await fetch(`${BASE}/admin/jewellery/${ringProduct._id}/stock`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ stockQuantity: -5 }),
  });
  assert(negStockRes.status === 400, "Negative stock quantity update rejected by server with HTTP 400 Bad Request");

  // Valid stock update persists to MongoDB
  const updateStockRes = await fetch(`${BASE}/admin/jewellery/${ringProduct._id}/stock`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ stockQuantity: 42 }),
  });
  const updateStockData = await updateStockRes.json();
  assert(updateStockRes.status === 200 && updateStockData.stockQuantity === 42, "Valid stock quantity (42) updated successfully");

  const verifyProductInDb = await Jewellery.findById(ringProduct._id);
  assert(verifyProductInDb.stockQuantity === 42, "Stock quantity 42 verified directly in MongoDB");

  // 8. Add and Edit Jewellery Piece
  console.log("\n--- 7. JEWELLERY PRODUCT ADD & EDIT INVENTORY ---");
  const newJewelRes = await fetch(`${BASE}/admin/jewellery`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({
      name: `Imperial Peacock Emerald Necklace ${Date.now()}`,
      material: "Gold",
      category: "Necklaces",
      purity: "22K",
      weight: 65,
      weightUnit: "per necklace",
      makingPercentage: 14,
      stockQuantity: 8,
      image: "https://gen.pollinations.ai/image/royal-necklace.jpg",
      isPublished: true,
    }),
  });
  const newJewelData = await newJewelRes.json();
  assert(newJewelRes.status === 201 && newJewelData.success && newJewelData.jewellery._id, "Admin successfully created new jewellery product in MongoDB");

  const createdId = newJewelData.jewellery._id;
  const editJewelRes = await fetch(`${BASE}/admin/jewellery/${createdId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({
      name: `Imperial Peacock Emerald Necklace (Updated Special Edition)`,
      stockQuantity: 12,
      makingPercentage: 15,
    }),
  });
  const editJewelData = await editJewelRes.json();
  assert(editJewelRes.status === 200 && editJewelData.success, "Admin successfully edited jewellery product details");

  const checkUpdated = await Jewellery.findById(createdId);
  assert(checkUpdated.name.includes("Special Edition") && checkUpdated.stockQuantity === 12, "Edited jewellery attributes verified in MongoDB");

  console.log("\n========================================================");
  const passedCount = results.filter(r => r.passed).length;
  console.log(`TOTAL VERIFICATIONS: ${results.length} | PASSED: ${passedCount} | FAILED: ${results.length - passedCount}`);
  console.log("========================================================\n");

  await mongoose.disconnect();
}

runVerification().catch(err => {
  console.error("Verification suite failed:", err);
  process.exit(1);
});
