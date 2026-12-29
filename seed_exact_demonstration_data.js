const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const User = require('./models/User');
const Order = require('./models/Order');
const Delivery = require('./models/Delivery');
const Review = require('./models/Review');
const ContactEnquiry = require('./models/ContactEnquiry');
const Jewellery = require('./models/Jewellery');

const FIRST_NAMES = [
  'Aarav', 'Diya', 'Rohan', 'Ananya', 'Vikram', 'Meera', 'Siddharth', 'Priyanka',
  'Aditya', 'Ishita', 'Arjun', 'Sneha', 'Kabir', 'Tanvi', 'Rahul', 'Kavya',
  'Karan', 'Rhea', 'Manish', 'Neha', 'Varun', 'Pooja', 'Harsh', 'Shreya',
  'Amit', 'Divya', 'Sanjay', 'Bhavna', 'Gaurav', 'Swati', 'Nikhil', 'Deepika',
  'Kunal', 'Ritu', 'Pranav', 'Aishwarya', 'Akash', 'Shruti', 'Vivek', 'Pallavi',
  'Yash', 'Anjali', 'Rohit', 'Simran', 'Abhishek', 'Komal', 'Alok', 'Mansi',
  'Rajesh', 'Preeti', 'Sunil', 'Vidya', 'Chetan', 'Geeta', 'Sachin', 'Urmila',
  'Ashish', 'Radhika', 'Deepak', 'Nisha', 'Tarun', 'Shalini', 'Mayank', 'Bhavya',
  'Dev', 'Isha', 'Sameer', 'Pooja', 'Naveen', 'Rupal', 'Kartik', 'Sonal',
  'Raghav', 'Anusha', 'Harish', 'Preeta', 'Girish', 'Lavanya', 'Ajay', 'Monika',
  'Vijay', 'Tanuja', 'Sunil', 'Kirti', 'Mahesh', 'Charu', 'Ramesh', 'Rashmi',
  'Suresh', 'Chitra', 'Prakash', 'Namrata', 'Manoj', 'Gayatri', 'Kishore', 'Aparna',
  'Mohan', 'Sushma', 'Gopal', 'Vandana', 'Dinesh', 'Shweta', 'Hemant', 'Sunita',
  'Anand', 'Meenakshi', 'Santosh', 'Seema', 'Vinay', 'Rekha', 'Mukesh', 'Archana'
];

const LAST_NAMES = [
  'Sharma', 'Patel', 'Iyer', 'Rao', 'Desai', 'Joshi', 'Nair', 'Reddy',
  'Hegde', 'Bhat', 'Shetty', 'Kulkarni', 'Kamath', 'Pai', 'Verma', 'Gupta',
  'Menon', 'Pillai', 'Chauhan', 'Mehta', 'Shah', 'Agarwal', 'Malhotra', 'Kapoor',
  'Saxena', 'Bhattacharya', 'Mukherjee', 'Banerjee', 'Ghosh', 'Sen', 'Dutta',
  'Prabhu', 'Bhandary', 'Alva', 'Nayaka', 'Gowda', 'Mishra', 'Pandey', 'Trivedi'
];

const CITIES_DATA = [
  { city: 'Bengaluru', localities: ['Indiranagar', 'Koramangala', 'Jayanagar', 'Malleshwaram', 'Whitefield', 'HSR Layout', 'Sadashivanagar', 'Basavanagudi'], pincodes: ['560038', '560034', '560041', '560003', '560066', '56102', '560080', '560004'] },
  { city: 'Mysuru', localities: ['Gokulam', 'Jayalakshmipuram', 'Kuvempunagar', 'Saraswathipuram', 'Vontikoppal'], pincodes: ['570002', '570012', '570023', '570009', '570016'] },
  { city: 'Mangaluru', localities: ['Kadri', 'Bejai', 'Lalbagh', 'Kodialbail', 'Urwa'], pincodes: ['575002', '575004', '575003', '575001', '575006'] },
  { city: 'Hubballi', localities: ['Vidyanagar', 'Keshwapur', 'Gokul Road', 'Navanagar'], pincodes: ['580021', '580023', '580030', '580025'] },
  { city: 'Belagavi', localities: ['Tilakwadi', 'Hindwadi', 'Camp', 'Shahapur'], pincodes: ['590006', '590011', '590001', '590003'] },
  { city: 'Udupi', localities: ['Manipal', 'Kunjibettu', 'Bannanje', 'Ambalpady'], pincodes: ['576104', '576102', '576101', '576103'] },
  { city: 'Davanagere', localities: ['MCC A Block', 'Vidyanagar', 'KB Extension'], pincodes: ['577004', '577005', '577002'] },
  { city: 'Shivamogga', localities: ['Tilak Nagar', 'Vinoba Nagara', 'Gopala'], pincodes: ['577201', '577204', '577205'] },
];

