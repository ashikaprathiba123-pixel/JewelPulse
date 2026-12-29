const http = require("http");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
require("dotenv").config();

const Order = require("./models/Order");
const User = require("./models/User");
const Deal = require("./models/Deal");
const Jewellery = require("./models/Jewellery");

function request(options, postData) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let data = "";
      res.on("data", (chunk) => (data += chunk));
      res.on("end", () => {
        try {
          const parsed = JSON.parse(data);
          resolve({ status: res.statusCode, data: parsed, headers: res.headers });
        } catch (e) {
          resolve({ status: res.statusCode, raw: data, headers: res.headers });
        }
      });
    });
    req.on("error", reject);
    if (postData) {
      req.write(typeof postData === "string" ? postData : JSON.stringify(postData));
    }
    req.end();
  });
}

async function runTests() {
  console.log("=========================================================");
  console.log("JewelPulse — Offers Page, Deals & Coupon Corner Test Suite");
  console.log("=========================================================\n");

  await mongoose.connect(process.env.MONGO_URI || "mongodb://127.0.0.1:27017/JewelPulse");

  const results = [];

  // TEST 1: GET /api/deals returns 9 deals across Gold, Silver, Platinum
  try {
    const res = await request({
      hostname: "localhost",
      port: 5000,
      path: "/api/deals",
      method: "GET",
    });

    const isOk = res.status === 200 && res.data.success === true;
    const countIs9 = res.data.count === 9 && Array.isArray(res.data.deals) && res.data.deals.length === 9;
    const goldCount = res.data.grouped?.Gold?.length === 3;
    const silverCount = res.data.grouped?.Silver?.length === 3;
    const platCount = res.data.grouped?.Platinum?.length === 3;

    // Check categories per metal
    const metals = ["Gold", "Silver", "Platinum"];
    let categoriesOk = true;
    for (const m of metals) {
      const cats = (res.data.grouped[m] || []).map((d) => d.category);
      if (!cats.includes("Bracelets") || !cats.includes("Bridal") || !cats.includes("Bangles")) {
        categoriesOk = false;
      }
    }

    const pass = isOk && countIs9 && goldCount && silverCount && platCount && categoriesOk;
    results.push({
      name: "Nine selected deals: 3 per metal (bracelet, bridal set, bangles) across Gold, Silver, Platinum",
      passed: pass,
      details: `Count: ${res.data.count}, Gold: ${res.data.grouped?.Gold?.length}, Silver: ${res.data.grouped?.Silver?.length}, Platinum: ${res.data.grouped?.Platinum?.length}`,
    });
  } catch (err) {
    results.push({
      name: "Nine selected deals across Gold, Silver, Platinum",
      passed: false,
      details: err.message,
    });
  }

  // TEST 2: Each deal has a 10% discount and reuses existing collection products
  try {
    const res = await request({
      hostname: "localhost",
      port: 5000,
      path: "/api/deals",
      method: "GET",
    });

    let discountOk = true;
    let reusedOk = true;

    for (const deal of res.data.deals) {
      if (deal.discountPercentage !== 10) discountOk = false;
      const expectedDiscounted = Math.round(deal.originalPrice * 0.90 * 100) / 100;
      if (Math.abs(deal.discountedPrice - expectedDiscounted) > 0.05) discountOk = false;

      // Verify product exists in Jewellery collection
      const prodInDb = await Jewellery.findById(deal.product._id);
      if (!prodInDb || prodInDb.name !== deal.product.name) reusedOk = false;
    }

    const pass = discountOk && reusedOk;
    results.push({
      name: "10% deal discount applied accurately and reuses existing product records",
      passed: pass,
      details: `10% discount verified across all 9 items. Database record match verified: ${reusedOk}`,
    });
  } catch (err) {
    results.push({
      name: "10% deal discount and product reuse",
      passed: false,
      details: err.message,
    });
  }

  // TEST 3: WELCOME10 gives 5% discount on eligible merchandise subtotal >= ₹25,000
  try {
    const mockFirstUserId = new mongoose.Types.ObjectId();
    const token = jwt.sign({ id: mockFirstUserId, email: "first@example.com" }, process.env.JWT_SECRET);

    const resValid = await request(
      {
        hostname: "localhost",
        port: 5000,
        path: "/api/pricing/validate-promo",
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      },
      {
        code: "WELCOME10",
        items: [{ material: "gold", price: 30000, quantity: 1 }],
      }
    );

    const pass =
      resValid.status === 200 &&
      resValid.data.valid === true &&
      resValid.data.value === 5 &&
      resValid.data.discount === 1500; // 5% of 30,000 = 1500

    results.push({
      name: "WELCOME10 gives 5% discount for eligible first purchase on subtotal >= ₹25,000",
      passed: pass,
      details: `Status: ${resValid.status}, Discount rate: ${resValid.data.value}%, Discount amount: ₹${resValid.data.discount} on ₹30,000 subtotal`,
    });
  } catch (err) {
    results.push({
      name: "WELCOME10 5% discount verification",
      passed: false,
      details: err.message,
    });
  }

  // TEST 4: WELCOME10 rejected when subtotal < ₹25,000
  try {
    const mockUser = new mongoose.Types.ObjectId();
    const token = jwt.sign({ id: mockUser, email: "first@example.com" }, process.env.JWT_SECRET);

    const resBelowMin = await request(
      {
        hostname: "localhost",
        port: 5000,
        path: "/api/pricing/validate-promo",
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      },
      {
        code: "WELCOME10",
        items: [{ material: "gold", price: 20000, quantity: 1 }], // Below 25,000
      }
    );

    const pass = resBelowMin.status === 400 && resBelowMin.data.valid === false && resBelowMin.data.message.includes("₹25,000");
    results.push({
      name: "WELCOME10 rejected when merchandise subtotal is below ₹25,000 threshold",
      passed: pass,
      details: `Status: ${resBelowMin.status}, Message: "${resBelowMin.data.message}"`,
    });
  } catch (err) {
    results.push({
      name: "WELCOME10 subtotal threshold rejection",
      passed: false,
      details: err.message,
    });
  }

  // TEST 5: WELCOME10 rejected for returning customers with completed past purchases
  try {
    const mockReturningUserId = new mongoose.Types.ObjectId();
    await Order.create({
      customerId: mockReturningUserId,
      orderNumber: `JP-TEST-${Date.now()}`,
      customerName: "Prior Buyer",
      mobile: "9876543210",
      address: "MG Road",
      city: "Bengaluru",
      state: "Karnataka",
      pincode: "560001",
      paymentMethod: "cod",
      items: [{ name: "Prior Ring", price: 50000, quantity: 1 }],
      total: 50000,
      status: "Delivered",
    });

    const token = jwt.sign({ id: mockReturningUserId, email: "returning@example.com" }, process.env.JWT_SECRET);

    const resReturning = await request(
      {
        hostname: "localhost",
        port: 5000,
        path: "/api/pricing/validate-promo",
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      },
      {
        code: "WELCOME10",
        items: [{ material: "gold", price: 30000, quantity: 1 }],
      }
    );

    // Clean up
    await Order.deleteMany({ customerId: mockReturningUserId });

    const pass = resReturning.status === 400 && resReturning.data.message.includes("valid only on your first order");
    results.push({
      name: "WELCOME10 cannot be reused by returning customers with prior orders",
      passed: pass,
      details: `Status: ${resReturning.status}, Message: "${resReturning.data.message}"`,
    });
  } catch (err) {
    results.push({
      name: "WELCOME10 returning customer rejection",
      passed: false,
      details: err.message,
    });
  }

  // TEST 6: Old promo codes GOLD10, PLATINUM10, DIAMOND10 are rejected (removed from checkout)
  try {
    const codesToTest = ["GOLD10", "PLATINUM10", "DIAMOND10"];
    let allRejected = true;

    for (const code of codesToTest) {
      const res = await request(
        {
          hostname: "localhost",
          port: 5000,
          path: "/api/pricing/validate-promo",
          method: "POST",
          headers: { "Content-Type": "application/json" },
        },
        {
          code,
          items: [{ material: "gold", price: 50000, quantity: 1 }],
        }
      );

      if (res.status !== 400 || res.data.valid !== false) {
        allRejected = false;
      }
    }

    results.push({
      name: "Old promo codes (GOLD10, PLATINUM10, DIAMOND10) removed and rejected with HTTP 400",
      passed: allRejected,
      details: `All old codes rejected as invalid: ${allRejected}`,
    });
  } catch (err) {
    results.push({
      name: "Old promo code deactivation",
      passed: false,
      details: err.message,
    });
  }

  // TEST 7: Customer tier threshold ladder increases by ₹5,000 per completed purchase
  try {
    const mockLadderUserId = new mongoose.Types.ObjectId();
    const token = jwt.sign({ id: mockLadderUserId, email: "ladder@example.com" }, process.env.JWT_SECRET);

    // Initial check (0 orders): threshold should be 25000
    const res0 = await request({
      hostname: "localhost",
      port: 5000,
      path: "/api/pricing/customer-tier",
      method: "GET",
      headers: { Authorization: `Bearer ${token}` },
    });

    // Add 1 completed order
    await Order.create({
      customerId: mockLadderUserId,
      orderNumber: `JP-LADDER-1-${Date.now()}`,
      customerName: "Ladder User",
      mobile: "9876543210",
      address: "MG Road",
      city: "Bengaluru",
      state: "Karnataka",
      pincode: "560001",
      paymentMethod: "cod",
      items: [{ name: "Item 1", price: 25000, quantity: 1 }],
      total: 25000,
      status: "Confirmed",
    });

    const res1 = await request({
      hostname: "localhost",
      port: 5000,
      path: "/api/pricing/customer-tier",
      method: "GET",
      headers: { Authorization: `Bearer ${token}` },
    });

    // Add second completed order
    await Order.create({
      customerId: mockLadderUserId,
      orderNumber: `JP-LADDER-2-${Date.now()}`,
      customerName: "Ladder User",
      mobile: "9876543210",
      address: "MG Road",
      city: "Bengaluru",
      state: "Karnataka",
      pincode: "560001",
      paymentMethod: "cod",
      items: [{ name: "Item 2", price: 30000, quantity: 1 }],
      total: 30000,
      status: "Confirmed",
    });

    const res2 = await request({
      hostname: "localhost",
      port: 5000,
      path: "/api/pricing/customer-tier",
      method: "GET",
      headers: { Authorization: `Bearer ${token}` },
    });

    // Clean up
    await Order.deleteMany({ customerId: mockLadderUserId });

    const pass0 = res0.data.currentThreshold === 25000 && res0.data.isFirstTime === true;
    const pass1 = res1.data.currentThreshold === 30000 && res1.data.completedOrders === 1;
    const pass2 = res2.data.currentThreshold === 35000 && res2.data.completedOrders === 2;

    const pass = pass0 && pass1 && pass2;
    results.push({
      name: "Returning-customer purchase thresholds increase by ₹5,000 per subsequent purchase (₹25k -> ₹30k -> ₹35k -> ₹40k)",
      passed: pass,
      details: `0 orders: ₹${res0.data.currentThreshold}, 1 order: ₹${res1.data.currentThreshold}, 2 orders: ₹${res2.data.currentThreshold}`,
    });
  } catch (err) {
    results.push({
      name: "Customer tier threshold ladder",
      passed: false,
      details: err.message,
    });
  }

  // TEST 8: Admin Deals Module can manage deals via backend
  try {
    const resList = await request({
      hostname: "localhost",
      port: 5000,
      path: "/api/deals/admin/list",
      method: "GET",
    });

    const firstDeal = resList.data.deals?.[0];
    const originalActive = firstDeal.active;

    // Toggle active
    const resUpdate = await request(
      {
        hostname: "localhost",
        port: 5000,
        path: `/api/deals/${firstDeal._id}`,
        method: "PUT",
        headers: { "Content-Type": "application/json" },
      },
      { active: !originalActive }
    );

    // Restore active
    await request(
      {
        hostname: "localhost",
        port: 5000,
        path: `/api/deals/${firstDeal._id}`,
        method: "PUT",
        headers: { "Content-Type": "application/json" },
      },
      { active: originalActive }
    );

    const pass = resList.status === 200 && resUpdate.status === 200 && resUpdate.data.deal.active === !originalActive;
    results.push({
      name: "Backend Admin Deal Management connects to MongoDB and updates deals successfully",
      passed: pass,
      details: `Admin list count: ${resList.data.count}, Update endpoint response: ${resUpdate.data.message}`,
    });
  } catch (err) {
    results.push({
      name: "Admin Deal Management",
      passed: false,
      details: err.message,
    });
  }

  await mongoose.disconnect();

  console.log("----------------- TEST EXECUTION RESULTS -----------------");
  let passedCount = 0;
  for (const r of results) {
    if (r.passed) {
      passedCount++;
      console.log(`[✓ PASS] ${r.name}`);
      console.log(`       Details: ${r.details}\n`);
    } else {
      console.log(`[✗ FAIL] ${r.name}`);
      console.log(`       Details: ${r.details}\n`);
    }
  }

  console.log(`TOTAL: ${passedCount}/${results.length} tests passed.`);
  console.log("=========================================================");
}

runTests().catch(console.error);
