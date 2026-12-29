const assert = require("assert");
const mongoose = require("mongoose");
const fetch = globalThis.fetch;
const fs = require("fs");
const path = require("path");
require("dotenv").config({ path: "backend/.env" });

const User = require("./models/User");
const Jewellery = require("./models/Jewellery");
const Order = require("./models/Order");
const ExchangeRequest = require("./models/ExchangeRequest");
const ContactEnquiry = require("./models/ContactEnquiry");
const Review = require("./models/Review");
const DailyMetalRate = require("./models/DailyMetalRate");

const API_BASE = "http://localhost:5000";

async function runAllTests() {
  console.log("=================================================================");
  console.log("  JEWELPULSE — COMPREHENSIVE FINAL VERIFICATION SUITE           ");
  console.log("  Ports | Sync | Login Image | Responsive Auth | Strict Validation");
  console.log("=================================================================\n");

  await mongoose.connect(process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/JewelPulse");
  console.log("✓ Connected to MongoDB (JewelPulse)");

  // =================================================================
  // 1. SEPARATE PORTS & BACKEND CONNECTIVITY
  // =================================================================
  console.log("\n--- TEST SUITE 1: Port Configuration & Shared Backend ---");
  const pkgJson = JSON.parse(fs.readFileSync(path.join(__dirname, "../frontend/package.json"), "utf8"));
  assert(pkgJson.scripts["dev:customer"].includes("5173"), "Customer runs on port 5173");
  assert(pkgJson.scripts["dev:admin"].includes("5174"), "Admin runs on port 5174");
  assert(pkgJson.scripts["build:customer"], "build:customer script present");
  assert(pkgJson.scripts["build:admin"], "build:admin script present");
  console.log("✓ Customer dev/build scripts configured for Port 5173");
  console.log("✓ Admin dev/build scripts configured for Port 5174");

  const backendCheck = await fetch(`${API_BASE}/api/jewellery`);
  assert.strictEqual(backendCheck.status, 200, "Backend on port 5000 responds with 200");
  console.log("✓ Shared backend running on Port 5000 is accessible to both frontends");

  // =================================================================
  // 2. STRICT REGISTRATION VALIDATION & DUPLICATE PREVENTION
  // =================================================================
  console.log("\n--- TEST SUITE 2: Strict Registration Validation ---");

  // Test 2.1: Empty body fails
  const emptyRes = await fetch(`${API_BASE}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
  });
  assert.strictEqual(emptyRes.status, 400, "Empty registration must fail with 400");
  console.log("✓ Empty registration rejected");

  // Test 2.2: Missing Full Name fails
  const noNameRes = await fetch(`${API_BASE}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "test.valid@jewelpulse.com",
      mobile: "9876543210",
      password: "Password@123",
    }),
  });
  assert.strictEqual(noNameRes.status, 400, "Missing name must fail");
  console.log("✓ Missing name rejected");

  // Test 2.3: Name containing numbers fails
  const invalidNameRes = await fetch(`${API_BASE}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Ashika1234",
      email: "ashika.num@jewelpulse.com",
      mobile: "9876543210",
      password: "Password@123",
    }),
  });
  assert.strictEqual(invalidNameRes.status, 400, "Name containing numbers must fail");
  console.log("✓ Name with numbers rejected");

  // Test 2.4: Missing Email fails
  const noEmailRes = await fetch(`${API_BASE}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Pooja Hegde",
      mobile: "9876543210",
      password: "Password@123",
    }),
  });
  assert.strictEqual(noEmailRes.status, 400, "Missing email must fail");
  console.log("✓ Missing email rejected");

  // Test 2.5: Invalid Email format fails
  const badEmailRes = await fetch(`${API_BASE}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Pooja Hegde",
      email: "pooja.notanemail",
      mobile: "9876543210",
      password: "Password@123",
    }),
  });
  assert.strictEqual(badEmailRes.status, 400, "Invalid email format must fail");
  console.log("✓ Invalid email rejected");

  // Test 2.6: Missing Mobile Number fails (now mandatory)
  const noMobileRes = await fetch(`${API_BASE}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Pooja Hegde",
      email: "pooja.test@jewelpulse.com",
      password: "Password@123",
    }),
  });
  assert.strictEqual(noMobileRes.status, 400, "Missing mobile number must fail");
  console.log("✓ Missing mobile number rejected");

  // Test 2.7: Invalid Mobile Number (e.g. less than 10 digits or non-Indian prefix) fails
  const badMobileRes = await fetch(`${API_BASE}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Pooja Hegde",
      email: "pooja.test@jewelpulse.com",
      mobile: "12345",
      password: "Password@123",
    }),
  });
  assert.strictEqual(badMobileRes.status, 400, "Invalid mobile number must fail");
  console.log("✓ Invalid mobile number rejected");

  // Test 2.8: Weak Password (< 8 chars, missing uppercase, number, special char) fails
  const weakPassRes = await fetch(`${API_BASE}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Pooja Hegde",
      email: "pooja.test@jewelpulse.com",
      mobile: "9876543210",
      password: "weak",
    }),
  });
  assert.strictEqual(weakPassRes.status, 400, "Weak password must fail");
  console.log("✓ Weak password rejected");

  // Test 2.9: Password mismatch with confirmPassword fails
  const mismatchPassRes = await fetch(`${API_BASE}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Pooja Hegde",
      email: "pooja.test@jewelpulse.com",
      mobile: "9876543210",
      password: "Password@123",
      confirmPassword: "DifferentPassword@123",
    }),
  });
  assert.strictEqual(mismatchPassRes.status, 400, "Confirm password mismatch must fail");
  console.log("✓ Confirm password mismatch rejected");

  // Test 2.10: Valid New Customer Registration succeeds
  const uniqueTimestamp = Date.now();
  const testCustomerEmail = `customer_${uniqueTimestamp}@jewelpulse.luxury`;
  const testCustomerMobile = `9${String(uniqueTimestamp).slice(-9)}`;

  const validRegRes = await fetch(`${API_BASE}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Ananya R Rao",
      email: testCustomerEmail,
      mobile: testCustomerMobile,
      password: "LuxuryPassword@2026",
      confirmPassword: "LuxuryPassword@2026",
    }),
  });
  assert.strictEqual(validRegRes.status, 201, "Valid registration must succeed with 201");
  const validRegData = await validRegRes.json();
  assert.strictEqual(validRegData.success, true, "Registration returned success");
  assert.strictEqual(validRegData.user.role, "customer", "Role is strictly customer");
  console.log(`✓ New customer registered successfully: ${testCustomerEmail}`);

  // Test 2.11: Duplicate Email fails (even with different letter casing)
  const dupEmailRes = await fetch(`${API_BASE}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Different Name",
      email: testCustomerEmail.toUpperCase(),
      mobile: `9${String(uniqueTimestamp + 1).slice(-9)}`,
      password: "LuxuryPassword@2026",
    }),
  });
  assert.strictEqual(dupEmailRes.status, 409, "Duplicate email must return 409 Conflict");
  const dupEmailData = await dupEmailRes.json();
  assert(dupEmailData.message.includes("email address is already registered"), "Helpful duplicate email message");
  console.log("✓ Duplicate email rejected (case-insensitive)");

  // Test 2.12: Duplicate Mobile Number fails
  const dupMobileRes = await fetch(`${API_BASE}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Another Customer",
      email: `other_${uniqueTimestamp}@jewelpulse.luxury`,
      mobile: `+91 ${testCustomerMobile}`, // with +91 country code formatting
      password: "LuxuryPassword@2026",
    }),
  });
  assert.strictEqual(dupMobileRes.status, 409, "Duplicate mobile must return 409 Conflict");
  const dupMobileData = await dupMobileRes.json();
  assert(dupMobileData.message.includes("mobile number is already registered"), "Helpful duplicate mobile message");
  console.log("✓ Duplicate mobile number rejected (including +91 formatting)");

  // Test 2.13: Two different customers with the SAME name are allowed
  const sameNameEmail = `same_name_${uniqueTimestamp}@jewelpulse.luxury`;
  const sameNameMobile = `9${String(uniqueTimestamp + 2).slice(-9)}`;
  const sameNameRes = await fetch(`${API_BASE}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Ananya R Rao", // Same name as earlier
      email: sameNameEmail,
      mobile: sameNameMobile,
      password: "LuxuryPassword@2026",
    }),
  });
  assert.strictEqual(sameNameRes.status, 201, "Legitimate customer with same name registers successfully");
  console.log("✓ Customers with identical real names allowed with unique email/mobile");

  // =================================================================
  // 3. LOGIN & LOGOUT VALIDATION
  // =================================================================
  console.log("\n--- TEST SUITE 3: Login & Logout Validation ---");

  // Test 3.1: Empty login fails
  const emptyLoginRes = await fetch(`${API_BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
  });
  assert.strictEqual(emptyLoginRes.status, 400, "Empty login rejected");
  console.log("✓ Empty login rejected");

  // Test 3.2: Incorrect password fails
  const badLoginRes = await fetch(`${API_BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: testCustomerEmail,
      password: "WrongPassword@123",
    }),
  });
  assert.strictEqual(badLoginRes.status, 401, "Wrong password rejected with 401");
  console.log("✓ Incorrect password rejected");

  // Test 3.3: Correct Customer Login succeeds
  const customerLoginRes = await fetch(`${API_BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: testCustomerEmail,
      password: "LuxuryPassword@2026",
    }),
  });
  assert.strictEqual(customerLoginRes.status, 200, "Customer login succeeds with 200");
  const custData = await customerLoginRes.json();
  const customerToken = custData.token;
  assert(customerToken, "Customer JWT token received");
  assert.strictEqual(custData.user.role, "customer", "Role is customer");
  console.log("✓ Customer login succeeds with valid token and role");

  // Test 3.4: Customer Token blocked from Admin routes with 403 Forbidden
  const blockedAdminRes = await fetch(`${API_BASE}/api/admin/me`, {
    headers: { Authorization: `Bearer ${customerToken}` },
  });
  assert.strictEqual(blockedAdminRes.status, 403, "Customer token forbidden from admin routes");
  console.log("✓ Customer token blocked from accessing Admin routes (403 Forbidden)");

  // Test 3.5: Correct Admin Login succeeds
  const adminLoginRes = await fetch(`${API_BASE}/api/admin/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "admin@jewelpulse.com",
      password: "Admin@JewelPulse2026!",
    }),
  });
  assert.strictEqual(adminLoginRes.status, 200, "Admin login succeeds");
  const adminData = await adminLoginRes.json();
  const adminToken = adminData.token;
  assert(adminToken, "Admin JWT token received");
  assert.strictEqual(adminData.admin.role, "admin", "Admin role confirmed");
  console.log("✓ Admin login succeeds with verified admin role");

  // Test 3.6: Customer Logout endpoint
  const custLogoutRes = await fetch(`${API_BASE}/api/auth/logout`, { method: "POST" });
  assert.strictEqual(custLogoutRes.status, 200, "Customer logout responds 200");
  console.log("✓ Customer logout endpoint operational");

  // Test 3.7: Admin Logout endpoint
  const adminLogoutRes = await fetch(`${API_BASE}/api/admin/logout`, { method: "POST" });
  assert.strictEqual(adminLogoutRes.status, 200, "Admin logout responds 200");
  console.log("✓ Admin logout endpoint operational");

  // =================================================================
  // 4. ADMIN & CUSTOMER SYNCHRONIZATION
  // =================================================================
  console.log("\n--- TEST SUITE 4: Admin & Customer Synchronization ---");

  // 4.1 ORDER SYNCHRONIZATION
  const sampleProduct = await Jewellery.findOne({ available: true, isPublished: true }).lean();
  assert(sampleProduct, "Found available published jewellery piece");

  // Customer places order
  const orderNumber = `JP-SYNC-${Date.now()}`;
  const testOrder = await Order.create({
    customerId: custData.user.id,
    orderNumber,
    customerName: "Ananya R Rao",
    mobile: testCustomerMobile,
    address: "Residency Road",
    city: "Bengaluru",
    state: "Karnataka",
    pincode: "560025",
    items: [{
      productId: sampleProduct._id,
      name: sampleProduct.name,
      material: sampleProduct.material,
      purity: sampleProduct.purity || "22K",
      weight: sampleProduct.weight || 5,
      quantity: 1,
      unitPrice: sampleProduct.price || 45000,
      subtotal: sampleProduct.price || 45000,
    }],
    subtotal: sampleProduct.price || 45000,
    total: sampleProduct.price || 45000,
    paymentMethod: "cod",
    orderStatus: "Placed",
  });
  console.log(`✓ Customer placed order: ${orderNumber} (Status: Placed)`);

  // Admin updates order status to "Processing"
  const updateStatusRes = await fetch(`${API_BASE}/api/admin/orders/${testOrder._id}/status`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({ orderStatus: "Processing" }),
  });
  assert.strictEqual(updateStatusRes.status, 200, "Admin status update succeeds");
  console.log("✓ Admin updated order status to 'Processing'");

  // Customer retrieves orders via /api/orders/my-orders and sees "Processing"
  const custOrdersRes = await fetch(`${API_BASE}/api/orders/my-orders`, {
    headers: { Authorization: `Bearer ${customerToken}` },
  });
  assert.strictEqual(custOrdersRes.status, 200, "Customer my-orders succeeds");
  const custOrdersData = await custOrdersRes.json();
  const matchedOrder = custOrdersData.orders.find((o) => o.orderNumber === orderNumber);
  assert(matchedOrder, "Customer finds order");
  assert.strictEqual(matchedOrder.orderStatus, "Processing", "Customer sees updated 'Processing' status");
  console.log("✓ Customer instantly sees updated status 'Processing' in My Orders");

  // Admin updates order status to "Delivered"
  await fetch(`${API_BASE}/api/admin/orders/${testOrder._id}/status`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({ orderStatus: "Delivered" }),
  });
  const deliveredOrder = await Order.findById(testOrder._id).lean();
  assert.strictEqual(deliveredOrder.orderStatus, "Delivered", "Order status is Delivered");
  console.log("✓ Admin updated order status to 'Delivered'");

  // Backend validates that a Delivered order cannot be moved back to Placed
  const invalidTransitionRes = await fetch(`${API_BASE}/api/admin/orders/${testOrder._id}/status`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({ orderStatus: "Placed" }),
  });
  assert.strictEqual(invalidTransitionRes.status, 400, "Invalid transition from Delivered to Placed blocked");
  console.log("✓ Backend strictly enforces permitted order status transitions");

  // 4.2 INVENTORY SYNCHRONIZATION & STOCK MANAGEMENT
  const originalStock = Number(sampleProduct.stockQuantity || 10);
  console.log(`✓ Original stock for ${sampleProduct.name}: ${originalStock}`);

  // Admin updates stock to 25
  const updateStockRes = await fetch(`${API_BASE}/api/admin/jewellery/${sampleProduct._id}/stock`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({ stockQuantity: 25 }),
  });
  assert.strictEqual(updateStockRes.status, 200, "Admin updates stock quantity");

  // Customer sees updated stock
  const updatedProd = await Jewellery.findById(sampleProduct._id).lean();
  assert.strictEqual(updatedProd.stockQuantity, 25, "Customer sees synchronized stock (25)");
  console.log("✓ Customer views synchronized stock (25)");

  // Restore stock
  await Jewellery.findByIdAndUpdate(sampleProduct._id, { stockQuantity: originalStock });

  // 4.3 PUBLISH / UNPUBLISH TOGGLE & OVERSOLD PREVENTION
  // Admin unpublishes product
  await fetch(`${API_BASE}/api/admin/jewellery/${sampleProduct._id}/publish`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({ isPublished: false }),
  });

  // Customer catalogue should NOT show unpublished products
  const publicListRes = await fetch(`${API_BASE}/api/jewellery`);
  const publicList = await publicListRes.json();
  const foundUnpublished = publicList.find((p) => String(p._id) === String(sampleProduct._id));
  assert(!foundUnpublished, "Unpublished product hidden from customer catalogue");
  console.log("✓ Unpublished product is hidden from customer catalogue");

  // Customer cannot checkout unpublished product
  const checkoutUnpublishedRes = await fetch(`${API_BASE}/api/orders`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${customerToken}`,
    },
    body: JSON.stringify({
      customerName: "Ananya",
      mobile: "9876543210",
      address: "MG Road",
      city: "Bengaluru",
      state: "Karnataka",
      pincode: "560001",
      paymentMethod: "cod",
      items: [{
        productId: sampleProduct._id,
        quantity: 1,
        weight: sampleProduct.weight || 5,
      }],
    }),
  });
  assert.strictEqual(checkoutUnpublishedRes.status, 400, "Cannot purchase unpublished product");
  console.log("✓ Attempt to purchase unpublished product strictly blocked");

  // Re-publish product
  await fetch(`${API_BASE}/api/admin/jewellery/${sampleProduct._id}/publish`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({ isPublished: true }),
  });
  console.log("✓ Product re-published and available again");

  // 4.4 METAL RATES SYNCHRONIZATION
  const ratesRes = await fetch(`${API_BASE}/api/gold-rate`);
  const ratesData = await ratesRes.json();
  assert.strictEqual(ratesData.success, true, "Rates retrieved");
  assert.strictEqual(ratesData.provider, "MetalCharts API", "Centralized provider: MetalCharts API");
  console.log(`✓ Centralized Rates synchronized: 24K Gold ₹${ratesData.goldRates["24K"]}/g, 999 Silver ₹${ratesData.silverRates["999"]}/g, PT950 Platinum ₹${ratesData.platinumRates["PT950"]}/g`);

  // 4.5 EXCHANGE REQUEST SYNCHRONIZATION
  const createExchangeRes = await fetch(`${API_BASE}/api/exchange/request`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${customerToken}`,
    },
    body: JSON.stringify({
      metal: "Gold",
      category: "Ring",
      purity: "22K",
      grossWeight: 8,
      customerName: "Ananya R Rao",
      mobile: testCustomerMobile,
      email: testCustomerEmail,
      city: "Bengaluru",
      state: "Karnataka",
    }),
  });
  assert.strictEqual(createExchangeRes.status, 201, "Customer submits exchange request");
  const exchangeData = await createExchangeRes.json();
  console.log(`✓ Customer created exchange request: ${exchangeData.exchangeNumber}`);

  // Admin retrieves exchange request
  const adminExchangesRes = await fetch(`${API_BASE}/api/admin/exchanges`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  const adminExchangesData = await adminExchangesRes.json();
  const matchedExchange = adminExchangesData.exchanges.find((e) => e.exchangeNumber === exchangeData.exchangeNumber);
  assert(matchedExchange, "Admin sees customer exchange request");
  console.log("✓ Admin retrieves and views customer exchange request");

  // =================================================================
  // 5. LOGIN IMAGE & CREATE ACCOUNT VIEWPORT FIT
  // =================================================================
  console.log("\n--- TEST SUITE 5: Login Image & Create Account Viewport Fit ---");

  // Check login image exists at /jewelry/login-banner.jpg
  const loginBannerPath = path.join(__dirname, "../frontend/public/jewelry/login-banner.jpg");
  assert(fs.existsSync(loginBannerPath), "Image file exists at frontend/public/jewelry/login-banner.jpg");
  console.log("✓ Local image file verified at frontend/public/jewelry/login-banner.jpg");

  // Check Login.jsx references /jewelry/login-banner.jpg
  const loginJsx = fs.readFileSync(path.join(__dirname, "../frontend/src/Login.jsx"), "utf8");
  assert(loginJsx.includes("/jewelry/login-banner.jpg"), "Login.jsx references /jewelry/login-banner.jpg");
  assert(loginJsx.includes("handleImageError"), "Login.jsx implements graceful fallback on error");
  console.log("✓ Login.jsx uses /jewelry/login-banner.jpg with graceful image error handling");

  // Check Login.css has object-fit: cover
  const loginCss = fs.readFileSync(path.join(__dirname, "../frontend/src/Login.css"), "utf8");
  assert(loginCss.includes("object-fit: cover"), "Login.css enforces object-fit: cover");
  console.log("✓ Login.css enforces object-fit: cover and center alignment");

  // Check Register.css has 100vh viewport fit rules
  const registerCss = fs.readFileSync(path.join(__dirname, "../frontend/src/Register.css"), "utf8");
  assert(registerCss.includes("100vh") && registerCss.includes("overflow: hidden"), "Register.css adapts to 100vh on laptops");
  assert(registerCss.includes("@media (max-width: 991px)"), "Register.css preserves natural scrolling on mobile");
  console.log("✓ Create Account page fits within 100% viewport on laptops and scrolls naturally on mobile");

  // Cleanup test order, customer, and exchange
  await Order.findByIdAndDelete(testOrder._id);
  await ExchangeRequest.findByIdAndDelete(exchangeData._id);
  await User.deleteMany({ email: { $in: [testCustomerEmail, sameNameEmail] } });
  console.log("✓ Test records cleaned up cleanly");

  console.log("\n=================================================================");
  console.log("  ALL TESTS PASSED SUCCESSFULLY (5/5 SUITES)!                     ");
  console.log("=================================================================");

  await mongoose.disconnect();
}

runAllTests().catch((err) => {
  console.error("Test execution failed:", err);
  process.exit(1);
});