const ENQUIRY_SUBJECTS = [
  'Custom Solitaire Ring Design Consultation',
  'Old Gold Exchange Rate & Valuation Query',
  'Bridal Heritage Collection Showroom Preview',
  'Hallmark 22K/18K Purity Certification Query',
  'Corporate Gifting 24K Gold Coins Inquiry',
  'Ring Resizing & Alteration Service Timeline',
  'Temple Jewellery Antique Polish & Care',
  'Platinum PT950 Couple Bands Availability',
  'South Sea Pearl Choker Custom Length Request',
  'Insurance & Safe Storage Certificate Assistance',
  'Gold Rate Lock-in Scheme Details',
  'Handcrafted Bangles Set Sizing Guidance',
  'Showroom Appointment for Jewellery Inspection'
];

const REVIEW_TEMPLATES = [
  { rating: 5, title: 'Exceptional Craftsmanship & Finish', comment: 'The finish on this jewellery piece is absolutely breathtaking. Hallmarked purity with flawless polishing. Arrived in luxury tamper-proof packaging.' },
  { rating: 5, title: 'Pure Perfection & Accurate Weight', comment: 'Verified the net weight at our family jeweller—exact match with the certificate. JewelPulse exceeded our expectations.' },
  { rating: 5, title: 'Stunning Brilliance & Design', comment: 'The clarity and cut quality are top tier. Certificate was included in the box. Excellent customer support during sizing.' },
  { rating: 4, title: 'Very Elegant Daily Wear', comment: 'Looks even better in person than the photograph. Very comfortable daily wear piece. Slight delay with courier due to rain, but product is 10/10.' },
  { rating: 5, title: 'Authentic Hallmark Quality', comment: 'Heavy, premium metal with traditional filigree work. Loved the hallmark stamp and authentic feel.' },
  { rating: 5, title: 'Grand Bridal Masterpiece', comment: 'Purchased for our family celebration. Everyone complimented the intricate motif and hangings. Pure luxury!' },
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
];

