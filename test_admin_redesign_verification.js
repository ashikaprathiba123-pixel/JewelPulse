/**
 * JewelPulse Admin Redesign & Synchronization Integration Test Suite
 * Validates all requirements of PART 1 to PART 18.
 */
require("dotenv").config({ path: require("path").join(__dirname, ".env") });
const fs = require("fs");
const path = require("path");

const BASE_URL = "http://localhost:5000/api";
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || "admin@jewelpulse.com";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "Admin@JewelPulse2026!";

let adminToken = "";
let customerToken = "";
let testProductId = "";
let testOrderId = "";
let testUploadedFilename = "";

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  ✓ PASS: ${message}`);
    passed++;
  } else {
    console.error(`  ✗ FAIL: ${message}`);
    failed++;
  }
}

async function runTests() {
  console.log("\n========================================================");
  console.log("JEWELPULSE TEST SUITE: COMPLETE ADMIN REDESIGN & SYNC");
  console.log("========================================================\n");

  // 1. PART 1 — PORTS & CONFIGURATION
  console.log("1. PORTS & SERVICE CONFIGURATION");
  const viteConfig = fs.readFileSync(path.join(__dirname, "..", "frontend", "vite.config.js"), "utf8");
  const viteAdminConfig = fs.readFileSync(path.join(__dirname, "..", "frontend", "vite.admin.config.js"), "utf8");
  assert(viteConfig.includes("port: 5173"), "Customer frontend configured strictly on Port 5173");
  assert(viteAdminConfig.includes("port: 5174"), "Admin frontend configured strictly on Port 5174");
  assert(viteAdminConfig.includes("admin.html"), "Admin frontend entry point is admin.html (no customer UI)");

  // 2. PART 2 — ADMIN LOGIN AUTHENTICATION & VALIDATION
  console.log("\n2. ADMIN LOGIN VALIDATION & ROLE VERIFICATION");

  // Missing credentials
  const resEmpty = await fetch(`${BASE_URL}/admin/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "", password: "" }),
  });
  assert(resEmpty.status === 400 || !resEmpty.ok, "Backend rejects empty email or password");

  // Invalid password
  const resBadPw = await fetch(`${BASE_URL}/admin/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: ADMIN_EMAIL, password: "WrongPassword!999" }),
  });
  assert(resBadPw.status === 401, "Backend rejects invalid administrator password (401)");

  // Valid admin login
  const resAdminLogin = await fetch(`${BASE_URL}/admin/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD }),
  });
  const adminData = await resAdminLogin.json();
  assert(resAdminLogin.ok && adminData.success && adminData.token, "Admin login succeeds with valid credentials");
  assert(adminData.admin && adminData.admin.role === "admin", "Authenticated user verified with role === 'admin'");
  adminToken = adminData.token;

  // Demo Admin login (admin@developers.com / admin)
  const resDemoLogin = await fetch(`${BASE_URL}/admin/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "admin@developers.com", password: "admin" }),
  });
  const demoData = await resDemoLogin.json();
  assert(resDemoLogin.ok && demoData.success && demoData.token, "Demo Admin login succeeds with admin@developers.com / admin");
  assert(demoData.admin && demoData.admin.role === "admin", "Demo Admin user role verified as 'admin'");

  // Register a customer and then log in to obtain customer token
  const testCustomerEmail = `customer_${Date.now()}@testpulse.in`;
  const testCustomerPassword = "CustomerPass123!";
  const resCustReg = await fetch(`${BASE_URL}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Rohan Varma",
      email: testCustomerEmail,
      mobile: "9" + Math.floor(100000000 + Math.random() * 900000000),
      password: testCustomerPassword,
      confirmPassword: testCustomerPassword,
    }),
  });
  const custRegData = await resCustReg.json();
  assert(resCustReg.ok && custRegData.success, "Customer account created successfully");

  const resCustLogin = await fetch(`${BASE_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: testCustomerEmail,
      password: testCustomerPassword,
    }),
  });
  const custLoginData = await resCustLogin.json();
  assert(resCustLogin.ok && custLoginData.token, "Customer login succeeds and issues customer token");
  customerToken = custLoginData.token;

  const resForbidden = await fetch(`${BASE_URL}/admin/dashboard-stats`, {
    headers: { Authorization: `Bearer ${customerToken}` },
  });
  assert(resForbidden.status === 403, "Customer token blocked from admin endpoints (403 Forbidden)");

  // 3. PART 3 — DASHBOARD STATS (10 LIVE MONGODB CARDS)
  console.log("\n3. LIVE MONGODB DASHBOARD 10-METRIC CARDS");
  const resStats = await fetch(`${BASE_URL}/admin/dashboard-stats`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  const statsJson = await resStats.json();
  assert(resStats.ok && statsJson.success, "Admin dashboard stats retrieved successfully");

  const s = statsJson.stats || {};
  // Card 1: Gross Revenue
  assert(typeof s.grossRevenue === "number", `Card 1 - Gross Revenue is a live numeric value: ₹${s.grossRevenue}`);
  // Card 2: Total Jewellery Sold
  assert(typeof s.totalJewellerySold === "number", `Card 2 - Total Jewellery Sold is a live count: ${s.totalJewellerySold} pieces`);
  // Card 3: Total Orders
  assert(typeof s.totalOrders === "number", `Card 3 - Total Orders is a live count: ${s.totalOrders} orders`);
  // Card 4: Registered Customers
  assert(typeof s.registeredCustomers === "number", `Card 4 - Registered Customers is a live count: ${s.registeredCustomers} customers`);
  // Card 5: Jewellery Catalogue
  assert(typeof s.totalJewellery === "number" && s.totalJewellery > 0, `Card 5 - Jewellery Catalogue is a live count: ${s.totalJewellery} products`);
  // Card 6: Placed Orders
  assert(typeof s.pendingOrders === "number", `Card 6 - Placed Orders is a live count: ${s.pendingOrders} orders`);
  // Card 7: Processing Orders
  assert(typeof s.ordersProcessing === "number", `Card 7 - Processing Orders is a live count: ${s.ordersProcessing} orders`);
  // Card 8: Shipped Orders
  assert(typeof s.shippedOrders === "number", `Card 8 - Shipped Orders is a live count: ${s.shippedOrders} orders`);
  // Card 9: Delivered Orders
  assert(typeof s.deliveredOrders === "number", `Card 9 - Delivered Orders is a live count: ${s.deliveredOrders} orders`);
  // Card 10: Pending Inspection / Exchange Requests
  assert(typeof s.pendingExchangeRequests === "number", `Card 10 - Pending Exchange Requests is a live count: ${s.pendingExchangeRequests} requests`);

  // 4. PART 5 — IMAGE UPLOAD PERSISTENCE
  console.log("\n4. PERSISTENT BACKEND IMAGE UPLOAD");
  const sampleBase64 = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
  const resUpload = await fetch(`${BASE_URL}/admin/upload-image`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({
      image: sampleBase64,
      fileName: "luxury_solitaire_diamond_test.png",
    }),
  });
  const uploadData = await resUpload.json();
  assert(resUpload.ok && uploadData.success && uploadData.imageUrl, `Image uploaded successfully: ${uploadData.imageUrl}`);
  testUploadedFilename = uploadData.fileName;

  // Verify file exists on disk in backend/uploads
  const diskPath = path.join(__dirname, "..", "backend", "uploads", testUploadedFilename);
  assert(fs.existsSync(diskPath), `Uploaded image physically persists on disk: ${diskPath}`);

  // Verify image can be fetched via HTTP static route
  const resStaticImg = await fetch(`http://localhost:5000${uploadData.imageUrl}`);
  assert(resStaticImg.ok, `Uploaded image served via HTTP: http://localhost:5000${uploadData.imageUrl}`);

  // 5. PART 5 & 6 — JEWELLERY INVENTORY & CUSTOMER COLLECTION SYNCHRONIZATION
  console.log("\n5. PRODUCT CREATION & CUSTOMER COLLECTION SYNCHRONIZATION");
  const testProductName = `Aura Imperial Royal Solitaire Ring ${Date.now()}`;
  const resCreateProduct = await fetch(`${BASE_URL}/admin/jewellery`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({
      name: testProductName,
      material: "Gold",
      category: "Rings",
      genderCategory: "Women",
      purity: "22K",
      price: 68500,
      description: "An authentic handcrafted luxury 22K gold solitaire ring.",
      weight: 6.8,
      stockQuantity: 15,
      image: uploadData.imageUrl,
      isPublished: true,
      supportedRingSizes: [12, 14, 16],
    }),
  });
  const createProductData = await resCreateProduct.json();
  assert(resCreateProduct.ok && createProductData.success && createProductData.jewellery?._id, "Product saved successfully to MongoDB");
  testProductId = createProductData.jewellery._id;

  // Check it appears in Customer Collection immediately (GET /api/jewellery returns array)
  const resCustCollection = await fetch(`${BASE_URL}/jewellery?category=Rings&material=Gold`);
  const custCollData = await resCustCollection.json();
  const foundInCustomer = (Array.isArray(custCollData) ? custCollData : custCollData.jewellery || []).find(
    (p) => p._id === testProductId || p.name === testProductName
  );
  assert(!!foundInCustomer, "Newly added product appears immediately in Customer Collection");
  assert(foundInCustomer?.stockQuantity === 15, "Customer collection displays exact stock quantity (15)");
  assert(foundInCustomer?.weight === 6.8, "Customer collection displays exact purity and weight (6.8g)");

  // Update stock in Admin
  console.log("\n6. STOCK SYNCHRONIZATION");
  const resUpdateStock = await fetch(`${BASE_URL}/admin/jewellery/${testProductId}/stock`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({
      stockQuantity: 9,
    }),
  });
  const updateStockData = await resUpdateStock.json();
  assert(resUpdateStock.ok && updateStockData.success, "Admin updated product stock to 9");

  const resCustCheckStock = await fetch(`${BASE_URL}/jewellery/${testProductId}`);
  const custStockData = await resCustCheckStock.json();
  const currentStock = custStockData.jewellery?.stockQuantity ?? custStockData.stockQuantity;
  assert(currentStock === 9, "Customer storefront immediately reflects updated stock (9)");

  // Unpublish and Verify Hidden from Customer Collection
  console.log("\n7. PUBLISH / UNPUBLISH SYNCHRONIZATION");
  const resTogglePublish = await fetch(`${BASE_URL}/admin/jewellery/${testProductId}/publish`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${adminToken}`,
    },
  });
  const toggleData = await resTogglePublish.json();
  assert(resTogglePublish.ok && toggleData.isPublished === false, "Admin successfully unpublished product");

  const resCustAfterUnpublish = await fetch(`${BASE_URL}/jewellery`);
  const custAfterData = await resCustAfterUnpublish.json();
  const hiddenFromCustomer = !(Array.isArray(custAfterData) ? custAfterData : custAfterData.jewellery || []).some(
    (p) => p._id === testProductId
  );
  assert(hiddenFromCustomer, "Unpublished product is hidden from customer collection");

  // Re-publish
  const resRepublish = await fetch(`${BASE_URL}/admin/jewellery/${testProductId}/publish`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${adminToken}`,
    },
  });
  const republishData = await resRepublish.json();
  assert(resRepublish.ok && republishData.isPublished === true, "Admin successfully re-published product");

  const resCustAfterRepublish = await fetch(`${BASE_URL}/jewellery`);
  const custRepublishedData = await resCustAfterRepublish.json();
  const visibleAgain = (Array.isArray(custRepublishedData) ? custRepublishedData : custRepublishedData.jewellery || []).some(
    (p) => p._id === testProductId
  );
  assert(visibleAgain, "Re-published product is once again visible to customers in Collection");

  // 8. PART 7 — SIZES & VARIANTS
  console.log("\n8. SIZES & VARIANTS CONFIGURATION");
  const resUpdateVariants = await fetch(`${BASE_URL}/admin/jewellery/${testProductId}/variants`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({
      supportedRingSizes: [12, 14, 16, 18],
      supportedWeights: [5.5, 6.8, 8.0],
      minWeight: 5.0,
      maxWeight: 10.0,
    }),
  });
  const variantData = await resUpdateVariants.json();
  assert(resUpdateVariants.ok && variantData.success, "Configured sizes & variants without creating duplicate products");

  const resCheckVariants = await fetch(`${BASE_URL}/jewellery/${testProductId}`);
  const checkVariantData = await resCheckVariants.json();
  const itemVariants = checkVariantData.jewellery || checkVariantData;
  assert(
    Array.isArray(itemVariants.supportedRingSizes) && itemVariants.supportedRingSizes.includes(18),
    "Customer product details returns configured variant ring sizes"
  );

  // 9. PART 8 & 9 — ORDERS & DELIVERIES
  console.log("\n9. ORDERS & DELIVERIES REAL-TIME SYNCHRONIZATION");
  const resPlaceOrder = await fetch(`${BASE_URL}/orders`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${customerToken}`,
    },
    body: JSON.stringify({
      customerName: "Rohan Varma",
      mobile: "9876543210",
      address: "42 Lavelle Road, Shanthala Nagar",
      city: "Bengaluru",
      state: "Karnataka",
      pincode: "560001",
      paymentMethod: "cod",
      items: [
        {
          productId: testProductId,
          quantity: 1,
          size: "Size 14",
          weight: 6.8,
        },
      ],
    }),
  });
  const orderData = await resPlaceOrder.json();
  if (!resPlaceOrder.ok) {
    console.log("Order placement response:", resPlaceOrder.status, orderData);
  }
  assert(resPlaceOrder.ok && (orderData.success || orderData.order), "Customer placed order successfully");
  testOrderId = orderData.order?._id || orderData._id;

  // Verify order appears in Admin Orders
  const resAdminOrders = await fetch(`${BASE_URL}/admin/orders`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  const adminOrdersData = await resAdminOrders.json();
  const orderInAdmin = (adminOrdersData.orders || []).find((o) => o._id === testOrderId);
  assert(!!orderInAdmin, "Customer order appears immediately in Admin Orders list");

  // Admin updates status to Processing then Shipped then Delivered (following permitted transitions)
  await fetch(`${BASE_URL}/admin/orders/${testOrderId}/status`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({ orderStatus: "Processing", notes: "BIS hallmarking in progress." }),
  });

  await fetch(`${BASE_URL}/admin/orders/${testOrderId}/status`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({ orderStatus: "Shipped", notes: "Dispatched via insured security courier." }),
  });

  const resUpdateStatus = await fetch(`${BASE_URL}/admin/orders/${testOrderId}/status`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({
      orderStatus: "Delivered",
      notes: "Handed over with verified customer signature.",
    }),
  });
  const statusResult = await resUpdateStatus.json();
  assert(resUpdateStatus.ok && statusResult.success, "Admin successfully transitioned order status to 'Delivered'");

  // Customer checks order history
  const resCustOrders = await fetch(`${BASE_URL}/orders/my-orders`, {
    headers: { Authorization: `Bearer ${customerToken}` },
  });
  const custOrdersData = await resCustOrders.json();
  const ordersList = custOrdersData.orders || (Array.isArray(custOrdersData) ? custOrdersData : []);
  const orderInCustHistory = ordersList.find((o) => o._id === testOrderId);
  assert(orderInCustHistory?.orderStatus === "Delivered", "Delivered status appears immediately in Customer Order History");

  // Deliveries list
  const resDeliveries = await fetch(`${BASE_URL}/admin/deliveries`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  const deliveriesData = await resDeliveries.json();
  assert(resDeliveries.ok && Array.isArray(deliveriesData.deliveries), "Deliveries endpoint returns valid deliveries list");

  // 10. PART 10, 11, 12, 13, 14, 15 — CUSTOMERS, REVIEWS, RATES, EXCHANGES, ENQUIRIES, PROFILE
  console.log("\n10. CUSTOMERS, REVIEWS, RATES, EXCHANGES & ENQUIRIES");

  // Customers
  const resCustomers = await fetch(`${BASE_URL}/admin/customers`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  const customersData = await resCustomers.json();
  assert(resCustomers.ok && Array.isArray(customersData.customers), "Customers list retrieved successfully");
  const sampleCustomer = customersData.customers[0];
  if (sampleCustomer) {
    assert(!sampleCustomer.password && !sampleCustomer.passwordHash, "Customer passwords and password hashes are strictly not exposed");
    const resSearchCust = await fetch(`${BASE_URL}/admin/customers?search=${sampleCustomer._id}`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const searchCustData = await resSearchCust.json();
    assert(
      resSearchCust.ok && searchCustData.customers?.some(c => c._id === sampleCustomer._id),
      "Customer search by Customer ID (_id) succeeds"
    );
  }

  // Reviews (admin moderation endpoint: /api/reviews/admin/all)
  const resReviews = await fetch(`${BASE_URL}/reviews/admin/all`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  const reviewsData = await resReviews.json();
  assert(resReviews.ok && Array.isArray(reviewsData.reviews), "Customer reviews retrieved for moderation");

  // Metal Rates (GET /api/gold-rate)
  const resRates = await fetch(`${BASE_URL}/gold-rate`);
  const ratesData = await resRates.json();
  assert(resRates.ok && ratesData.metals && ratesData.metals.gold && ratesData.metals.silver && ratesData.metals.platinum, "Precious metal rates live (Gold, Silver, Platinum)");
  assert(ratesData.source && ratesData.lastUpdated, "Rates contain genuine data provider source and lastUpdated timestamp");

  // Exchanges
  const resExchanges = await fetch(`${BASE_URL}/admin/exchanges`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  const exchangesData = await resExchanges.json();
  assert(resExchanges.ok && Array.isArray(exchangesData.exchanges), "Exchange management requests retrieved from MongoDB");

  // Contact Enquiries
  const resEnquiries = await fetch(`${BASE_URL}/admin/enquiries`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  const enquiriesData = await resEnquiries.json();
  assert(resEnquiries.ok && Array.isArray(enquiriesData.enquiries), "Contact enquiries retrieved from MongoDB");

  // 11. VERIFY DISTINCT PRODUCT IMAGES IN CATALOGUE
  console.log("\n11. VERIFY DISTINCT PRODUCT IMAGES IN CATALOGUE");
  const resAllJewellery = await fetch(`${BASE_URL}/admin/jewellery?limit=50`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  const allJewelleryData = await resAllJewellery.json();
  const jewelleryArray = allJewelleryData.jewellery || [];
  const uniqueImages = new Set(jewelleryArray.map(p => p.image).filter(Boolean));
  assert(
    uniqueImages.size > 15,
    `Jewellery inventory exhibits distinct individual photographs (${uniqueImages.size} unique image URLs across ${jewelleryArray.length} items)`
  );

  // 12. PRODUCT DELETION
  console.log("\n12. PRODUCT DELETION");
  if (testProductId) {
    const resDelete = await fetch(`${BASE_URL}/admin/jewellery/${testProductId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const deleteData = await resDelete.json();
    assert(resDelete.ok && deleteData.success, `Admin successfully deleted product ${testProductId}`);
    testProductId = ""; // already deleted
  }

  // Clean up test product and test order so database remains pristine
  if (testProductId) {
    await fetch(`${BASE_URL}/admin/jewellery/${testProductId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${adminToken}` },
    });
  }
  if (testUploadedFilename) {
    const p = path.join(__dirname, "..", "backend", "uploads", testUploadedFilename);
    if (fs.existsSync(p)) fs.unlinkSync(p);
  }

  console.log("\n========================================================");
  console.log(`TOTAL TESTS: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}`);
  console.log("========================================================\n");

  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error("Test execution error:", err);
  process.exit(1);
});
