const mongoose = require('./node_modules/mongoose');
const bcrypt = require('./node_modules/bcrypt');
const fs = require('fs');
const path = require('path');
const dotenv = require('./node_modules/dotenv');
dotenv.config({ path: 'backend/.env' });

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/JewelPulse';

const CITIES_DATA = [
  { city: 'Bengaluru', localities: ['Indiranagar', 'Koramangala', 'Jayanagar', 'Malleshwaram', 'Whitefield', 'HSR Layout', 'Sadashivanagar', 'Basavanagudi'], pincodes: ['560038', '560034', '560041', '560003', '560066', '560102', '560080', '560004'] },
  { city: 'Mysuru', localities: ['Gokulam', 'Jayalakshmipuram', 'Kuvempunagar', 'Saraswathipuram', 'Vontikoppal'], pincodes: ['570002', '570012', '570023', '570009', '570016'] },
  { city: 'Mangaluru', localities: ['Kadri', 'Bejai', 'Lalbagh', 'Kodialbail', 'Urwa'], pincodes: ['575002', '575004', '575003', '575001', '575006'] },
  { city: 'Hubballi', localities: ['Vidyanagar', 'Keshwapur', 'Gokul Road', 'Navanagar'], pincodes: ['580021', '580023', '580030', '580025'] },
  { city: 'Belagavi', localities: ['Tilakwadi', 'Hindwadi', 'Camp', 'Shahapur'], pincodes: ['590006', '590011', '590001', '590003'] },
  { city: 'Udupi', localities: ['Manipal', 'Kunjibettu', 'Bannanje', 'Ambalpady'], pincodes: ['576104', '576102', '576101', '576103'] },
  { city: 'Davanagere', localities: ['MCC A Block', 'Vidyanagar', 'KB Extension'], pincodes: ['577004', '577005', '577002'] },
  { city: 'Shivamogga', localities: ['Tilak Nagar', 'Vinoba Nagara', 'Gopala'], pincodes: ['577201', '577204', '577205'] },
];

const REVIEW_TEMPLATES = [
  { rating: 5, title: 'Exceptional Craftsmanship & Finish', comment: 'The finish on this jewellery piece is absolutely breathtaking. Hallmarked purity with flawless polishing. Arrived in luxury tamper-proof packaging.' },
  { rating: 5, title: 'Pure Perfection & Accurate Weight', comment: 'Verified the net weight at our family jeweller—exact match with the certificate. JewelPulse exceeded our expectations.' },
  { rating: 5, title: 'Stunning Brilliance & Design', comment: 'The clarity and cut quality are top tier. Certificate was included in the box. Excellent customer support during sizing.' },
  { rating: 4, title: 'Very Elegant Daily Wear', comment: 'Looks even better in person than the photograph. Very comfortable daily wear piece. Highly satisfied with the prompt concierge service.' },
  { rating: 5, title: 'Authentic Hallmark Quality', comment: 'Heavy, premium metal with traditional filigree work. Loved the hallmark stamp and authentic feel.' },
  { rating: 5, title: 'Grand Masterpiece', comment: 'Purchased for our family celebration. Everyone complimented the intricate motif and fine detailing. Pure luxury!' },
  { rating: 5, title: 'Smooth Exchange & Purchase', comment: 'Exchanged my old gold bangle and ordered this piece. The calculated credit value was completely transparent and fair.' },
  { rating: 4, title: 'Timeless Heirloom Quality', comment: 'Classic design that will never go out of style. Craftsmanship is visibly superior to standard showroom retail.' },
  { rating: 5, title: 'PT950 Platinum is Divine', comment: 'Subtle weight, clean polish, and perfect couple band engraving. Truly feels like an international luxury brand.' },
  { rating: 5, title: 'Fast & Secure Delivery', comment: 'Delivered in 48 hours with tamper-proof security seal and digital invoice. Highly recommend JewelPulse.' },
  { rating: 5, title: 'Magnificent Antique Polish', comment: 'The matte antique finish looks majestic. Perfect weight distribution and solid clasps.' },
  { rating: 4, title: 'Great Fit & Beautiful Shine', comment: 'The sizing was snug and comfortable. Metal brilliance under natural sunlight is fantastic.' },
  { rating: 5, title: 'Impeccable BIS Hallmarking', comment: 'BIS laser hallmark clearly visible under the 10x loupe. Honest pricing without excessive making charges.' },
  { rating: 5, title: 'Delighted with the Purchase', comment: 'Gifted this to my mother on her milestone birthday. She was in tears of joy. Thank you JewelPulse!' },
  { rating: 3, title: 'Nice Product, Packaging Could Improve', comment: 'The jewellery piece itself is very nice and genuine, but the outer presentation box had a slight scuff mark.' },
  { rating: 2, title: 'Slight Sizing Mismatch', comment: 'Needed resizing from 14 to 16. The customer support assisted promptly, but had to wait a few extra days for the return exchange.' },
  { rating: 1, title: 'Delivery Rescheduled Once', comment: 'Product quality is fine, but delivery had to be rescheduled due to regional logistics delay.' }
];

