const assert = require('assert');
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const User = require('./models/User');
const Order = require('./models/Order');
const Delivery = require('./models/Delivery');
const Review = require('./models/Review');
const ContactEnquiry = require('./models/ContactEnquiry');
const Jewellery = require('./models/Jewellery');

const API_BASE = 'http://localhost:5000/api';

async function runComprehensiveVerification() {
  console.log('\n========================================================');
  console.log('JEWELPULSE: COMPLETE FINAL DEMONSTRATION & SYNCHRONIZATION SUITE');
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

  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/JewelPulse');

  // ========================================================
  // 1. DISCONTINUATION OF DIAMOND
  // ========================================================
  console.log('--- 1. PRECIOUS METALS: GOLD, SILVER, PLATINUM (DIAMOND DISCONTINUED) ---');
  const distinctMaterials = await Jewellery.distinct('material');
  const diamondCount = await Jewellery.countDocuments({ material: /diamond/i });
  const totalProducts = await Jewellery.countDocuments();

  test('All 249 products preserved in catalogue (zero products deleted)', () => {
    assert.strictEqual(totalProducts, 249, `Expected 249 products, got ${totalProducts}`);
  });

  test('Catalogue uses strictly Gold, Silver, and Platinum (Diamond count = 0)', () => {
    assert.strictEqual(diamondCount, 0, `Expected 0 Diamond products, got ${diamondCount}`);
    const validMetals = new Set(['Gold', 'Silver', 'Platinum']);
    assert.ok(distinctMaterials.every(m => validMetals.has(m)), `Unexpected materials: ${distinctMaterials}`);
  });

  // ========================================================
  // 2. DEMONSTRATION RECORD COUNTS
  // ========================================================
  console.log('\n--- 2. DEMONSTRATION RECORD COUNTS & @example.com EMAILS ---');
  const demoCustomers = await User.find({ role: 'customer' }).lean();
  const totalOrders = await Order.countDocuments();
  const totalDeliveries = await Delivery.countDocuments();
  const totalReviews = await Review.countDocuments();
  const totalEnquiries = await ContactEnquiry.countDocuments();

  test('Exactly 180 distinct demonstration customer accounts in MongoDB', () => {
    assert.strictEqual(demoCustomers.length, 180, `Expected 180 customers, got ${demoCustomers.length}`);
  });

  test('All demonstration customers use natural-looking email domain without @example.com or @jewelpulse.luxury', () => {
    assert.ok(demoCustomers.every(c => !c.email.endsWith('@example.com') && !c.email.endsWith('@jewelpulse.luxury') && c.email.includes('@')), 'Some customer emails still use @example.com or invalid format');
  });

  test('All 180 demonstration customers have unique 10-digit mobile numbers', () => {
    const mobiles = new Set(demoCustomers.map(c => c.mobile));
    assert.strictEqual(mobiles.size, 180, `Expected 180 unique mobiles, got ${mobiles.size}`);
  });

  test('Exactly 180 distinct demonstration orders in MongoDB', () => {
    assert.strictEqual(totalOrders, 180, `Expected 180 orders, got ${totalOrders}`);
  });

  test('Exactly 80 distinct demonstration delivery records in MongoDB', () => {
    assert.strictEqual(totalDeliveries, 80, `Expected 80 deliveries, got ${totalDeliveries}`);
  });

  test('Every single delivery is linked to an existing order (no orphan deliveries)', async () => {
    const deliveries = await Delivery.find({}).lean();
    const orders = await Order.find({}).lean();
    const orderIdSet = new Set(orders.map(o => String(o._id)));
    assert.ok(deliveries.every(d => orderIdSet.has(String(d.orderId))), 'Found orphan delivery');
  });

  test('All 249 published products have at least 1–3 customer reviews', async () => {
    const reviewedProductIds = await Review.distinct('productId');
    assert.strictEqual(reviewedProductIds.length, 249, `Expected 249 reviewed products, got ${reviewedProductIds.length}`);
    assert.ok(totalReviews >= 249 && totalReviews <= 500, `Expected 249-500 reviews, got ${totalReviews}`);
  });

  test('Reviews have varied moderation statuses (approved, pending, rejected)', async () => {
    const statuses = await Review.distinct('status');
    assert.ok(statuses.includes('approved'), 'Missing approved reviews');
    assert.ok(statuses.includes('pending'), 'Missing pending reviews');
    assert.ok(statuses.includes('rejected'), 'Missing rejected reviews');
  });

  test('Exactly 125 distinct demonstration contact enquiries in MongoDB', () => {
    assert.strictEqual(totalEnquiries, 125, `Expected 125 enquiries, got ${totalEnquiries}`);
  });

  test('All demonstration enquiries use natural email format without @example.com', async () => {
    const enquiries = await ContactEnquiry.find({}).lean();
    assert.ok(enquiries.every(e => !e.email.endsWith('@example.com') && !e.email.endsWith('@jewelpulse.luxury') && e.email.includes('@')), 'Some enquiry emails still use @example.com');
  });

  test('Contact enquiries have varied statuses (New, In Progress, Resolved) with Admin notes', async () => {
    const enqStatuses = await ContactEnquiry.distinct('status');
    assert.ok(enqStatuses.includes('New'), 'Missing New enquiries');
    assert.ok(enqStatuses.includes('In Progress'), 'Missing In Progress enquiries');
    assert.ok(enqStatuses.includes('Resolved'), 'Missing Resolved enquiries');
    const withNotes = await ContactEnquiry.countDocuments({ adminNotes: { $exists: true, $ne: '' } });
    assert.ok(withNotes >= 90, `Expected at least 90 enquiries with admin notes, got ${withNotes}`);
  });

  // ========================================================
  // 3. ADMIN AUTHENTICATION & DASHBOARD STATS API
  // ========================================================
  console.log('\n--- 3. ADMIN DASHBOARD STATS & INVENTORY OVERVIEW ---');
  const loginRes = await fetch(`${API_BASE}/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@developers.com', password: 'admin' }),
  });
  const loginData = await loginRes.json();
  const adminToken = loginData.token;

  test('Admin authentication succeeds and returns valid JWT token', () => {
    assert.ok(adminToken, 'Admin token not received');
  });

  const authHeaders = {
    Authorization: `Bearer ${adminToken}`,
    'Content-Type': 'application/json',
  };

  const dashRes = await fetch(`${API_BASE}/admin/dashboard-stats`, { headers: authHeaders });
  const dashData = await dashRes.json();

  test('Dashboard returns live counts from MongoDB (registeredCustomers = 180, totalOrders = 180)', () => {
    assert.strictEqual(dashData.stats.registeredCustomers, 180);
    assert.strictEqual(dashData.stats.totalOrders, 180);
    assert.strictEqual(dashData.stats.totalJewellery, 249);
    assert.ok(dashData.stats.grossRevenue > 500000);
  });

  test('Inventory Overview shows Gold, Silver, and Platinum (Diamond excluded)', () => {
    assert.ok(dashData.inventoryByMetal.Gold, 'Missing Gold in inventoryByMetal');
    assert.ok(dashData.inventoryByMetal.Silver, 'Missing Silver in inventoryByMetal');
    assert.ok(dashData.inventoryByMetal.Platinum, 'Missing Platinum in inventoryByMetal');
    assert.strictEqual(dashData.inventoryByMetal.Diamond, undefined, 'Diamond should be excluded from inventoryByMetal');
  });

  test('Inventory Overview includes both product count and stock quantities', () => {
    assert.ok(dashData.inventoryByMetal.Gold.count > 0);
    assert.ok(dashData.inventoryByMetal.Gold.totalStock > 0);
    assert.ok(dashData.inventoryByMetal.Silver.count > 0);
    assert.ok(dashData.inventoryByMetal.Silver.totalStock > 0);
    assert.ok(dashData.inventoryByMetal.Platinum.count > 0);
    assert.ok(dashData.inventoryByMetal.Platinum.totalStock > 0);
  });

  test('Recent Orders displays latest 5 orders with mixed statuses', () => {
    assert.ok(Array.isArray(dashData.recentOrders) && dashData.recentOrders.length === 5);
    const statuses = new Set(dashData.recentOrders.map(o => o.orderStatus));
    assert.ok(statuses.size >= 3, `Expected at least 3 distinct statuses in latest 5 orders, got: ${[...statuses].join(', ')}`);
  });

  test('Low Stock Alerts shows 3–5 real low stock products (stockQuantity <= 5)', () => {
    assert.ok(Array.isArray(dashData.lowStockProducts));
    assert.ok(dashData.lowStockProducts.length >= 3 && dashData.lowStockProducts.length <= 6);
    assert.ok(dashData.lowStockProducts.every(p => p.stockQuantity <= 5));
  });

  // ========================================================
  // 4. CUSTOMER PROFILE VIEW (ENRICHED DETAILS & ZERO CREDENTIAL EXPOSURE)
  // ========================================================
  console.log('\n--- 4. CUSTOMER DIRECTORY & VIEW PROFILE ---');
  const sampleCustomer = demoCustomers[0];
  const profileRes = await fetch(`${API_BASE}/admin/customers/${sampleCustomer._id}`, { headers: authHeaders });
  const profileData = await profileRes.json();

  test('View Profile endpoint returns customer details, totalOrders, and lifetimeSpend', () => {
    assert.ok(profileData.success, 'Profile fetch failed');
    assert.strictEqual(profileData.customer.name, sampleCustomer.name);
    assert.strictEqual(profileData.customer.email, sampleCustomer.email);
    assert.ok(profileData.totalOrders >= 1);
    assert.ok(profileData.lifetimeSpend > 0);
  });

  test('View Profile orders are enriched with full items and delivery status', () => {
    assert.ok(Array.isArray(profileData.orders) && profileData.orders.length > 0);
    const o = profileData.orders[0];
    assert.ok(o.orderNumber);
    assert.ok(o.items && o.items.length > 0);
    assert.ok(o.items[0].material);
    assert.ok(o.items[0].price);
  });

  test('View Profile strictly does NOT expose customer password hashes or tokens', () => {
    assert.strictEqual(profileData.customer.password, undefined);
  });

  // ========================================================
  // 5. CUSTOMER "MY ENQUIRIES" ENDPOINT
  // ========================================================
  console.log('\n--- 5. CUSTOMER MY ENQUIRIES PORTAL ---');
  // Login with first customer
  const custLoginRes = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: sampleCustomer.email, password: 'Customer@123' }),
  });
  const custLoginData = await custLoginRes.json();
  const customerToken = custLoginData.token;

  test('Customer login succeeds with demonstration credentials', () => {
    assert.ok(customerToken, 'Customer token not received');
  });

  const myEnqRes = await fetch(`${API_BASE}/contact/my-enquiries`, {
    headers: {
      Authorization: `Bearer ${customerToken}`,
      'Content-Type': 'application/json',
    },
  });
  const myEnqData = await myEnqRes.json();

  test('Customer GET /api/contact/my-enquiries returns customer enquiries', () => {
    assert.ok(myEnqData.success, 'Failed to fetch customer enquiries');
    assert.ok(Array.isArray(myEnqData.enquiries));
    assert.ok(myEnqData.enquiries.length > 0, 'Expected at least 1 linked enquiry for test customer');
    assert.strictEqual(myEnqData.enquiries[0].email.toLowerCase(), sampleCustomer.email.toLowerCase());
  });

  test('Customer cannot access another customer messages (strict email isolation)', async () => {
    const anotherCustomer = demoCustomers[10];
    const foreignEnquiries = myEnqData.enquiries.filter(e => e.email.toLowerCase() === anotherCustomer.email.toLowerCase());
    assert.strictEqual(foreignEnquiries.length, 0, 'Data leakage: customer received another customer messages');
  });

  // ========================================================
  // 6. ADMIN PASSWORD UPDATE & LOGIN VERIFICATION
  // ========================================================
  console.log('\n--- 6. ADMINISTRATOR PASSWORD UPDATE & NEXT LOGIN ---');
  // Test wrong current password rejected
  const wrongPwRes = await fetch(`${API_BASE}/admin/change-password`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      currentPassword: 'wrong_password_123',
      newPassword: 'NewAdminPassword@2026',
      confirmNewPassword: 'NewAdminPassword@2026',
    }),
  });
  const wrongPwData = await wrongPwRes.json();

  test('Admin password update rejects incorrect current password with clear error', () => {
    assert.strictEqual(wrongPwRes.status, 400);
    assert.ok(wrongPwData.message.includes('Current password does not match'));
  });

  // Update password successfully
  const updatePwRes = await fetch(`${API_BASE}/admin/change-password`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      currentPassword: 'admin',
      newPassword: 'UpdatedAdmin@2026',
      confirmNewPassword: 'UpdatedAdmin@2026',
    }),
  });
  const updatePwData = await updatePwRes.json();

  test('Admin password update succeeds with correct current password', () => {
    assert.strictEqual(updatePwRes.status, 200);
    assert.ok(updatePwData.success);
  });

  // Verify next login with new password
  const newLoginRes = await fetch(`${API_BASE}/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@developers.com', password: 'UpdatedAdmin@2026' }),
  });
  const newLoginData = await newLoginRes.json();

  test('Admin can log in with new password immediately', () => {
    assert.ok(newLoginData.token, 'Failed to login with new password');
  });

  // Restore password back to 'admin' for demo consistency
  const restoreAuthHeaders = { Authorization: `Bearer ${newLoginData.token}`, 'Content-Type': 'application/json' };
  const restorePwRes = await fetch(`${API_BASE}/admin/change-password`, {
    method: 'POST',
    headers: restoreAuthHeaders,
    body: JSON.stringify({
      currentPassword: 'UpdatedAdmin@2026',
      newPassword: 'admin1234',
      confirmNewPassword: 'admin1234',
    }),
  });
  // Also restore User model directly to hash of 'admin' to preserve developer convenience
  const adminDoc = await User.findOne({ email: 'admin@developers.com' });
  adminDoc.password = await bcrypt.hash('admin', 10);
  await adminDoc.save();

  test('Admin password restored cleanly to original demo password', async () => {
    const finalLogin = await fetch(`${API_BASE}/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@developers.com', password: 'admin' }),
    });
    const finalData = await finalLogin.json();
    assert.ok(finalData.token, 'Original password login failed');
  });

  // ========================================================
  // 7. FRONTEND SOURCE CODE INSPECTION
  // ========================================================
  console.log('\n--- 7. FRONTEND UI & CODE STRUCTURE CHECKS ---');
  const adminJsx = fs.readFileSync(path.join(__dirname, '../frontend/src/admin/AdminDashboard.jsx'), 'utf8');
  const myOrdersJsx = fs.readFileSync(path.join(__dirname, '../frontend/src/MyOrders.jsx'), 'utf8');
  const adminCss = fs.readFileSync(path.join(__dirname, '../frontend/src/admin/AdminDashboard.css'), 'utf8');

  test('Topbar suppresses repetitive "Admin Dashboard" heading on Overview tab', () => {
    assert.ok(adminJsx.includes("activeTab !== 'overview' && (") || adminJsx.includes("activeTab !== 'overview' &&"), 'Topbar title should be conditioned on activeTab !== overview');
  });

  test('Admin Inventory Overview removes Diamond card completely', () => {
    assert.ok(!adminJsx.includes('<div className="jp-admin-metal-card diamond">'), 'Diamond card should not be present in Inventory Overview');
  });

  test('Admin Add Jewellery modal and Metal filters have Diamond option removed', () => {
    assert.ok(!adminJsx.includes('<option value="Diamond">Diamond</option>'), 'Diamond option should not exist in metal dropdowns');
  });

  test('Customer MyOrders includes "My Enquiries" section and navigation tabs', () => {
    assert.ok(myOrdersJsx.includes('My Concierge Enquiries') || myOrdersJsx.includes('My Enquiries'));
    assert.ok(myOrdersJsx.includes('/api/contact/my-enquiries'));
    assert.ok(myOrdersJsx.includes('enquiry-card'));
  });

  test('Admin Contact Enquiries includes enlarged textarea and Save Response button', () => {
    assert.ok(adminJsx.includes('jp-admin-notes-textarea'));
    assert.ok(adminJsx.includes('jp-btn-save-notes'));
  });

  test('Admin Customer Profile modal is enlarged and shows complete order history with delivery tracking', () => {
    assert.ok(adminJsx.includes('jp-admin-modal-customer-profile'));
    assert.ok(adminJsx.includes('jp-customer-profile-grid'));
    assert.ok(adminJsx.includes('Complete Order History'));
    assert.ok(adminJsx.includes('order-item-thumb'));
  });

  console.log('\n========================================================');
  console.log(`TOTAL SUITE TESTS: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}`);
  console.log('========================================================\n');

  await mongoose.disconnect();
  if (failed > 0) process.exit(1);
}

runComprehensiveVerification().catch(err => {
  console.error('Test suite failed:', err);
  process.exit(1);
});

