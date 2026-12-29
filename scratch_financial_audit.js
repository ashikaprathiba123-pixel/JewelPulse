require('dotenv').config({ path: require('path').join(__dirname, '.env') });
const mongoose = require('mongoose');
const Order = require('./models/Order');

async function auditFinancials() {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/JewelPulse');

  const orders = await Order.find({}).lean();
  console.log(`Total orders in DB: ${orders.length}`);

  let collectedOrders = [];
  let pendingOrders = [];
  let cancelledOrders = [];
  let otherOrders = [];

  for (const o of orders) {
    const isCancelled = o.orderStatus === 'Cancelled';
    const isRefunded = o.paymentStatus === 'Refunded';
    const isPaidOnline = ['Paid', 'Verified (Sandbox Payment)'].includes(o.paymentStatus);
    const isCod = /cod|cash on delivery/i.test(o.paymentMethod) || /cod|cash on delivery/i.test(o.paymentStatus);
    const isCodDelivered = isCod && o.orderStatus === 'Delivered';

    if (isCancelled || isRefunded) {
      cancelledOrders.push(o);
    } else if (isPaidOnline || isCodDelivered) {
      collectedOrders.push(o);
    } else if (isCod && o.orderStatus !== 'Delivered') {
      pendingOrders.push(o);
    } else {
      otherOrders.push(o);
    }
  }

  const sumCollected = collectedOrders.reduce((s, o) => s + (o.total || 0), 0);
  const sumPending = pendingOrders.reduce((s, o) => s + (o.total || 0), 0);
  const sumCancelled = cancelledOrders.reduce((s, o) => s + (o.total || 0), 0);
  const sumOther = otherOrders.reduce((s, o) => s + (o.total || 0), 0);
  const sumAll = orders.reduce((s, o) => s + (o.total || 0), 0);

  console.log('\n--- 1. COLLECTED REVENUE (Settled & Collected) ---');
  console.log(`Count: ${collectedOrders.length}`);
  console.log(`Total: ₹${sumCollected.toFixed(2)}`);
  
  console.log('\n--- 2. PENDING REVENUE (Pending COD Collection) ---');
  console.log(`Count: ${pendingOrders.length}`);
  console.log(`Total: ₹${sumPending.toFixed(2)}`);
  pendingOrders.forEach(o => {
    console.log(`  Order: ${o.orderNumber || o._id} | Status: ${o.orderStatus} | Payment: ${o.paymentStatus} | Method: ${o.paymentMethod} | Amount: ₹${o.total}`);
  });

  console.log('\n--- 3. CANCELLED / REFUNDED TRANSACTIONS ---');
  console.log(`Count: ${cancelledOrders.length}`);
  console.log(`Total: ₹${sumCancelled.toFixed(2)}`);
  cancelledOrders.forEach(o => {
    console.log(`  Order: ${o.orderNumber || o._id} | Status: ${o.orderStatus} | Payment: ${o.paymentStatus} | Method: ${o.paymentMethod} | Amount: ₹${o.total}`);
  });

  console.log('\n--- 4. OTHER TRANSACTIONS ---');
  console.log(`Count: ${otherOrders.length}`);
  console.log(`Total: ₹${sumOther.toFixed(2)}`);

  console.log('\n--- RECONCILIATION SUMMARY ---');
  console.log(`Collected Revenue (178):       ₹${sumCollected.toFixed(2)}`);
  console.log(`+ Pending Collection (5):      ₹${sumPending.toFixed(2)}`);
  console.log(`= Gross Confirmed Bookings:    ₹${(sumCollected + sumPending).toFixed(2)} (183 orders)`);
  console.log(`+ Cancelled/Refunded (7):      ₹${sumCancelled.toFixed(2)}`);
  console.log(`= Total Gross Bookings (190):  ₹${sumAll.toFixed(2)} (190 orders)`);

  await mongoose.disconnect();
}

auditFinancials().catch(console.error);