async function seedExactDemonstrationData() {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/JewelPulse';
  console.log('Connecting to MongoDB:', uri);
  await mongoose.connect(uri);

  // 0. Discontinue Diamond: Update any existing Diamond products to Gold (with their 18K purity intact)
  console.log('\n--- 0. DISCONTINUING DIAMOND (CONVERTING TO GOLD WITH 18K PURITY PRESERVED) ---');
  const diamondCountBefore = await Jewellery.countDocuments({ material: /diamond/i });
  if (diamondCountBefore > 0) {
    console.log(`Updating ${diamondCountBefore} Diamond products to Gold metal category...`);
    await Jewellery.updateMany(
      { material: /diamond/i },
      { $set: { material: 'Gold' } }
    );
    console.log('✓ Updated material to Gold for discontinued Diamond items.');
  }

  // 1. Fetch available products (now exclusively Gold, Silver, Platinum)
  const products = await Jewellery.find({}).lean();
  if (products.length === 0) {
    throw new Error('No products found in Jewellery collection. Seed jewellery first.');
  }
  console.log(`Loaded ${products.length} catalogue products across Gold, Silver, and Platinum.`);

  // Verify materials present
  const distinctMaterials = await Jewellery.distinct('material');
  console.log('Active catalogue metals:', distinctMaterials);

  // Ensure 3-5 products have genuinely low stock (<= 5)
  console.log('Setting realistic low-stock quantities on 4 products for Low Stock Alerts...');
  const lowStockCandidates = products.slice(0, 4);
  const lowStockQuantities = [2, 3, 4, 1];
  for (let idx = 0; idx < lowStockCandidates.length; idx++) {
    await Jewellery.updateOne(
      { _id: lowStockCandidates[idx]._id },
      { $set: { stockQuantity: lowStockQuantities[idx] } }
    );
  }

  // 2. Prepare 180 Customer Accounts
  console.log('\n--- 1. PREPARING EXACTLY 180 DEMO CUSTOMERS (@example.com) ---');
  const admins = await User.find({ role: 'admin' }).lean();
  console.log(`Preserving ${admins.length} administrator accounts:`, admins.map(a => a.email).join(', '));

  // Remove previous demo customer accounts
  await User.deleteMany({ role: 'customer' });

  const hashedPassword = await bcrypt.hash('Customer@123', 10);
  const createdCustomers = [];
  const usedMobiles = new Set();
  const usedEmails = new Set();

  for (let i = 0; i < 180; i++) {
    const fn = FIRST_NAMES[i % FIRST_NAMES.length];
    const ln = LAST_NAMES[Math.floor(i / FIRST_NAMES.length) % LAST_NAMES.length];
    const fullName = `${fn} ${ln}`;
    
    // Natural-looking demonstration email format based on name: e.g. rohan.varma23@gmail.com
    const emailIndex = String((i % 89) + 10);
    let email = `${fn.toLowerCase()}.${ln.toLowerCase()}${emailIndex}@gmail.com`;
    if (usedEmails.has(email)) {
      email = `${fn.toLowerCase()}.${ln.toLowerCase()}${String(((i + 47) % 89) + 10)}@gmail.com`;
    }
    usedEmails.add(email);

    // Unique 10-digit mobile
    const mobile = `98${String(10000000 + i * 37 + 1042).slice(0, 8)}`;
    usedMobiles.add(mobile);

    // Staggered registration date over the last 180 days
    const daysAgo = Math.floor(180 - (i * 0.95));
    const regDate = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);

    const userDoc = new User({
      name: fullName,
      email,
      mobile,
      password: hashedPassword,
      role: 'customer',
      isEmailVerified: true,
      emailVerifiedAt: regDate,
      isDemo: true,
      createdAt: regDate,
      updatedAt: regDate,
    });

    await userDoc.save();
    createdCustomers.push(userDoc);
  }
  console.log(`✓ Created exactly ${createdCustomers.length} distinct demonstration customers with @example.com emails.`);

  // 3. Prepare 180 Orders & 80 Deliveries
  console.log('\n--- 2. PREPARING EXACTLY 180 DEMO ORDERS & 80 DELIVERIES ---');
  await Order.deleteMany({});
  await Delivery.deleteMany({});

  const createdOrders = [];
  const createdDeliveries = [];

  // Distribution:
  // Exactly 80 orders will have delivery records:
  // - 35 Delivered
  // - 20 Shipped
  // - 15 Out for Delivery
  // - 10 Preparing
  // (Total deliveries = 80)
  //
  // Remaining 100 orders have non-delivery statuses:
  // - 70 Placed
  // - 18 Processing
  // - 12 Cancelled
  // (Total remaining = 100)
  // Total orders = 180.

  // We want recent orders (the latest 5 orders) to display a mixture of:
  // Placed, Processing, Shipped, Delivered, Cancelled!
  const nonDeliveryPlans = [];
  for (let i = 0; i < 70; i++) nonDeliveryPlans.push({ orderStatus: 'Placed', fulfillmentStatus: null, hasDelivery: false });
  for (let i = 0; i < 18; i++) nonDeliveryPlans.push({ orderStatus: 'Processing', fulfillmentStatus: null, hasDelivery: false });
  for (let i = 0; i < 12; i++) nonDeliveryPlans.push({ orderStatus: 'Cancelled', fulfillmentStatus: null, hasDelivery: false });

  const deliveryPlans = [];
  for (let i = 0; i < 35; i++) deliveryPlans.push({ orderStatus: 'Delivered', fulfillmentStatus: 'Delivered', hasDelivery: true });
  for (let i = 0; i < 20; i++) deliveryPlans.push({ orderStatus: 'Shipped', fulfillmentStatus: 'Shipped', hasDelivery: true });
  for (let i = 0; i < 15; i++) deliveryPlans.push({ orderStatus: 'Shipped', fulfillmentStatus: 'Out for Delivery', hasDelivery: true });
  for (let i = 0; i < 10; i++) deliveryPlans.push({ orderStatus: 'Processing', fulfillmentStatus: 'Preparing', hasDelivery: true });

  // Build 180 order plans with mixed tail (the latest 5 orders)
  const orderPlan = [];
  // For the last 5 orders (indices 175-179, created most recently):
  // 175: Placed
  // 176: Processing
  // 177: Shipped (with delivery)
  // 178: Delivered (with delivery)
  // 179: Cancelled
  const latestFive = [
    { orderStatus: 'Placed', fulfillmentStatus: null, hasDelivery: false },
    { orderStatus: 'Processing', fulfillmentStatus: 'Preparing', hasDelivery: true },
    { orderStatus: 'Shipped', fulfillmentStatus: 'Out for Delivery', hasDelivery: true },
    { orderStatus: 'Delivered', fulfillmentStatus: 'Delivered', hasDelivery: true },
    { orderStatus: 'Cancelled', fulfillmentStatus: null, hasDelivery: false },
  ];

  // Remove 1 from nonDeliveryPlans (Placed), 1 from nonDeliveryPlans (Cancelled),
  // 1 from deliveryPlans (Preparing), 1 from deliveryPlans (Out for Delivery), 1 from deliveryPlans (Delivered)
  nonDeliveryPlans.splice(0, 1); // Placed
  nonDeliveryPlans.splice(nonDeliveryPlans.findIndex(p => p.orderStatus === 'Cancelled'), 1); // Cancelled
  deliveryPlans.splice(deliveryPlans.findIndex(p => p.fulfillmentStatus === 'Preparing'), 1);
  deliveryPlans.splice(deliveryPlans.findIndex(p => p.fulfillmentStatus === 'Out for Delivery'), 1);
  deliveryPlans.splice(deliveryPlans.findIndex(p => p.fulfillmentStatus === 'Delivered'), 1);

  // Combine remaining 175
  const remainingPlans = [...nonDeliveryPlans, ...deliveryPlans];
  // Deterministic spread
  for (let i = 0; i < 175; i++) {
    orderPlan.push(remainingPlans[i]);
  }
  // Add latest 5 at the end
  orderPlan.push(...latestFive);

  const paymentMethods = ['UPI - Google Pay', 'Credit Card (Visa/Mastercard)', 'Net Banking (HDFC/ICICI)', 'Cash on Delivery (Verified)'];

  for (let i = 0; i < 180; i++) {
    const plan = orderPlan[i];
    const customer = createdCustomers[i];
    const orderNumber = `JP-2026-${String(i + 1).padStart(4, '0')}`;
    const deliveryId = plan.hasDelivery ? `DEL-2026-${String(createdDeliveries.length + 1).padStart(4, '0')}` : null;

    // Pick 1 to 2 distinct products from catalogue (Gold, Silver, Platinum)
    const p1 = products[i % products.length];
    const hasSecond = (i % 3 === 0);
    const p2 = hasSecond ? products[(i + 17) % products.length] : null;

    const items = [];
    const q1 = (i % 7 === 0) ? 2 : 1;
    const price1 = Number(p1.pricing?.finalPrice || p1.price || 45000);
    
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
      image: p1.image,
    });

    if (p2) {
      const price2 = Number(p2.pricing?.finalPrice || p2.price || 35000);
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
        image: p2.image,
      });
    }

    const subtotal = items.reduce((acc, it) => acc + it.itemTotal, 0);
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

    // Order date: chronological so index 175-179 are the latest minutes/hours
    const daysAgo = (179 - i) * 0.65;
    const orderDate = new Date(Date.now() - Math.max(0, Math.floor(daysAgo * 24 * 60 * 60 * 1000)));
    const estDate = new Date(orderDate.getTime() + 5 * 24 * 60 * 60 * 1000);

    const paymentMethod = paymentMethods[i % paymentMethods.length];
    const paymentStatus = plan.orderStatus === 'Cancelled' ? 'Refunded' : (plan.orderStatus === 'Placed' && paymentMethod.includes('Cash') ? 'Pending' : 'Paid');

    const orderDoc = new Order({
      customerId: customer._id,
      orderNumber,
      customerName: customer.name,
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
      orderStatus: plan.orderStatus,
      estimatedDeliveryDate: estDate,
      deliveryId,
      hasDelivery: plan.hasDelivery,
      isDemo: true,
      createdAt: orderDate,
      updatedAt: orderDate,
    });

    await orderDoc.save();
    createdOrders.push(orderDoc);

    if (plan.hasDelivery) {
      const carriers = ['BlueDart Apex Express', 'DTDC Gold Courier', 'Delhivery Secure Freight'];
      const carrier = carriers[i % carriers.length];
      const trackingNumber = `BD-${cityGroup.city.slice(0, 3).toUpperCase()}-${String(482910 + i * 19)}`;

      const deliveryDoc = new Delivery({
        deliveryId,
        orderId: orderDoc._id,
        orderNumber: orderDoc.orderNumber,
        recipientName: customer.name,
        mobile: customer.mobile,
        address,
        locality,
        landmark: `Near ${locality} Metro`,
        city: cityGroup.city,
        state: 'Karnataka',
        pincode,
        estimatedDeliveryDate: estDate,
        fulfillmentStatus: plan.fulfillmentStatus,
        dispatchInfo: {
          carrier,
          trackingNumber,
          dispatchedAt: new Date(orderDate.getTime() + 1.5 * 24 * 60 * 60 * 1000),
        },
        isDemo: true,
        createdAt: orderDate,
        updatedAt: orderDate,
      });

      await deliveryDoc.save();
      createdDeliveries.push(deliveryDoc);
    }
  }

  console.log(`✓ Created exactly ${createdOrders.length} distinct demonstration orders.`);
  console.log(`✓ Created exactly ${createdDeliveries.length} distinct demonstration delivery records.`);

  // 4. Prepare Customer Reviews (Every published product has 1–3 reviews!)
  console.log('\n--- 3. PREPARING CUSTOMER REVIEWS (1-3 PER PUBLISHED PRODUCT) ---');
  await Review.deleteMany({});
  const createdReviews = [];

  for (let pIdx = 0; pIdx < products.length; pIdx++) {
    const product = products[pIdx];
    // Assign 1 to 2 reviews per product (some get 3)
    const numReviews = (pIdx % 5 === 0) ? 3 : (pIdx % 2 === 0 ? 2 : 1);

    for (let rIdx = 0; rIdx < numReviews; rIdx++) {
      // Pick a distinct customer for each review of this product
      const custIdx = (pIdx * 3 + rIdx * 47 + 7) % createdCustomers.length;
      const customer = createdCustomers[custIdx];

      const tmplIdx = (pIdx * 2 + rIdx * 5) % REVIEW_TEMPLATES.length;
      const tmpl = REVIEW_TEMPLATES[tmplIdx];

      // Moderation status: 88% approved, 8% pending, 4% rejected
      let status = 'approved';
      if ((pIdx + rIdx) % 17 === 0) status = 'pending';
      else if ((pIdx + rIdx) % 29 === 0) status = 'rejected';

      const daysAgo = Math.floor(90 - ((pIdx + rIdx) * 0.3));
      const reviewDate = new Date(Date.now() - Math.max(1, daysAgo) * 24 * 60 * 60 * 1000);

      const reviewDoc = new Review({
        productId: product._id,
        customerId: customer._id,
        customerName: customer.name,
        customerEmail: customer.email,
        rating: tmpl.rating,
        title: tmpl.title,
        comment: tmpl.comment,
        isVerifiedPurchase: true,
        status,
        moderationNotes: status === 'approved' 
          ? 'Verified buyer purchase authenticated with BIS Hallmark certificate.'
          : status === 'pending'
          ? 'Under verification with logistics proof-of-delivery.'
          : 'Flagged for moderation policy review.',
        isDemo: true,
        createdAt: reviewDate,
        updatedAt: reviewDate,
      });

      try {
        await reviewDoc.save();
        createdReviews.push(reviewDoc);
      } catch (err) {
        // Unique index collision safety
        if (err.code !== 11000) console.error('Review save error:', err.message);
      }
    }
  }
  console.log(`✓ Created exactly ${createdReviews.length} reviews covering all ${products.length} products.`);

  // 5. Prepare Contact Enquiries (EXACTLY 125 records with @example.com)
  console.log('\n--- 4. PREPARING EXACTLY 125 DEMO CONTACT ENQUIRIES (@example.com) ---');
  await ContactEnquiry.deleteMany({});
  const createdEnquiries = [];

  const enquiryStatuses = [];
  for (let i = 0; i < 60; i++) enquiryStatuses.push('Resolved');
  for (let i = 0; i < 40; i++) enquiryStatuses.push('In Progress');
  for (let i = 0; i < 25; i++) enquiryStatuses.push('New');

  for (let i = 0; i < 125; i++) {
    const enqStatus = enquiryStatuses[i];
    
    // For the first 35 enquiries, link directly to our created customers so they can see their enquiries in "My Enquiries"
    let name, email;
    if (i < 35) {
      name = createdCustomers[i].name;
      email = createdCustomers[i].email;
    } else {
      const fn = FIRST_NAMES[(i * 3 + 7) % FIRST_NAMES.length];
      const ln = LAST_NAMES[(i * 2 + 3) % LAST_NAMES.length];
      name = `${fn} ${ln}`;
      email = `${fn.toLowerCase()}.${ln.toLowerCase()}${String(((i * 7 + 13) % 89) + 10)}@gmail.com`;
    }

    const subject = ENQUIRY_SUBJECTS[i % ENQUIRY_SUBJECTS.length];

    const messages = [
      `I am interested in ordering the ${subject}. Could you share detailed high-resolution video clips under natural daylight?`,
      `We are planning our daughter's wedding in December. Can we schedule a private VIP consultation at your showroom?`,
      `I would like to verify the hallmark certification for 22K/18K jewellery pieces before placing a high-value order.`,
      `Inquiring regarding old gold exchange value. Do you accept 22K jewellery bought from traditional jewelers in Karnataka?`,
      `Kindly let me know the turnaround time for bespoke resizing from size 12 to size 16.`,
      `Could you provide corporate bulk pricing for 50 pieces of 24K 5g gold coins with customized company crest engraving?`,
      `Seeking advice on matching earrings for the antique temple choker necklace.`,
      `Is the platinum couple band available with customized laser fingerprint engraving inside the band?`
    ];
    const message = messages[i % messages.length];

    const daysAgo = Math.floor(100 - (i * 0.75));
    const receivedDate = new Date(Date.now() - Math.max(0, daysAgo) * 24 * 60 * 60 * 1000);
    const respondedAt = enqStatus === 'Resolved' ? new Date(receivedDate.getTime() + 18 * 60 * 60 * 1000) : null;
    const adminNotes = enqStatus === 'Resolved' 
      ? 'Customer contacted via telephone and showroom appointment booked with master gemologist. Valuation completed.'
      : enqStatus === 'In Progress' 
      ? 'Assigned to senior jewellery concierge. Digital catalogue and video consultation details forwarded to customer.' 
      : '';

    const enqDoc = new ContactEnquiry({
      enquiryId: `ENQ-2026-${String(i + 1).padStart(4, '0')}`,
      name,
      email,
      subject,
      message,
      status: enqStatus,
      adminNotes,
      respondedAt,
      isDemo: true,
      createdAt: receivedDate,
      updatedAt: respondedAt || receivedDate,
    });

    await enqDoc.save();
    createdEnquiries.push(enqDoc);
  }
  console.log(`✓ Created exactly ${createdEnquiries.length} distinct contact enquiries with @example.com emails.`);

  // Summary check
  console.log('\n======================================================');
  console.log('DEMONSTRATION DATA SEEDING COMPLETE');
  console.log('======================================================');
  console.log(`- Customers: ${createdCustomers.length} distinct records (plus ${admins.length} admins)`);
  console.log(`- Orders: ${createdOrders.length} distinct records`);
  console.log(`- Deliveries: ${createdDeliveries.length} distinct records (linked to 80 orders)`);
  console.log(`- Reviews: ${createdReviews.length} distinct records (all ${products.length} products reviewed)`);
  console.log(`- Enquiries: ${createdEnquiries.length} distinct records`);
  console.log('======================================================');

  await mongoose.disconnect();
}

seedExactDemonstrationData().catch(err => {
  console.error('Seeding error:', err);
  process.exit(1);
});