const ENQUIRY_TEMPLATES = [
  { subject: 'Custom Solitaire Ring Design Consultation', message: 'I am interested in ordering a bespoke solitaire design. Could you share detailed high-resolution video clips under natural daylight?' },
  { subject: 'Old Gold Exchange Rate & Valuation Query', message: 'Inquiring regarding old gold exchange value. Do you accept 22K jewellery bought from traditional jewellers in Karnataka?' },
  { subject: 'Bridal Heritage Collection Showroom Preview', message: 'We are planning our daughter\'s wedding in December. Can we schedule a private VIP consultation at your showroom?' },
  { subject: 'Hallmark 22K/18K Purity Certification Query', message: 'I would like to verify the hallmark certification for 22K/18K jewellery pieces before placing a high-value order.' },
  { subject: 'Corporate Gifting 24K Gold Coins Inquiry', message: 'Could you provide corporate bulk pricing for 50 pieces of 24K 5g gold coins with customized company crest engraving?' },
  { subject: 'Ring Resizing & Alteration Service Timeline', message: 'Kindly let me know the turnaround time for bespoke resizing from size 12 to size 16.' },
  { subject: 'Temple Jewellery Antique Polish & Care', message: 'Seeking advice on maintenance and matching earrings for the antique temple choker necklace.' },
  { subject: 'Platinum PT950 Couple Bands Availability', message: 'Is the platinum couple band available with customized laser fingerprint engraving inside the band?' },
  { subject: 'South Sea Pearl Choker Custom Length Request', message: 'Would it be possible to customize the choker length to 16 inches with an adjustable extension chain?' },
  { subject: 'Insurance & Safe Storage Certificate Assistance', message: 'Please share details regarding international gemological certification and insurance valuation reports.' },
  { subject: 'Gold Rate Lock-in Scheme Details', message: 'How does the rate lock-in work during booking for Dhanteras delivery next month?' },
  { subject: 'Handcrafted Bangles Set Sizing Guidance', message: 'Need help choosing between 2.4 and 2.6 bangle size for gifting.' }
];

