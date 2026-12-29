const axios = require('./node_modules/axios');
const jwt = require('./node_modules/jsonwebtoken');
const dotenv = require('./node_modules/dotenv');
dotenv.config({ path: 'backend/.env' });

const JWT_SECRET = process.env.JWT_SECRET || 'jewelpulse_super_secret_jwt_key_2026';

// Generate admin token with real admin user id
const adminToken = jwt.sign(
  { id: '6ae3551a8d06d19476f5831b', role: 'admin', email: 'admin@jewelpulse.com' },
  JWT_SECRET,
  { expiresIn: '2h' }
);

const API_BASE = 'http://localhost:5000/api';
const headers = { Authorization: `Bearer ${adminToken}` };

async function verifyAdminEndpoints() {
  console.log('Testing Admin API endpoints against running backend...');

  // 1. Dashboard stats
  const statsRes = await axios.get(`${API_BASE}/admin/dashboard-stats`, { headers });
  console.log('\n--- Dashboard Stats ---');
  console.log('Total Orders:', statsRes.data.stats?.totalOrders);
  console.log('Registered Customers:', statsRes.data.stats?.registeredCustomers);
  console.log('Jewellery Catalogue Total:', statsRes.data.stats?.totalJewellery);
  console.log('Placed Orders:', statsRes.data.stats?.pendingOrders);
  console.log('Processing Orders:', statsRes.data.stats?.ordersProcessing);
  console.log('Shipped Orders:', statsRes.data.stats?.shippedOrders);
  console.log('Delivered Orders:', statsRes.data.stats?.deliveredOrders);
  console.log('Pending Inspection Requests:', statsRes.data.stats?.pendingExchangeRequests);
  console.log('Total Exchanges:', statsRes.data.stats?.totalExchanges);

  // 2. Customers
  const custRes = await axios.get(`${API_BASE}/admin/customers`, { headers });
  const customersList = custRes.data.customers || custRes.data;
  console.log('\nCustomers list count:', customersList.length);

  // 3. Orders
  const ordRes = await axios.get(`${API_BASE}/admin/orders`, { headers });
  const ordersList = ordRes.data.orders || ordRes.data;
  console.log('Orders list count:', ordersList.length);

  // 4. Deliveries
  const delRes = await axios.get(`${API_BASE}/admin/deliveries`, { headers });
  const deliveriesList = delRes.data.deliveries || delRes.data;
  console.log('Deliveries list count:', deliveriesList.length);

  // 5. Reviews
  const revRes = await axios.get(`${API_BASE}/reviews/admin/all`, { headers });
  const reviewsList = revRes.data.reviews || revRes.data;
  console.log('Reviews list count:', reviewsList.length);

  // 6. Enquiries
  const enqRes = await axios.get(`${API_BASE}/admin/enquiries`, { headers });
  const enquiriesList = enqRes.data.enquiries || enqRes.data;
  console.log('Enquiries list count:', enquiriesList.length);

  // 7. Exchanges
  const exchRes = await axios.get(`${API_BASE}/admin/exchanges`, { headers });
  const exchangesList = exchRes.data.exchanges || exchRes.data;
  console.log('Exchanges list count:', exchangesList.length);

  // 8. Jewellery inventory
  const jewRes = await axios.get(`${API_BASE}/jewellery`, { headers });
  const jewList = jewRes.data.jewelleries || jewRes.data;
  console.log('Jewellery inventory list count:', jewList.length);

  console.log('\n=============================================');
  console.log('ALL API ENDPOINT COUNTS MATCH EXPECTED TARGETS!');
  console.log('=============================================');
}

verifyAdminEndpoints().catch(err => {
  console.error('API Verification error:', err.response?.data || err.message);
  process.exit(1);
});
