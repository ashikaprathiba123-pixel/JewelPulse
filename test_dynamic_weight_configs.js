const assert = require("assert");

const BASE_URL = "http://localhost:5000";

async function runTests() {
  console.log("=================================================");
  console.log("JEWELPULSE DYNAMIC WEIGHT CONFIGURATION TEST SUITE");
  console.log("=================================================");

  // 1. Fetch public weight configs
  console.log("\n[Test 1] GET /api/weight-configs (Public Fetch)");
  const res1 = await fetch(`${BASE_URL}/api/weight-configs`);
  assert.strictEqual(res1.status, 200, "GET /api/weight-configs should return 200");
  const data1 = await res1.json();
  assert.strictEqual(data1.success, true, "Response should be success: true");
  assert.ok(Array.isArray(data1.data) && data1.data.length > 0, "Configs list should not be empty");
  console.log(`✓ Fetched ${data1.data.length} active configurations from MongoDB.`);

  // Verify Gold Women Rings default
  const goldWomenRings = data1.data.find(
    (c) => c.metal === "Gold" && c.gender === "Women" && c.category === "Rings"
  );
  assert.ok(goldWomenRings, "Gold Women Rings config should exist");
  assert.strictEqual(goldWomenRings.minWeight, 1, "Gold Women Rings min should be 1g");
  assert.strictEqual(goldWomenRings.maxWeight, 20, "Gold Women Rings max should be 20g");
  console.log("✓ Default Gold Women Rings: 1g – 20g verified.");

  // Verify Gold Men Rings default
  const goldMenRings = data1.data.find(
    (c) => c.metal === "Gold" && c.gender === "Men" && c.category === "Rings"
  );
  assert.ok(goldMenRings, "Gold Men Rings config should exist");
  assert.strictEqual(goldMenRings.minWeight, 2, "Gold Men Rings min should be 2g");
  assert.strictEqual(goldMenRings.maxWeight, 30, "Gold Men Rings max should be 30g");
  console.log("✓ Default Gold Men Rings: 2g – 30g verified.");

  // Verify Gold Men Chains default
  const goldMenChains = data1.data.find(
    (c) => c.metal === "Gold" && c.gender === "Men" && c.category === "Chains"
  );
  assert.ok(goldMenChains, "Gold Men Chains config should exist");
  assert.strictEqual(goldMenChains.minWeight, 3, "Gold Men Chains min should be 3g");
  assert.strictEqual(goldMenChains.maxWeight, 100, "Gold Men Chains max should be 100g");
  console.log("✓ Default Gold Men Chains: 3g – 100g verified.");

  // 2. Admin Login to get token
  console.log("\n[Test 2] Admin Authentication for Weight Config Updates");
  const loginRes = await fetch(`${BASE_URL}/api/admin/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "admin@developers.com",
      password: "admin",
    }),
  });
  assert.strictEqual(loginRes.status, 200, "Admin login should return 200");
  const loginData = await loginRes.json();
  const token = loginData.token;
  assert.ok(token, "Admin token must be received");
  console.log("✓ Admin authenticated successfully.");

  // 3. Test Admin PUT /api/weight-configs validation: min >= max
  console.log("\n[Test 3] Validation Check: min >= max should be rejected with 400");
  const invalidRes = await fetch(`${BASE_URL}/api/weight-configs`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      metal: "Gold",
      gender: "Men",
      category: "Rings",
      minWeight: 50,
      maxWeight: 10,
    }),
  });
  assert.strictEqual(invalidRes.status, 400, "Should reject min >= max with 400");
  console.log("✓ Invalid range rejected correctly with 400.");

  // 4. Test Admin PUT /api/weight-configs valid update
  console.log("\n[Test 4] Admin Updates Gold Men Rings to 2g – 35g");
  const updateRes = await fetch(`${BASE_URL}/api/weight-configs`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      metal: "Gold",
      gender: "Men",
      category: "Rings",
      minWeight: 2,
      maxWeight: 35,
      unit: "per ring",
      label: "Weight per Ring (g)",
    }),
  });
  assert.strictEqual(updateRes.status, 200, "Should return 200 on successful update");
  const updateData = await updateRes.json();
  assert.strictEqual(updateData.success, true);
  assert.strictEqual(updateData.data.maxWeight, 35);
  console.log("✓ Gold Men Rings updated to 2g – 35g in MongoDB.");

  // Verify persistence via GET
  const verifyRes = await fetch(`${BASE_URL}/api/weight-configs/Gold/Men/Rings`);
  assert.strictEqual(verifyRes.status, 200);
  const verifyData = await verifyRes.json();
  assert.strictEqual(verifyData.data.maxWeight, 35, "Persisted maxWeight should be 35g");
  console.log("✓ Verification GET confirmed persisted maxWeight is 35g.");

  // 5. Restore default 2g – 30g
  console.log("\n[Test 5] Restore Gold Men Rings to Default (2g – 30g)");
  const restoreRes = await fetch(`${BASE_URL}/api/weight-configs`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      metal: "Gold",
      gender: "Men",
      category: "Rings",
      minWeight: 2,
      maxWeight: 30,
      unit: "per ring",
      label: "Weight per Ring (g)",
    }),
  });
  assert.strictEqual(restoreRes.status, 200);
  console.log("✓ Restored Gold Men Rings to 2g – 30g.");

  // 6. Test Backend Pricing API weight validation
  console.log("\n[Test 6] Pricing API Weight Validation Check");
  // Find a product
  const prodRes = await fetch(`${BASE_URL}/api/jewellery?limit=5`);
  const prodData = await prodRes.json();
  const ring = prodData.items?.find((p) => (p.category || "").toLowerCase().includes("ring")) || prodData.items?.[0];

  if (ring) {
    // Valid weight
    const priceRes1 = await fetch(`${BASE_URL}/api/pricing/calculate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productId: ring._id,
        weight: 5,
        purity: ring.purity || "22K",
      }),
    });
    assert.strictEqual(priceRes1.status, 200, "Valid weight pricing should succeed");
    const priceData1 = await priceRes1.json();
    assert.ok(priceData1.finalPrice > 0, "Price should be calculated");
    console.log(`✓ Pricing calculation for 5g succeeded: ₹${priceData1.finalPrice}`);

    // Exceeding weight
    const priceRes2 = await fetch(`${BASE_URL}/api/pricing/calculate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productId: ring._id,
        weight: 9999,
        purity: ring.purity || "22K",
      }),
    });
    assert.strictEqual(priceRes2.status, 400, "Exceeding weight should return 400");
    console.log("✓ Exceeding weight rejected with 400 as expected.");
  }

  console.log("\n=================================================");
  console.log("ALL DYNAMIC WEIGHT CONFIGURATION TESTS PASSED!");
  console.log("=================================================");
}

runTests().catch((err) => {
  console.error("Test failure:", err);
  process.exit(1);
});
