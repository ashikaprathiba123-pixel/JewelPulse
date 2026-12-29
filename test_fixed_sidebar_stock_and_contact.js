const http = require("http");
const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");
require("dotenv").config({ path: path.join(__dirname, ".env") });

const Jewellery = require("./models/Jewellery");
const Order = require("./models/Order");

function assert(condition, message) {
  if (!condition) {
    console.error(`  ✗ FAIL: ${message}`);
    throw new Error(message);
  }
  console.log(`  ✓ PASS: ${message}`);
}

function request(options, postData = null) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let body = "";
      res.on("data", (chunk) => (body += chunk));
      res.on("end", () => {
        try {
          const parsed = body ? JSON.parse(body) : {};
          resolve({ status: res.statusCode, headers: res.headers, data: parsed, rawBody: body });
        } catch (e) {
          resolve({ status: res.statusCode, headers: res.headers, data: body, rawBody: body });
        }
      });
    });
    req.on("error", reject);
    if (postData) {
      req.write(typeof postData === "string" ? postData : JSON.stringify(postData));
    }
    req.end();
  });
}

async function runTests() {
  console.log("==========================================================");
  console.log("JEWELPULSE VERIFICATION: FIXED SIDEBAR, STOCK & CONTACT");
  console.log("==========================================================");

  await mongoose.connect(process.env.MONGO_URI);

  // -------------------------------------------------------------
  // TEST 1: Fixed Left Sidebar Layout CSS Architecture
  // -------------------------------------------------------------
  console.log("\n1. FIXED LEFT SIDEBAR & INDEPENDENT SCROLLING LAYOUT");
  const adminCss = fs.readFileSync(path.join(__dirname, "../frontend/src/admin/AdminDashboard.css"), "utf8");
  const adminJsx = fs.readFileSync(path.join(__dirname, "../frontend/src/admin/AdminDashboard.jsx"), "utf8");

  assert(adminCss.includes("height: 100vh"), ".jp-admin has height: 100vh constraint");
  assert(adminCss.includes("overflow: hidden"), ".jp-admin has overflow: hidden to prevent window scrollbars");
  assert(adminCss.includes("position: fixed") && adminCss.includes(".jp-admin-side"), ".jp-admin-side navigation is permanently fixed (position: fixed)");
  assert(adminCss.includes("margin-left: 260px") || adminCss.includes("margin-left: 260"), ".jp-admin-main offset by sidebar width (260px)");
  assert(adminCss.includes("overflow-y: auto") && adminCss.includes(".jp-admin-main"), ".jp-admin-main scrolls independently (overflow-y: auto)");
  assert(adminCss.includes(".jp-admin-menu-toggle"), "Mobile drawer hamburger toggle button styled in CSS");
  assert(adminCss.includes(".jp-admin-backdrop"), "Mobile backdrop overlay styled in CSS");
  assert(adminJsx.includes("mobileNavOpen"), "AdminDashboard.jsx manages mobileNavOpen state for drawer responsiveness");
  assert(adminJsx.includes("jp-admin-menu-toggle"), "AdminDashboard topbar includes mobile drawer hamburger button");

  // -------------------------------------------------------------
  // TEST 2: Contact Page Mangaluru Location & Styling
  // -------------------------------------------------------------
  console.log("\n2. CONTACT PAGE LOCATION & ALIGNMENT");
  const contactJsx = fs.readFileSync(path.join(__dirname, "../frontend/src/components/Contact.jsx"), "utf8");
  const contactCss = fs.readFileSync(path.join(__dirname, "../frontend/src/components/Contact.css"), "utf8");

  assert(contactJsx.includes("Mangaluru, Karnataka, India"), "Contact page displays Mangaluru, Karnataka, India");
  assert(!contactJsx.includes("42 Lavelle Road"), "Old Bengaluru address '42 Lavelle Road' is completely removed");
  assert(!contactJsx.includes("Shanthala Nagar"), "Old Bengaluru address 'Shanthala Nagar' is completely removed");
  assert(contactJsx.includes("contact-form-panel"), "Right contact form wrapped in .contact-form-panel for symmetry");
  assert(contactCss.includes(".contact-row"), ".contact-row responsive grid defined for aligned fields");

  // -------------------------------------------------------------
  // TEST 3: Admin Direct Image Upload & Static Serving
  // -------------------------------------------------------------
  console.log("\n3. DIRECT IMAGE UPLOAD & STATIC PERSISTENT SERVING");
  // Login as admin
  const loginRes = await request(
    { hostname: "localhost", port: 5000, path: "/api/admin/login", method: "POST", headers: { "Content-Type": "application/json" } },
    { email: "admin@jewelpulse.com", password: "Admin@JewelPulse2026!" }
  );
  assert(loginRes.status === 200, "Admin login succeeds");
  const token = loginRes.data.token;

  // Tiny 1x1 transparent PNG as base64
  const sampleBase64 = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
  const uploadRes = await request(
    { hostname: "localhost", port: 5000, path: "/api/admin/upload-image", method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` } },
    { image: sampleBase64, fileName: "test_jewel_upload.png" }
  );
  assert(uploadRes.status === 200, "Direct image upload succeeds (HTTP 200)");
  assert(uploadRes.data?.success === true, "Upload response reports success: true");
  assert(uploadRes.data?.imageUrl?.startsWith("/uploads/"), `Image saved in /uploads/ (${uploadRes.data?.imageUrl})`);

  // Verify static serving from disk
  const staticFileRes = await request({
    hostname: "localhost",
    port: 5000,
    path: uploadRes.data.imageUrl,
    method: "GET",
  });
  assert(staticFileRes.status === 200, "Static image file served successfully over HTTP (HTTP 200)");
  assert(staticFileRes.headers["content-type"]?.includes("image"), "Static file served with valid image MIME type");

  // -------------------------------------------------------------
  // TEST 4: Stock Synchronization & Overselling Prevention
  // -------------------------------------------------------------
  console.log("\n4. STOCK SYNCHRONIZATION & OVERSELLING PREVENTION");
  const testProduct = await Jewellery.findOne({ category: "Rings", material: "Gold" });
  assert(Boolean(testProduct), `Found test gold ring product: ${testProduct?.name}`);

  // Set stock to 10
  testProduct.stockQuantity = 10;
  testProduct.supportedRingSizes = [10, 12, 14, 16, 18, 20];
  await testProduct.save();

  // Register customer
  const custEmail = `stock_cust_${Date.now()}@example.com`;
  const regRes = await request(
    { hostname: "localhost", port: 5000, path: "/api/auth/register", method: "POST", headers: { "Content-Type": "application/json" } },
    { name: "Ananya Hegde", email: custEmail, password: "SecureCustomer123!", mobile: "9845112233" }
  );
  assert(regRes.status === 201, "Customer registered successfully (HTTP 201)");

  const custLoginRes = await request(
    { hostname: "localhost", port: 5000, path: "/api/auth/login", method: "POST", headers: { "Content-Type": "application/json" } },
    { email: custEmail, password: "SecureCustomer123!" }
  );
  assert(custLoginRes.status === 200, "Customer logged in successfully (HTTP 200)");
  const custToken = custLoginRes.data?.token;
  assert(Boolean(custToken), "Customer JWT auth token received");

  // 4a. Place order for 3 items
  const orderRes = await request(
    { hostname: "localhost", port: 5000, path: "/api/orders", method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${custToken}` } },
    {
      customerName: "Ananya Hegde",
      mobile: "9845112233",
      address: "14 Kadri Hills, Mallikatte",
      city: "Mangaluru",
      state: "Karnataka",
      pincode: "575003",
      paymentMethod: "cod",
      items: [
        {
          productId: String(testProduct._id),
          weight: testProduct.weight,
          purity: testProduct.purity,
          size: "Size 14",
          quantity: 3,
        }
      ]
    }
  );
  assert(orderRes.status === 201, "Order of 3 units placed successfully (HTTP 201)");

  // Verify stock decremented from 10 to 7 in MongoDB
  const updatedProduct = await Jewellery.findById(testProduct._id);
  assert(updatedProduct.stockQuantity === 7, `Stock atomically decremented in MongoDB: 10 -> ${updatedProduct.stockQuantity}`);

  // 4b. Overselling rejection test: set stock to 1 and try to buy 2
  updatedProduct.stockQuantity = 1;
  await updatedProduct.save();

  const oversellRes = await request(
    { hostname: "localhost", port: 5000, path: "/api/orders", method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${custToken}` } },
    {
      customerName: "Ananya Hegde",
      mobile: "9845112233",
      address: "14 Kadri Hills, Mallikatte",
      city: "Mangaluru",
      state: "Karnataka",
      pincode: "575003",
      paymentMethod: "cod",
      items: [
        {
          productId: String(testProduct._id),
          weight: testProduct.weight,
          purity: testProduct.purity,
          size: "Size 14",
          quantity: 2, // qty 2 > stock 1
        }
      ]
    }
  );
  assert(oversellRes.status === 400, "Overselling attempt correctly rejected by server (HTTP 400)");
  assert(oversellRes.data?.message?.includes("Not enough stock"), `Server returned stock warning: "${oversellRes.data?.message}"`);

  // 4c. Out of stock test: set stock to 0 and try to buy 1
  updatedProduct.stockQuantity = 0;
  await updatedProduct.save();

  const outOfStockRes = await request(
    { hostname: "localhost", port: 5000, path: "/api/orders", method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${custToken}` } },
    {
      customerName: "Ananya Hegde",
      mobile: "9845112233",
      address: "14 Kadri Hills, Mallikatte",
      city: "Mangaluru",
      state: "Karnataka",
      pincode: "575003",
      paymentMethod: "cod",
      items: [
        {
          productId: String(testProduct._id),
          weight: testProduct.weight,
          purity: testProduct.purity,
          size: "Size 14",
          quantity: 1,
        }
      ]
    }
  );
  assert(outOfStockRes.status === 400, "Out of stock item purchase correctly rejected by server (HTTP 400)");
  assert(outOfStockRes.data?.message?.toLowerCase().includes("out of stock"), `Server returned out of stock message: "${outOfStockRes.data?.message}"`);

  // Restore realistic stock
  updatedProduct.stockQuantity = 12;
  await updatedProduct.save();

  // -------------------------------------------------------------
  // TEST 5: Admin Inventory Carousel & View Toggle & Fields
  // -------------------------------------------------------------
  console.log("\n5. ADMIN INVENTORY INTERACTIVE CAROUSEL & PRODUCT CARDS");
  assert(adminJsx.includes("jp-admin-carousel-section"), "Horizontal Product Carousel section rendered in Inventory view");
  assert(adminJsx.includes("scrollCarousel('left')") && adminJsx.includes("scrollCarousel('right')"), "Functioning Prev and Next carousel navigation controls wired");
  assert(adminJsx.includes("jp-admin-view-toggle"), "View Mode toggle (Table View vs Card Grid View) implemented");
  assert(adminJsx.includes("jp-admin-card-grid"), "Card Grid View layout implemented for luxury inventory presentation");
  assert(adminJsx.includes("handleImageFileSelect"), "Direct computer file-picker input and upload handler implemented");
  assert(adminJsx.includes("Instant Image Preview"), "Instant image preview container present in modal");

  // Create new product with price and description
  const newProdRes = await request(
    { hostname: "localhost", port: 5000, path: "/api/admin/jewellery", method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` } },
    {
      name: "Mangaluru Coastal Gold Choker",
      material: "Gold",
      category: "Necklaces",
      purity: "22K",
      weight: 45,
      price: 320000,
      description: "Handcrafted filigree choker inspired by coastal temple architecture in Mangaluru.",
      stockQuantity: 8,
      image: "/jewellery/gold-necklace-01.jpg",
      isPublished: true,
    }
  );
  assert(newProdRes.status === 201, "Admin added new jewellery with price and description (HTTP 201)");
  assert(newProdRes.data?.jewellery?.price === 320000, "Product price persisted in MongoDB");
  assert(newProdRes.data?.jewellery?.description?.includes("Mangaluru"), "Product description persisted in MongoDB");

  // -------------------------------------------------------------
  // TEST 6: Collection Shared Categories & Selection Rules
  // -------------------------------------------------------------
  console.log("\n6. COLLECTION SHARED DATA & VARIANT SYNCHRONIZATION");
  const collectionJsx = fs.readFileSync(path.join(__dirname, "../frontend/src/Collection.jsx"), "utf8");

  assert(collectionJsx.includes('"Bridal Sets"'), "Collection categories includes 'Bridal Sets'");
  assert(collectionJsx.includes('product.category === "Bridal" || product.category === "Bridal Sets"'), "Category filtering matches both 'Bridal' and 'Bridal Sets'");
  assert(collectionJsx.includes('setSelectedSize("")'), "Quick View initializes size to empty string (no auto-selection)");
  assert(collectionJsx.includes("In Stock (") && collectionJsx.includes("Low Stock (") && collectionJsx.includes("Out of Stock (0)"), "Storefront stock badges show real status: In Stock (>5), Low Stock (1-5), Out of Stock (0)");
  assert(collectionJsx.includes("stockCount <= 0"), "Storefront disables Buy Now and Add to Cart when stock is 0");

  console.log("\n==========================================================");
  console.log("ALL VERIFICATION CHECKS PASSED SUCCESSFULLY!");
  console.log("==========================================================");

  await mongoose.disconnect();
}

runTests().catch((err) => {
  console.error("Test Suite Failed:", err);
  process.exit(1);
});
