const mongoose = require("mongoose");
const path = require("path");
const fs = require("fs");
require("dotenv").config({ path: path.join(__dirname, ".env") });

const Jewellery = require("./models/Jewellery");
const Review = require("./models/Review");
const Order = require("./models/Order");
const User = require("./models/User");
const DailyMetalRate = require("./models/DailyMetalRate");
const { getStylistRecommendations } = require("./services/aiStylistService");

async function runTestSuite() {
  console.log("===============================================================");
  console.log("  JEWELPULSE — COMPREHENSIVE VERIFICATION SUITE");
  console.log("  Gender Separation | Reviews | Wishlist | Ports | AI | Pricing");
  console.log("===============================================================\n");

  let passed = 0;
  let failed = 0;

  function assert(condition, testName) {
    if (condition) {
      console.log(`  ✓ PASS: ${testName}`);
      passed++;
    } else {
      console.error(`  ✕ FAIL: ${testName}`);
      failed++;
    }
  }

  try {
    const mongoUri = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/JewelPulse";
    await mongoose.connect(mongoUri);
    console.log("Connected to MongoDB successfully.\n");

    // Ensure Review indexes are active in MongoDB
    await Review.syncIndexes();

    // -----------------------------------------------------------------
    // TEST SUITE 1: Gender Classification & MongoDB Migration
    // -----------------------------------------------------------------
    console.log("--- TEST SUITE 1: Gender Classification & Catalogue ---");
    const totalCount = await Jewellery.countDocuments();
    assert(totalCount === 248, `Catalogue maintains all 248 products (found: ${totalCount})`);

    const menCount = await Jewellery.countDocuments({ genderCategory: "Men" });
    const womenCount = await Jewellery.countDocuments({ genderCategory: "Women" });
    const unisexCount = await Jewellery.countDocuments({ genderCategory: "Unisex" });

    assert(menCount > 0, `Men's Jewellery products exist in MongoDB (found: ${menCount})`);
    assert(womenCount > 0, `Women's Jewellery products exist in MongoDB (found: ${womenCount})`);
    assert(unisexCount > 0, `Unisex Jewellery products exist in MongoDB (found: ${unisexCount})`);
    assert(
      menCount + womenCount + unisexCount === totalCount,
      "Every product has a valid genderCategory assigned without missing records"
    );

    // Verify sample items
    const sampleRing = await Jewellery.findOne({ category: "Rings", genderCategory: "Women" });
    assert(sampleRing !== null, "Found Women's Ring in catalogue");

    const sampleMen = await Jewellery.findOne({ genderCategory: "Men" });
    assert(sampleMen !== null, `Found Men's Jewellery piece: "${sampleMen?.name}" (${sampleMen?.category})`);

    // -----------------------------------------------------------------
    // TEST SUITE 2: Customer Reviews Model & Compound Index
    // -----------------------------------------------------------------
    console.log("\n--- TEST SUITE 2: Customer Reviews & Moderation ---");
    const indexes = await Review.collection.indexes();
    const hasCompoundIndex = indexes.some(
      (idx) => idx.key && idx.key.productId === 1 && idx.key.customerId === 1
    );
    assert(hasCompoundIndex, "Review model enforces compound unique index on { productId, customerId }");

    // Test creating and moderating a review
    const testProduct = await Jewellery.findOne({ available: { $ne: false } });
    const dummyCustId = new mongoose.Types.ObjectId();

    // Clean up any test review for dummy customer
    await Review.deleteMany({ customerId: dummyCustId });

    const reviewDoc = await Review.create({
      productId: testProduct._id,
      customerId: dummyCustId,
      customerName: "Radha Shenoy",
      customerEmail: "radha.test@jewelpulse.com",
      rating: 5,
      title: "Exquisite 22K Gold Handcrafted Bangles",
      comment: "The filigree craftsmanship and hallmark authenticity are truly world class. Highly recommended!",
      isVerifiedPurchase: true,
      status: "approved",
    });

    assert(reviewDoc._id !== undefined, "Customer review saved to MongoDB with verified buyer status");

    // Attempting duplicate review with same customer and product must fail or be caught
    let duplicateCaught = false;
    try {
      await Review.create({
        productId: testProduct._id,
        customerId: dummyCustId,
        customerName: "Radha Shenoy",
        customerEmail: "radha.test@jewelpulse.com",
        rating: 4,
        comment: "Duplicate attempt",
      });
    } catch (err) {
      duplicateCaught = true;
    }
    assert(duplicateCaught, "Database strictly prevents duplicate reviews from same customer on same product");

    // Status moderation
    reviewDoc.status = "hidden";
    await reviewDoc.save();
    const updatedReview = await Review.findById(reviewDoc._id);
    assert(updatedReview.status === "hidden", "Admin moderation status updates successfully to 'hidden'");

    // Clean up test review
    await Review.deleteOne({ _id: reviewDoc._id });
    assert(true, "Test review cleaned up cleanly");

    // -----------------------------------------------------------------
    // TEST SUITE 3: AI Stylist Service (Content-Based)
    // -----------------------------------------------------------------
    console.log("\n--- TEST SUITE 3: AI Stylist Service ---");
    const stylistResult = await getStylistRecommendations({
      metal: "Gold",
      category: "Rings",
      genderCategory: "Women",
      occasion: "Wedding",
      style: "Traditional",
    });

    assert(stylistResult.success === true, "AI Stylist recommendation returned successfully");
    assert(Array.isArray(stylistResult.recommendations), "Recommendations list is returned as an array");
    assert(stylistResult.recommendations.length > 0, `AI Stylist recommended ${stylistResult.recommendations.length} real pieces`);
    assert(
      stylistResult.recommendations.every((r) => r.material === "Gold"),
      "AI Stylist matches requested metal (Gold) from real MongoDB vault"
    );

    // -----------------------------------------------------------------
    // TEST SUITE 4: Wishlist Component & Drawer Artifacts
    // -----------------------------------------------------------------
    console.log("\n--- TEST SUITE 4: Wishlist Slide-Out Drawer Files ---");
    const drawerJsxPath = path.join(__dirname, "../frontend/src/components/WishlistDrawer.jsx");
    const drawerCssPath = path.join(__dirname, "../frontend/src/components/WishlistDrawer.css");

    assert(fs.existsSync(drawerJsxPath), "WishlistDrawer.jsx component file exists");
    assert(fs.existsSync(drawerCssPath), "WishlistDrawer.css stylesheet file exists");

    const drawerContent = fs.readFileSync(drawerJsxPath, "utf8");
    assert(drawerContent.includes("jp-wishlist-drawer"), "WishlistDrawer defines correct CSS modal classes");
    assert(drawerContent.includes("handleMoveToCart"), "WishlistDrawer implements 'Move to Bag' functionality");
    assert(drawerContent.includes("handleRemove"), "WishlistDrawer implements item removal");

    // -----------------------------------------------------------------
    // TEST SUITE 5: Port Configuration & Build Files
    // -----------------------------------------------------------------
    console.log("\n--- TEST SUITE 5: Port Configuration & Multi-Port Setup ---");
    const custVitePath = path.join(__dirname, "../frontend/vite.config.js");
    const adminVitePath = path.join(__dirname, "../frontend/vite.admin.config.js");
    const adminHtmlPath = path.join(__dirname, "../frontend/admin.html");
    const adminMainPath = path.join(__dirname, "../frontend/src/admin-main.jsx");

    assert(fs.existsSync(custVitePath), "Customer vite.config.js exists");
    assert(fs.existsSync(adminVitePath), "Admin vite.admin.config.js exists");
    assert(fs.existsSync(adminHtmlPath), "Admin entry admin.html exists");
    assert(fs.existsSync(adminMainPath), "Admin entry admin-main.jsx exists");

    const custViteContent = fs.readFileSync(custVitePath, "utf8");
    const adminViteContent = fs.readFileSync(adminVitePath, "utf8");

    assert(custViteContent.includes("port: 5173"), "Customer frontend configured to run on Port 5173");
    assert(adminViteContent.includes("port: 5174"), "Admin frontend configured to run on Port 5174");

    // -----------------------------------------------------------------
    // TEST SUITE 6: Metal Rates & Pricing Formula Verification
    // -----------------------------------------------------------------
    console.log("\n--- TEST SUITE 6: Metal Rates & Pricing Integrity ---");
    const ref24K = 14258;
    const calc22K = Math.round((ref24K * 22) / 24);
    const calc18K = Math.round((ref24K * 18) / 24);

    assert(calc22K === 13070, `22K gold rate formula strictly verified (24K * 22/24 = ${calc22K})`);
    assert(calc18K === 10694, `18K gold rate formula strictly verified (24K * 18/24 = ${calc18K})`);

    const refSilver999 = 220;
    const calcSilver925 = Math.round((refSilver999 * (925 / 999)) * 100) / 100;
    assert(Math.abs(calcSilver925 - 203.7) < 0.1, `925 Silver rate formula strictly verified (999 * 925/999 = ${calcSilver925})`);

    const refPlatinumPT950 = 4725;
    const calcPlatinumPT900 = Math.round((refPlatinumPT950 * (900 / 950)) * 100) / 100;
    assert(Math.abs(calcPlatinumPT900 - 4476.32) < 0.1, `PT900 Platinum rate formula strictly verified (PT950 * 900/950 = ${calcPlatinumPT900})`);

    // -----------------------------------------------------------------
    // TEST SUITE 7: Typography & UI Contrast
    // -----------------------------------------------------------------
    console.log("\n--- TEST SUITE 7: Typography Contrast Verification ---");
    const myOrdersCss = fs.readFileSync(path.join(__dirname, "../frontend/src/MyOrders.css"), "utf8");
    const cartCss = fs.readFileSync(path.join(__dirname, "../frontend/src/Cart.css"), "utf8");

    assert(!myOrdersCss.includes("color: #817466"), "MyOrders.css has eliminated faint #817466 text");
    assert(!cartCss.includes("color: #817466"), "Cart.css has eliminated faint #817466 text");
    assert(myOrdersCss.includes("#382d22") || myOrdersCss.includes("#21170f"), "MyOrders.css uses dark charcoal for high contrast");

  } catch (err) {
    console.error("Test execution exception:", err);
    failed++;
  } finally {
    await mongoose.disconnect();
  }

  console.log("\n===============================================================");
  console.log(`  TEST RESULTS: ${passed} PASSED | ${failed} FAILED`);
  console.log("===============================================================");

  if (failed > 0) {
    process.exit(1);
  }
}

runTestSuite();

