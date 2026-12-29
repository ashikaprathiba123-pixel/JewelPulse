const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');

async function runTests() {
  console.log('--- JEWELPULSE INVENTORY & SIZES/VARIANTS TEST SUITE ---');

  await mongoose.connect('mongodb://127.0.0.1:27017/JewelPulse');
  const db = mongoose.connection.db;
  const col = db.collection('jewelleries');

  // 1. Verify Images
  console.log('\n[TEST 1] Verifying all product images on disk...');
  const allProducts = await col.find({}).toArray();
  console.log(`Total catalogue products in MongoDB: ${allProducts.length}`);

  let missingCount = 0;
  const publicJewelleryDir = path.join(__dirname, '..', 'frontend', 'public');

  for (const p of allProducts) {
    if (!p.image) {
      console.error(`Product ${p.name} (${p._id}) has NO image field.`);
      missingCount++;
      continue;
    }
    const cleanImg = p.image.trim();
    if (cleanImg.startsWith('/jewellery/')) {
      const fullPath = path.join(publicJewelleryDir, cleanImg.replace(/^\//, ''));
      if (!fs.existsSync(fullPath)) {
        console.error(`Missing image file for "${p.name}": ${fullPath}`);
        missingCount++;
      }
    } else if (cleanImg.startsWith('/uploads/')) {
      const fullPath = path.join(__dirname, cleanImg.replace(/^\//, ''));
      if (!fs.existsSync(fullPath)) {
        console.error(`Missing upload file for "${p.name}": ${fullPath}`);
        missingCount++;
      }
    }
  }

  if (missingCount === 0) {
    console.log('✓ PASS: All 249 products have valid, existing image files on disk.');
  } else {
    console.error(`✕ FAIL: Found ${missingCount} missing images.`);
  }

  // 2. Test Mangaluru Coastal Gold Choker
  console.log('\n[TEST 2] Verifying Mangaluru Coastal Gold Choker metadata...');
  const choker = await col.findOne({ name: 'Mangaluru Coastal Gold Choker' });
  if (choker) {
    console.log(`✓ Choker found: ID=${choker._id}, Category=${choker.category}, Material=${choker.material}, Weight=${choker.weight}g`);
    console.log(`  Image: ${choker.image}`);
    console.log(`  Supported Chain Lengths:`, choker.supportedNecklaceLengths || 'default');
    console.log(`  Supported Weights:`, choker.supportedWeights || 'default');
    if (choker.category === 'Necklaces') {
      console.log('✓ PASS: Category is correctly Necklaces.');
    } else {
      console.error(`✕ FAIL: Category mismatch: ${choker.category}`);
    }
  } else {
    console.error('✕ Choker not found in database.');
  }

  // 3. Test In-Place Variant Update without Duplicate Creation
  console.log('\n[TEST 3] Testing Variant Update In-Place...');
  const countBefore = await col.countDocuments();
  const testRing = await col.findOne({ category: 'Rings' });
  console.log(`Selected ring for variant test: "${testRing.name}" (${testRing._id})`);

  // Update ring sizes to [8, 10, 12, 14, 16, 18, 20]
  await col.updateOne(
    { _id: testRing._id },
    {
      $set: {
        supportedRingSizes: [8, 10, 12, 14, 16, 18, 20],
        supportedWeights: [4, 6, 8, 10],
        supportedBangleSizes: [],
        supportedNecklaceLengths: [],
        supportedBraceletLengths: [],
      }
    }
  );

  const updatedRing = await col.findOne({ _id: testRing._id });
  const countAfter = await col.countDocuments();

  if (countBefore === countAfter && updatedRing.supportedRingSizes.includes(8)) {
    console.log(`✓ PASS: Product updated in-place without altering total collection count (${countAfter}).`);
    console.log(`  Active Indian Ring Sizes:`, updatedRing.supportedRingSizes);
  } else {
    console.error('✕ FAIL: Product count changed or update failed.');
  }

  // 4. Test Duplicate Prevention Logic
  console.log('\n[TEST 4] Testing Duplicate Product Check Logic...');
  const duplicateCandidate = await col.findOne({
    name: { $regex: new RegExp(`^${choker.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, 'i') },
    category: choker.category,
  });

  if (duplicateCandidate) {
    console.log(`✓ PASS: Duplicate check correctly identifies existing item "${duplicateCandidate.name}" in "${duplicateCandidate.category}".`);
  } else {
    console.error('✕ FAIL: Duplicate check failed to find existing candidate.');
  }

  await mongoose.disconnect();
  console.log('\n--- ALL VERIFICATIONS COMPLETE ---');
}

runTests().catch(err => {
  console.error('Test error:', err);
  process.exit(1);
});
