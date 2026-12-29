const mongoose = require('./node_modules/mongoose');

async function applyNaturalEmails() {
  console.log('=== JEWELPULSE DEMONSTRATION EMAIL ADDRESS FORMATTING ===');
  await mongoose.connect('mongodb://127.0.0.1:27017/JewelPulse');
  const db = mongoose.connection.db;

  const usersCol = db.collection('users');
  const ordersCol = db.collection('orders');
  const deliveriesCol = db.collection('deliveries');
  const reviewsCol = db.collection('reviews');
  const enquiriesCol = db.collection('contactenquiries');
  const exchangesCol = db.collection('exchangerequests');

  const users = await usersCol.find({}).toArray();
  const orders = await ordersCol.find({}).toArray();
  const deliveries = await deliveriesCol.find({}).toArray();
  const reviews = await reviewsCol.find({}).toArray();
  const enquiries = await enquiriesCol.find({}).toArray();
  const exchanges = await exchangesCol.find({}).toArray();

  const usedEmails = new Set();

  // 1. Preserve Genuine Registered Accounts
  const genuineEmails = new Set();
  users.forEach(u => {
    const isDemo = u.isDemo === true || 
      (u.email || '').includes('@example.com') || 
      (u.email || '').includes('@testpulse.in') || 
      (u.email || '').includes('@jewelpulse.luxury');

    if (!isDemo && (u.role === 'admin' || (u.email && !u.email.includes('.demo')))) {
      usedEmails.add(u.email.toLowerCase());
      genuineEmails.add(u.email.toLowerCase());
      console.log(`[GENUINE PRESERVED] ${u.name} <${u.email}> (${u.role})`);
    }
  });

  const specificMappings = {
    'rohan varma': 'rohan.varma23@gmail.com',
    'pooja patel': 'pooja.patel12@gmail.com',
    'ananya rao': 'ananya.rao08@gmail.com',
    'rahul shetty': 'rahul.shetty25@gmail.com',
    'meera nair': 'meera.nair17@gmail.com',
  };

  let counter = 11;
  function generateNaturalEmail(fullName) {
    const clean = fullName.trim().toLowerCase().replace(/[^a-z\s]/g, '');
    const parts = clean.split(/\s+/).filter(Boolean);
    const first = parts[0] || 'customer';
    const last = parts.slice(1).join('') || 'jewel';

    const normalizedName = `${first} ${last}`;
    if (specificMappings[normalizedName] && !usedEmails.has(specificMappings[normalizedName])) {
      usedEmails.add(specificMappings[normalizedName]);
      return specificMappings[normalizedName];
    }

    let num = (counter++ % 89) + 10; // Generates clean 2-digit numbers
    let candidate = `${first}.${last}${num}@gmail.com`;
    while (usedEmails.has(candidate)) {
      num = (counter++ % 89) + 10;
      candidate = `${first}.${last}${num}@gmail.com`;
    }
    usedEmails.add(candidate);
    return candidate;
  }

  const userIdToEmail = new Map();
  const userNameToEmail = new Map();

  // Map requested examples first so specific mappings get priority
  for (const [name, targetEmail] of Object.entries(specificMappings)) {
    userNameToEmail.set(name, targetEmail);
  }

  // 2. Map and Update USERS
  console.log('\n--- 1. UPDATING CUSTOMERS & DEMO USERS ---');
  let usersUpdated = 0;
  for (const u of users) {
    if (genuineEmails.has(u.email.toLowerCase())) {
      userIdToEmail.set(u._id.toString(), u.email);
      userNameToEmail.set(u.name.toLowerCase().trim(), u.email);
      continue;
    }

    const newEmail = generateNaturalEmail(u.name);
    userIdToEmail.set(u._id.toString(), newEmail);
    userNameToEmail.set(u.name.toLowerCase().trim(), newEmail);

    await usersCol.updateOne(
      { _id: u._id },
      {
        $set: {
          email: newEmail,
          isEmailVerified: false,
          emailVerifiedAt: null,
          isDemo: true,
        }
      }
    );
    usersUpdated++;
  }
  console.log(`✓ Updated ${usersUpdated} demonstration customer accounts with natural email addresses.`);

  // 3. Map and Update ORDERS
  console.log('\n--- 2. UPDATING ORDERS (CUSTOMER EMAIL) ---');
  let ordersUpdated = 0;
  for (const o of orders) {
    const custId = o.customerId ? o.customerId.toString() : null;
    const email = (custId && userIdToEmail.get(custId)) || 
      userNameToEmail.get((o.customerName || '').toLowerCase().trim()) || 
      generateNaturalEmail(o.customerName);

    await ordersCol.updateOne(
      { _id: o._id },
      { $set: { customerEmail: email } }
    );
    ordersUpdated++;
  }
  console.log(`✓ Updated ${ordersUpdated} orders with synchronized customer email addresses.`);

  // 4. Map and Update DELIVERIES
  console.log('\n--- 3. UPDATING DELIVERIES (RECIPIENT EMAIL) ---');
  let deliveriesUpdated = 0;
  for (const d of deliveries) {
    const ord = orders.find(o => o._id.toString() === (d.orderId ? d.orderId.toString() : ''));
    const custId = ord && ord.customerId ? ord.customerId.toString() : null;
    const email = (custId && userIdToEmail.get(custId)) || 
      userNameToEmail.get((d.recipientName || '').toLowerCase().trim()) || 
      generateNaturalEmail(d.recipientName);

    await deliveriesCol.updateOne(
      { _id: d._id },
      { $set: { customerEmail: email } }
    );
    deliveriesUpdated++;
  }
  console.log(`✓ Updated ${deliveriesUpdated} delivery fulfillment records with customer email addresses.`);

  // 5. Map and Update REVIEWS
  console.log('\n--- 4. UPDATING CUSTOMER REVIEWS ---');
  let reviewsUpdated = 0;
  for (const r of reviews) {
    const custId = r.customerId ? r.customerId.toString() : null;
    const email = (custId && userIdToEmail.get(custId)) || 
      userNameToEmail.get((r.customerName || '').toLowerCase().trim()) || 
      generateNaturalEmail(r.customerName);

    await reviewsCol.updateOne(
      { _id: r._id },
      { $set: { customerEmail: email } }
    );
    reviewsUpdated++;
  }
  console.log(`✓ Updated ${reviewsUpdated} customer reviews with synchronized reviewer email addresses.`);

  // 6. Map and Update CONTACT ENQUIRIES
  console.log('\n--- 5. UPDATING CONTACT ENQUIRIES ---');
  let enquiriesUpdated = 0;
  for (const e of enquiries) {
    const norm = (e.name || '').toLowerCase().trim();
    let email = userNameToEmail.get(norm);
    if (!email) {
      email = generateNaturalEmail(e.name);
      userNameToEmail.set(norm, email);
    }

    await enquiriesCol.updateOne(
      { _id: e._id },
      { $set: { email: email } }
    );
    enquiriesUpdated++;
  }
  console.log(`✓ Updated ${enquiriesUpdated} contact enquiries with natural sender email addresses.`);

  // 7. Update EXCHANGES if customerName matches
  console.log('\n--- 6. UPDATING EXCHANGE REQUESTS ---');
  let exchangesUpdated = 0;
  for (const ex of exchanges) {
    const norm = (ex.customerName || '').toLowerCase().trim();
    const email = userNameToEmail.get(norm);
    if (email) {
      await exchangesCol.updateOne(
        { _id: ex._id },
        { $set: { email: email } }
      );
      exchangesUpdated++;
    }
  }
  console.log(`✓ Updated ${exchangesUpdated} exchange valuation requests.`);

  // 8. Verification Checks
  console.log('\n=== VERIFICATION CHECKS ===');
  const demoDomainsRemaining = await usersCol.countDocuments({
    email: { $regex: /(@example\.com|@jewelpulse\.luxury|@testpulse\.in)/i }
  });
  console.log('Demonstration user emails with @example.com, @jewelpulse.luxury, or @testpulse.in remaining:', demoDomainsRemaining);

  const reviewDemoDomainsRemaining = await reviewsCol.countDocuments({
    customerEmail: { $regex: /(@example\.com|@jewelpulse\.luxury|@testpulse\.in)/i }
  });
  console.log('Customer review emails with old demo domains remaining:', reviewDemoDomainsRemaining);

  const enquiryDemoDomainsRemaining = await enquiriesCol.countDocuments({
    email: { $regex: /(@example\.com|@jewelpulse\.luxury|@testpulse\.in)/i }
  });
  console.log('Contact enquiry emails with old demo domains remaining:', enquiryDemoDomainsRemaining);

  console.log('\nSample Updated Customers:');
  const sampleUsers = await usersCol.find({ role: 'customer' }).limit(5).toArray();
  sampleUsers.forEach(u => console.log(`  - ${u.name.padEnd(20)}: ${u.email}`));

  console.log('\nSample Specific Key Identities:');
  for (const testName of ['Rohan Varma', 'Pooja Patel']) {
    const u = await usersCol.findOne({ name: new RegExp(testName, 'i') });
    if (u) console.log(`  - ${u.name.padEnd(20)}: ${u.email}`);
  }

  await mongoose.disconnect();
  console.log('\n=== EMAIL FORMATTING MIGRATION COMPLETED SUCCESSFULLY ===');
}

applyNaturalEmails().catch(err => {
  console.error('Migration failed:', err);
  process.exit(1);
});

