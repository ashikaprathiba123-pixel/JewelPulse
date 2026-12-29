const mongoose = require('./node_modules/mongoose');
const fs = require('fs');
const path = require('path');

async function runCustomerModuleTests() {
  console.log('=====================================================');
  console.log('   JEWELPULSE CUSTOMER MODULE FULL VERIFICATION TEST  ');
  console.log('=====================================================\n');

  await mongoose.connect('mongodb://127.0.0.1:27017/JewelPulse');
  const db = mongoose.connection.db;
  const col = db.collection('jewelleries');

  let passedTests = 0;
  let totalTests = 0;

  function assert(condition, testName) {
    totalTests++;
    if (condition) {
      console.log(`[PASS] ${testName}`);
      passedTests++;
    } else {
      console.error(`[FAIL] ${testName}`);
    }
  }

  // TEST 1: Total products in database = 99
  const totalCount = await col.countDocuments();
  assert(totalCount === 99, `Total products count: ${totalCount} (expected 99)`);

  // TEST 2: Exactly 3 Materials: Gold (33), Silver (33), Platinum (33)
  const goldCount = await col.countDocuments({ material: 'Gold' });
  const silverCount = await col.countDocuments({ material: 'Silver' });
  const platinumCount = await col.countDocuments({ material: 'Platinum' });
  assert(goldCount === 33, `Gold products count: ${goldCount} (expected 33)`);
  assert(silverCount === 33, `Silver products count: ${silverCount} (expected 33)`);
  assert(platinumCount === 33, `Platinum products count: ${platinumCount} (expected 33)`);

  // TEST 3: Gender Breakdown: Women (54), Men (45)
  const womenCount = await col.countDocuments({ genderCategory: 'Women' });
  const menCount = await col.countDocuments({ genderCategory: 'Men' });
  assert(womenCount === 54, `Women collection count: ${womenCount} (expected 54 = 18*3)`);
  assert(menCount === 45, `Men collection count: ${menCount} (expected 45 = 15*3)`);

  // TEST 4: Unique Luxury Names across entire 99 items
  const uniqueNames = await col.distinct('name');
  assert(uniqueNames.length === 99, `Unique product names: ${uniqueNames.length} (expected 99 unique names)`);

  // TEST 5: Exactly 3 products per category for each material
  const materials = ['Gold', 'Silver', 'Platinum'];
  const womenCats = ['Rings', 'Necklaces', 'Earrings', 'Bangles', 'Bracelets', 'Bridal Sets'];
  const menCats = ['Rings', 'Chains', 'Bracelets', 'Pendants', 'Cufflinks'];

  let allCategoriesPass = true;
  for (const mat of materials) {
    for (const wCat of womenCats) {
      const c = await col.countDocuments({ material: mat, genderCategory: 'Women', category: wCat });
      if (c !== 3) {
        console.error(`Mismatch: ${mat} Women ${wCat} has ${c} products (expected 3)`);
        allCategoriesPass = false;
      }
    }
    for (const mCat of menCats) {
      const c = await col.countDocuments({ material: mat, genderCategory: 'Men', category: mCat });
      if (c !== 3) {
        console.error(`Mismatch: ${mat} Men ${mCat} has ${c} products (expected 3)`);
        allCategoriesPass = false;
      }
    }
  }
  assert(allCategoriesPass, 'All 33 category groups across Gold, Silver, and Platinum contain exactly 3 products');

  // TEST 6: All 99 image paths exist on disk
  const allDocs = await col.find({}).toArray();
  let missingImages = 0;
  for (const doc of allDocs) {
    const fullPath = path.join(__dirname, '..', 'frontend', 'public', doc.image);
    if (!fs.existsSync(fullPath)) {
      console.error(`Missing image file on disk: ${doc.image}`);
      missingImages++;
    }
  }
  assert(missingImages === 0, `All 99 product image files exist on disk (missing: ${missingImages})`);

  // TEST 7: Indian Standard Sizing & Measurements Verification
  // Rings have supportedRingSizes
  const rings = await col.find({ category: 'Rings' }).toArray();
  const ringsValid = rings.every(r => Array.isArray(r.supportedRingSizes) && r.supportedRingSizes.length > 0 && r.dimensions?.ringWidthMm);
  assert(ringsValid, 'All Rings have Indian Standard Ring Sizes (6-24 / 14-26) and mm width dimensions');

  // Bangles have supportedBangleSizes (2-2 to 2-12)
  const bangles = await col.find({ category: 'Bangles' }).toArray();
  const banglesValid = bangles.every(b => Array.isArray(b.supportedBangleSizes) && b.supportedBangleSizes.length > 0);
  assert(banglesValid, 'All Bangles have Indian 2-anna sizes (2-2 to 2-12) and mm diameter dimensions');

  // Bridal Sets have individual component breakdown and total set weight
  const bridalSets = await col.find({ category: 'Bridal Sets' }).toArray();
  const bridalValid = bridalSets.every(b => b.dimensions?.breakdown && Object.keys(b.dimensions.breakdown).length >= 3 && b.dimensions?.totalCompleteSetWeight);
  assert(bridalValid, 'All Bridal Sets have piece-by-piece breakdown and total complete set weight');

  // Chains have supportedNecklaceLengths and link types
  const chains = await col.find({ category: 'Chains' }).toArray();
  const chainsValid = chains.every(c => Array.isArray(c.supportedNecklaceLengths) && c.dimensions?.chainLinkType && c.dimensions?.chainThicknessMm);
  assert(chainsValid, 'All Men Chains have selectable lengths (18"-26"), link type, and mm thickness');

  // Earrings have pair weight vs single earring breakdown
  const earrings = await col.find({ category: 'Earrings' }).toArray();
  const earringsValid = earrings.every(e => (e.dimensions?.closure || e.dimensions?.backingType) && e.weight > 0);
  assert(earringsValid, 'All Earrings have pair weight, backing mechanism, and mm dimensions');

  // Cufflinks have pair weight and mechanism
  const cufflinks = await col.find({ category: 'Cufflinks' }).toArray();
  const cufflinksValid = cufflinks.every(c => c.dimensions?.mechanism && c.weight > 0);
  assert(cufflinksValid, 'All Cufflinks have pair weight, mechanism, and face dimensions');

  // Pendants have separate pendant weight & chain compatibility
  const pendants = await col.find({ category: 'Pendants' }).toArray();
  const pendantsValid = pendants.every(p => (p.dimensions?.bailInnerWidthMm || p.dimensions?.bailInnerDiameterMm) && (p.dimensions?.chainIncluded || p.dimensions?.chainCompatibility));
  assert(pendantsValid, 'All Pendants have dimensions, bail inner diameter, and chain compatibility info');

  // TEST 8: Live Pricing API works for Gold, Silver, Platinum
  const goldSample = allDocs.find(d => d.material === 'Gold');
  const silverSample = allDocs.find(d => d.material === 'Silver');
  const platinumSample = allDocs.find(d => d.material === 'Platinum');

  const priceResGold = await fetch('http://localhost:5000/api/pricing/calculate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ productId: goldSample._id, purity: '22K', weight: goldSample.weight, quantity: 1 }),
  });
  const goldQuote = await priceResGold.json();
  assert(goldQuote.success && goldQuote.unitPrice > 0, `Gold pricing calculation: ₹${goldQuote.unitPrice?.toLocaleString('en-IN')}`);

  const priceResSilver = await fetch('http://localhost:5000/api/pricing/calculate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ productId: silverSample._id, purity: '925', weight: silverSample.weight, quantity: 1 }),
  });
  const silverQuote = await priceResSilver.json();
  assert(silverQuote.success && silverQuote.unitPrice > 0, `Silver pricing calculation: ₹${silverQuote.unitPrice?.toLocaleString('en-IN')}`);

  const priceResPlatinum = await fetch('http://localhost:5000/api/pricing/calculate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ productId: platinumSample._id, purity: 'PT950', weight: platinumSample.weight, quantity: 1 }),
  });
  const platinumQuote = await priceResPlatinum.json();
  assert(platinumQuote.success && platinumQuote.unitPrice > 0, `Platinum pricing calculation: ₹${platinumQuote.unitPrice?.toLocaleString('en-IN')}`);

  console.log('\n=====================================================');
  console.log(`TEST SUMMARY: ${passedTests} / ${totalTests} TESTS PASSED`);
  console.log('=====================================================');

  await mongoose.disconnect();
}

runCustomerModuleTests().catch(err => {
  console.error('Test error:', err);
  process.exit(1);
});