async function curateDataset() {
  console.log('Connecting to MongoDB:', MONGO_URI);
  await mongoose.connect(MONGO_URI);
  const db = mongoose.connection.db;

  console.log('\n======================================================');
  console.log('STARTING JEWELPULSE DEMO DATASET CURATION');
  console.log('======================================================');

  // -------------------------------------------------------------------------
  // 1. CATALOGUE INTEGRITY: Ensure EXACTLY 99 jewellery products (33 Gold, 33 Silver, 33 Platinum)
  // -------------------------------------------------------------------------
  console.log('\n--- 1. CATALOGUE INTEGRITY (TARGET: EXACTLY 99 PRODUCTS) ---');
  // Delete test piece 'Apex Royal Platinum Chain'
  const deletedTestPiece = await db.collection('jewelleries').deleteOne({ name: 'Apex Royal Platinum Chain' });
  if (deletedTestPiece.deletedCount > 0) {
    console.log('✓ Removed test jewellery piece: Apex Royal Platinum Chain');
  }
  // Delete uploaded test file if exists
  const testImagePath = path.join(__dirname, 'uploads', 'menchainP4_1793532356142_1h1f2.jpg');
  if (fs.existsSync(testImagePath)) {
    try {
      fs.unlinkSync(testImagePath);
      console.log('✓ Cleaned up test upload image file.');
    } catch (e) {
      console.warn('Could not unlink test upload file:', e.message);
    }
  }

  const allJewellery = await db.collection('jewelleries').find({}).toArray();
  const goldCount = allJewellery.filter(j => (j.material || '').toLowerCase() === 'gold').length;
  const silverCount = allJewellery.filter(j => (j.material || '').toLowerCase() === 'silver').length;
  const platCount = allJewellery.filter(j => (j.material || '').toLowerCase() === 'platinum').length;
  console.log(`Catalogue status: Total = ${allJewellery.length} (Gold: ${goldCount}, Silver: ${silverCount}, Platinum: ${platCount})`);
  if (allJewellery.length !== 99 || goldCount !== 33 || silverCount !== 33 || platCount !== 33) {
    console.warn(`WARNING: Catalogue counts differ from 99 (33/33/33). Please check.`);
  } else {
    console.log('✓ Catalogue integrity verified: exactly 99 items (33 Gold, 33 Silver, 33 Platinum).');
  }

  // -------------------------------------------------------------------------
  // 2. CUSTOMERS: Exactly 182 customers
  // -------------------------------------------------------------------------
  console.log('\n--- 2. CUSTOMER MANAGEMENT (TARGET: EXACTLY 182 CUSTOMERS) ---');
  const allCustomers = await db.collection('users').find({ role: 'customer' }).sort({ createdAt: 1 }).toArray();
  console.log(`Existing customers in database: ${allCustomers.length}`);
  
  // Ensure all customers have isDemo: true, valid status
  await db.collection('users').updateMany(
    { role: 'customer' },
    { $set: { isDemo: true, isEmailVerified: true } }
  );

  const customerCount = await db.collection('users').countDocuments({ role: 'customer' });
  console.log(`✓ Customer count confirmed: exactly ${customerCount} customers.`);

  // -------------------------------------------------------------------------
  // 3. ORDERS: Exactly 126 orders (JP-2026-0001 through JP-2026-0126)
  // -------------------------------------------------------------------------
  console.log('\n--- 3. ORDER MANAGEMENT (TARGET: EXACTLY 126 ORDERS) ---');
  // First, remove temporary test orders and excess orders (> JP-2026-0126)
  await db.collection('orders').deleteMany({
    $or: [
      { orderNumber: { $not: /^JP-2026-/ } },
      { orderNumber: { $gt: 'JP-2026-0126' } }
    ]
  });

  const remainingOrders = await db.collection('orders').find({}).sort({ orderNumber: 1 }).toArray();
  console.log(`Orders matching JP-2026-0001 through JP-2026-0126: ${remainingOrders.length}`);

  // Distinct realistic status distribution across 126 orders:
  // - 30 Delivered
  // - 16 Out for Delivery
  // - 24 Shipped
  // - 18 Processing
  // - 14 Confirmed
  // - 18 Placed
  // - 6 Cancelled
  // Total = 126.
  const statusRoster = [];
  for (let i = 0; i < 30; i++) statusRoster.push('Delivered');
  for (let i = 0; i < 16; i++) statusRoster.push('Out for Delivery');
  for (let i = 0; i < 24; i++) statusRoster.push('Shipped');
  for (let i = 0; i < 18; i++) statusRoster.push('Processing');
  for (let i = 0; i < 14; i++) statusRoster.push('Confirmed');
  for (let i = 0; i < 18; i++) statusRoster.push('Placed');
  for (let i = 0; i < 6; i++) statusRoster.push('Cancelled');

  // Specific tail distribution for latest 6 orders (indices 120-125):
  // 120: Placed
  // 121: Confirmed
  // 122: Processing
  // 123: Shipped
  // 124: Delivered
  // 125: Cancelled
  // Swap items so the latest orders show variety
  const tailStatuses = ['Placed', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];
  tailStatuses.forEach(st => {
    const idx = statusRoster.indexOf(st);
    if (idx !== -1) statusRoster.splice(idx, 1);
  });
  // Now statusRoster has 120 items, push tailStatuses
  statusRoster.push(...tailStatuses);

  // Map products to ensure orders reference the real 99 products with their current ObjectIds
  const paymentMethods = [
    'UPI - Google Pay',
    'Credit Card (Visa/Mastercard)',
    'Net Banking (HDFC/ICICI)',
    'Cash on Delivery (Verified)'
  ];

  // We will upsert/update orders JP-2026-0001 through JP-2026-0126
  for (let i = 0; i < 126; i++) {
    const orderNumber = `JP-2026-${String(i + 1).padStart(4, '0')}`;
    const customer = allCustomers[i % allCustomers.length];
    const orderStatus = statusRoster[i];

    // Pick 1 or 2 products from the 99 catalogue
    const p1 = allJewellery[i % allJewellery.length];
    const hasSecond = (i % 4 === 0);
    const p2 = hasSecond ? allJewellery[(i + 23) % allJewellery.length] : null;

    const items = [];
    const q1 = (i % 9 === 0) ? 2 : 1;
    const price1 = Number(p1.price || p1.pricing?.finalPrice || 45000);

    let size1 = 'Standard';
    if (p1.category === 'Rings') size1 = `Size ${[10, 12, 14, 16, 18][i % 5]}`;
    else if (p1.category === 'Bangles') size1 = ['2.4', '2.6', '2.8'][i % 3];
    else if (p1.category === 'Necklaces') size1 = ['18 inches', '20 inches', '22 inches'][i % 3];
    else if (p1.category === 'Bracelets') size1 = '7.5 inches';

    items.push({
      productId: p1._id,
      name: p1.name,
      category: p1.category,
      material: p1.material,
      purity: p1.purity,
      weight: p1.weight,
      selectedSize: size1,
      price: price1,
      quantity: q1,
      itemTotal: price1 * q1,
      image: p1.image
    });

    if (p2) {
      const price2 = Number(p2.price || p2.pricing?.finalPrice || 35000);
      let size2 = 'Standard';
      if (p2.category === 'Rings') size2 = `Size ${[12, 14, 16][i % 3]}`;
      else if (p2.category === 'Bangles') size2 = '2.6';
      else if (p2.category === 'Necklaces') size2 = '18 inches';

      items.push({
        productId: p2._id,
        name: p2.name,
        category: p2.category,
        material: p2.material,
        purity: p2.purity,
        weight: p2.weight,
        selectedSize: size2,
        price: price2,
        quantity: 1,
        itemTotal: price2,
        image: p2.image
      });
    }

    const subtotal = items.reduce((sum, item) => sum + item.itemTotal, 0);
    const taxes = Math.round(subtotal * 0.03 * 100) / 100; // 3% GST
    const shipping = 0;
    const total = Math.round((subtotal + taxes + shipping) * 100) / 100;

    const metalValue = Math.round(subtotal * 0.80);
    const makingCharges = Math.round(subtotal * 0.15);
    const stoneCharges = Math.round(subtotal * 0.05);

    const cityGroup = CITIES_DATA[i % CITIES_DATA.length];
    const locality = cityGroup.localities[i % cityGroup.localities.length];
    const pincode = cityGroup.pincodes[i % cityGroup.pincodes.length];
    const address = `#${(i * 7 + 12)}, 4th Cross, ${locality}`;

    const daysAgo = (125 - i) * 0.75;
    const orderDate = new Date(Date.now() - Math.max(0, Math.floor(daysAgo * 24 * 60 * 60 * 1000)));
    const estDate = new Date(orderDate.getTime() + 5 * 24 * 60 * 60 * 1000);

    const paymentMethod = paymentMethods[i % paymentMethods.length];
    const paymentStatus = orderStatus === 'Cancelled' ? 'Refunded' : (orderStatus === 'Placed' && paymentMethod.includes('Cash') ? 'Pending' : 'Paid');

    // First 100 non-cancelled orders get deliveries (orders 0 to 99)
    // We will sync hasDelivery and deliveryId in Step 4
    await db.collection('orders').updateOne(
      { orderNumber },
      {
        $set: {
          orderNumber,
          customerId: customer._id,
          customerName: customer.name,
          customerEmail: customer.email,
          mobile: customer.mobile,
          address,
          locality,
          landmark: `Near ${locality} Metro / Main Arch`,
          city: cityGroup.city,
          state: 'Karnataka',
          pincode,
          addressType: 'Home',
          items,
          subtotal,
          metalValue,
          makingCharges,
          stoneCharges,
          taxes,
          shipping,
          total,
          paymentMethod,
          paymentStatus,
          orderStatus,
          estimatedDeliveryDate: estDate,
          isDemo: true,
          createdAt: orderDate,
          updatedAt: orderDate,
        }
      },
      { upsert: true }
    );
  }

  const orderCount = await db.collection('orders').countDocuments({});
  console.log(`✓ Orders count confirmed: exactly ${orderCount} orders in MongoDB.`);

  // -------------------------------------------------------------------------
  // 4. DELIVERIES: Exactly 100 deliveries linked to orders in the 126-order set
  // -------------------------------------------------------------------------
  console.log('\n--- 4. DELIVERY MANAGEMENT (TARGET: EXACTLY 100 DELIVERIES) ---');
  await db.collection('deliveries').deleteMany({});

  // Fetch the 126 curated orders
  const ordersForDeliveries = await db.collection('orders').find({}).sort({ orderNumber: 1 }).toArray();

  // We assign deliveries to exactly 100 orders:
  // Non-cancelled orders first, spanning Delivered, Out for Delivery, Shipped, Processing, Confirmed
  const eligibleOrders = ordersForDeliveries.filter(o => o.orderStatus !== 'Cancelled').slice(0, 100);

  const carriers = ['BlueDart Apex Express', 'Delhivery Secure Freight', 'Sequel Logistics Vault'];

  for (let i = 0; i < eligibleOrders.length; i++) {
    const order = eligibleOrders[i];
    const deliveryId = `DEL-2026-${String(i + 1).padStart(4, '0')}`;
    const carrier = carriers[i % carriers.length];
    const trackingNumber = `BD-${(order.city || 'BLR').slice(0, 3).toUpperCase()}-${String(482910 + i * 29)}`;

    // Determine realistic fulfillmentStatus from orderStatus:
    let fulfillmentStatus = 'Preparing';
    if (order.orderStatus === 'Delivered') fulfillmentStatus = 'Delivered';
    else if (order.orderStatus === 'Out for Delivery') fulfillmentStatus = 'Out for Delivery';
    else if (order.orderStatus === 'Shipped') fulfillmentStatus = 'Shipped';
    else if (order.orderStatus === 'Processing') fulfillmentStatus = (i % 2 === 0 ? 'Ready for Dispatch' : 'Preparing');
    else if (order.orderStatus === 'Confirmed') fulfillmentStatus = 'Preparing';

    const dispatchedAt = ['Delivered', 'Out for Delivery', 'Shipped'].includes(fulfillmentStatus)
      ? new Date(new Date(order.createdAt).getTime() + 1.5 * 24 * 60 * 60 * 1000)
      : null;

    const deliveryDoc = {
      deliveryId,
      orderId: order._id,
      orderNumber: order.orderNumber,
      recipientName: order.customerName,
      customerEmail: order.customerEmail,
      mobile: order.mobile,
      address: order.address,
      locality: order.locality,
      landmark: order.landmark,
      city: order.city,
      state: order.state || 'Karnataka',
      pincode: order.pincode,
      estimatedDeliveryDate: order.estimatedDeliveryDate,
      fulfillmentStatus,
      dispatchInfo: {
        carrier,
        trackingNumber,
        dispatchedAt
      },
      isDemo: true,
      createdAt: order.createdAt,
      updatedAt: order.createdAt,
      __v: 0
    };

    await db.collection('deliveries').insertOne(deliveryDoc);

    // Update order with delivery link
    await db.collection('orders').updateOne(
      { _id: order._id },
      { $set: { hasDelivery: true, deliveryId } }
    );
  }

  // Ensure remaining orders have hasDelivery: false and deliveryId: null
  const eligibleIds = new Set(eligibleOrders.map(o => String(o._id)));
  for (const o of ordersForDeliveries) {
    if (!eligibleIds.has(String(o._id))) {
      await db.collection('orders').updateOne(
        { _id: o._id },
        { $set: { hasDelivery: false, deliveryId: null } }
      );
    }
  }

  const deliveryCount = await db.collection('deliveries').countDocuments({});
  console.log(`✓ Delivery count confirmed: exactly ${deliveryCount} deliveries linked to 100 orders.`);

  // -------------------------------------------------------------------------
  // 5. CUSTOMER REVIEWS: Exactly 72 customer reviews
  // -------------------------------------------------------------------------
  console.log('\n--- 5. CUSTOMER REVIEWS (TARGET: EXACTLY 72 REVIEWS) ---');
  await db.collection('reviews').deleteMany({});

  // Status distribution: 54 approved, 12 pending, 6 rejected (total 72)
  const reviewStatuses = [];
  for (let i = 0; i < 54; i++) reviewStatuses.push('approved');
  for (let i = 0; i < 12; i++) reviewStatuses.push('pending');
  for (let i = 0; i < 6; i++) reviewStatuses.push('rejected');

  const createdReviews = [];
  for (let i = 0; i < 72; i++) {
    const status = reviewStatuses[i];
    const product = allJewellery[i % allJewellery.length];
    const customer = allCustomers[(i * 3 + 5) % allCustomers.length];
    const tmpl = REVIEW_TEMPLATES[i % REVIEW_TEMPLATES.length];

    // Align rating with moderation status
    let rating = tmpl.rating;
    if (status === 'rejected') rating = Math.min(2, rating);
    if (status === 'pending') rating = Math.max(3, Math.min(4, rating));

    const daysAgo = Math.floor(90 - (i * 1.1));
    const reviewDate = new Date(Date.now() - Math.max(1, daysAgo) * 24 * 60 * 60 * 1000);

    const moderationNotes = status === 'approved'
      ? 'Verified buyer purchase authenticated with BIS Hallmark certificate.'
      : status === 'pending'
      ? 'Under verification with logistics proof-of-delivery.'
      : 'Flagged for moderation policy review.';

    const reviewDoc = {
      productId: product._id,
      customerId: customer._id,
      customerName: customer.name,
      customerEmail: customer.email,
      rating,
      title: tmpl.title,
      comment: tmpl.comment,
      isVerifiedPurchase: true,
      status,
      moderationNotes,
      isDemo: true,
      createdAt: reviewDate,
      updatedAt: reviewDate,
      __v: 0
    };

    await db.collection('reviews').insertOne(reviewDoc);
    createdReviews.push(reviewDoc);
  }

  const reviewCount = await db.collection('reviews').countDocuments({});
  const approvedCount = await db.collection('reviews').countDocuments({ status: 'approved' });
  const pendingCount = await db.collection('reviews').countDocuments({ status: 'pending' });
  const rejectedCount = await db.collection('reviews').countDocuments({ status: 'rejected' });
  console.log(`✓ Review count confirmed: exactly ${reviewCount} reviews (${approvedCount} approved, ${pendingCount} pending, ${rejectedCount} rejected).`);

  // -------------------------------------------------------------------------
  // 6. CONTACT ENQUIRIES: Exactly 34 contact enquiries
  // -------------------------------------------------------------------------
  console.log('\n--- 6. ORDER / CONTACT INQUIRIES (TARGET: EXACTLY 34 ENQUIRIES) ---');
  await db.collection('contactenquiries').deleteMany({});

  // Distribution: 10 New, 8 In Progress, 8 Responded, 8 Resolved = 34
  const enqStatuses = [];
  for (let i = 0; i < 10; i++) enqStatuses.push('New');
  for (let i = 0; i < 8; i++) enqStatuses.push('In Progress');
  for (let i = 0; i < 8; i++) enqStatuses.push('Responded');
  for (let i = 0; i < 8; i++) enqStatuses.push('Resolved');

  for (let i = 0; i < 34; i++) {
    const enquiryId = `ENQ-2026-${String(i + 1).padStart(4, '0')}`;
    const status = enqStatuses[i];
    const customer = allCustomers[i % allCustomers.length];
    const tmpl = ENQUIRY_TEMPLATES[i % ENQUIRY_TEMPLATES.length];

    const daysAgo = Math.floor(60 - (i * 1.6));
    const receivedDate = new Date(Date.now() - Math.max(0, daysAgo) * 24 * 60 * 60 * 1000);
    const respondedAt = ['Responded', 'Resolved'].includes(status)
      ? new Date(receivedDate.getTime() + 14 * 60 * 60 * 1000)
      : null;

    let adminNotes = '';
    if (status === 'Resolved') {
      adminNotes = 'Customer appointment confirmed at showroom with master gemologist. Certificate valuation provided.';
    } else if (status === 'Responded') {
      adminNotes = 'Concierge responded with bespoke catalogue pricing and high-definition natural light video presentation.';
    } else if (status === 'In Progress') {
      adminNotes = 'Assigned to senior jewellery concierge for custom sizing consultation.';
    }

    const enqDoc = {
      enquiryId,
      customerId: customer._id,
      name: customer.name,
      email: customer.email,
      subject: tmpl.subject,
      message: tmpl.message,
      status,
      adminNotes,
      respondedAt,
      isDemo: true,
      createdAt: receivedDate,
      updatedAt: respondedAt || receivedDate,
      __v: 0
    };

    await db.collection('contactenquiries').insertOne(enqDoc);
  }

  const enqCount = await db.collection('contactenquiries').countDocuments({});
  console.log(`✓ Contact enquiries count confirmed: exactly ${enqCount} enquiries in MongoDB.`);

  // -------------------------------------------------------------------------
  // 7. EXCHANGE MANAGEMENT: Exactly 8 exchange requests
  // -------------------------------------------------------------------------
  console.log('\n--- 7. EXCHANGE MANAGEMENT (TARGET: EXACTLY 8 REQUESTS) ---');
  await db.collection('exchangerequests').deleteMany({});

  const exchangeSpecs = [
    {
      metal: 'Platinum',
      category: 'Ring',
      purity: 'PT950',
      grossWeight: 8.0,
      netWeight: 8.0,
      ratePerGram: 4677,
      grossValue: 37416,
      status: 'Pending Inspection',
      reviewerNotes: '',
      approvedCredit: null,
      appointmentDate: '2026-11-04'
    },
    {
      metal: 'Gold',
      category: 'Bangles',
      purity: '22K',
      grossWeight: 10.0,
      netWeight: 10.0,
      ratePerGram: 13195,
      grossValue: 131950,
      status: 'Pending Inspection',
      reviewerNotes: '',
      approvedCredit: null,
      appointmentDate: '2026-11-05'
    },
    {
      metal: 'Gold',
      category: 'Necklace',
      purity: '22K',
      grossWeight: 15.0,
      netWeight: 14.5,
      ratePerGram: 13195,
      grossValue: 191327.5,
      status: 'Pending Inspection',
      reviewerNotes: '',
      approvedCredit: null,
      appointmentDate: '2026-11-06'
    },
    {
      metal: 'Silver',
      category: 'Bracelet',
      purity: '925',
      grossWeight: 45.0,
      netWeight: 45.0,
      ratePerGram: 108,
      grossValue: 4860,
      status: 'Pending Inspection',
      reviewerNotes: '',
      approvedCredit: null,
      appointmentDate: '2026-11-07'
    },
    {
      metal: 'Gold',
      category: 'Bridal Set',
      purity: '22K',
      grossWeight: 45.5,
      netWeight: 44.0,
      ratePerGram: 13195,
      grossValue: 580580,
      status: 'Approved',
      reviewerNotes: 'Purity verified 22.1K via XRF spectrometer. Minor 3% melting loss deducted. Approved store credit issued for bridal set upgrade.',
      approvedCredit: 563000,
      settlementStatus: 'Settled',
      appointmentDate: '2026-10-29'
    },
    {
      metal: 'Platinum',
      category: 'Necklace',
      purity: 'PT950',
      grossWeight: 10.08,
      netWeight: 10.08,
      ratePerGram: 4677,
      grossValue: 47144.16,
      status: 'Approved',
      reviewerNotes: 'Hallmarked PT950 verified under loupe inspection. Zero stone deductions. Full approved store credit granted.',
      approvedCredit: 47000,
      settlementStatus: 'Settled',
      appointmentDate: '2026-10-30'
    },
    {
      metal: 'Gold',
      category: 'Earrings',
      purity: '22K',
      grossWeight: 8.0,
      netWeight: 7.8,
      ratePerGram: 13195,
      grossValue: 102921,
      status: 'Approved',
      reviewerNotes: 'Physical hallmarking inspected. Minor enamel deduction applied. Approved credit credited to customer wallet.',
      approvedCredit: 100000,
      settlementStatus: 'Settled',
      appointmentDate: '2026-10-31'
    },
    {
      metal: 'Gold',
      category: 'Ring',
      purity: '18K',
      grossWeight: 12.0,
      netWeight: 12.0,
      ratePerGram: 10796,
      grossValue: 129552,
      status: 'Approved',
      reviewerNotes: '18K Italian hallmarked ring verified. Approved for exchange with solitaire collection.',
      approvedCredit: 125000,
      settlementStatus: 'Settled',
      appointmentDate: '2026-10-31'
    }
  ];

  for (let i = 0; i < 8; i++) {
    const spec = exchangeSpecs[i];
    const customer = allCustomers[(i * 5 + 3) % allCustomers.length];
    const requestNumber = `EXCH-20261028-${String(i + 1).padStart(4, '0')}`;
    const createdAt = new Date(Date.now() - (8 - i) * 24 * 60 * 60 * 1000);

    const exchDoc = {
      requestNumber,
      customerId: customer._id,
      customerName: customer.name,
      mobile: customer.mobile,
      email: customer.email,
      preferredContactMethod: 'Phone Call',
      preferredAppointmentDate: spec.appointmentDate,
      notes: `Customer requested valuation for heirloom ${spec.metal} ${spec.category}.`,
      metal: spec.metal,
      category: spec.category,
      purity: spec.purity,
      grossWeight: spec.grossWeight,
      hasStonesOrNonMetal: spec.grossWeight !== spec.netWeight,
      estimatedNetMetalWeight: spec.netWeight,
      isProvisionalEstimate: false,
      ratePerGram: spec.ratePerGram,
      rateSource: 'Goodreturns',
      rateTimestamp: '28 Oct 2026, 07:13 pm IST',
      ratePurityCode: spec.purity,
      estimatedGrossMetalValue: spec.grossValue,
      purpose: 'valuation_only',
      replacementProduct: {
        productId: '',
        name: '',
        material: '',
        category: '',
        purity: '',
        weight: 0,
        size: '',
        quantity: 1,
        price: 0,
        image: ''
      },
      replacementOrderTotal: 0,
      estimatedPayableBalance: 0,
      verifiedPurity: spec.status === 'Approved' ? spec.purity : null,
      verifiedNetMetalWeight: spec.status === 'Approved' ? spec.netWeight : null,
      finalAssessedValue: spec.status === 'Approved' ? spec.grossValue : null,
      configuredDeductions: spec.status === 'Approved' ? Math.round(spec.grossValue - (spec.approvedCredit || spec.grossValue)) : 0,
      approvedExchangeCredit: spec.approvedCredit,
      reviewerNotes: spec.reviewerNotes,
      approvalTimestamp: spec.status === 'Approved' ? createdAt : null,
      settlementStatus: spec.settlementStatus || 'Unsettled',
      status: spec.status,
      isDemo: true,
      createdAt,
      updatedAt: createdAt,
      __v: 0
    };

    await db.collection('exchangerequests').insertOne(exchDoc);
  }

  const exchCount = await db.collection('exchangerequests').countDocuments({});
  console.log(`✓ Exchange requests count confirmed: exactly ${exchCount} requests in MongoDB.`);

  // -------------------------------------------------------------------------
  // FINAL VERIFICATION SUMMARY
  // -------------------------------------------------------------------------
  console.log('\n======================================================');
  console.log('FINAL DATABASE CENSUS AFTER CURATION');
  console.log('======================================================');
  const finalCustomers = await db.collection('users').countDocuments({ role: 'customer' });
  const finalOrders = await db.collection('orders').countDocuments({});
  const finalDeliveries = await db.collection('deliveries').countDocuments({});
  const finalReviews = await db.collection('reviews').countDocuments({});
  const finalEnquiries = await db.collection('contactenquiries').countDocuments({});
  const finalExchanges = await db.collection('exchangerequests').countDocuments({});
  const finalJewellery = await db.collection('jewelleries').countDocuments({});
  const goldFinal = await db.collection('jewelleries').countDocuments({ material: 'Gold' });
  const silverFinal = await db.collection('jewelleries').countDocuments({ material: 'Silver' });
  const platFinal = await db.collection('jewelleries').countDocuments({ material: 'Platinum' });

  console.log(`| Admin Section       | Target | Actual in DB | Status |`);
  console.log(`|---------------------|-------:|-------------:|:-------|`);
  console.log(`| Customers           |    182 |          ${finalCustomers} | ${finalCustomers === 182 ? 'MATCH' : 'MISMATCH'} |`);
  console.log(`| Orders              |    126 |          ${finalOrders} | ${finalOrders === 126 ? 'MATCH' : 'MISMATCH'} |`);
  console.log(`| Deliveries          |    100 |          ${finalDeliveries} | ${finalDeliveries === 100 ? 'MATCH' : 'MISMATCH'} |`);
  console.log(`| Customer Reviews    |     72 |           ${finalReviews} | ${finalReviews === 72 ? 'MATCH' : 'MISMATCH'} |`);
  console.log(`| Order Inquiries     |     34 |           ${finalEnquiries} | ${finalEnquiries === 34 ? 'MATCH' : 'MISMATCH'} |`);
  console.log(`| Exchange Management |      8 |            ${finalExchanges} | ${finalExchanges === 8 ? 'MATCH' : 'MISMATCH'} |`);
  console.log(`| Catalogue Products  |     99 |           ${finalJewellery} | ${finalJewellery === 99 ? 'MATCH' : 'MISMATCH'} |`);
  console.log(`| - Gold Pieces       |     33 |           ${goldFinal} | ${goldFinal === 33 ? 'MATCH' : 'MISMATCH'} |`);
  console.log(`| - Silver Pieces     |     33 |           ${silverFinal} | ${silverFinal === 33 ? 'MATCH' : 'MISMATCH'} |`);
  console.log(`| - Platinum Pieces   |     33 |           ${platFinal} | ${platFinal === 33 ? 'MATCH' : 'MISMATCH'} |`);
  console.log('======================================================');

  await mongoose.disconnect();
}

curateDataset().catch(err => {
  console.error('Curation error:', err);
  process.exit(1);
});

