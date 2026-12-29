const jwt = require("jsonwebtoken");
const {
  GENDER_CATEGORY_WEIGHT_LIMITS,
  getProductWeightConfig,
  validateCustomerWeight,
  getProductAvailableWeights,
  normalizeGender,
  normalizeCategory,
} = require("./utils/weightLimits");

const JWT_SECRET = process.env.JWT_SECRET || "jewelpulse_local_secret_2026_Use_A_Long_Random_Value";
const testToken = jwt.sign({ id: "650000000000000000000001", email: "testuser@jewelpulse.com" }, JWT_SECRET, { expiresIn: "1h" });

async function runTests() {
  console.log("=================================================");
  console.log("JEWELPULSE QUICK VIEW WEIGHT CUSTOMIZATION TESTS");
  console.log("=================================================\n");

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

  // 1. Verify default limits for Women
  console.log("--- 1. Testing Women Jewellery Weight Limits ---");
  const womenRings = GENDER_CATEGORY_WEIGHT_LIMITS.Women.Rings;
  assert(womenRings.min === 1 && womenRings.max === 20, "Women Rings limits must be 1–20g");
  assert(womenRings.label === "Weight per Ring (g)", "Women Rings label must be 'Weight per Ring (g)'");

  const womenNecklaces = GENDER_CATEGORY_WEIGHT_LIMITS.Women.Necklaces;
  assert(womenNecklaces.min === 5 && womenNecklaces.max === 200, "Women Necklaces limits must be 5–200g");

  const womenEarrings = GENDER_CATEGORY_WEIGHT_LIMITS.Women.Earrings;
  assert(womenEarrings.min === 1 && womenEarrings.max === 40, "Women Earrings limits must be 1–40g");
  assert(womenEarrings.label === "Weight per Pair (g)", "Women Earrings label must be 'Weight per Pair (g)'");

  const womenBangles = GENDER_CATEGORY_WEIGHT_LIMITS.Women.Bangles;
  assert(womenBangles.min === 2 && womenBangles.max === 60, "Women Bangles limits must be 2–60g");
  assert(womenBangles.note.includes("Selected weight is for one single bangle"), "Women Bangles note must clarify single bangle vs pair");

  const womenBracelets = GENDER_CATEGORY_WEIGHT_LIMITS.Women.Bracelets;
  assert(womenBracelets.min === 2 && womenBracelets.max === 40, "Women Bracelets limits must be 2–40g");

  const womenBridalSets = GENDER_CATEGORY_WEIGHT_LIMITS.Women["Bridal Sets"];
  assert(womenBridalSets.min === 20 && womenBridalSets.max === 300, "Women Bridal Sets limits must be 20–300g");
  assert(womenBridalSets.label === "Total Set Weight (g)", "Women Bridal Sets label must be 'Total Set Weight (g)'");

  // 2. Verify default limits for Men
  console.log("\n--- 2. Testing Men Jewellery Weight Limits ---");
  const menRings = GENDER_CATEGORY_WEIGHT_LIMITS.Men.Rings;
  assert(menRings.min === 2 && menRings.max === 30, "Men Rings limits must be 2–30g");

  const menChains = GENDER_CATEGORY_WEIGHT_LIMITS.Men.Chains;
  assert(menChains.min === 3 && menChains.max === 100, "Men Chains limits must be 3–100g");

  const menBracelets = GENDER_CATEGORY_WEIGHT_LIMITS.Men.Bracelets;
  assert(menBracelets.min === 3 && menBracelets.max === 50, "Men Bracelets limits must be 3–50g");

  const menPendants = GENDER_CATEGORY_WEIGHT_LIMITS.Men.Pendants;
  assert(menPendants.min === 1 && menPendants.max === 30, "Men Pendants limits must be 1–30g");

  const menCufflinks = GENDER_CATEGORY_WEIGHT_LIMITS.Men.Cufflinks;
  assert(menCufflinks.min === 2 && menCufflinks.max === 20, "Men Cufflinks limits must be 2–20g");
  assert(menCufflinks.label === "Weight per Pair (g)", "Men Cufflinks label must be 'Weight per Pair (g)'");

  // 3. Testing getProductWeightConfig resolution
  console.log("\n--- 3. Testing Product Weight Config Resolution ---");
  const sampleWomenRing = { gender: "Women", category: "Rings", material: "Gold" };
  const conf1 = getProductWeightConfig(sampleWomenRing);
  assert(conf1.min === 1 && conf1.max === 20, "Sample Women ring resolved to min 1g, max 20g");

  const sampleMenRing = { gender: "Men", category: "Rings", material: "Platinum" };
  const conf2 = getProductWeightConfig(sampleMenRing);
  assert(conf2.min === 2 && conf2.max === 30, "Sample Men ring resolved to min 2g, max 30g");

  // Admin override test
  const adminCustomProduct = { gender: "Women", category: "Rings", minWeight: 3, maxWeight: 15 };
  const conf3 = getProductWeightConfig(adminCustomProduct);
  assert(conf3.min === 3 && conf3.max === 15, "Admin custom minWeight (3) and maxWeight (15) correctly overrides category defaults");

  // 4. Testing validateCustomerWeight
  console.log("\n--- 4. Testing Customer Weight Validation Logic ---");
  const val1 = validateCustomerWeight(5, conf1);
  assert(val1.isValid === true, "Women ring 5g is valid");

  const val2 = validateCustomerWeight(25, conf1);
  assert(val2.isValid === false && val2.error.includes("20"), "Women ring 25g is rejected with max limit error");

  const val3 = validateCustomerWeight(0.5, conf1);
  assert(val3.isValid === false && val3.error.includes("1"), "Women ring 0.5g is rejected with min limit error");

  const val4 = validateCustomerWeight(25, conf2);
  assert(val4.isValid === true, "Men ring 25g is valid (max 30g)");

  // 5. Test Live Backend APIs
  console.log("\n--- 5. Testing Live Backend APIs on http://localhost:5000 ---");
  try {
    // Fetch products
    const res = await fetch("http://localhost:5000/api/jewellery");
    const products = await res.json();
    assert(Array.isArray(products) && products.length > 0, `Fetched ${products.length} products from backend`);

    const womenProduct = products.find(p => (p.gender === "Women" || p.genderCategory === "Women") && p.category === "Rings");
    if (womenProduct) {
      console.log(`\nFound Women Ring: "${womenProduct.name}" (ID: ${womenProduct._id})`);

      // Test Pricing calculation with 5g vs 15g
      const pRes1 = await fetch("http://localhost:5000/api/pricing/calculate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: String(womenProduct._id), weight: 5, purity: "22K" }),
      });
      const pQuote1 = await pRes1.json();
      assert(pQuote1.success && pQuote1.unitPrice > 0, `5g quote calculated: ₹${pQuote1.unitPrice}`);

      const pRes2 = await fetch("http://localhost:5000/api/pricing/calculate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: String(womenProduct._id), weight: 15, purity: "22K" }),
      });
      const pQuote2 = await pRes2.json();
      assert(pQuote2.success && pQuote2.unitPrice > pQuote1.unitPrice, `15g quote (₹${pQuote2.unitPrice}) is dynamically higher than 5g quote`);

      // Test Pricing rejection outside limits
      const pResInvalid = await fetch("http://localhost:5000/api/pricing/calculate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: String(womenProduct._id), weight: 50, purity: "22K" }),
      });
      assert(pResInvalid.status === 400, "Pricing API rejects weight 50g for Women ring with HTTP 400");

      // Test Cart API addition with valid weight
      console.log("\nTesting Cart API with valid and invalid weights:");
      const cartValidRes = await fetch("http://localhost:5000/api/cart/item", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${testToken}`,
        },
        body: JSON.stringify({
          productId: String(womenProduct._id),
          name: womenProduct.name,
          category: womenProduct.category,
          gender: womenProduct.gender,
          weight: 10, // Valid (1-20g)
          quantity: 1,
          price: 50000,
        }),
      });
      assert(cartValidRes.status === 200 || cartValidRes.status === 201, `Cart API accepts valid weight (10g) with status ${cartValidRes.status}`);

      // Test Cart API addition with invalid weight (e.g. 50g for Women Ring)
      const cartInvalidRes = await fetch("http://localhost:5000/api/cart/item", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${testToken}`,
        },
        body: JSON.stringify({
          productId: String(womenProduct._id),
          name: womenProduct.name,
          category: womenProduct.category,
          gender: womenProduct.gender,
          weight: 50, // Invalid (exceeds 20g)
          quantity: 1,
          price: 250000,
        }),
      });
      const cartInvalidData = await cartInvalidRes.json();
      assert(cartInvalidRes.status === 400 && cartInvalidData.success === false, `Cart API rejects invalid weight (50g) with HTTP 400: "${cartInvalidData.message}"`);
    }

    // Test Men Chain
    const menChain = products.find(p => (p.gender === "Men" || p.genderCategory === "Men") && p.category === "Chains");
    if (menChain) {
      console.log(`\nFound Men Chain: "${menChain.name}" (ID: ${menChain._id})`);
      const chainConfig = getProductWeightConfig(menChain);
      assert(chainConfig.min === 3 && chainConfig.max === 100, `Men Chain limits correctly set: ${chainConfig.min}–${chainConfig.max}g`);

      const pResChain = await fetch("http://localhost:5000/api/pricing/calculate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: String(menChain._id), weight: 75, purity: "22K" }),
      });
      const pQuoteChain = await pResChain.json();
      assert(pQuoteChain.success && pQuoteChain.unitPrice > 0, `Men Chain 75g quote calculated: ₹${pQuoteChain.unitPrice}`);

      const pResChainOver = await fetch("http://localhost:5000/api/pricing/calculate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: String(menChain._id), weight: 120, purity: "22K" }),
      });
      assert(pResChainOver.status === 400, "Pricing API rejects weight 120g for Men chain (max 100g) with HTTP 400");
    }

  } catch (err) {
    console.error("API test exception:", err.message);
    failed++;
  }

  console.log("\n=================================================");
  console.log(`SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log("=================================================");

  setTimeout(() => process.exit(failed > 0 ? 1 : 0), 200);
}

runTests();
