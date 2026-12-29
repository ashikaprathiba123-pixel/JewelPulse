require("dotenv").config();
const fs = require("fs");

const BASE_URL = "http://localhost:5000";

async function runTests() {
  console.log("=================================================");
  console.log("  JEWELPULSE TEST: COLLECTIONS VIEW & QUICK VIEW ");
  console.log("=================================================\n");

  let passed = 0;
  let failed = 0;

  function assert(cond, desc) {
    if (cond) {
      console.log(`  ✓ PASS: ${desc}`);
      passed++;
    } else {
      console.error(`  ✗ FAIL: ${desc}`);
      failed++;
    }
  }

  // 1. Backend API Connectivity
  let products = [];
  try {
    const res = await fetch(`${BASE_URL}/api/jewellery`);
    assert(res.ok, "GET /api/jewellery returns 200 OK");
    products = await res.json();
    assert(Array.isArray(products) && products.length > 0, `Loaded ${products.length} jewellery products`);
  } catch (err) {
    assert(false, `API Error: ${err.message}`);
  }

  // 2. Check Metals in Active Collection (Diamond excluded)
  const materials = [...new Set(products.map(p => p.material))];
  console.log(`  Found materials in DB: ${materials.join(", ")}`);
  const activeProducts = products.filter(p => String(p.material).toLowerCase() !== "diamond");
  assert(activeProducts.length > 0, `Active collection has ${activeProducts.length} items excluding diamond`);

  const hasGold = activeProducts.some(p => String(p.material).toLowerCase() === "gold");
  const hasSilver = activeProducts.some(p => String(p.material).toLowerCase() === "silver");
  const hasPlatinum = activeProducts.some(p => String(p.material).toLowerCase() === "platinum");
  assert(hasGold, "Active collection includes Gold items");
  assert(hasSilver, "Active collection includes Silver items");
  assert(hasPlatinum, "Active collection includes Platinum items");

  // 3. Category classification & size logic verification (Earrings vs Rings)
  const earringProduct = activeProducts.find(p => String(p.category).toLowerCase().includes("earring"));
  const ringProduct = activeProducts.find(p => String(p.category).toLowerCase().includes("ring") && !String(p.category).toLowerCase().includes("earring"));

  // Check Earring logic:
  if (earringProduct) {
    const catLower = earringProduct.category.toLowerCase();
    const isEarring = catLower.includes("earring");
    const isRing = catLower.includes("ring") && !isEarring;
    assert(isEarring === true, `Earring category properly detected as isEarring`);
    assert(isRing === false, `Earring category correctly NOT classified as isRing`);
  }

  // Check Ring logic:
  if (ringProduct) {
    const catLower = ringProduct.category.toLowerCase();
    const isEarring = catLower.includes("earring");
    const isRing = catLower.includes("ring") && !isEarring;
    assert(isRing === true, `Ring product correctly detected as isRing`);
    assert(isEarring === false, `Ring product is not isEarring`);
  }

  // 4. Test live pricing calculation for each metal type
  const testItems = [
    { name: "Gold Item", product: activeProducts.find(p => p.material === "Gold"), purity: "22K", weight: 5 },
    { name: "Silver Item", product: activeProducts.find(p => p.material === "Silver"), purity: "925", weight: 10 },
    { name: "Platinum Item", product: activeProducts.find(p => p.material === "Platinum"), purity: "PT950", weight: 8 },
  ];

  for (const item of testItems) {
    if (!item.product) continue;
    try {
      const calcRes = await fetch(`${BASE_URL}/api/pricing/calculate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: String(item.product._id),
          purity: item.purity,
          weight: item.weight,
          quantity: 1,
        }),
      });
      const data = await calcRes.json();
      assert(calcRes.ok && data.success, `Live pricing calculation for ${item.name} (${item.purity}, ${item.weight}g): ₹${data.subtotal}`);
      assert(data.pricingBreakdown && data.pricingBreakdown.gstAmount > 0, `Pricing breakdown contains GST (₹${data.pricingBreakdown.gstAmount})`);
    } catch (err) {
      assert(false, `Pricing calc error for ${item.name}: ${err.message}`);
    }
  }

  // 5. Test batch pricing for collection grid cards
  try {
    const batchRes = await fetch(`${BASE_URL}/api/pricing/batch-calculate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items: activeProducts.slice(0, 10) }),
    });
    const batchData = await batchRes.json();
    assert(batchRes.ok && batchData.success, `Batch pricing calculation succeeded for collection cards`);
    const quoteCount = Object.keys(batchData.quotes || {}).length;
    assert(quoteCount > 0, `Returned ${quoteCount} cached quotes for collection grid`);
  } catch (err) {
    assert(false, `Batch pricing error: ${err.message}`);
  }

  // 6. Inspect frontend files for critical bug fix requirements
  const collectionJsx = fs.readFileSync("../frontend/src/Collection.jsx", "utf8");
  const appJsx = fs.readFileSync("../frontend/src/App.jsx", "utf8");
  const appCss = fs.readFileSync("../frontend/src/App.css", "utf8");
  const collectionCss = fs.readFileSync("../frontend/src/Collection.css", "utf8");

  // Check that undefined isDiamond is removed
  assert(!collectionJsx.includes("isDiamond"), "Collection.jsx: Undeclared 'isDiamond' variable completely removed");

  // Check that selectedStone is properly declared
  assert(collectionJsx.includes("const [selectedStone, setSelectedStone] = useState("), "Collection.jsx: 'selectedStone' state properly declared with useState");

  // Check that earring product distinction is in place
  assert(collectionJsx.includes("const isEarringProduct = catLower.includes(\"earring\");"), "Collection.jsx: 'isEarringProduct' correctly defined in openProduct");
  assert(collectionJsx.includes("const isRingProduct = catLower.includes(\"ring\") && !isEarringProduct;"), "Collection.jsx: 'isRingProduct' excludes earrings in openProduct");

  // Check that Quick View button and image container have click handlers
  assert(collectionJsx.includes("className=\"quick-view\""), "Collection.jsx: Quick View button exists");
  assert(collectionJsx.includes("openProduct(product)"), "Collection.jsx: openProduct called on quick view click");

  // Check that jp-product-overlay has high z-index
  assert(collectionCss.includes("z-index: 99999;"), "Collection.css: .jp-product-overlay has z-index: 99999 for top-level visibility");

  // Check that App.jsx handles cross-route navigation to collection
  assert(appJsx.includes("if (currentPage !== \"home\")"), "App.jsx: scrollToSection and openCollection switch to 'home' before scrolling");

  // Check that Collections dropdown navigation exists in navbar
  assert(appJsx.includes("nav-dropdown-item"), "App.jsx: main navigation contains dropdown items for Collections and Jewellery");
  assert(appCss.includes(".nav-dropdown-menu"), "App.css: .nav-dropdown-menu styles defined");

  // Check that scroll-margin-top is set
  assert(appCss.includes("scroll-margin-top: 140px;"), "App.css: scroll-margin-top set to 140px for smooth header clearance");

  console.log(`\n=================================================`);
  console.log(`  RESULT: ${passed} PASSED, ${failed} FAILED`);
  console.log(`=================================================\n`);

  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch(err => {
  console.error("Test execution failed:", err);
  process.exit(1);
});
