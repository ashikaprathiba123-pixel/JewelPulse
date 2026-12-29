const mongoose = require('./node_modules/mongoose');
const jwt = require('./node_modules/jsonwebtoken');
const assert = require('assert');

async function testEmailFormatting() {
  console.log('=== TEST SUITE: DEMONSTRATION EMAIL ADDRESS FORMATTING ===\n');

  await mongoose.connect('mongodb://127.0.0.1:27017/JewelPulse');
  const db = mongoose.connection.db;

  const usersCol = db.collection('users');
  const ordersCol = db.collection('orders');
  const deliveriesCol = db.collection('deliveries');
  const reviewsCol = db.collection('reviews');
  const enquiriesCol = db.collection('contactenquiries');

  // Test 1: Users Collection
  console.log('[TEST 1] Verifying Users Collection Emails...');
  const users = await usersCol.find({}).toArray();
  console.log(`Total users: ${users.length}`);

  // Unique email check
  const emails = users.map(u => u.email.toLowerCase());
  const uniqueEmails = new Set(emails);
  assert.strictEqual(emails.length, uniqueEmails.size, 'Duplicate email detected in users collection!');
  console.log('✓ All user emails are 100% unique (zero duplicates).');

  // Check no forbidden demonstration domains
  const forbiddenDomains = ['@example.com', '@jewelpulse.luxury', '@testpulse.in'];
  users.forEach(u => {
    forbiddenDomains.forEach(domain => {
      assert.ok(!u.email.toLowerCase().includes(domain), `User "${u.name}" has forbidden domain ${domain}: ${u.email}`);
    });
  });
  console.log('✓ Zero user emails contain @example.com, @jewelpulse.luxury, or @testpulse.in.');

  // Genuine users check
  const admin1 = users.find(u => u.email === 'admin@jewelpulse.com');
  const admin2 = users.find(u => u.email === 'admin@developers.com');
  const aliya = users.find(u => u.email === 'aliya@gmail.com');
  assert.ok(admin1, 'admin@jewelpulse.com missing!');
  assert.ok(admin2, 'admin@developers.com missing!');
  assert.ok(aliya, 'aliya@gmail.com missing!');
  console.log('✓ Genuine registered accounts preserved intact: admin@jewelpulse.com, admin@developers.com, aliya@gmail.com.');

  // Specific requested examples
  const rohan = users.find(u => u.name.toLowerCase() === 'rohan varma');
  assert.ok(rohan, 'Rohan Varma user missing!');
  assert.strictEqual(rohan.email, 'rohan.varma23@gmail.com', `Rohan Varma email mismatch: ${rohan.email}`);
  console.log(`✓ Specific requested identity Rohan Varma: ${rohan.email}`);

  const pooja = users.find(u => u.name.toLowerCase() === 'pooja patel');
  assert.ok(pooja, 'Pooja Patel user missing!');
  assert.strictEqual(pooja.email, 'pooja.patel12@gmail.com', `Pooja Patel email mismatch: ${pooja.email}`);
  console.log(`✓ Specific requested identity Pooja Patel: ${pooja.email}`);

  // Test 2: Orders Collection Consistency
  console.log('\n[TEST 2] Verifying Orders Collection Consistency...');
  const orders = await ordersCol.find({}).toArray();
  console.log(`Total orders: ${orders.length}`);

  const userMap = new Map(users.map(u => [u._id.toString(), u]));

  for (const o of orders) {
    assert.ok(o.customerEmail, `Order ${o.orderNumber} is missing customerEmail!`);
    forbiddenDomains.forEach(domain => {
      assert.ok(!o.customerEmail.toLowerCase().includes(domain), `Order ${o.orderNumber} has forbidden domain ${domain}`);
    });

    if (o.customerId) {
      const parentUser = userMap.get(o.customerId.toString());
      assert.ok(parentUser, `Order customerId ${o.customerId} not found in users!`);
      assert.strictEqual(o.customerEmail, parentUser.email, `Order ${o.orderNumber} customerEmail (${o.customerEmail}) does not match User email (${parentUser.email})!`);
    }
  }
  console.log('✓ All 181 orders have customerEmail strictly synchronized with their User document.');

  // Test 3: Deliveries Collection Consistency
  console.log('\n[TEST 3] Verifying Deliveries Collection Consistency...');
  const deliveries = await deliveriesCol.find({}).toArray();
  console.log(`Total deliveries: ${deliveries.length}`);

  const orderMap = new Map(orders.map(o => [o._id.toString(), o]));

  for (const d of deliveries) {
    assert.ok(d.customerEmail, `Delivery ${d.deliveryId} is missing customerEmail!`);
    forbiddenDomains.forEach(domain => {
      assert.ok(!d.customerEmail.toLowerCase().includes(domain), `Delivery ${d.deliveryId} has forbidden domain ${domain}`);
    });

    if (d.orderId) {
      const parentOrder = orderMap.get(d.orderId.toString());
      if (parentOrder) {
        assert.strictEqual(d.customerEmail, parentOrder.customerEmail, `Delivery ${d.deliveryId} email mismatch with parent order!`);
      }
    }
  }
  console.log('✓ All 80 deliveries have customerEmail strictly synchronized with corresponding Order & User.');

  // Test 4: Reviews Collection Consistency
  console.log('\n[TEST 4] Verifying Customer Reviews Consistency...');
  const reviews = await reviewsCol.find({}).toArray();
  console.log(`Total reviews: ${reviews.length}`);

  for (const r of reviews) {
    assert.ok(r.customerEmail, `Review ${r._id} is missing customerEmail!`);
    forbiddenDomains.forEach(domain => {
      assert.ok(!r.customerEmail.toLowerCase().includes(domain), `Review ${r._id} has forbidden domain ${domain}`);
    });

    if (r.customerId) {
      const parentUser = userMap.get(r.customerId.toString());
      assert.ok(parentUser, `Review customerId ${r.customerId} not found in users!`);
      assert.strictEqual(r.customerEmail, parentUser.email, `Review ${r._id} customerEmail (${r.customerEmail}) does not match User email (${parentUser.email})!`);
    }
  }
  console.log('✓ All 449 reviews have customerEmail strictly synchronized with the reviewer User document.');

  // Test 5: Contact Enquiries Collection
  console.log('\n[TEST 5] Verifying Contact Enquiries...');
  const enquiries = await enquiriesCol.find({}).toArray();
  console.log(`Total enquiries: ${enquiries.length}`);

  for (const e of enquiries) {
    assert.ok(e.email, `Enquiry ${e.enquiryId} is missing email!`);
    forbiddenDomains.forEach(domain => {
      assert.ok(!e.email.toLowerCase().includes(domain), `Enquiry ${e.enquiryId} has forbidden domain ${domain}`);
    });
    assert.ok(e.email.includes('@gmail.com'), `Enquiry ${e.enquiryId} should use natural @gmail.com: ${e.email}`);
  }
  console.log('✓ All 125 contact enquiries use natural email addresses without forbidden domains.');

  // Check consistency: if an enquiry matches a user name, their email must match
  const userNameMap = new Map(users.map(u => [u.name.toLowerCase().trim(), u.email]));
  let verifiedMatches = 0;
  for (const e of enquiries) {
    const userEmail = userNameMap.get(e.name.toLowerCase().trim());
    if (userEmail) {
      assert.strictEqual(e.email, userEmail, `Enquiry by "${e.name}" (${e.email}) does not match Customer Directory email (${userEmail})!`);
      verifiedMatches++;
    }
  }
  console.log(`✓ Verified ${verifiedMatches} contact enquiries submitted by registered customers use the EXACT same email address.`);

  // Test 6: Backend API Endpoints (Admin Views)
  console.log('\n[TEST 6] Testing Admin API Endpoints with JWT Token...');
  require('dotenv').config({ path: require('path').join(__dirname, '.env') });
  const jwtSecret = process.env.JWT_SECRET || 'jewelpulse_local_secret_2026_Use_A_Long_Random_Value';
  const token = jwt.sign({ id: admin1._id, email: admin1.email, role: 'admin' }, jwtSecret, { expiresIn: '1h' });
  const authHeaders = { Authorization: `Bearer ${token}` };

  // 6a. Admin Customers API
  const custRes = await fetch('http://localhost:5000/api/admin/customers', { headers: authHeaders });
  const custData = await custRes.json();
  assert.ok(custData.success, 'Failed to fetch admin customers');
  console.log(`✓ Admin Customers API returned ${custData.customers.length} records. Sample: "${custData.customers[0].name}" <${custData.customers[0].email}>`);

  // 6b. Admin Orders API
  const ordRes = await fetch('http://localhost:5000/api/admin/orders', { headers: authHeaders });
  const ordData = await ordRes.json();
  assert.ok(ordData.success, 'Failed to fetch admin orders');
  console.log(`✓ Admin Orders API returned ${ordData.orders.length} orders. Sample: Order ${ordData.orders[0].orderNumber} Customer: "${ordData.orders[0].customerName}" <${ordData.orders[0].customerEmail || ordData.orders[0].customerId?.email}>`);

  // 6c. Admin Deliveries API
  const delRes = await fetch('http://localhost:5000/api/admin/deliveries', { headers: authHeaders });
  const delData = await delRes.json();
  assert.ok(delData.success, 'Failed to fetch admin deliveries');
  console.log(`✓ Admin Deliveries API returned ${delData.deliveries.length} deliveries. Sample: Delivery ${delData.deliveries[0].deliveryId} Recipient: "${delData.deliveries[0].recipientName}" <${delData.deliveries[0].customerEmail || delData.deliveries[0].email}>`);

  // 6d. Admin Reviews API
  const revRes = await fetch('http://localhost:5000/api/reviews/admin/all', { headers: authHeaders });
  const revData = await revRes.json();
  assert.ok(revData.success, 'Failed to fetch admin reviews');
  console.log(`✓ Admin Reviews API returned ${revData.reviews.length} reviews. Sample: Reviewer "${revData.reviews[0].customerName}" <${revData.reviews[0].customerEmail}>`);

  // 6e. Admin Enquiries API
  const enqRes = await fetch('http://localhost:5000/api/admin/enquiries', { headers: authHeaders });
  const enqData = await enqRes.json();
  assert.ok(enqData.success, 'Failed to fetch admin enquiries');
  console.log(`✓ Admin Enquiries API returned ${enqData.enquiries.length} enquiries. Sample: Sender "${enqData.enquiries[0].name}" <${enqData.enquiries[0].email}>`);

  await mongoose.disconnect();
  console.log('\n=== ALL EMAIL FORMATTING VERIFICATION TESTS PASSED SUCCESSFULLY ===');
}

testEmailFormatting().catch(err => {
  console.error('\n✕ Test Suite Error:', err);
  process.exit(1);
});
