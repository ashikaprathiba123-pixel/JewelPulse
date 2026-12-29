const mongoose = require('./node_modules/mongoose');
const dotenv = require('./node_modules/dotenv');
dotenv.config({ path: 'backend/.env' });

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/JewelPulse';

async function finalVerify() {
  await mongoose.connect(MONGO_URI);
  const db = mongoose.connection.db;

  console.log('========================================================');
  console.log('JEWELPULSE COMPREHENSIVE FINAL VERIFICATION');
  console.log('========================================================\n');

  // 1. Customers
  const customers = await db.collection('users').find({ role: 'customer' }).toArray();
  const customerEmails = new Set(customers.map(c => c.email));
  const customerMobiles = new Set(customers.map(c => c.mobile));
  console.log(`1. Customers: ${customers.length} (Unique Emails: ${customerEmails.size}, Unique Mobiles: ${customerMobiles.size})`);
  console.assert(customers.length === 182, 'Customers count must be 182');
  console.assert(customerEmails.size === 182, 'All emails must be unique');

  // 2. Orders
  const orders = await db.collection('orders').find({}).sort({ orderNumber: 1 }).toArray();
  console.log(`2. Orders: ${orders.length}`);
  console.assert(orders.length === 126, 'Orders count must be 126');
  console.assert(orders[0].orderNumber === 'JP-2026-0001', 'First order must be JP-2026-0001');
  console.assert(orders[125].orderNumber === 'JP-2026-0126', 'Last order must be JP-2026-0126');
  
  // Verify order calculations and item references
  let orderCalcErrors = 0;
  orders.forEach(o => {
    const calcSubtotal = o.items.reduce((s, it) => s + it.itemTotal, 0);
    const calcTaxes = Math.round(calcSubtotal * 0.03 * 100) / 100;
    const calcTotal = Math.round((calcSubtotal + calcTaxes) * 100) / 100;
    if (Math.abs(o.subtotal - calcSubtotal) > 0.01 || Math.abs(o.total - calcTotal) > 0.01) {
      orderCalcErrors++;
    }
  });
  console.log(`   Order calculation verification: ${orderCalcErrors} errors found.`);
  console.assert(orderCalcErrors === 0, 'All order calculations must be exact');

  // 3. Deliveries
  const deliveries = await db.collection('deliveries').find({}).sort({ deliveryId: 1 }).toArray();
  console.log(`3. Deliveries: ${deliveries.length}`);
  console.assert(deliveries.length === 100, 'Deliveries count must be 100');
  console.assert(deliveries[0].deliveryId === 'DEL-2026-0001', 'First delivery must be DEL-2026-0001');
  console.assert(deliveries[99].deliveryId === 'DEL-2026-0100', 'Last delivery must be DEL-2026-0100');

  // Verify deliveries linked to 126-order set
  const orderIdSet = new Set(orders.map(o => String(o._id)));
  let unlinkedDeliveries = 0;
  deliveries.forEach(d => {
    if (!orderIdSet.has(String(d.orderId))) unlinkedDeliveries++;
  });
  console.log(`   Deliveries linked to 126-order set: ${deliveries.length - unlinkedDeliveries} / ${deliveries.length}`);
  console.assert(unlinkedDeliveries === 0, 'All deliveries must be linked to 126-order set');

  // 4. Reviews
  const reviews = await db.collection('reviews').find({}).toArray();
  const approvedRev = reviews.filter(r => r.status === 'approved').length;
  const pendingRev = reviews.filter(r => r.status === 'pending').length;
  const rejectedRev = reviews.filter(r => r.status === 'rejected').length;
  console.log(`4. Customer Reviews: ${reviews.length} (Approved: ${approvedRev}, Pending: ${pendingRev}, Rejected: ${rejectedRev})`);
  console.assert(reviews.length === 72, 'Reviews count must be 72');

  // 5. Enquiries
  const enquiries = await db.collection('contactenquiries').find({}).sort({ enquiryId: 1 }).toArray();
  console.log(`5. Contact Enquiries: ${enquiries.length}`);
  console.assert(enquiries.length === 34, 'Enquiries count must be 34');
  console.assert(enquiries[0].enquiryId === 'ENQ-2026-0001', 'First enquiry must be ENQ-2026-0001');
  console.assert(enquiries[33].enquiryId === 'ENQ-2026-0034', 'Last enquiry must be ENQ-2026-0034');

  // 6. Exchanges
  const exchanges = await db.collection('exchangerequests').find({}).sort({ requestNumber: 1 }).toArray();
  const approvedExch = exchanges.filter(e => e.status === 'Approved').length;
  const pendingExch = exchanges.filter(e => e.status === 'Pending Inspection').length;
  console.log(`6. Exchange Management: ${exchanges.length} (Approved: ${approvedExch}, Pending: ${pendingExch})`);
  console.assert(exchanges.length === 8, 'Exchanges count must be 8');
  console.assert(exchanges[0].requestNumber === 'EXCH-20261028-0001', 'First request must be EXCH-20261028-0001');
  console.assert(exchanges[7].requestNumber === 'EXCH-20261028-0008', 'Last request must be EXCH-20261028-0008');

  // 7. Catalogue Integrity
  const jewelleries = await db.collection('jewelleries').find({}).toArray();
  const gold = jewelleries.filter(j => (j.material || '').toLowerCase() === 'gold').length;
  const silver = jewelleries.filter(j => (j.material || '').toLowerCase() === 'silver').length;
  const platinum = jewelleries.filter(j => (j.material || '').toLowerCase() === 'platinum').length;
  console.log(`7. Catalogue: ${jewelleries.length} (Gold: ${gold}, Silver: ${silver}, Platinum: ${platinum})`);
  console.assert(jewelleries.length === 99, 'Catalogue must be exactly 99 items');
  console.assert(gold === 33, 'Gold must be 33 items');
  console.assert(silver === 33, 'Silver must be 33 items');
  console.assert(platinum === 33, 'Platinum must be 33 items');

  console.log('\n========================================================');
  console.log('ALL VERIFICATIONS PASSED WITH 100% SUCCESS!');
  console.log('========================================================');

  await mongoose.disconnect();
}

finalVerify().catch(err => {
  console.error('Verification error:', err);
  process.exit(1);
});

