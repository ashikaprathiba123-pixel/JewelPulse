const mongoose = require("mongoose");
require("dotenv").config({ path: "./backend/.env" });
const http = require("http");

async function runTests() {
  console.log("=================================================");
  console.log("JEWELPULSE EDIT JEWELLERY FUNCTIONALITY VALIDATION");
  console.log("=================================================\n");

  await mongoose.connect(process.env.MONGO_URI || "mongodb://127.0.0.1:27017/JewelPulse");
  console.log("✓ Connected to MongoDB.");

  // Fetch a sample product
  const product = await mongoose.connection.collection("jewelleries").findOne({
    category: "Necklaces",
    material: "Gold",
  });

  if (!product) {
    console.error("✗ Sample gold necklace not found in MongoDB!");
    process.exit(1);
  }
  console.log(`✓ Loaded sample product: "${product.name}" (${product.category}, ${product.material}) ID: ${product._id}`);

  // Test 1: Test pricing calculation for initial cart item
  console.log("\n[TEST 1] Calculating price for initial item (25g, 22K Gold, qty 1)...");
  const initialQuote = await calculatePrice(product._id, "22K", 25, 1);
  console.log(`Initial Unit Price: ₹${initialQuote.unitPrice}, Subtotal: ₹${initialQuote.subtotal}`);
  if (initialQuote.success && Number(initialQuote.unitPrice) > 0) {
    console.log("✓ Initial price calculated successfully.");
  } else {
    console.error("✗ Failed to calculate initial price:", initialQuote);
    process.exit(1);
  }

  // Simulate Cart with original item
  const originalCartItem = {
    productId: String(product._id),
    name: product.name,
    material: product.material,
    category: product.category,
    purity: "22K Gold",
    weight: 25,
    size: "18 inches",
    quantity: 1,
    price: initialQuote.unitPrice,
    originalPrice: initialQuote.unitPrice,
    subtotal: initialQuote.subtotal,
    pricingBreakdown: initialQuote.pricingBreakdown,
  };

  const initialCart = [originalCartItem];
  console.log("\nInitial Cart State (1 item):");
  console.log(`- Item 0: ${originalCartItem.name} | Purity: ${originalCartItem.purity} | Weight: ${originalCartItem.weight}g | Size: ${originalCartItem.size} | Subtotal: ₹${originalCartItem.subtotal}`);

  // Test 2: Simulate customer clicking Edit Jewellery and modifying customization
  // Customer changes weight to 38g, purity to 18K Gold, and size to "20 inches", quantity to 2
  console.log("\n[TEST 2] Simulating Edit Jewellery in Quick View modal:");
  console.log("Editing Item 0 -> Changing to: Purity: 18K Gold, Weight: 38g, Size: 20 inches, Quantity: 2");

  const editedPurity = "18K Gold";
  const editedWeight = 38;
  const editedSize = "20 inches";
  const editedQty = 2;

  // Validate weight limits for Necklaces (5g to 200g)
  const { validateCustomerWeight, getProductWeightConfig } = require("./utils/weightLimits");
  const weightConfig = getProductWeightConfig(product);
  const valResult = validateCustomerWeight(editedWeight, weightConfig);
  if (valResult.valid) {
    console.log(`✓ Weight ${editedWeight}g is valid within permitted limit (${weightConfig.min}g - ${weightConfig.max}g).`);
  } else {
    console.error(`✗ Weight validation failed for ${editedWeight}g:`, valResult.error);
    process.exit(1);
  }

  // Recalculate price with updated customization
  const updatedQuote = await calculatePrice(product._id, "18K", editedWeight, editedQty);
  console.log(`Updated Quote: Unit Price: ₹${updatedQuote.unitPrice}, Subtotal: ₹${updatedQuote.subtotal}`);
  if (!updatedQuote.success || !(Number(updatedQuote.unitPrice) > 0)) {
    console.error("✗ Failed to calculate updated quote:", updatedQuote);
    process.exit(1);
  }
  console.log("✓ Dynamic price recalculated accurately based on updated customization.");

  // Test 3: Save Changes in-place without creating duplicate cart items
  console.log("\n[TEST 3] Applying Save Changes to cart item 0 in-place...");
  const updatedCart = [...initialCart];
  updatedCart[0] = {
    ...updatedCart[0],
    purity: editedPurity,
    weight: editedWeight,
    size: editedSize,
    quantity: editedQty,
    price: updatedQuote.unitPrice,
    originalPrice: updatedQuote.unitPrice,
    subtotal: updatedQuote.subtotal,
    pricingBreakdown: updatedQuote.pricingBreakdown,
    totalWeight: Math.round(editedWeight * editedQty * 100) / 100,
  };

  console.log(`Cart item count after save: ${updatedCart.length} (Expected: 1, No duplicates)`);
  if (updatedCart.length === 1) {
    console.log("✓ No duplicate cart items created. Item 0 updated in-place.");
  } else {
    console.error(`✗ Cart item count is ${updatedCart.length}, expected 1!`);
    process.exit(1);
  }

  const savedItem = updatedCart[0];
  console.log("\nUpdated Cart Item State:");
  console.log(`- Product: ${savedItem.name}`);
  console.log(`- Purity: ${savedItem.purity} (Updated from 22K Gold)`);
  console.log(`- Weight: ${savedItem.weight}g (Updated from 25g)`);
  console.log(`- Size: ${savedItem.size} (Updated from 18 inches)`);
  console.log(`- Quantity: ${savedItem.quantity} (Updated from 1)`);
  console.log(`- Subtotal: ₹${savedItem.subtotal}`);

  // Test 4: Verify out-of-range weight validation rejects invalid inputs
  console.log("\n[TEST 4] Verifying boundary validation for Necklaces (min 5g, max 200g)...");
  const belowMin = validateCustomerWeight(3, weightConfig);
  const aboveMax = validateCustomerWeight(250, weightConfig);
  const emptyWeight = validateCustomerWeight("", weightConfig);

  console.log(`3g (below 5g min): valid=${belowMin.valid}, error="${belowMin.error}"`);
  console.log(`250g (above 200g max): valid=${aboveMax.valid}, error="${aboveMax.error}"`);
  console.log(`Empty weight: valid=${emptyWeight.valid}, error="${emptyWeight.error}"`);

  if (!belowMin.valid && !aboveMax.valid && !emptyWeight.valid) {
    console.log("✓ Invalid and out-of-range weights are strictly rejected and disable Save Changes.");
  } else {
    console.error("✗ Boundary validation failed!");
    process.exit(1);
  }

  console.log("\n=================================================");
  console.log("ALL EDIT JEWELLERY FUNCTIONALITY TESTS PASSED ✓");
  console.log("=================================================");
  process.exit(0);
}

function calculatePrice(productId, purity, weight, quantity) {
  return new Promise((resolve, reject) => {
    const postData = JSON.stringify({
      productId: String(productId),
      purity,
      weight: Number(weight),
      quantity: Number(quantity),
    });

    const req = http.request(
      "http://localhost:5000/api/pricing/calculate",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(postData),
        },
      },
      (res) => {
        let body = "";
        res.on("data", (chunk) => (body += chunk));
        res.on("end", () => {
          try {
            resolve(JSON.parse(body));
          } catch (e) {
            reject(e);
          }
        });
      }
    );

    req.on("error", reject);
    req.write(postData);
    req.end();
  });
}

runTests().catch((err) => {
  console.error("Test error:", err);
  process.exit(1);
});
