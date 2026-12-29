const http = require("http");

function request(options, data) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let body = "";
      res.on("data", (chunk) => (body += chunk));
      res.on("end", () => {
        try {
          const parsed = JSON.parse(body);
          resolve({ status: res.statusCode, data: parsed, raw: body });
        } catch (e) {
          resolve({ status: res.statusCode, data: null, raw: body });
        }
      });
    });
    req.on("error", reject);
    if (data) {
      req.write(typeof data === "string" ? data : JSON.stringify(data));
    }
    req.end();
  });
}

async function runTests() {
  console.log("==============================================================");
  console.log("JEWELPULSE END-TO-END VALIDATION AND PURCHASE FLOW TEST SUITE");
  console.log("==============================================================\n");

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

  // -------------------------------------------------------------
  // TEST 1: Jewellery Deals API (`GET /api/deals`)
  // -------------------------------------------------------------
  console.log("TEST 1: Verifying Jewellery Deals endpoint (Gold, Silver, Platinum)...");
  const dealsRes = await request({
    hostname: "localhost",
    port: 5000,
    path: "/api/deals",
    method: "GET",
  });

  assert(dealsRes.status === 200, `Deals API responded with status 200 (got ${dealsRes.status})`);
  assert(dealsRes.data && dealsRes.data.success === true, "Deals API returned success: true");
  assert(Array.isArray(dealsRes.data?.deals) && dealsRes.data.deals.length === 9, `All 9 deals returned (got ${dealsRes.data?.deals?.length})`);

  const deals = dealsRes.data?.deals || [];
  const goldDeal = deals.find((d) => d.metal === "Gold");
  const silverDeal = deals.find((d) => d.metal === "Silver");
  const platinumDeal = deals.find((d) => d.metal === "Platinum");

  assert(Boolean(goldDeal), "Gold deal exists");
  assert(Boolean(silverDeal), "Silver deal exists");
  assert(Boolean(platinumDeal), "Platinum deal exists");

  // Verify deal discount calculation (10% off original price)
  for (const deal of deals) {
    const orig = Number(deal.originalPrice);
    const disc = Number(deal.discountedPrice);
    const expected = Math.round(orig * 0.90 * 100) / 100;
    const diff = Math.abs(disc - expected);
    assert(diff <= 0.05, `Deal ${deal.metal} ${deal.category}: Orig ₹${orig} - 10% = ₹${disc} (expected ₹${expected})`);
    assert(Boolean(deal.product?._id), `Deal ${deal.metal} ${deal.category} has linked product ID: ${deal.product?._id}`);
  }

  // -------------------------------------------------------------
  // TEST 2: Weight and Purity Price Recalculation
  // -------------------------------------------------------------
  console.log("\nTEST 2: Verifying Weight and Purity Price Recalculations...");
  
  // 2a. Weight scaling (5g vs 10g Gold)
  const goldProdId = String(goldDeal.product._id);
  const quote5g = await request(
    { hostname: "localhost", port: 5000, path: "/api/pricing/calculate", method: "POST", headers: { "Content-Type": "application/json" } },
    { productId: goldProdId, purity: "22K", weight: 5, quantity: 1 }
  );
  const quote10g = await request(
    { hostname: "localhost", port: 5000, path: "/api/pricing/calculate", method: "POST", headers: { "Content-Type": "application/json" } },
    { productId: goldProdId, purity: "22K", weight: 10, quantity: 1 }
  );

  assert(quote5g.status === 200 && quote10g.status === 200, "Calculated prices for 5g and 10g Gold");
  const p5 = Number(quote5g.data.unitPrice);
  const p10 = Number(quote10g.data.unitPrice);
  assert(Math.abs(p10 - p5 * 2) < 2, `10g Gold price (₹${p10}) is exactly double 5g Gold price (₹${p5})`);

  // 2b. Gold Purity scaling: 18K < 22K < 24K
  const quote18k = await request(
    { hostname: "localhost", port: 5000, path: "/api/pricing/calculate", method: "POST", headers: { "Content-Type": "application/json" } },
    { productId: goldProdId, purity: "18K", weight: 10, quantity: 1 }
  );
  const quote24k = await request(
    { hostname: "localhost", port: 5000, path: "/api/pricing/calculate", method: "POST", headers: { "Content-Type": "application/json" } },
    { productId: goldProdId, purity: "24K", weight: 10, quantity: 1 }
  );
  const p18 = Number(quote18k.data.unitPrice);
  const p24 = Number(quote24k.data.unitPrice);
  assert(p18 < p10 && p10 < p24, `Gold purity hierarchy verified: 18K (₹${p18}) < 22K (₹${p10}) < 24K (₹${p24})`);

  // 2c. Silver Purity scaling: 925 < 999
  const silverProdId = String(silverDeal.product._id);
  const quoteSil925 = await request(
    { hostname: "localhost", port: 5000, path: "/api/pricing/calculate", method: "POST", headers: { "Content-Type": "application/json" } },
    { productId: silverProdId, purity: "925", weight: 20, quantity: 1 }
  );
  const quoteSil999 = await request(
    { hostname: "localhost", port: 5000, path: "/api/pricing/calculate", method: "POST", headers: { "Content-Type": "application/json" } },
    { productId: silverProdId, purity: "999", weight: 20, quantity: 1 }
  );
  const pSil925 = Number(quoteSil925.data.unitPrice);
  const pSil999 = Number(quoteSil999.data.unitPrice);
  assert(pSil925 < pSil999, `Silver purity hierarchy verified: 925 (₹${pSil925}) < 999 (₹${pSil999})`);

  // 2d. Platinum Purity scaling: PT900 < PT950
  const platProdId = String(platinumDeal.product._id);
  const quotePlat900 = await request(
    { hostname: "localhost", port: 5000, path: "/api/pricing/calculate", method: "POST", headers: { "Content-Type": "application/json" } },
    { productId: platProdId, purity: "PT900", weight: 15, quantity: 1 }
  );
  const quotePlat950 = await request(
    { hostname: "localhost", port: 5000, path: "/api/pricing/calculate", method: "POST", headers: { "Content-Type": "application/json" } },
    { productId: platProdId, purity: "PT950", weight: 15, quantity: 1 }
  );
  const pPlat900 = Number(quotePlat900.data.unitPrice);
  const pPlat950 = Number(quotePlat950.data.unitPrice);
  assert(pPlat900 < pPlat950, `Platinum purity hierarchy verified: PT900 (₹${pPlat900}) < PT950 (₹${pPlat950})`);

  // 2e. Rejection of 14K Gold and negative weights
  const quote14k = await request(
    { hostname: "localhost", port: 5000, path: "/api/pricing/calculate", method: "POST", headers: { "Content-Type": "application/json" } },
    { productId: goldProdId, purity: "14K", weight: 10, quantity: 1 }
  );
  assert(quote14k.status >= 400, "14K Gold request correctly rejected with error status");

  const quoteNeg = await request(
    { hostname: "localhost", port: 5000, path: "/api/pricing/calculate", method: "POST", headers: { "Content-Type": "application/json" } },
    { productId: goldProdId, purity: "22K", weight: -5, quantity: 1 }
  );
  assert(quoteNeg.status >= 400, "Negative weight request correctly rejected with error status");

  // -------------------------------------------------------------
  // TEST 3: WELCOME10 Coupon Validation & Non-Stacking
  // -------------------------------------------------------------
  console.log("\nTEST 3: Verifying WELCOME10 Promo Validation & Non-Stacking Rules...");

  // 3a. Subtotal < ₹25,000 must be rejected
  const promoLow = await request(
    { hostname: "localhost", port: 5000, path: "/api/pricing/validate-promo", method: "POST", headers: { "Content-Type": "application/json" } },
    { code: "WELCOME10", items: [{ productId: goldProdId, price: 15000, quantity: 1 }] }
  );
  assert(promoLow.status >= 400, "WELCOME10 rejected when subtotal < ₹25,000");

  // 3b. Cart with ONLY Deal items cannot stack WELCOME10
  const promoDealOnly = await request(
    { hostname: "localhost", port: 5000, path: "/api/pricing/validate-promo", method: "POST", headers: { "Content-Type": "application/json" } },
    { code: "WELCOME10", items: [{ productId: goldProdId, price: 50000, quantity: 1, dealDiscount: 10 }] }
  );
  assert(promoDealOnly.status >= 400, `WELCOME10 rejected on Deal-only cart (non-stacking enforced): "${promoDealOnly.data?.message}"`);

  // 3c. Regular items >= ₹25,000 must be accepted with 5% discount
  const promoValid = await request(
    { hostname: "localhost", port: 5000, path: "/api/pricing/validate-promo", method: "POST", headers: { "Content-Type": "application/json" } },
    { code: "WELCOME10", items: [{ productId: goldProdId, price: 100000, quantity: 1 }] }
  );
  assert(promoValid.status === 200 && promoValid.data?.valid === true, "WELCOME10 accepted for regular collection >= ₹25,000");
  assert(Number(promoValid.data?.discount) === 5000, `Discount correctly computed as 5% of ₹100,000 = ₹5,000 (got ₹${promoValid.data?.discount})`);

  // 3d. Mixed cart (Deal items + Regular items): WELCOME10 applies ONLY to regular items
  const promoMixed = await request(
    { hostname: "localhost", port: 5000, path: "/api/pricing/validate-promo", method: "POST", headers: { "Content-Type": "application/json" } },
    {
      code: "WELCOME10",
      items: [
        { productId: goldProdId, price: 50000, quantity: 1, dealDiscount: 10 }, // Deal item: ₹50,000
        { productId: goldProdId, price: 100000, quantity: 1 }                   // Regular item: ₹100,000
      ]
    }
  );
  assert(promoMixed.status === 200 && promoMixed.data?.valid === true, "WELCOME10 accepted for mixed cart with regular items >= ₹25,000");
  assert(Number(promoMixed.data?.discount) === 5000, `Discount applies ONLY to regular subtotal (5% of ₹100,000 = ₹5,000, NOT ₹150,000 = ₹7,500; got ₹${promoMixed.data?.discount})`);

  // -------------------------------------------------------------
  // TEST 4: Customer Authentication & Order Placement Flow
  // -------------------------------------------------------------
  console.log("\nTEST 4: Customer Authentication & End-to-End Checkout...");

  const testEmail = `test_customer_${Date.now()}@jewelpulse.luxury`;
  const registerRes = await request(
    { hostname: "localhost", port: 5000, path: "/api/auth/register", method: "POST", headers: { "Content-Type": "application/json" } },
    {
      name: "Priya Sharma",
      email: testEmail,
      mobile: "9876543210",
      password: "LuxuryPassword1@",
    }
  );

  assert(registerRes.status === 200 || registerRes.status === 201, `Customer registered: status ${registerRes.status}`);

  const loginRes = await request(
    { hostname: "localhost", port: 5000, path: "/api/auth/login", method: "POST", headers: { "Content-Type": "application/json" } },
    {
      email: testEmail,
      password: "LuxuryPassword1@",
    }
  );
  assert(loginRes.status === 200, `Customer logged in: status ${loginRes.status}`);
  const authToken = loginRes.data?.token;
  assert(Boolean(authToken), "Auth JWT token received");

  // 4a. Checkout Validation: Address rejects placeholder names and non-Karnataka addresses
  const badNameOrder = await request(
    { hostname: "localhost", port: 5000, path: "/api/orders", method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` } },
    {
      customerName: "test", // placeholder
      mobile: "9876543210",
      address: "123 Brigade Road",
      city: "Bengaluru",
      state: "Karnataka",
      pincode: "560001",
      paymentMethod: "cod",
      items: [{ productId: goldProdId, weight: 10, purity: "22K", size: "7 inches", quantity: 1 }]
    }
  );
  assert(badNameOrder.status >= 400, "Order rejected for placeholder customer name");

  const nonKarOrder = await request(
    { hostname: "localhost", port: 5000, path: "/api/orders", method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` } },
    {
      customerName: "Priya Sharma",
      mobile: "9876543210",
      address: "Connaught Place",
      city: "New Delhi",
      state: "Delhi",
      pincode: "110001",
      paymentMethod: "cod",
      items: [{ productId: goldProdId, weight: 10, purity: "22K", size: "7 inches", quantity: 1 }]
    }
  );
  assert(nonKarOrder.status >= 400, "Order rejected for non-Karnataka delivery address");

  const badPinOrder = await request(
    { hostname: "localhost", port: 5000, path: "/api/orders", method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` } },
    {
      customerName: "Priya Sharma",
      mobile: "9876543210",
      address: "MG Road",
      city: "Bengaluru",
      state: "Karnataka",
      pincode: "110001", // non-Karnataka PIN
      paymentMethod: "cod",
      items: [{ productId: goldProdId, weight: 10, purity: "22K", size: "7 inches", quantity: 1 }]
    }
  );
  assert(badPinOrder.status >= 400, "Order rejected for invalid Karnataka PIN code (range 560001-591999)");

  // 4b. Place Valid Order with a Deal Product (Gold Deal with 10% discount)
  console.log("\nTEST 5: Placing Valid Deal Order & Verifying Server-Side Price & Discount Authority...");
  const validDealOrderRes = await request(
    { hostname: "localhost", port: 5000, path: "/api/orders", method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` } },
    {
      customerName: "Priya Sharma",
      mobile: "9876543210",
      address: "Flat 402, Prestige Tower, Indiranagar",
      city: "Bengaluru",
      state: "Karnataka",
      pincode: "560038",
      paymentMethod: "cod",
      items: [
        {
          productId: String(goldDeal.product._id),
          weight: 10,
          purity: "22K",
          size: "7 inches",
          quantity: 1,
          price: 1, // Tampered price sent by frontend to test backend recalculation!
        }
      ]
    }
  );

  assert(validDealOrderRes.status === 201, `Order successfully created (HTTP 201)`);
  assert(validDealOrderRes.data?.success === true, "Order response success is true");
  const savedOrder = validDealOrderRes.data?.order;
  assert(Boolean(savedOrder?.orderNumber), `Order assigned unique order number: ${savedOrder?.orderNumber}`);
  assert(Array.isArray(savedOrder?.items) && savedOrder.items.length === 1, "Order contains 1 item");

  const orderItem = savedOrder?.items[0];
  assert(orderItem.dealDiscount === 10, `Item dealDiscount persisted as 10% (got ${orderItem.dealDiscount}%)`);
  assert(orderItem.originalPrice > 1000, `Backend authoritative original price calculated: ₹${orderItem.originalPrice}`);
  const expectedDealUnitPrice = Math.round(Number(orderItem.originalPrice) * 0.90 * 100) / 100;
  assert(Math.abs(orderItem.price - expectedDealUnitPrice) <= 0.05, `Item deal price matches expected 10% discount: ₹${orderItem.price} (expected ₹${expectedDealUnitPrice})`);
  assert(orderItem.price !== 1, "Tampered frontend price (₹1) was rejected and recalculated by backend authority!");

  // -------------------------------------------------------------
  // TEST 6: Order History Retrieval (`GET /api/orders/my-orders`)
  // -------------------------------------------------------------
  console.log("\nTEST 6: Verifying Order History Retrieval for Customer...");
  const historyRes = await request({
    hostname: "localhost",
    port: 5000,
    path: "/api/orders/my-orders",
    method: "GET",
    headers: { Authorization: `Bearer ${authToken}` },
  });

  assert(historyRes.status === 200, "Order history responded with status 200");
  assert(Array.isArray(historyRes.data?.orders) && historyRes.data.orders.length >= 1, `Order history has at least 1 order (got ${historyRes.data?.orders?.length})`);
  const fetchedOrder = historyRes.data.orders.find((o) => o.orderNumber === savedOrder.orderNumber);
  assert(Boolean(fetchedOrder), `Order ${savedOrder.orderNumber} successfully retrieved from customer history`);
  assert(fetchedOrder.total === savedOrder.total, `Fetched order total (₹${fetchedOrder.total}) matches saved order total (₹${savedOrder.total})`);

  console.log("\n==============================================================");
  console.log(`TEST RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log("==============================================================");
  if (failed > 0) process.exit(1);
}

runTests().catch((err) => {
  console.error("Test runner crashed:", err);
  process.exit(1);
});
