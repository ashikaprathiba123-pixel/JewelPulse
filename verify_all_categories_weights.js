const assert = require("assert");

const BASE_URL = "http://localhost:5000";

async function verifyAllCategoriesAndAdminSync() {
  console.log("==================================================================");
  console.log("JEWELPULSE QUICK VIEW WEIGHT CUSTOMIZATION ALL-CATEGORY VERIFICATION");
  console.log("==================================================================");

  // 1. Verify GET /api/weight-configs returns configs for all categories and metals
  const res = await fetch(`${BASE_URL}/api/weight-configs`);
  assert.strictEqual(res.status, 200);
  const data = await res.json();
  assert.ok(data.success);
  console.log(`\n[Step 1] Total Category Weight Configurations in MongoDB: ${data.data.length}`);

  const requiredWomen = ["Rings", "Necklaces", "Earrings", "Bangles", "Bracelets", "Bridal Sets"];
  const requiredMen = ["Chains", "Pendants", "Cufflinks", "Rings", "Bracelets"];
  const metals = ["Gold", "Silver", "Platinum"];

  for (const metal of metals) {
    console.log(`\n--- Checking Metal: ${metal} ---`);
    for (const cat of requiredWomen) {
      const match = data.data.find(
        (c) => c.metal === metal && c.gender === "Women" && c.category === cat
      );
      assert.ok(match, `Missing config for ${metal} Women ${cat}`);
      console.log(`  ✓ Women ${cat.padEnd(12)}: Minimum ${match.minWeight}g – Maximum ${match.maxWeight}g (${match.unit})`);
    }

    for (const cat of requiredMen) {
      const match = data.data.find(
        (c) => c.metal === metal && c.gender === "Men" && c.category === cat
      );
      assert.ok(match, `Missing config for ${metal} Men ${cat}`);
      console.log(`  ✓ Men   ${cat.padEnd(12)}: Minimum ${match.minWeight}g – Maximum ${match.maxWeight}g (${match.unit})`);
    }
  }

  // 2. Admin Authentication and Live Sync test
  console.log("\n[Step 2] Testing Admin Updates and MongoDB Synchronization");
  const loginRes = await fetch(`${BASE_URL}/api/admin/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "admin@developers.com", password: "admin" }),
  });
  const loginData = await loginRes.json();
  const token = loginData.token;
  assert.ok(token);

  // Update Silver Men Chains from 3–100g to 4–120g
  const updateRes = await fetch(`${BASE_URL}/api/weight-configs`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      metal: "Silver",
      gender: "Men",
      category: "Chains",
      minWeight: 4,
      maxWeight: 120,
      unit: "per chain",
      label: "Weight per Chain",
    }),
  });
  assert.strictEqual(updateRes.status, 200);
  console.log("  ✓ Updated Silver Men Chains to Minimum 4g – Maximum 120g in MongoDB.");

  // Fetch specific config directly
  const getRes = await fetch(`${BASE_URL}/api/weight-configs/Silver/Men/Chains`);
  assert.strictEqual(getRes.status, 200);
  const getData = await getRes.json();
  assert.strictEqual(getData.data.minWeight, 4);
  assert.strictEqual(getData.data.maxWeight, 120);
  console.log("  ✓ Verified persisted values via GET /api/weight-configs/Silver/Men/Chains.");

  // Revert back to 3–100g
  await fetch(`${BASE_URL}/api/weight-configs`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      metal: "Silver",
      gender: "Men",
      category: "Chains",
      minWeight: 3,
      maxWeight: 100,
      unit: "per chain",
      label: "Weight per Chain",
    }),
  });
  console.log("  ✓ Restored Silver Men Chains to standard 3g – 100g.");

  console.log("\n==================================================================");
  console.log("ALL JEWELLERY CATEGORIES & METALS SUCCESSFULLY VALIDATED!");
  console.log("==================================================================");
}

verifyAllCategoriesAndAdminSync().catch((err) => {
  console.error(err);
  process.exit(1);
});
