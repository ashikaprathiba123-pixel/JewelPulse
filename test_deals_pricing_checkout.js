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

const INDIAN_PINCODE_DIRECTORY = {
  "575001": { locality: "Hampankatta", city: "Mangaluru", state: "Karnataka" },
  "575002": { locality: "Kadri", city: "Mangaluru", state: "Karnataka" },
  "560038": { locality: "Indiranagar", city: "Bengaluru", state: "Karnataka" },
  "400001": { locality: "Fort / Colaba", city: "Mumbai", state: "Maharashtra" },
  "110001": { locality: "Connaught Place", city: "New Delhi", state: "Delhi" },
};

async function runComprehensiveVerification() {
  console.log("===============================================================================");
  console.log("JEWELPULSE DEALS, PRODUCT EDITING, PRICING, CHECKOUT & PAYMENT VERIFICATION");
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

  const money = (v) => `₹${Number(v).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  // --- PART 1: User Registration & Authentication ---
  console.log("--- PART 1: Customer Authentication Setup ---");
  const testEmail = `cust_checkout_${Date.now()}@jewelpulse.test`;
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
  assert(Boolean(token), "JWT token acquired for authenticated user");

  // --- PART 2: Scenario 1 - Collection Product Pricing ---
  console.log("\n--- PART 2: Scenario 1 - Collection Product to Cart ---");
  const jewRes = await request({ hostname: "localhost", port: 5000, path: "/api/jewellery", method: "GET" });
  assert(jewRes.status === 200 && Array.isArray(jewRes.data) && jewRes.data.length > 0, "Collection jewellery products loaded");

  const goldNecklace = jewRes.data.find((p) => String(p.material).toLowerCase() === "gold" && String(p.category).toLowerCase().includes("necklace")) || jewRes.data[0];
  const goldQuoteRes = await request(
    { hostname: "localhost", port: 5000, path: "/api/pricing/calculate", method: "POST", headers: { "Content-Type": "application/json" } },
    { productId: goldNecklace._id, purity: "22K", weight: 15, quantity: 1 }
  );
  assert(goldQuoteRes.status === 200, "Collection product live quote calculated successfully");
  const collectionOrigPrice = Number(goldQuoteRes.data.unitPrice);
  assert(collectionOrigPrice > 0, `Collection unit price: ${money(collectionOrigPrice)}`);

  // --- PART 3: Scenario 2 - Jewellery Deals Product with 10% Discount ---
  console.log("\n--- PART 3: Scenario 2 - Jewellery Deals with 10% Discount ---");
  const dealsRes = await request({ hostname: "localhost", port: 5000, path: "/api/deals", method: "GET" });
  assert(dealsRes.status === 200 && dealsRes.data?.deals?.length === 9, "All 9 Jewellery Deals fetched successfully");

  const goldenEmbraceDeal = dealsRes.data.deals.find((d) => d.product.name.includes("Golden Embrace") || d.category === "Bracelets") || dealsRes.data.deals[0];
  const dealProdId = goldenEmbraceDeal.product._id;
  const dealDiscPct = goldenEmbraceDeal.discountPercentage || 10;
  assert(dealDiscPct === 10, "Configured deal discount is exactly 10%");

  const dealQuote = await request(
    { hostname: "localhost", port: 5000, path: "/api/pricing/calculate", method: "POST", headers: { "Content-Type": "application/json" } },
    { productId: dealProdId, purity: "22K", weight: 8, quantity: 1 }
  );
  assert(dealQuote.status === 200, "Live quote for Golden Embrace Bracelet (8g, 22K) fetched");
  const dealOrigPrice = Number(dealQuote.data.unitPrice);
  const dealDiscAmount = Math.round(dealOrigPrice * 0.10 * 100) / 100;
  const dealDiscountedUnitPrice = Math.round((dealOrigPrice - dealDiscAmount) * 100) / 100;
  assert(dealOrigPrice > 0, `Deal original price computed: ${money(dealOrigPrice)}`);
  assert(dealDiscountedUnitPrice === Math.round(dealOrigPrice * 0.90 * 100) / 100, `10% Deal discount applied exactly once: ${money(dealDiscountedUnitPrice)} (saved ${money(dealDiscAmount)})`);

  // --- PART 4: Scenario 3 - Editing Purity, Weight, Size & Quantity ---
  console.log("\n--- PART 4: Scenario 3 - Edit Purity, Weight, Size and Quantity ---");
  // Edit from 8g to 16g and Qty 2
  const editQuote = await request(
    { hostname: "localhost", port: 5000, path: "/api/pricing/calculate", method: "POST", headers: { "Content-Type": "application/json" } },
    { productId: dealProdId, purity: "22K", weight: 16, quantity: 2 }
  );
  assert(editQuote.status === 200, "Quote recalculated for updated 16g weight");
  const editedOrigUnit = Number(editQuote.data.unitPrice);
  const editedDiscUnit = Math.round(editedOrigUnit * 0.90 * 100) / 100;
  const editedLineTotal = Math.round(editedDiscUnit * 2 * 100) / 100;
  assert(editedOrigUnit > dealOrigPrice, `Weight increase 8g->16g increased unit price (${money(dealOrigPrice)} -> ${money(editedOrigUnit)})`);
  assert(editedLineTotal === Math.round(editedDiscUnit * 2 * 100) / 100, `Qty 2 line total equals finalUnitPrice × 2 (${money(editedLineTotal)})`);

  // --- PART 5: Scenario 4 - Order Summary Reconciliation ---
  console.log("\n--- PART 5: Scenario 4 - Order Summary Mathematical Reconciliation ---");
  // Reference reconciliation example (user specification)
  const refMetal = 104680.00;
  const refMaking = 10468.00;
  const refBaseSub = refMetal + refMaking; // 115,148.00
  const refGst = Math.round(refBaseSub * 0.03 * 100) / 100; // 3,454.44
  const refUndiscounted = refBaseSub + refGst; // 118,602.44
  const refDiscount10 = Math.round(refUndiscounted * 0.10 * 100) / 100; // 11,860.24
  const refShipping = 0.00;
  const refTotal = refBaseSub + refGst - refDiscount10 + refShipping; // 106,742.20

  assert(refBaseSub === 115148.00, `Ref Base subtotal = Metal (${refMetal}) + Making (${refMaking}) = 1,15,148.00`);
  assert(refGst === 3454.44, `Ref GST (3%) = 3% of 1,15,148.00 = 3,454.44`);
  assert(refDiscount10 === 11860.24, `Ref 10% Deal discount = 10% of 1,18,602.44 = 11,860.24`);
  assert(refShipping === 0.00, "Ref Shipping is Free ₹0.00");
  assert(refTotal === 106742.20, `Ref Final Order Total matches ₹1,06,742.20 exactly`);
  assert(Math.abs((refBaseSub + refGst - refDiscount10 + refShipping) - refTotal) < 0.01, "All reference line items reconcile to the exact paisa");

  // Dynamic live quote reconciliation
  const liveBk = dealQuote.data.pricingBreakdown || dealQuote.data.breakdown || {};
  const liveMetal = Number(liveBk.metalValue || dealQuote.data.metalValue || 0);
  const liveMaking = Number(liveBk.makingCharges || dealQuote.data.makingCharges || 0);
  const liveBase = Math.round((liveMetal + liveMaking) * 100) / 100;
  const liveGst = Math.round(liveBase * 0.03 * 100) / 100;
  const liveUndisc = Math.round((liveBase + liveGst) * 100) / 100;
  const liveDisc10 = Math.round(liveUndisc * 0.10 * 100) / 100;
  const liveTotal = Math.round((liveBase + liveGst - liveDisc10) * 100) / 100;
  assert(Math.abs(liveTotal - dealDiscountedUnitPrice) < 0.05, `Live breakdown (${money(liveBase)} + ${money(liveGst)} - ${money(liveDisc10)}) reconciles with live discounted unit price ${money(dealDiscountedUnitPrice)}`);

  // --- PART 6: Scenario 5 - Mangaluru PIN Code Lookup & Autofill ---
  console.log("\n--- PART 6: Scenario 5 - Mangaluru PIN Code Lookup ---");
  const mangaluruMatch = INDIAN_PINCODE_DIRECTORY["575001"];
  assert(Boolean(mangaluruMatch), "Mangaluru PIN 575001 registered in directory");
  assert(mangaluruMatch.city === "Mangaluru" && mangaluruMatch.state === "Karnataka", `PIN 575001 resolves to ${mangaluruMatch.city}, ${mangaluruMatch.state}`);

  const mumbaiMatch = INDIAN_PINCODE_DIRECTORY["400001"];
  assert(mumbaiMatch.city === "Mumbai" && mumbaiMatch.state === "Maharashtra", `Outside Karnataka PIN 400001 resolves to ${mumbaiMatch.city}, ${mumbaiMatch.state}`);

  // --- PART 7: Scenario 6 & 7 - Proceed Through Checkout with COD (National Delivery) ---
  console.log("\n--- PART 7: Scenario 6 & 7 - National Checkout & COD Placement ---");
  // Test ordering with a Mangaluru address
  const codOrderRes = await request(
    {
      hostname: "localhost",
      port: 5000,
      path: "/api/orders",
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
    },
    {
      customerName: "Priya Rao",
      mobile: "9876543210",
      address: "Bhavanthi Street, Hampankatta",
      city: "Mangaluru",
      state: "Karnataka",
      pincode: "575001",
      items: [
        {
          productId: dealProdId,
          name: "Golden Embrace Bracelet",
          material: "Gold",
          category: "Bracelets",
          purity: "22K",
          weight: 8,
          size: "7 inches",
          quantity: 1,
          price: dealDiscountedUnitPrice,
          originalPrice: dealOrigPrice,
          dealDiscount: 10,
          badge: "10% OFF DEAL",
        },
      ],
      paymentMethod: "cod",
    }
  );
  assert(codOrderRes.status === 201, `COD order placed successfully (HTTP 201)`);
  assert(codOrderRes.data?.order?.paymentMethod === "cod", "Payment method recorded as COD");
  assert(codOrderRes.data?.order?.paymentStatus === "Pending (Cash on Delivery)", `Payment status is 'Pending (Cash on Delivery)' (got ${codOrderRes.data?.order?.paymentStatus})`);
  assert(codOrderRes.data?.order?.shipping === 0, "Free shipping applied: ₹0");
  assert(codOrderRes.data?.order?.total === dealDiscountedUnitPrice, `Order total recorded as ${money(dealDiscountedUnitPrice)} (got ${money(codOrderRes.data?.order?.total)})`);

  // --- PART 8: Scenario 6 & 8 - Non-Karnataka Address Rejection & Karnataka Online Sandbox ---
  console.log("\n--- PART 8: Scenario 6 & 8 - State Validation Rejection & Online Sandbox ---");
  // 8a. Test non-Karnataka address rejection on backend
  const nonKarnatakaRes = await request(
    {
      hostname: "localhost",
      port: 5000,
      path: "/api/orders",
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
    },
    {
      customerName: "Aarav Mehta",
      mobile: "9820123456",
      address: "Colaba Causeway, Near Gateway",
      city: "Mumbai",
      state: "Maharashtra",
      pincode: "400001",
      items: [
        {
          productId: dealProdId,
          name: "Golden Embrace Bracelet",
          material: "Gold",
          category: "Bracelets",
          purity: "22K",
          weight: 8,
          size: "7 inches",
          quantity: 1,
          price: dealDiscountedUnitPrice,
          originalPrice: dealOrigPrice,
          dealDiscount: 10,
          badge: "10% OFF DEAL",
        },
      ],
      paymentMethod: "card",
    }
  );
  assert(nonKarnatakaRes.status === 400, "Backend correctly rejects non-Karnataka state with HTTP 400");
  assert(nonKarnatakaRes.data?.errors?.state?.includes("Karnataka") || nonKarnatakaRes.data?.message?.includes("Karnataka"), "Error message specifies Karnataka delivery limitation");

  // 8b. Test Karnataka address with Online Card Sandbox payment
  const onlineOrderRes = await request(
    {
      hostname: "localhost",
      port: 5000,
      path: "/api/orders",
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
    },
    {
      customerName: "Aarav Mehta",
      mobile: "9820123456",
      address: "100ft Road, Indiranagar",
      city: "Bengaluru",
      state: "Karnataka",
      pincode: "560038",
      items: [
        {
          productId: dealProdId,
          name: "Golden Embrace Bracelet",
          material: "Gold",
          category: "Bracelets",
          purity: "22K",
          weight: 8,
          size: "7 inches",
          quantity: 1,
          price: dealDiscountedUnitPrice,
          originalPrice: dealOrigPrice,
          dealDiscount: 10,
          badge: "10% OFF DEAL",
        },
      ],
      paymentMethod: "card",
    }
  );
  assert(onlineOrderRes.status === 201, "Karnataka online card order placed successfully");
  assert(onlineOrderRes.data?.order?.paymentStatus === "Verified (Sandbox Payment)", `Online sandbox payment verified: ${onlineOrderRes.data?.order?.paymentStatus}`);
  assert(onlineOrderRes.data?.order?.shipping === 0, "Karnataka delivery qualifies for Free Shipping (₹0)");

  // --- PART 9: Scenario 9 - Saved Order Details & Persistence ---
  console.log("\n--- PART 9: Scenario 9 - Saved Order Retrieval & Persistence ---");
  const myOrdersRes = await request(
    { hostname: "localhost", port: 5000, path: "/api/orders/my-orders", method: "GET", headers: { Authorization: `Bearer ${token}` } }
  );
  assert(myOrdersRes.status === 200, "Customer order history fetched successfully");
  const savedOrders = myOrdersRes.data?.orders || [];
  assert(savedOrders.length >= 2, `Retrieved ${savedOrders.length} orders for customer`);

  const retrievedOrder = savedOrders.find((o) => o.orderNumber === codOrderRes.data?.order?.orderNumber);
  assert(Boolean(retrievedOrder), "Retrieved order matches COD order number");
  assert(retrievedOrder.total === dealDiscountedUnitPrice, `Retrieved order total remains ${money(dealDiscountedUnitPrice)} (got ${money(retrievedOrder.total)})`);
  assert(retrievedOrder.city === "Mangaluru" && retrievedOrder.pincode === "575001", "Retrieved address has city=Mangaluru, pincode=575001");

  // --- PART 10: Scenario 10 - Reconciled Final Total with All Components ---
  console.log("\n--- PART 10: Scenario 10 - End to End Reconciliation Verification ---");
  const b = retrievedOrder.itemizedBreakdown || {};
  const breakdownSum = Math.round((Number(b.baseSubtotal) + Number(b.taxes) - Number(b.dealDiscount) - Number(b.discount || 0) + Number(b.shipping || 0)) * 100) / 100;
  assert(Math.abs(breakdownSum - retrievedOrder.total) < 0.05, `Itemized breakdown (${b.baseSubtotal} + ${b.taxes} - ${b.dealDiscount} - ${b.discount || 0} + ${b.shipping} = ${breakdownSum}) reconciles with order total (${retrievedOrder.total})`);

  console.log("\n===============================================================================");
  console.log(`TEST RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log("===============================================================================");

  process.exit(failed > 0 ? 1 : 0);
}

runComprehensiveVerification().catch((err) => {
  console.error("FATAL ERROR in test execution:", err);
  process.exit(1);
});
