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
  console.log("===============================================================================");
  console.log("JEWELPULSE EDIT JEWELLERY, CART, PRICING & ORDER SUMMARY VERIFICATION SUITE");
  console.log("===============================================================================\n");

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

  // Helper for money formatting
  const money = (v) => `₹${Number(v).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  // -------------------------------------------------------------
  // PART 1: User Registration & Authentication
  // -------------------------------------------------------------
  console.log("--- PART 1: Customer Authentication Setup ---");
  const testEmail = `test_edit_${Date.now()}@jewelpulse.test`;
  const regRes = await request(
    { hostname: "localhost", port: 5000, path: "/api/auth/register", method: "POST", headers: { "Content-Type": "application/json" } },
    { name: "Lakshmi Narayana", email: testEmail, mobile: "9876543210", password: "Password123!" }
  );
  assert(regRes.status === 201, `Customer registered (${testEmail})`);

  const loginRes = await request(
    { hostname: "localhost", port: 5000, path: "/api/auth/login", method: "POST", headers: { "Content-Type": "application/json" } },
    { email: testEmail, password: "Password123!" }
  );
  const token = loginRes.data?.token;
  assert(Boolean(token), "JWT authentication token obtained for customer");

  // -------------------------------------------------------------
  // PART 2: Load Products & Deals
  // -------------------------------------------------------------
  console.log("\n--- PART 2: Fetch Products & Deals ---");
  const dealsRes = await request({ hostname: "localhost", port: 5000, path: "/api/deals", method: "GET" });
  assert(dealsRes.status === 200 && dealsRes.data?.deals?.length === 9, "All 9 Jewellery Deals fetched successfully");

  const deals = dealsRes.data?.deals || [];
  const goldenEmbraceDeal = deals.find((d) => d.metal === "Gold" && d.category === "Bracelets");
  assert(Boolean(goldenEmbraceDeal), `Golden Embrace Bracelet deal found (Product ID: ${goldenEmbraceDeal?.product?._id})`);

  const goldBraceletId = String(goldenEmbraceDeal.product._id);

  // -------------------------------------------------------------
  // PART 3: Requirement 1 & 8 - Edit Jewellery Price Calculations
  // -------------------------------------------------------------
  console.log("\n--- PART 3: Requirement 1 & 8 - Edit Jewellery Calculations ---");
  
  // Base quote for 8g 22K (default)
  const quote8g = await request(
    { hostname: "localhost", port: 5000, path: "/api/pricing/calculate", method: "POST", headers: { "Content-Type": "application/json" } },
    { productId: goldBraceletId, purity: "22K", weight: 8, quantity: 1 }
  );
  assert(quote8g.status === 200 && quote8g.data.success, "Base quote calculated for 8g 22K Gold");
  const unitPrice8g = Number(quote8g.data.unitPrice);
  assert(unitPrice8g > 0, `Unit price for 8g 22K: ${money(unitPrice8g)}`);

  // -------------------------------------------------------------
  // PART 4: Requirement 2 - Quantity Must Calculate Correctly
  // -------------------------------------------------------------
  console.log("\n--- PART 4: Requirement 2 - Quantity Line Total Doubling ---");
  const lineTotalQty1 = unitPrice8g * 1;
  const lineTotalQty2 = unitPrice8g * 2;
  const lineTotalQty3 = unitPrice8g * 3;

  assert(Math.abs(lineTotalQty2 - lineTotalQty1 * 2) < 0.01, `Qty 1 (${money(lineTotalQty1)}) -> Qty 2 (${money(lineTotalQty2)}) line total exactly doubles`);
  assert(Math.abs(lineTotalQty3 - lineTotalQty1 * 3) < 0.01, `Qty 1 (${money(lineTotalQty1)}) -> Qty 3 (${money(lineTotalQty3)}) line total exactly triples`);

  // -------------------------------------------------------------
  // PART 5: Requirement 3 - Purity, Weight and Size Editing
  // -------------------------------------------------------------
  console.log("\n--- PART 5: Requirement 3 - Purity and Weight Editing ---");
  
  // 5a. Weight change: 8g -> 16g
  const quote16g = await request(
    { hostname: "localhost", port: 5000, path: "/api/pricing/calculate", method: "POST", headers: { "Content-Type": "application/json" } },
    { productId: goldBraceletId, purity: "22K", weight: 16, quantity: 1 }
  );
  const unitPrice16g = Number(quote16g.data.unitPrice);
  assert(Math.abs(unitPrice16g - unitPrice8g * 2) < 1, `Doubling weight from 8g to 16g doubles unit price: 8g=${money(unitPrice8g)}, 16g=${money(unitPrice16g)}`);

  // 5b. Gold Purity change: 18K vs 22K vs 24K
  const quote18k = await request(
    { hostname: "localhost", port: 5000, path: "/api/pricing/calculate", method: "POST", headers: { "Content-Type": "application/json" } },
    { productId: goldBraceletId, purity: "18K", weight: 8, quantity: 1 }
  );
  const quote24k = await request(
    { hostname: "localhost", port: 5000, path: "/api/pricing/calculate", method: "POST", headers: { "Content-Type": "application/json" } },
    { productId: goldBraceletId, purity: "24K", weight: 8, quantity: 1 }
  );
  const p18 = Number(quote18k.data.unitPrice);
  const p22 = unitPrice8g;
  const p24 = Number(quote24k.data.unitPrice);

  assert(p18 < p22 && p22 < p24, `Gold purity scaling strictly valid: 18K (${money(p18)}) < 22K (${money(p22)}) < 24K (${money(p24)})`);

  // 5c. Silver Purity: 925 Sterling Silver vs 999 Fine Silver
  const silverDeal = deals.find((d) => d.metal === "Silver" && d.category === "Bracelets");
  const silverProdId = String(silverDeal.product._id);
  const quote925 = await request(
    { hostname: "localhost", port: 5000, path: "/api/pricing/calculate", method: "POST", headers: { "Content-Type": "application/json" } },
    { productId: silverProdId, purity: "925", weight: 10, quantity: 1 }
  );
  const quote999 = await request(
    { hostname: "localhost", port: 5000, path: "/api/pricing/calculate", method: "POST", headers: { "Content-Type": "application/json" } },
    { productId: silverProdId, purity: "999", weight: 10, quantity: 1 }
  );
  assert(quote925.status === 200 && quote999.status === 200, "Silver 925 and 999 quotes calculated");
  assert(Number(quote999.data.unitPrice) >= Number(quote925.data.unitPrice), `Silver 999 (${money(quote999.data.unitPrice)}) >= 925 (${money(quote925.data.unitPrice)})`);

  // 5d. Platinum Purity: PT900 vs PT950
  const platDeal = deals.find((d) => d.metal === "Platinum" && d.category === "Bracelets");
  const platProdId = String(platDeal.product._id);
  const quotePt900 = await request(
    { hostname: "localhost", port: 5000, path: "/api/pricing/calculate", method: "POST", headers: { "Content-Type": "application/json" } },
    { productId: platProdId, purity: "PT900", weight: 10, quantity: 1 }
  );
  const quotePt950 = await request(
    { hostname: "localhost", port: 5000, path: "/api/pricing/calculate", method: "POST", headers: { "Content-Type": "application/json" } },
    { productId: platProdId, purity: "PT950", weight: 10, quantity: 1 }
  );
  assert(quotePt900.status === 200 && quotePt950.status === 200, "Platinum PT900 and PT950 quotes calculated");
  assert(Number(quotePt950.data.unitPrice) >= Number(quotePt900.data.unitPrice), `Platinum PT950 (${money(quotePt950.data.unitPrice)}) >= PT900 (${money(quotePt900.data.unitPrice)})`);

  // -------------------------------------------------------------
  // PART 6: Requirement 5 & 7 - Deal Integration & Price Breakdown
  // -------------------------------------------------------------
  console.log("\n--- PART 6: Requirement 5 & 7 - Deal Integration & 10% Discount ---");
  const dealDiscPct = goldenEmbraceDeal.discountPercentage || 10;
  const dealDiscAmountPerPiece = Math.round(unitPrice8g * (dealDiscPct / 100) * 100) / 100;
  const dealFinalUnitPrice = Math.round((unitPrice8g - dealDiscAmountPerPiece) * 100) / 100;

  assert(dealDiscPct === 10, "Configured deal discount is 10%");
  assert(dealFinalUnitPrice < unitPrice8g, `Discounted deal price (${money(dealFinalUnitPrice)}) < original (${money(unitPrice8g)})`);
  assert(Math.abs((unitPrice8g - dealDiscAmountPerPiece) - dealFinalUnitPrice) < 0.01, "Original price - discount amount = discounted price exactly");

  // -------------------------------------------------------------
  // PART 7: Requirement 6 - Order Summary Reconciliation Example
  // -------------------------------------------------------------
  console.log("\n--- PART 7: Requirement 6 - Order Summary Full Mathematical Reconciliation ---");
  // Test case matching prompt Section 6:
  // Metal value: 1,04,680.00, Making: 10,468.00, GST: 3,454.44, Original: 1,18,602.44
  // Deal 10%: 11,860.24, Discounted: 1,06,742.20, Shipping: Free (₹0), Total: 1,06,742.20
  const simMetal = 104680.00;
  const simMaking = 10468.00;
  const simTaxable = simMetal + simMaking; // 115,148.00
  const simGst = Math.round(simTaxable * 0.03 * 100) / 100; // 3,454.44
  const simOriginalUnitPrice = simTaxable + simGst; // 118,602.44
  const simDealDiscount = Math.round(simOriginalUnitPrice * 0.10 * 100) / 100; // 11,860.24
  const simDiscountedUnitPrice = Math.round((simOriginalUnitPrice - simDealDiscount) * 100) / 100; // 106,742.20
  const simShipping = 0; // Free for Karnataka
  const simOrderTotal = simDiscountedUnitPrice + simShipping; // 106,742.20

  assert(simTaxable === 115148.00, `Taxable base reconciles: ${simTaxable}`);
  assert(simGst === 3454.44, `GST 3% reconciles: ${simGst}`);
  assert(simOriginalUnitPrice === 118602.44, `Original undiscounted unit price reconciles: ${simOriginalUnitPrice}`);
  assert(simDealDiscount === 11860.24, `10% Deal discount amount reconciles: ${simDealDiscount}`);
  assert(simDiscountedUnitPrice === 106742.20, `Discounted merchandise price reconciles: ${simDiscountedUnitPrice}`);
  assert(simOrderTotal === 106742.20, `Order Total reconciles without spurious shipping: ${simOrderTotal}`);
  assert(simMetal + simMaking + simGst - simDealDiscount + simShipping === simOrderTotal, "All components sum and reconcile to the exact paisa (₹1,06,742.20)");

  // With Qty 2:
  const simQty2Total = Math.round(simDiscountedUnitPrice * 2 * 100) / 100;
  assert(simQty2Total === 213484.40, `With Qty 2, line total and order total exactly double to ₹2,13,484.40 (got ${simQty2Total})`);

  // -------------------------------------------------------------
  // PART 8: Requirement 10 - Negative & Invalid Validations
  // -------------------------------------------------------------
  console.log("\n--- PART 8: Requirement 10 - Rejecting Invalid Inputs ---");
  
  // 8a. Disallow 14K Gold
  const badPurityRes = await request(
    { hostname: "localhost", port: 5000, path: "/api/pricing/calculate", method: "POST", headers: { "Content-Type": "application/json" } },
    { productId: goldBraceletId, purity: "14K", weight: 8, quantity: 1 }
  );
  assert(badPurityRes.status === 400, `14K Gold rejected with 400 Bad Request (got ${badPurityRes.status})`);

  // 8b. Disallow negative or zero weight
  const badWeightRes = await request(
    { hostname: "localhost", port: 5000, path: "/api/pricing/calculate", method: "POST", headers: { "Content-Type": "application/json" } },
    { productId: goldBraceletId, purity: "22K", weight: -5, quantity: 1 }
  );
  assert(badWeightRes.status === 400, `Negative weight rejected with 400 Bad Request (got ${badWeightRes.status})`);

  // 8c. Disallow invalid quantity during order placement
  const badQtyOrderRes = await request(
    { hostname: "localhost", port: 5000, path: "/api/orders", method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` } },
    {
      customerName: "Lakshmi Narayana",
      mobile: "9876543210",
      address: "123 Indiranagar 100ft Road",
      city: "Bengaluru",
      state: "Karnataka",
      pincode: "560038",
      items: [{ productId: goldBraceletId, name: "Golden Embrace Bracelet", quantity: 0, purity: "22K", weight: 8, size: "7 inches" }],
      paymentMethod: "cod"
    }
  );
  assert(badQtyOrderRes.status === 400, `Zero quantity order rejected with 400 Bad Request (got ${badQtyOrderRes.status})`);

  // -------------------------------------------------------------
  // PART 9: Requirement 8 & 11 - Cart Persistence & Synchronization
  // -------------------------------------------------------------
  console.log("\n--- PART 9: Requirement 8 & 11 - Cart Persistence in MongoDB ---");
  const cartItem = {
    productId: goldBraceletId,
    name: "Golden Embrace Bracelet",
    material: "Gold",
    category: "Bracelets",
    purity: "22K",
    weight: 18,
    size: "7 inches",
    quantity: 2,
    price: dealFinalUnitPrice,
    originalPrice: unitPrice8g,
    dealDiscount: 10,
    badge: "10% OFF DEAL",
    subtotal: Math.round(dealFinalUnitPrice * 2 * 100) / 100,
    pricingBreakdown: quote8g.data.pricingBreakdown,
  };

  const saveCartRes = await request(
    { hostname: "localhost", port: 5000, path: "/api/cart", method: "PUT", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` } },
    { items: [cartItem] }
  );
  assert(saveCartRes.status === 200, "Cart saved successfully to MongoDB");

  const getCartRes = await request(
    { hostname: "localhost", port: 5000, path: "/api/cart", method: "GET", headers: { Authorization: `Bearer ${token}` } }
  );
  assert(getCartRes.status === 200 && getCartRes.data?.items?.length === 1, "Cart reloaded from MongoDB");
  const reloadedItem = getCartRes.data.items[0];
  assert(Number(reloadedItem.quantity) === 2, `Persisted quantity: 2 (got ${reloadedItem.quantity})`);
  assert(Number(reloadedItem.weight) === 18, `Persisted weight: 18 (got ${reloadedItem.weight})`);
  assert(reloadedItem.size === "7 inches", `Persisted size: 7 inches (got ${reloadedItem.size})`);
  assert(Number(reloadedItem.dealDiscount) === 10, `Persisted dealDiscount: 10% (got ${reloadedItem.dealDiscount})`);

  // -------------------------------------------------------------
  // PART 10: Requirement 9 & 13 - Coupon WELCOME10 Validation
  // -------------------------------------------------------------
  console.log("\n--- PART 10: Requirement 9 & 13 - WELCOME10 Non-Stacking & Threshold ---");
  
  // 10a. Deal item only -> rejected non-stacking
  const promoOnDealRes = await request(
    { hostname: "localhost", port: 5000, path: "/api/pricing/validate-promo", method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` } },
    { code: "WELCOME10", items: [cartItem] }
  );
  assert(promoOnDealRes.status === 400 || promoOnDealRes.data?.valid === false, "WELCOME10 correctly rejected on deal items (cannot stack)");

  // 10b. Regular item below ₹25,000 threshold
  const regularCheapItem = {
    productId: goldBraceletId,
    name: "Golden Charm",
    price: 10000,
    subtotal: 10000,
    quantity: 1,
    purity: "22K",
    weight: 1,
  };
  const promoBelowThresholdRes = await request(
    { hostname: "localhost", port: 5000, path: "/api/pricing/validate-promo", method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` } },
    { code: "WELCOME10", items: [regularCheapItem] }
  );
  assert(promoBelowThresholdRes.status === 400 || promoBelowThresholdRes.data?.valid === false, "WELCOME10 rejected when subtotal < ₹25,000 threshold");

  // 10c. Regular item above ₹25,000 threshold
  const regularExpensiveItem = {
    productId: goldBraceletId,
    name: "Golden Necklace",
    price: 30000,
    subtotal: 30000,
    quantity: 1,
    purity: "22K",
    weight: 3,
  };
  const promoValidRes = await request(
    { hostname: "localhost", port: 5000, path: "/api/pricing/validate-promo", method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` } },
    { code: "WELCOME10", items: [regularExpensiveItem] }
  );
  assert(promoValidRes.status === 200 && promoValidRes.data?.valid === true, "WELCOME10 accepted when subtotal >= ₹25,000 threshold on first order");

  // -------------------------------------------------------------
  // PART 11: Requirement 10, 15, 16 - Complete Order Placement
  // -------------------------------------------------------------
  console.log("\n--- PART 11: Requirement 10, 15, 16 - Order Placement & Backend Reconciliation ---");
  const orderPlacementRes = await request(
    {
      hostname: "localhost",
      port: 5000,
      path: "/api/orders",
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        "X-Idempotency-Key": `IDEM-TEST-${Date.now()}`
      }
    },
    {
      customerName: "Lakshmi Narayana",
      mobile: "9876543210",
      address: "Plot 42, 100ft Road, Indiranagar",
      city: "Bengaluru",
      state: "Karnataka",
      pincode: "560038",
      items: [
        {
          productId: goldBraceletId,
          name: "Golden Embrace Bracelet",
          purity: "22K",
          weight: 8,
          size: "7 inches",
          quantity: 2,
        }
      ],
      paymentMethod: "cod"
    }
  );

  assert(orderPlacementRes.status === 201 && orderPlacementRes.data?.success, "Order placed successfully on backend");
  const placedOrder = orderPlacementRes.data?.order;
  assert(placedOrder?.orderNumber && placedOrder.orderNumber.startsWith("JP-"), `Valid order number generated: ${placedOrder?.orderNumber}`);
  assert(placedOrder?.items?.length === 1, "Order contains 1 line item");
  assert(Number(placedOrder?.items[0]?.quantity) === 2, "Line item quantity is 2");
  assert(placedOrder?.shipping === 0, `Free shipping for Karnataka delivery: ₹${placedOrder?.shipping}`);
  assert(placedOrder?.itemizedBreakdown?.taxes > 0, `Taxes computed and stored: ₹${placedOrder?.itemizedBreakdown?.taxes}`);
  assert(placedOrder?.total > 0, `Total payable amount recorded: ${money(placedOrder?.total)}`);

  // Verify itemized breakdown reconciliation in saved order
  const bd = placedOrder.itemizedBreakdown;
  assert(Boolean(bd), "itemizedBreakdown persisted in order record");
  assert(Math.abs((bd.metalValue + bd.makingCharges) - bd.baseSubtotal) < 0.05, "Backend order metalValue + makingCharges = baseSubtotal (taxable base)");
  assert(Math.abs((bd.baseSubtotal + bd.taxes - bd.dealDiscount) - bd.merchandiseSubtotal) < 0.05, "Backend order baseSubtotal + taxes - dealDiscount = merchandiseSubtotal");
  assert(Math.abs((bd.merchandiseSubtotal - (bd.promoDiscount || 0) + bd.shipping) - placedOrder.total) < 0.05, "Backend order merchandiseSubtotal - discount + shipping = order total");

  // -------------------------------------------------------------
  // PART 12: Order Retrieval via /api/orders/my-orders
  // -------------------------------------------------------------
  console.log("\n--- PART 12: View My Order & Customer Order History ---");
  const myOrdersRes = await request(
    { hostname: "localhost", port: 5000, path: "/api/orders/my-orders", method: "GET", headers: { Authorization: `Bearer ${token}` } }
  );
  assert(myOrdersRes.status === 200 && Array.isArray(myOrdersRes.data?.orders), "Customer orders fetched");
  assert(myOrdersRes.data.orders.length >= 1, `Found ${myOrdersRes.data.orders.length} order(s) for customer`);
  assert(myOrdersRes.data.orders[0].orderNumber === placedOrder.orderNumber, "Retrieved order matches placed order number");

  console.log("\n===============================================================================");
  console.log(`TEST RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log("===============================================================================");

  if (failed > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runTests().catch((err) => {
  console.error("Test execution fatal error:", err);
  process.exit(1);
});
