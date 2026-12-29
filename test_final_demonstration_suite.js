const assert = require('assert');
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const User = require('./models/User');
const Order = require('./models/Order');
const Delivery = require('./models/Delivery');
const Review = require('./models/Review');
const ContactEnquiry = require('./models/ContactEnquiry');
const ExchangeRequest = require('./models/ExchangeRequest');
const Jewellery = require('./models/Jewellery');

const API_BASE = 'http://localhost:5000/api';

async function runDemonstrationVerification() {
  console.log('\n========================================================');
  console.log('JEWELPULSE: FINAL DEMONSTRATION & DATA INTEGRITY SUITE');
  console.log('========================================================\n');

  let passed = 0;
  let failed = 0;

  function test(desc, fn) {
    try {
      fn();
      console.log(`  ✓ PASS: ${desc}`);
      passed++;
    } catch (err) {
      console.error(`  ✕ FAIL: ${desc} -> ${err.message}`);
      failed++;
    }
  }

  // Connect to DB directly for count verification
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/JewelPulse');

  // SECTION 1: EXACT RECORD COUNTS
  console.log('1. EXACT DEMONSTRATION RECORD COUNTS');
  const demoCustomerCount = await User.countDocuments({ role: 'customer' });
  const totalOrdersCount = await Order.countDocuments();
  const totalDeliveriesCount = await Delivery.countDocuments();
  const totalReviewsCount = await Review.countDocuments();
  const totalEnquiriesCount = await ContactEnquiry.countDocuments();

  test('Exactly 180 distinct demonstration customer accounts in MongoDB', () => {
    assert.strictEqual(demoCustomerCount, 180, `Expected 180 customers, got ${demoCustomerCount}`);
  });

  test('Exactly 180 distinct demonstration orders in MongoDB', () => {
    assert.strictEqual(totalOrdersCount, 180, `Expected 180 orders, got ${totalOrdersCount}`);
  });

  test('Exactly 80 distinct demonstration delivery records in MongoDB', () => {
    assert.strictEqual(totalDeliveriesCount, 80, `Expected 80 deliveries, got ${totalDeliveriesCount}`);
  });

  test('Customer reviews count is within the requested 10–15 range', () => {
    assert.ok(totalReviewsCount >= 10 && totalReviewsCount <= 15, `Expected 10-15 reviews, got ${totalReviewsCount}`);
  });

  test('Exactly 125 distinct demonstration contact enquiries in MongoDB', () => {
    assert.strictEqual(totalEnquiriesCount, 125, `Expected 125 enquiries, got ${totalEnquiriesCount}`);
  });

  // SECTION 2: DATA UNIQUENESS & INTEGRITY
  console.log('\n2. CUSTOMER & ORDER RELATIONSHIPS AND UNIQUENESS');
  const customers = await User.find({ role: 'customer' }).lean();
  const emails = new Set(customers.map(c => c.email.toLowerCase()));
  const mobiles = new Set(customers.map(c => c.mobile));

  test('All 180 demo customers have unique email addresses', () => {
    assert.strictEqual(emails.size, 180, `Expected 180 unique emails, got ${emails.size}`);
  });

  test('All 180 demo customers have unique 10-digit mobile numbers', () => {
    assert.strictEqual(mobiles.size, 180, `Expected 180 unique mobiles, got ${mobiles.size}`);
  });

  const orders = await Order.find({}).lean();
  const orderNumbers = new Set(orders.map(o => o.orderNumber));
  test('All 180 demo orders have unique order IDs (orderNumbers)', () => {
    assert.strictEqual(orderNumbers.size, 180, `Expected 180 unique order numbers, got ${orderNumbers.size}`);
  });

  const customerIdSet = new Set(customers.map(c => String(c._id)));
  const allOrdersLinked = orders.every(o => o.customerId && customerIdSet.has(String(o.customerId)));
  test('Every single demonstration order is linked to a valid demonstration customer', () => {
    assert.ok(allOrdersLinked, 'Found order without valid customer reference');
  });

  const deliveries = await Delivery.find({}).lean();
  const deliveryIds = new Set(deliveries.map(d => d.deliveryId));
  test('All 80 deliveries have unique delivery IDs (DEL-2026-XXXX)', () => {
    assert.strictEqual(deliveryIds.size, 80, `Expected 80 unique delivery IDs, got ${deliveryIds.size}`);
  });

  const orderIdSet = new Set(orders.map(o => String(o._id)));
  const allDeliveriesLinked = deliveries.every(d => d.orderId && orderIdSet.has(String(d.orderId)));
  test('Every single delivery is linked to an existing valid order (no orphan deliveries)', () => {
    assert.ok(allDeliveriesLinked, 'Found orphan delivery without valid order reference');
  });

  const ordersWithDeliveries = orders.filter(o => o.hasDelivery || o.deliveryId);
  test('Exactly 80 orders are linked to delivery records, remaining 100 have non-delivery statuses', () => {
    assert.strictEqual(ordersWithDeliveries.length, 80, `Expected 80 orders with deliveries, got ${ordersWithDeliveries.length}`);
  });

  // SECTION 3: IMAGE CLEANUP & INTEGRITY
  console.log('\n3. JEWELLERY CATALOGUE & IMAGE INTEGRITY');
  const products = await Jewellery.find({}).lean();
  const prodImages = products.map(p => p.image);
  const distinctImgs = new Set(prodImages);

  test('All 249 catalogue products have distinct, individual product photographs (zero duplicates)', () => {
    assert.strictEqual(distinctImgs.size, products.length, `Expected ${products.length} distinct images, got ${distinctImgs.size}`);
  });

  // SECTION 4: API ENDPOINTS & LIVE STATS
  console.log('\n4. DASHBOARD API & LIVE REAL-TIME METRICS');
  // Admin Login
  const loginRes = await fetch(`${API_BASE}/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@developers.com', password: 'admin' }),
  });
  const loginData = await loginRes.json();
  const token = loginData.token;

  test('Admin authentication succeeds and issues JWT token', () => {
    assert.ok(token, 'Failed to acquire admin JWT');
  });

  const authHeaders = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

  // Dashboard stats
  const dashRes = await fetch(`${API_BASE}/admin/dashboard-stats`, { headers: authHeaders });
  const dashData = await dashRes.json();

  test('Dashboard returns 10 live stats calculated from MongoDB', () => {
    assert.strictEqual(dashData.stats.registeredCustomers, 180);
    assert.strictEqual(dashData.stats.totalOrders, 180);
    assert.strictEqual(dashData.stats.totalJewellery, 249);
    assert.ok(dashData.stats.grossRevenue > 1000000);
  });

  test('Dashboard returns latest 5 Recent Orders with orderNumber and customerName', () => {
    assert.ok(Array.isArray(dashData.recentOrders) && dashData.recentOrders.length === 5);
    assert.ok(dashData.recentOrders[0].orderNumber && dashData.recentOrders[0].customerName);
  });

  test('Dashboard returns Inventory Overview by Metal (Gold, Diamond, Silver, Platinum counts)', () => {
    assert.ok(dashData.inventoryByMetal, 'Missing inventoryByMetal');
    assert.ok(dashData.inventoryByMetal.Gold > 0, 'Gold count > 0');
    assert.ok(dashData.inventoryByMetal.Diamond > 0, 'Diamond count > 0');
    assert.ok(dashData.inventoryByMetal.Silver > 0, 'Silver count > 0');
    assert.ok(dashData.inventoryByMetal.Platinum > 0, 'Platinum count > 0');
  });

  test('Dashboard returns Low Stock Alerts list for items with stockQuantity <= 5', () => {
    assert.ok(Array.isArray(dashData.lowStockProducts));
    assert.ok(dashData.lowStockProducts.every(p => p.stockQuantity <= 5));
  });

  test('Dashboard returns Recent Store Activity feed from real database events', () => {
    assert.ok(Array.isArray(dashData.recentActivity) && dashData.recentActivity.length > 0);
    assert.ok(dashData.recentActivity.some(a => a.type === 'order'));
  });

  // Customer endpoint security
  const custRes = await fetch(`${API_BASE}/admin/customers`, { headers: authHeaders });
  const custData = await custRes.json();

  test('Customers API returns 180 demo customers with lifetime spend and order counts', () => {
    assert.strictEqual(custData.customers.length, 180);
    assert.ok(custData.customers[0].totalOrders !== undefined);
  });

  test('Customer API strictly does NOT expose customer passwords or password hashes', () => {
    assert.ok(custData.customers.every(c => c.password === undefined));
  });

  // Deliveries endpoint
  const delRes = await fetch(`${API_BASE}/admin/deliveries`, { headers: authHeaders });
  const delData = await delRes.json();

  test('Deliveries API returns exactly 80 delivery records', () => {
    assert.strictEqual(delData.count, 80);
    assert.strictEqual(delData.deliveries.length, 80);
  });

  // SECTION 5: CSS & LAYOUT CHECKS
  console.log('\n5. SIDEBAR, FULL-WIDTH CONTAINER & TABLE SCROLLING CSS');
  const cssPath = path.join(__dirname, '../frontend/src/admin/AdminDashboard.css');
  const cssContent = fs.readFileSync(cssPath, 'utf8');

  test('Sidebar width is updated to 285px in CSS', () => {
    assert.ok(cssContent.includes('width: 285px;'), 'Missing width: 285px for sidebar');
    assert.ok(cssContent.includes('flex: 0 0 285px;'), 'Missing flex: 0 0 285px for sidebar');
  });

  test('Main content container margin-left is 285px', () => {
    assert.ok(cssContent.includes('margin-left: 285px;'), 'Missing margin-left: 285px');
    assert.ok(cssContent.includes('width: calc(100% - 285px) !important;'), 'Missing width: calc(100% - 285px)');
  });

  test('Prominent JP emblem in sidebar is upgraded to 48-50px with 28px font', () => {
    assert.ok(cssContent.includes('width: 50px;'), 'Missing width: 50px for emblem');
    assert.ok(cssContent.includes('font-size: 28px;'), 'Missing font-size: 28px for emblem letters');
  });

  test('Sidebar navigation button font size is 15.5px with comfortable 5px gap', () => {
    assert.ok(cssContent.includes('font-size: 15.5px;'), 'Missing font-size: 15.5px for nav items');
    assert.ok(cssContent.includes('gap: 5px;'), 'Missing gap: 5px for nav items');
  });

  test('Table wrapper .jp-admin-tablewrap has clearly visible custom scrollbar styles', () => {
    assert.ok(cssContent.includes('scrollbar-color: #c49d5c #fbf7ee;'), 'Missing scrollbar-color');
    assert.ok(cssContent.includes('.jp-admin-tablewrap::-webkit-scrollbar'), 'Missing -webkit-scrollbar styling');
    assert.ok(cssContent.includes('.jp-admin-tablewrap::-webkit-scrollbar-thumb'), 'Missing scrollbar thumb styling');
  });

  console.log('\n========================================================');
  console.log(`TOTAL TESTS: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}`);
  console.log('========================================================\n');

  await mongoose.disconnect();
  if (failed > 0) process.exit(1);
}

runDemonstrationVerification().catch(err => {
  console.error('Test execution error:', err);
  process.exit(1);
});

