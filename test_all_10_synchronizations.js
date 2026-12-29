const axios = require('./node_modules/axios');
const jwt = require('./node_modules/jsonwebtoken');
const mongoose = require('./node_modules/mongoose');
const dotenv = require('./node_modules/dotenv');
dotenv.config({ path: 'backend/.env' });

const JWT_SECRET = process.env.JWT_SECRET || 'jewelpulse_super_secret_jwt_key_2026';
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/JewelPulse';

const ADMIN_ID = '6ae3551a8d06d19476f5831b';
const adminToken = jwt.sign(
  { id: ADMIN_ID, role: 'admin', email: 'admin@jewelpulse.com' },
  JWT_SECRET,
  { expiresIn: '2h' }
);
const adminHeaders = { Authorization: `Bearer ${adminToken}` };

async function runTests() {
  await mongoose.connect(MONGO_URI);
  const db = mongoose.connection.db;

  console.log('========================================================');
  console.log('TESTING 10 ADMIN-TO-CUSTOMER SYNCHRONIZATION ACTIONS');
  console.log('========================================================\n');

  let passed = 0;
  let total = 10;

  // -------------------------------------------------------------------
  // TEST 1: Product Price Update
  // -------------------------------------------------------------------
  try {
    const product = await db.collection('jewelleries').findOne({ material: 'Gold' });
    const originalPrice = product.price;
    const testPrice = originalPrice + 1000;

    // Admin updates price
    await axios.put(
      `http://localhost:5000/api/admin/jewellery/${product._id}`,
      { ...product, price: testPrice },
      { headers: adminHeaders }
    );

    // Customer reads product
    const custRes = await axios.get(`http://localhost:5000/api/jewellery/${product._id}`);
    const customerPrice = custRes.data.jewellery?.price || custRes.data.price;

    if (customerPrice === testPrice) {
      console.log('✓ Action 1: Product price update synchronized successfully.');
      passed++;
    } else {
      console.error(`✗ Action 1 failed: expected ${testPrice}, got ${customerPrice}`);
    }

    // Restore original price
    await db.collection('jewelleries').updateOne({ _id: product._id }, { $set: { price: originalPrice } });
  } catch (err) {
    console.error('✗ Action 1 error:', err.response?.data || err.message);
  }

  // -------------------------------------------------------------------
  // TEST 2: Stock Quantity Changes
  // -------------------------------------------------------------------
  try {
    const product = await db.collection('jewelleries').findOne({ material: 'Silver' });
    const originalStock = product.stockQuantity;
    const testStock = 17;

    // Admin updates stock
    await axios.put(
      `http://localhost:5000/api/admin/jewellery/${product._id}`,
      { ...product, stockQuantity: testStock },
      { headers: adminHeaders }
    );

    // Customer reads product
    const custRes = await axios.get(`http://localhost:5000/api/jewellery/${product._id}`);
    const customerStock = custRes.data.jewellery?.stockQuantity ?? custRes.data.stockQuantity;

    if (customerStock === testStock) {
      console.log('✓ Action 2: Stock quantity changes synchronized successfully.');
      passed++;
    } else {
      console.error(`✗ Action 2 failed: expected ${testStock}, got ${customerStock}`);
    }

    // Restore original stock
    await db.collection('jewelleries').updateOne({ _id: product._id }, { $set: { stockQuantity: originalStock } });
  } catch (err) {
    console.error('✗ Action 2 error:', err.response?.data || err.message);
  }

  // -------------------------------------------------------------------
  // TEST 3: Product Details Modifications
  // -------------------------------------------------------------------
  try {
    const product = await db.collection('jewelleries').findOne({ material: 'Platinum' });
    const originalDesc = product.description;
    const testDesc = `${originalDesc} [BIS Certified Pure Luxury Verification 2026]`;

    // Admin updates details
    await axios.put(
      `http://localhost:5000/api/admin/jewellery/${product._id}`,
      { ...product, description: testDesc },
      { headers: adminHeaders }
    );

    // Customer reads product
    const custRes = await axios.get(`http://localhost:5000/api/jewellery/${product._id}`);
    const customerDesc = custRes.data.jewellery?.description || custRes.data.description;

    if (customerDesc === testDesc) {
      console.log('✓ Action 3: Product details modifications synchronized successfully.');
      passed++;
    } else {
      console.error('✗ Action 3 failed: descriptions did not match.');
    }

    // Restore original description
    await db.collection('jewelleries').updateOne({ _id: product._id }, { $set: { description: originalDesc } });
  } catch (err) {
    console.error('✗ Action 3 error:', err.response?.data || err.message);
  }

  // -------------------------------------------------------------------
  // TEST 4: Order Confirmation
  // -------------------------------------------------------------------
  try {
    // Find a Placed order
    const order = await db.collection('orders').findOne({ orderStatus: 'Placed' });
    const customer = await db.collection('users').findOne({ _id: order.customerId });

    const custToken = jwt.sign(
      { id: customer._id, role: 'customer', email: customer.email },
      JWT_SECRET,
      { expiresIn: '1h' }
    );
    const custHeaders = { Authorization: `Bearer ${custToken}` };

    // Admin confirms order
    await axios.patch(
      `http://localhost:5000/api/admin/orders/${order._id}/status`,
      { orderStatus: 'Confirmed', notes: 'Order confirmed by concierge' },
      { headers: adminHeaders }
    );

    // Customer checks their orders
    const myOrdersRes = await axios.get(`http://localhost:5000/api/orders/my-orders`, { headers: custHeaders });
    const updatedOrder = (myOrdersRes.data.orders || []).find(o => String(o._id) === String(order._id));

    if (updatedOrder && updatedOrder.orderStatus === 'Confirmed') {
      console.log('✓ Action 4: Order confirmation synchronized successfully.');
      passed++;
    } else {
      console.error(`✗ Action 4 failed: customer sees status ${updatedOrder?.orderStatus}`);
    }

    // Restore original status
    await db.collection('orders').updateOne({ _id: order._id }, { $set: { orderStatus: 'Placed' } });
  } catch (err) {
    console.error('✗ Action 4 error:', err.response?.data || err.message);
  }

  // -------------------------------------------------------------------
  // TEST 5: Delivery Tracking Updates
  // -------------------------------------------------------------------
  try {
    const delivery = await db.collection('deliveries').findOne({});
    const testStatus = 'Delivered';

    // Admin updates delivery status
    await axios.patch(
      `http://localhost:5000/api/admin/deliveries/${delivery._id}/dispatch`,
      { fulfillmentStatus: testStatus },
      { headers: adminHeaders }
    );

    // Verify delivery updated in MongoDB
    const updatedDel = await db.collection('deliveries').findOne({ _id: delivery._id });
    const updatedOrd = await db.collection('orders').findOne({ _id: delivery.orderId });

    if (updatedDel && updatedDel.fulfillmentStatus === testStatus && updatedOrd.orderStatus === testStatus) {
      console.log('✓ Action 5: Delivery tracking and order fulfillment synchronized successfully.');
      passed++;
    } else {
      console.error('✗ Action 5 failed:', updatedDel?.fulfillmentStatus, updatedOrd?.orderStatus);
    }

    // Restore original delivery details
    await db.collection('deliveries').updateOne(
      { _id: delivery._id },
      { $set: { fulfillmentStatus: delivery.fulfillmentStatus } }
    );
    await db.collection('orders').updateOne(
      { _id: delivery.orderId },
      { $set: { orderStatus: 'Shipped' } }
    );
  } catch (err) {
    console.error('✗ Action 5 error:', err.response?.data || err.message);
  }

  // -------------------------------------------------------------------
  // TEST 6: Order Cancellation
  // -------------------------------------------------------------------
  try {
    // Pick an order that is not already Cancelled
    const order = await db.collection('orders').findOne({ orderStatus: 'Confirmed' });
    const customer = await db.collection('users').findOne({ _id: order.customerId });
    const custToken = jwt.sign(
      { id: customer._id, role: 'customer', email: customer.email },
      JWT_SECRET,
      { expiresIn: '1h' }
    );

    // Admin cancels order
    await axios.patch(
      `http://localhost:5000/api/admin/orders/${order._id}/status`,
      { orderStatus: 'Cancelled', notes: 'Customer requested cancellation prior to shipment dispatch' },
      { headers: adminHeaders }
    );

    // Customer checks their orders
    const myOrdersRes = await axios.get(`http://localhost:5000/api/orders/my-orders`, {
      headers: { Authorization: `Bearer ${custToken}` }
    });
    const cancelledOrder = (myOrdersRes.data.orders || []).find(o => String(o._id) === String(order._id));

    if (cancelledOrder && cancelledOrder.orderStatus === 'Cancelled') {
      console.log('✓ Action 6: Order cancellation synchronized immediately to customer (status: Cancelled).');
      passed++;
    } else {
      console.error(`✗ Action 6 failed: status is ${cancelledOrder?.orderStatus}`);
    }

    // Restore original status
    await db.collection('orders').updateOne({ _id: order._id }, { $set: { orderStatus: 'Confirmed' } });
  } catch (err) {
    console.error('✗ Action 6 error:', err.response?.data || err.message);
  }

  // -------------------------------------------------------------------
  // TEST 7: Customer Review Approval
  // -------------------------------------------------------------------
  try {
    // Find a pending review
    const review = await db.collection('reviews').findOne({ status: 'pending' });

    // Admin approves review
    await axios.patch(
      `http://localhost:5000/api/reviews/admin/${review._id}/status`,
      { status: 'approved' },
      { headers: adminHeaders }
    );

    // Public product reviews endpoint
    const pubRes = await axios.get(`http://localhost:5000/api/reviews/product/${review.productId}`);
    const found = (pubRes.data.reviews || []).some(r => String(r._id) === String(review._id));

    if (found) {
      console.log('✓ Action 7: Customer review approval immediately reflected on public product page.');
      passed++;
    } else {
      console.error('✗ Action 7 failed: review not found in approved public list.');
    }

    // Restore pending status
    await db.collection('reviews').updateOne({ _id: review._id }, { $set: { status: 'pending' } });
  } catch (err) {
    console.error('✗ Action 7 error:', err.response?.data || err.message);
  }

  // -------------------------------------------------------------------
  // TEST 8: Customer Review Rejection
  // -------------------------------------------------------------------
  try {
    // Find an approved review
    const review = await db.collection('reviews').findOne({ status: 'approved' });

    // Admin rejects review
    await axios.patch(
      `http://localhost:5000/api/reviews/admin/${review._id}/status`,
      { status: 'rejected' },
      { headers: adminHeaders }
    );

    // Public product reviews endpoint
    const pubRes = await axios.get(`http://localhost:5000/api/reviews/product/${review.productId}`);
    const found = (pubRes.data.reviews || []).some(r => String(r._id) === String(review._id));

    if (!found) {
      console.log('✓ Action 8: Customer review rejection immediately hides review from product page.');
      passed++;
    } else {
      console.error('✗ Action 8 failed: rejected review is still visible on product page.');
    }

    // Restore approved status
    await db.collection('reviews').updateOne({ _id: review._id }, { $set: { status: 'approved' } });
  } catch (err) {
    console.error('✗ Action 8 error:', err.response?.data || err.message);
  }

  // -------------------------------------------------------------------
  // TEST 9: Contact Enquiry Responses
  // -------------------------------------------------------------------
  try {
    const enquiry = await db.collection('contactenquiries').findOne({ status: 'New' });
    const customer = await db.collection('users').findOne({ _id: enquiry.customerId });
    const custToken = jwt.sign(
      { id: customer._id, role: 'customer', email: customer.email },
      JWT_SECRET,
      { expiresIn: '1h' }
    );

    const testReply = 'Concierge reply: Private showroom appointment confirmed for Saturday 4 PM.';

    // Admin replies
    await axios.patch(
      `http://localhost:5000/api/admin/enquiries/${enquiry._id}`,
      { adminNotes: testReply, status: 'Responded' },
      { headers: adminHeaders }
    );

    // Customer checks My Enquiries
    const myEnqRes = await axios.get(`http://localhost:5000/api/contact/my-enquiries`, {
      headers: { Authorization: `Bearer ${custToken}` }
    });
    const found = (myEnqRes.data.enquiries || []).find(e => String(e._id) === String(enquiry._id));

    if (found && found.adminNotes === testReply && found.status === 'Responded') {
      console.log('✓ Action 9: Contact enquiry response visible in customer My Enquiries.');
      passed++;
    } else {
      console.error('✗ Action 9 failed: enquiry response did not match in customer view.');
    }

    // Restore original status
    await db.collection('contactenquiries').updateOne(
      { _id: enquiry._id },
      { $set: { status: 'New', adminNotes: '' } }
    );
  } catch (err) {
    console.error('✗ Action 9 error:', err.response?.data || err.message);
  }

  // -------------------------------------------------------------------
  // TEST 10: Exchange Request Status Updates
  // -------------------------------------------------------------------
  try {
    const exchange = await db.collection('exchangerequests').findOne({ status: 'Pending Inspection' });
    const customer = await db.collection('users').findOne({ _id: exchange.customerId });
    const custToken = jwt.sign(
      { id: customer._id, role: 'customer', email: customer.email },
      JWT_SECRET,
      { expiresIn: '1h' }
    );

    // Admin inspects and approves exchange
    const testNotes = 'XRF spectrometer verified purity PT950. 0% deduction applied.';
    await axios.patch(
      `http://localhost:5000/api/admin/exchanges/${exchange._id}/assessment`,
      {
        status: 'Approved',
        verifiedPurity: exchange.purity,
        verifiedNetMetalWeight: exchange.estimatedNetMetalWeight,
        finalAssessedValue: exchange.estimatedGrossMetalValue,
        approvedExchangeCredit: exchange.estimatedGrossMetalValue,
        reviewerNotes: testNotes,
        settlementStatus: 'Settled'
      },
      { headers: adminHeaders }
    );

    // Customer checks their exchange requests
    const myExchRes = await axios.get(`http://localhost:5000/api/exchange/my-requests`, {
      headers: { Authorization: `Bearer ${custToken}` }
    });
    const found = (myExchRes.data.requests || []).find(r => String(r._id) === String(exchange._id));

    if (found && found.status === 'Approved') {
      console.log('✓ Action 10: Exchange request status and credit updates synchronized to customer.');
      passed++;
    } else {
      console.error(`✗ Action 10 failed: status is ${found?.status}`);
    }

    // Restore original status
    await db.collection('exchangerequests').updateOne(
      { _id: exchange._id },
      {
        $set: {
          status: 'Pending Inspection',
          reviewerNotes: '',
          approvedExchangeCredit: null,
          settlementStatus: 'Unsettled'
        }
      }
    );
  } catch (err) {
    console.error('✗ Action 10 error:', err.response?.data || err.message);
  }

  console.log('\n========================================================');
  console.log(`TEST SUMMARY: ${passed} / ${total} ACTIONS PASSED`);
  console.log('========================================================');

  await mongoose.disconnect();
}

runTests().catch(err => {
  console.error('Test execution error:', err);
  process.exit(1);
});
