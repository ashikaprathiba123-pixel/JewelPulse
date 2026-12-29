const mongoose = require("./node_modules/mongoose");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcrypt");

const User = require("./models/User");
const Order = require("./models/Order");
const Delivery = require("./models/Delivery");
const Review = require("./models/Review");
const ContactEnquiry = require("./models/ContactEnquiry");
const ExchangeRequest = require("./models/ExchangeRequest");
const Jewellery = require("./models/Jewellery");

const MONGO_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/JewelPulse";
const JWT_SECRET = process.env.JWT_SECRET || "jewelpulse_local_secret_2026_Use_A_Long_Random_Value";

async function runVerification() {
  console.log("=================================================================");
  console.log("JEWELPULSE CUSTOMER PROFILE EDIT & SYNC VERIFICATION SUITE");
  console.log("=================================================================\n");

  let passed = 0;
  let failed = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`✓ PASS: ${message}`);
      passed++;
    } else {
      console.error(`✗ FAIL: ${message}`);
      failed++;
    }
  }

  await mongoose.connect(MONGO_URI);
  console.log("Connected to MongoDB database successfully.");

  // 1. Setup Admin Token
  const adminUser = await User.findOne({ role: "admin" });
  if (!adminUser) {
    console.error("No admin user found!");
    process.exit(1);
  }
  const adminToken = jwt.sign(
    { id: String(adminUser._id), email: adminUser.email, role: "admin" },
    JWT_SECRET,
    { expiresIn: "2h" }
  );

  // 2. Setup Primary Test Customer and Secondary Customer (for collision testing)
  const TEST_PASSWORD = "Password@123";
  const hashedPassword = await bcrypt.hash(TEST_PASSWORD, 10);

  const testCustEmail = `test.sync.${Date.now()}@gmail.com`;
  const otherCustEmail = `other.cust.${Date.now()}@gmail.com`;
  const testCustMobile = `98${Math.floor(10000000 + Math.random() * 90000000)}`;
  const otherCustMobile = `97${Math.floor(10000000 + Math.random() * 90000000)}`;

  const customer1 = await User.create({
    name: "Original Test Customer",
    email: testCustEmail,
    mobile: testCustMobile,
    password: hashedPassword,
    role: "customer",
    isEmailVerified: true,
  });

  const customer2 = await User.create({
    name: "Second Other Customer",
    email: otherCustEmail,
    mobile: otherCustMobile,
    password: hashedPassword,
    role: "customer",
    isEmailVerified: true,
  });

  console.log(`Created primary test customer ID: ${customer1._id} (${customer1.email})`);
  console.log(`Created secondary test customer ID: ${customer2._id} (${customer2.email})\n`);

  // 3. Attach Order, Delivery, Review, Enquiry, and Exchange to Customer 1
  const sampleJewel = await Jewellery.findOne() || { _id: new mongoose.Types.ObjectId() };

  const testOrder = await Order.create({
    customerId: customer1._id,
    orderNumber: `ORD-SYNC-${Date.now()}`,
    customerName: customer1.name,
    customerEmail: customer1.email,
    mobile: customer1.mobile,
    address: "123 MG Road, Brigade Towers",
    city: "Bangalore",
    state: "Karnataka",
    pincode: "560001",
    total: 45000,
    orderStatus: "Processing",
    paymentMethod: "cod",
    items: [{
      productId: sampleJewel._id,
      name: "Heritage Diamond Pendant",
      price: 45000,
      quantity: 1,
      weight: 8,
    }],
  });

  const testDelivery = await Delivery.create({
    deliveryId: `DEL-SYNC-${Date.now()}`,
    orderId: testOrder._id,
    orderNumber: testOrder.orderNumber,
    recipientName: customer1.name,
    customerEmail: customer1.email,
    mobile: customer1.mobile,
    address: testOrder.address,
    city: testOrder.city,
    state: testOrder.state,
    pincode: testOrder.pincode,
    estimatedDeliveryDate: new Date(Date.now() + 5 * 86400000),
    deliveryStatus: "Processing",
  });

  const testReview = await Review.create({
    productId: sampleJewel._id,
    customerId: customer1._id,
    orderId: testOrder._id,
    orderNumber: testOrder.orderNumber,
    customerName: customer1.name,
    customerEmail: customer1.email,
    rating: 5,
    title: "Exceptional Craftsmanship",
    comment: "The piece is breathtaking and flawless.",
  });

  const testEnquiry = await ContactEnquiry.create({
    enquiryId: `ENQ-SYNC-${Date.now()}`,
    customerId: customer1._id,
    name: customer1.name,
    email: customer1.email,
    subject: "Bespoke Ring Sizing",
    message: "Would like to inquire about 18K customized sizing.",
    status: "New",
  });

  const testExchange = await ExchangeRequest.create({
    requestNumber: `EXC-SYNC-${Date.now()}`,
    customerId: customer1._id,
    customerName: customer1.name,
    email: customer1.email,
    mobile: customer1.mobile,
    metal: "Gold",
    category: "Bangles",
    purity: "22K",
    grossWeight: 25,
    estimatedNetMetalWeight: 24,
    ratePerGram: 6000,
    estimatedGrossMetalValue: 144000,
    status: "Pending Inspection",
  });

  console.log("Attached test Order, Delivery, Review, Enquiry, and Exchange to Customer 1.\n");

  // -----------------------------------------------------------------
  // TEST 1: Change Customer Name, Email, and Phone via Backend API
  // -----------------------------------------------------------------
  console.log("--- 1. Testing Admin Edit Customer API (PUT /api/admin/customers/:id) ---");

  const updatedName = "Vikramaditya Roy";
  const updatedEmail = `vikram.roy.${Date.now()}@gmail.com`;
  const updatedMobile = `99${Math.floor(10000000 + Math.random() * 90000000)}`;

  const editRes = await fetch(`http://localhost:5000/api/admin/customers/${customer1._id}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({
      name: updatedName,
      email: updatedEmail,
      mobile: updatedMobile,
    }),
  });

  const editData = await editRes.json();
  assert(editRes.status === 200, `Admin customer update returned HTTP 200 (Success)`);
  assert(editData.success === true, `API response has success: true`);
  assert(editData.customer.name === updatedName, `API returned updated name: "${updatedName}"`);
  assert(editData.customer.email === updatedEmail, `API returned updated email: "${updatedEmail}"`);
  assert(editData.customer.mobile === updatedMobile, `API returned updated mobile: "${updatedMobile}"`);

  // -----------------------------------------------------------------
  // TEST 2: Verify in MongoDB User Document
  // -----------------------------------------------------------------
  console.log("\n--- 2. Verifying Customer in MongoDB User Document ---");
  const dbCust = await User.findById(customer1._id);
  assert(dbCust !== null, `Customer document found in MongoDB`);
  assert(dbCust.name === updatedName, `MongoDB user.name updated to "${updatedName}"`);
  assert(dbCust.email === updatedEmail, `MongoDB user.email updated to "${updatedEmail}"`);
  assert(dbCust.mobile === updatedMobile, `MongoDB user.mobile updated to "${updatedMobile}"`);
  assert(String(dbCust._id) === String(customer1._id), `Customer MongoDB ID preserved (${dbCust._id})`);

  // -----------------------------------------------------------------
  // TEST 3: Verify in Admin Customer Directory & Detail APIs
  // -----------------------------------------------------------------
  console.log("\n--- 3. Verifying Admin Customer Directory & Customer Detail Views ---");
  const listRes = await fetch(`http://localhost:5000/api/admin/customers?search=${encodeURIComponent(updatedName)}`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  const listData = await listRes.json();
  assert(listRes.status === 200, `Admin Customer Directory returned HTTP 200`);
  const foundInList = (listData.customers || []).find(c => String(c._id) === String(customer1._id));
  assert(Boolean(foundInList), `Updated customer found in Admin Customer Directory search`);
  assert(foundInList?.name === updatedName, `Customer Directory shows updated name: "${foundInList?.name}"`);
  assert(foundInList?.email === updatedEmail, `Customer Directory shows updated email: "${foundInList?.email}"`);
  assert(foundInList?.mobile === updatedMobile, `Customer Directory shows updated mobile: "${foundInList?.mobile}"`);

  const detailRes = await fetch(`http://localhost:5000/api/admin/customers/${customer1._id}`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  const detailData = await detailRes.json();
  assert(detailRes.status === 200, `Admin Customer Detail returned HTTP 200`);
  assert(detailData.customer?.name === updatedName, `Customer Profile Detail shows updated name`);
  assert(detailData.customer?.email === updatedEmail, `Customer Profile Detail shows updated email`);
  assert(detailData.customer?.mobile === updatedMobile, `Customer Profile Detail shows updated mobile`);

  // -----------------------------------------------------------------
  // TEST 4: Verify Cascading Synchronization in Related Records
  // -----------------------------------------------------------------
  console.log("\n--- 4. Verifying Cross-Collection Synchronization ---");

  // Orders
  const dbOrder = await Order.findById(testOrder._id);
  assert(dbOrder.customerName === updatedName, `Order customerName synchronized to "${dbOrder.customerName}"`);
  assert(dbOrder.customerEmail === updatedEmail, `Order customerEmail synchronized to "${dbOrder.customerEmail}"`);
  assert(dbOrder.mobile === updatedMobile, `Order mobile synchronized to "${dbOrder.mobile}"`);

  // Deliveries
  const dbDelivery = await Delivery.findById(testDelivery._id);
  assert(dbDelivery.recipientName === updatedName, `Delivery recipientName synchronized to "${dbDelivery.recipientName}"`);
  assert(dbDelivery.customerEmail === updatedEmail, `Delivery customerEmail synchronized to "${dbDelivery.customerEmail}"`);
  assert(dbDelivery.mobile === updatedMobile, `Delivery mobile synchronized to "${dbDelivery.mobile}"`);

  // Reviews
  const dbReview = await Review.findById(testReview._id);
  assert(dbReview.customerName === updatedName, `Review customerName synchronized to "${dbReview.customerName}"`);
  assert(dbReview.customerEmail === updatedEmail, `Review customerEmail synchronized to "${dbReview.customerEmail}"`);

  // Enquiries
  const dbEnquiry = await ContactEnquiry.findById(testEnquiry._id);
  assert(dbEnquiry.name === updatedName, `Contact Enquiry name synchronized to "${dbEnquiry.name}"`);
  assert(dbEnquiry.email === updatedEmail, `Contact Enquiry email synchronized to "${dbEnquiry.email}"`);

  // Exchanges
  const dbExchange = await ExchangeRequest.findById(testExchange._id);
  assert(dbExchange.customerName === updatedName, `Exchange Request customerName synchronized to "${dbExchange.customerName}"`);
  assert(dbExchange.email === updatedEmail, `Exchange Request email synchronized to "${dbExchange.email}"`);
  assert(dbExchange.mobile === updatedMobile, `Exchange Request mobile synchronized to "${dbExchange.mobile}"`);

  // -----------------------------------------------------------------
  // TEST 5: Verify Customer Module Profile Retrieval (GET /api/auth/profile)
  // -----------------------------------------------------------------
  console.log("\n--- 5. Verifying Customer Module Profile API ---");
  const customerToken = jwt.sign(
    { id: String(customer1._id), email: updatedEmail, role: "customer" },
    JWT_SECRET,
    { expiresIn: "2h" }
  );

  const custProfileRes = await fetch("http://localhost:5000/api/auth/profile", {
    headers: { Authorization: `Bearer ${customerToken}` },
  });
  const custProfileData = await custProfileRes.json();
  assert(custProfileRes.status === 200, `Customer /api/auth/profile returned HTTP 200`);
  assert(custProfileData.user?.name === updatedName, `Customer profile returns updated name: "${custProfileData.user?.name}"`);
  assert(custProfileData.user?.email === updatedEmail, `Customer profile returns updated email: "${custProfileData.user?.email}"`);
  assert(custProfileData.user?.mobile === updatedMobile, `Customer profile returns updated mobile: "${custProfileData.user?.mobile}"`);

  // -----------------------------------------------------------------
  // TEST 6: Verify Customer Login with Updated Credentials
  // -----------------------------------------------------------------
  console.log("\n--- 6. Verifying Customer Sign-in with New Email ---");
  const loginRes = await fetch("http://localhost:5000/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: updatedEmail,
      password: TEST_PASSWORD,
    }),
  });
  const loginData = await loginRes.json();
  assert(loginRes.status === 200, `Customer logs in successfully with new email address`);
  assert(loginData.user?.email === updatedEmail, `Login response contains new email address`);
  assert(loginData.user?.name === updatedName, `Login response contains updated customer name`);

  // -----------------------------------------------------------------
  // TEST 7: Duplicate Email & Mobile Validation
  // -----------------------------------------------------------------
  console.log("\n--- 7. Verifying Duplicate Email & Mobile Validation ---");

  // Attempt to assign Customer 2's email to Customer 1
  const dupEmailRes = await fetch(`http://localhost:5000/api/admin/customers/${customer1._id}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({ email: otherCustEmail }),
  });
  const dupEmailData = await dupEmailRes.json();
  assert(dupEmailRes.status === 400 || dupEmailRes.status === 409, `Duplicate email rejected with HTTP 400/409`);
  assert(dupEmailData.success === false, `Duplicate email response has success: false`);
  console.log(`Duplicate email rejection message: "${dupEmailData.message}"`);

  // Attempt to assign Customer 2's mobile to Customer 1
  const dupMobileRes = await fetch(`http://localhost:5000/api/admin/customers/${customer1._id}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({ mobile: otherCustMobile }),
  });
  const dupMobileData = await dupMobileRes.json();
  assert(dupMobileRes.status === 400 || dupMobileRes.status === 409, `Duplicate phone rejected with HTTP 400/409`);
  assert(dupMobileData.success === false, `Duplicate phone response has success: false`);
  console.log(`Duplicate mobile rejection message: "${dupMobileData.message}"`);

  // -----------------------------------------------------------------
  // TEST 8: Invalid Email & Mobile Validation
  // -----------------------------------------------------------------
  console.log("\n--- 8. Verifying Invalid Email & Mobile Format Rejection ---");

  const invEmailRes = await fetch(`http://localhost:5000/api/admin/customers/${customer1._id}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({ email: "invalid-email-address" }),
  });
  assert(invEmailRes.status === 400, `Invalid email format rejected with HTTP 400`);

  const invMobileRes = await fetch(`http://localhost:5000/api/admin/customers/${customer1._id}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({ mobile: "12345" }),
  });
  assert(invMobileRes.status === 400, `Invalid mobile format (short) rejected with HTTP 400`);

  // -----------------------------------------------------------------
  // TEST 9: Verify Customer 2 (Other Customer) is NOT Affected
  // -----------------------------------------------------------------
  console.log("\n--- 9. Verifying Non-Target Customer Protection ---");
  const dbCust2 = await User.findById(customer2._id);
  assert(dbCust2.name === "Second Other Customer", `Customer 2 name completely untouched`);
  assert(dbCust2.email === otherCustEmail, `Customer 2 email completely untouched`);
  assert(dbCust2.mobile === otherCustMobile, `Customer 2 mobile completely untouched`);

  // -----------------------------------------------------------------
  // CLEANUP TEST DATA SAFELY
  // -----------------------------------------------------------------
  await User.deleteOne({ _id: customer1._id });
  await User.deleteOne({ _id: customer2._id });
  await Order.deleteOne({ _id: testOrder._id });
  await Delivery.deleteOne({ _id: testDelivery._id });
  await Review.deleteOne({ _id: testReview._id });
  await ContactEnquiry.deleteOne({ _id: testEnquiry._id });
  await ExchangeRequest.deleteOne({ _id: testExchange._id });
  console.log("\nCleaned up temporary test documents safely.");

  await mongoose.disconnect();

  console.log("\n=================================================================");
  console.log(`TEST SUITE RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log("=================================================================");

  process.exit(failed > 0 ? 1 : 0);
}

runVerification().catch(err => {
  console.error("Test execution exception:", err);
  process.exit(1);
});
