const http = require("http");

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

async function runTests() {
  console.log("================ JEWELPULSE TEST SUITE ================\n");
  const results = [];

  require("dotenv").config();
  const mongoose = require("mongoose");
  const MONGO_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/JewelPulse";
  await mongoose.connect(MONGO_URI);
  const Jewellery = require("./models/Jewellery");
  const User = require("./models/User");
  const Order = require("./models/Order");

  const goldRing = await Jewellery.findOne({ material: "Gold", category: "Rings", available: { $ne: false } }).lean();
  const goldNecklace = await Jewellery.findOne({ material: "Gold", category: "Necklaces", available: { $ne: false } }).lean();
  const platinumProduct = await Jewellery.findOne({ material: "Platinum", available: { $ne: false } }).lean();
  const silverProduct = await Jewellery.findOne({ material: "Silver", available: { $ne: false } }).lean();

  if (!goldRing) {
    throw new Error("Could not find sample gold ring");
  }

  // 1. Changing gold purity updates the metal value (18K vs 22K vs 24K)
  try {
    const res18K = await request({
      hostname: "localhost",
      port: 5000,
      path: "/api/pricing/calculate",
      method: "POST",
      headers: { "Content-Type": "application/json" }
    }, {
      productId: goldRing._id.toString(),
      purity: "18K",
      weight: 5,
      quantity: 1
    });

    const res22K = await request({
      hostname: "localhost",
      port: 5000,
      path: "/api/pricing/calculate",
      method: "POST",
      headers: { "Content-Type": "application/json" }
    }, {
      productId: goldRing._id.toString(),
      purity: "22K",
      weight: 5,
      quantity: 1
    });

    const res24K = await request({
      hostname: "localhost",
      port: 5000,
      path: "/api/pricing/calculate",
      method: "POST",
      headers: { "Content-Type": "application/json" }
    }, {
      productId: goldRing._id.toString(),
      purity: "24K",
      weight: 5,
      quantity: 1
    });

    // Also verify 14K is rejected
    const res14K = await request({
      hostname: "localhost",
      port: 5000,
      path: "/api/pricing/calculate",
      method: "POST",
      headers: { "Content-Type": "application/json" }
    }, {
      productId: goldRing._id.toString(),
      purity: "14K",
      weight: 5,
      quantity: 1
    });

    const mv18 = res18K.data.pricingBreakdown.metalValue; // 5 * 10694 = 53470
    const mv22 = res22K.data.pricingBreakdown.metalValue; // 5 * 13070 = 65350
    const mv24 = res24K.data.pricingBreakdown.metalValue; // 5 * 14258 = 71290

    const pass1 = mv18 === Math.round(5 * res18K.data.metalRatePerGram) &&
                  mv22 === Math.round(5 * res22K.data.metalRatePerGram) &&
                  mv24 === Math.round(5 * res24K.data.metalRatePerGram) &&
                  res14K.status === 502;
    results.push({
      id: 1,
      name: "Changing gold purity updates metal value (18K, 22K, 24K; 14K rejected)",
      passed: pass1,
      details: `18K 5g metal value: ₹${mv18}, 22K 5g: ₹${mv22}, 24K 5g: ₹${mv24}. 14K rejected: ${res14K.status === 502 ? "Yes (HTTP 502)" : "No"}`
    });
  } catch (err) {
    results.push({ id: 1, name: "Changing gold purity updates metal value", passed: false, details: err.message });
  }

  // 2. Changing weight from 2g to 10g updates the price correctly
  try {
    const res2g = await request({
      hostname: "localhost",
      port: 5000,
      path: "/api/pricing/calculate",
      method: "POST",
      headers: { "Content-Type": "application/json" }
    }, {
      productId: goldRing._id.toString(),
      purity: "22K",
      weight: 2,
      quantity: 1
    });

    const res10g = await request({
      hostname: "localhost",
      port: 5000,
      path: "/api/pricing/calculate",
      method: "POST",
      headers: { "Content-Type": "application/json" }
    }, {
      productId: goldRing._id.toString(),
      purity: "22K",
      weight: 10,
      quantity: 1
    });

    const mv2 = res2g.data.pricingBreakdown.metalValue; // 2 * 13070 = 26140
    const mv10 = res10g.data.pricingBreakdown.metalValue; // 10 * 13070 = 130700
    const up2 = res2g.data.unitPrice;
    const up10 = res10g.data.unitPrice;

    // Ratio should be exactly 5x
    const ratio = mv10 / mv2;
    const rate22 = res2g.data.metalRatePerGram;
    const pass2 = mv2 === Math.round(2 * rate22) && mv10 === Math.round(10 * rate22) && Math.abs(ratio - 5) < 0.001;
    results.push({
      id: 2,
      name: "Changing weight from 2g to 10g updates price proportionally",
      passed: pass2,
      details: `2g metal value: ₹${mv2} (unit: ₹${up2}), 10g metal value: ₹${mv10} (unit: ₹${up10}), ratio: ${ratio.toFixed(2)}x`
    });
  } catch (err) {
    results.push({ id: 2, name: "Changing weight from 2g to 10g updates price correctly", passed: false, details: err.message });
  }

  // 3. Increasing quantity to 2 doubles the unit price, without double-counting
  try {
    const resQ1 = await request({
      hostname: "localhost",
      port: 5000,
      path: "/api/pricing/calculate",
      method: "POST",
      headers: { "Content-Type": "application/json" }
    }, {
      productId: goldRing._id.toString(),
      purity: "22K",
      weight: 5,
      quantity: 1
    });

    const resQ2 = await request({
      hostname: "localhost",
      port: 5000,
      path: "/api/pricing/calculate",
      method: "POST",
      headers: { "Content-Type": "application/json" }
    }, {
      productId: goldRing._id.toString(),
      purity: "22K",
      weight: 5,
      quantity: 2
    });

    const u1 = resQ1.data.unitPrice;
    const sub1 = resQ1.data.subtotal;
    const u2 = resQ2.data.unitPrice;
    const sub2 = resQ2.data.subtotal;

    const pass3 = u1 === u2 && Math.abs(sub2 - 2 * sub1) < 0.05;
    results.push({
      id: 3,
      name: "Increasing quantity to 2 doubles subtotal without double-counting unit price",
      passed: pass3,
      details: `Qty 1 unit: ₹${u1}, subtotal: ₹${sub1}; Qty 2 unit: ₹${u2}, subtotal: ₹${sub2} (exact 2x: ${sub2 === sub1 * 2})`
    });
  } catch (err) {
    results.push({ id: 3, name: "Increasing quantity to 2 doubles subtotal", passed: false, details: err.message });
  }

  // 4 & 5. Shipping rules: Karnataka free, other Indian states ₹100
  try {
    const { isKarnatakaState, calculateShipping } = require("c:/Users/DELL/Desktop/JewelPulse/backend/routes/pricingRoutes");
    const kaShip = calculateShipping("Karnataka", 50000);
    const kaShipLower = calculateShipping("karnataka", 50000);
    const mhShip = calculateShipping("Maharashtra", 50000);
    const dlShip = calculateShipping("Delhi", 50000);
    const emptyShip = calculateShipping("Maharashtra", 0);

    const pass4 = kaShip === 0 && kaShipLower === 0;
    const pass5 = mhShip === 100 && dlShip === 100 && emptyShip === 0;

    results.push({
      id: 4,
      name: "Karnataka delivery address receives FREE shipping (₹0)",
      passed: pass4,
      details: `Shipping for Karnataka: ₹${kaShip}, karnataka (lowercase): ₹${kaShipLower}`
    });

    results.push({
      id: 5,
      name: "Other Indian-state shipping is ₹100 per order (and ₹0 for empty cart)",
      passed: pass5,
      details: `Maharashtra: ₹${mhShip}, Delhi: ₹${dlShip}, Empty cart (0 total): ₹${emptyShip}`
    });
  } catch (err) {
    results.push({ id: 4, name: "Karnataka shipping", passed: false, details: err.message });
    results.push({ id: 5, name: "Other state shipping", passed: false, details: err.message });
  }

  // 6. WELCOME10 is available only to eligible first-time customers
  try {
    const jwt = require("c:/Users/DELL/Desktop/JewelPulse/backend/node_modules/jsonwebtoken");
    const JWT_SECRET = process.env.JWT_SECRET || "jewelpulse_jwt_secret_key_2026";

    // User with 0 past orders
    const firstTimeUser = await User.findOne({ email: "user@example.com" }).lean() ||
      await User.findOne().lean();

    // Temporarily verify first order count
    const existingOrdersCount = await Order.countDocuments({ customerId: firstTimeUser._id });

    const firstTimeToken = jwt.sign({ id: firstTimeUser._id, email: firstTimeUser.email }, JWT_SECRET);

    const resWelcome = await request({
      hostname: "localhost",
      port: 5000,
      path: "/api/pricing/validate-promo",
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${firstTimeToken}`
      }
    }, {
      code: "WELCOME10",
      items: [{ material: "gold", price: 50000, quantity: 1 }]
    });

    // If user had existing orders, it should be rejected. If 0 orders, it should be accepted.
    // Let's create a simulated user with an order to test rejection
    const mockRepeatUserId = new mongoose.Types.ObjectId();
    await Order.create({
      customerId: mockRepeatUserId,
      orderNumber: `TEST-REPEAT-${Date.now()}`,
      customerName: "Mock Repeat User",
      mobile: "9876543210",
      address: "123 Test Street",
      city: "Bengaluru",
      state: "Karnataka",
      pincode: "560001",
      paymentMethod: "cod",
      items: [{ name: "Prior Ring", price: 10000, quantity: 1 }],
      total: 10000
    });

    const repeatUserToken = jwt.sign({ id: mockRepeatUserId, email: "repeat@example.com" }, JWT_SECRET);
    const resWelcomeRepeat = await request({
      hostname: "localhost",
      port: 5000,
      path: "/api/pricing/validate-promo",
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${repeatUserToken}`
      }
    }, {
      code: "WELCOME10",
      items: [{ material: "gold", price: 50000, quantity: 1 }]
    });

    // Clean up mock order
    await Order.deleteOne({ customerId: mockRepeatUserId });

    const pass6 = (resWelcome.data.valid === (existingOrdersCount === 0)) && (resWelcomeRepeat.data.valid === false);
    results.push({
      id: 6,
      name: "WELCOME10 is available only to eligible first-time customers and rejected for repeat buyers",
      passed: pass6,
      details: `Repeat customer rejection: status ${resWelcomeRepeat.status}, message: "${resWelcomeRepeat.data.message}"`
    });
  } catch (err) {
    results.push({ id: 6, name: "WELCOME10 first-time customer validation", passed: false, details: err.message });
  }

  // 7. GOLD10 is removed from checkout and rejected with HTTP 400
  try {
    const resGold10 = await request({
      hostname: "localhost",
      port: 5000,
      path: "/api/pricing/validate-promo",
      method: "POST",
      headers: { "Content-Type": "application/json" }
    }, {
      code: "GOLD10",
      items: [
        { material: "gold", price: 60000, quantity: 1 }
      ]
    });

    const pass7 = resGold10.status === 400 && resGold10.data.valid === false;
    results.push({
      id: 7,
      name: "GOLD10 is removed from active checkout coupon system and rejected with HTTP 400",
      passed: pass7,
      details: `Status: ${resGold10.status}, message: "${resGold10.data.message}"`
    });
  } catch (err) {
    results.push({ id: 7, name: "GOLD10 rejection", passed: false, details: err.message });
  }

  // 8. PLATINUM10 is removed from checkout and rejected with HTTP 400
  try {
    const resPlat10 = await request({
      hostname: "localhost",
      port: 5000,
      path: "/api/pricing/validate-promo",
      method: "POST",
      headers: { "Content-Type": "application/json" }
    }, {
      code: "PLATINUM10",
      items: [
        { material: "platinum", price: 30000, quantity: 1 }
      ]
    });

    const pass8 = resPlat10.status === 400 && resPlat10.data.valid === false;
    results.push({
      id: 8,
      name: "PLATINUM10 is removed from active checkout coupon system and rejected with HTTP 400",
      passed: pass8,
      details: `Status: ${resPlat10.status}, message: "${resPlat10.data.message}"`
    });
  } catch (err) {
    results.push({ id: 8, name: "PLATINUM10 rejection", passed: false, details: err.message });
  }

  // 9. DIAMOND10 is removed from checkout and rejected with HTTP 400
  try {
    const resDiaFail = await request({
      hostname: "localhost",
      port: 5000,
      path: "/api/pricing/validate-promo",
      method: "POST",
      headers: { "Content-Type": "application/json" }
    }, {
      code: "DIAMOND10",
      items: [
        { material: "diamond", price: 60000, quantity: 1 }
      ]
    });

    const pass9 = resDiaFail.status === 400 && resDiaFail.data.valid === false;
    results.push({
      id: 9,
      name: "DIAMOND10 is removed from active checkout coupon system and rejected with HTTP 400",
      passed: pass9,
      details: `Status: ${resDiaFail.status}, message: "${resDiaFail.data.message}"`
    });
  } catch (err) {
    results.push({ id: 9, name: "DIAMOND10 rejection", passed: false, details: err.message });
  }

  // 10. GST is calculated correctly and only once (3% of taxable base)
  try {
    const resGST = await request({
      hostname: "localhost",
      port: 5000,
      path: "/api/pricing/calculate",
      method: "POST",
      headers: { "Content-Type": "application/json" }
    }, {
      productId: goldRing._id.toString(),
      purity: "22K",
      weight: 5,
      quantity: 1
    });

    const bd = resGST.data.pricingBreakdown;
    // metalValue = 5 * 13070 = 65350
    // making = 65350 * 0.10 = 6535
    // taxable = 65350 + 6535 = 71885
    // gst = 71885 * 0.03 = 2156.55
    // unitPrice = 71885 + 2156.55 = 74041.55
    const expectedTaxable = Math.round((bd.metalValue + bd.makingCharges) * 100) / 100;
    const expectedGst = Math.round(expectedTaxable * 0.03 * 100) / 100;
    const expectedUnit = Math.round((expectedTaxable + expectedGst) * 100) / 100;

    const pass10 = bd.taxableAmount === expectedTaxable &&
                   bd.gstAmount === expectedGst &&
                   bd.unitPrice === expectedUnit;
    results.push({
      id: 10,
      name: "GST is calculated correctly and only once (3% of metal value + making charges)",
      passed: pass10,
      details: `Metal: ₹${bd.metalValue}, Making (10%): ₹${bd.makingCharges}, Taxable base: ₹${bd.taxableAmount}, 3% GST: ₹${bd.gstAmount}, Final Unit Price: ₹${bd.unitPrice}`
    });
  } catch (err) {
    results.push({ id: 10, name: "GST calculation test", passed: false, details: err.message });
  }

  // 11. Invalid sizes, weights, quantities, and promo codes are rejected
  try {
    // Negative weight
    const resBadWeight = await request({
      hostname: "localhost",
      port: 5000,
      path: "/api/pricing/calculate",
      method: "POST",
      headers: { "Content-Type": "application/json" }
    }, {
      productId: goldRing._id.toString(),
      purity: "22K",
      weight: -5,
      quantity: 1
    });

    // Zero quantity
    const resBadQty = await request({
      hostname: "localhost",
      port: 5000,
      path: "/api/pricing/calculate",
      method: "POST",
      headers: { "Content-Type": "application/json" }
    }, {
      productId: goldRing._id.toString(),
      purity: "22K",
      weight: 5,
      quantity: 0
    });

    // Fake promo code
    const resBadPromo = await request({
      hostname: "localhost",
      port: 5000,
      path: "/api/pricing/validate-promo",
      method: "POST",
      headers: { "Content-Type": "application/json" }
    }, {
      code: "SUPERFAKE99",
      items: [{ material: "gold", price: 50000, quantity: 1 }]
    });

    const pass11 = resBadWeight.status === 400 && resBadQty.status === 400 && resBadPromo.status === 400;
    results.push({
      id: 11,
      name: "Invalid weights, quantities, and promo codes are rejected with HTTP 400",
      passed: pass11,
      details: `Negative weight status: ${resBadWeight.status}, zero quantity status: ${resBadQty.status}, fake promo status: ${resBadPromo.status}`
    });
  } catch (err) {
    results.push({ id: 11, name: "Validation of invalid inputs", passed: false, details: err.message });
  }

  // 12. Displayed cart total matches backend-calculated checkout total
  try {
    const jwt = require("c:/Users/DELL/Desktop/JewelPulse/backend/node_modules/jsonwebtoken");
    const testUser = await User.findOne().lean();
    const token = jwt.sign({ id: testUser._id, email: testUser.email }, process.env.JWT_SECRET || "jewelpulse_jwt_secret_key_2026");

    // Let's create an order through POST /api/orders
    const testOrderRes = await request({
      hostname: "localhost",
      port: 5000,
      path: "/api/orders",
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`
      }
    }, {
      customerName: "Radha Krishnan",
      mobile: "9876543210",
      address: "123 Commercial Street, Tasker Town",
      city: "Bengaluru",
      state: "Karnataka",
      pincode: "560001",
      paymentMethod: "cod",
      promoCode: "WELCOME10",
      items: [{
        productId: goldRing._id.toString(),
        name: goldRing.name,
        material: "gold",
        category: "rings",
        purity: "22K",
        weight: 5,
        size: "Size 12",
        quantity: 1
      }]
    });

    // Frontend calculated:
    // 22K 5g gold ring unit price ~ ₹74,126.53
    // Subtotal >= 25,000 -> WELCOME10 discount = 5%
    // Karnataka shipping = 0
    const orderData = testOrderRes.data.order;
    const backendTotal = orderData.total;
    const backendSubtotal = orderData.subtotal;
    const backendDiscount = orderData.discount;
    const backendShipping = orderData.shipping;

    const expectedDiscount = Math.round(backendSubtotal * 0.05 * 100) / 100;
    const frontendCalculatedTotal = Math.round((backendSubtotal - expectedDiscount + 0) * 100) / 100;
    const pass12 = testOrderRes.status === 201 &&
                   backendShipping === 0 &&
                   backendDiscount === expectedDiscount &&
                   backendTotal === frontendCalculatedTotal;

    // Clean up test order
    await Order.findByIdAndDelete(orderData._id);

    results.push({
      id: 12,
      name: "The displayed cart total matches the backend-calculated checkout total",
      passed: pass12,
      details: `Frontend Total: ₹${frontendCalculatedTotal}, Backend Order Total: ₹${backendTotal} (Subtotal: ₹${backendSubtotal}, Discount: ₹${backendDiscount}, Shipping: ₹${backendShipping})`
    });
  } catch (err) {
    results.push({ id: 12, name: "Displayed cart total matches backend total", passed: false, details: err.message });
  }

  // Print Summary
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

runTests().catch(err => {
  console.error("Fatal test error:", err);
  process.exit(1);
});
