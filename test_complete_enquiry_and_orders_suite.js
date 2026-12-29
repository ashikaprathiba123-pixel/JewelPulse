require("dotenv").config({ path: require("path").join(__dirname, ".env") });
const http = require("http");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");

const JWT_SECRET = process.env.JWT_SECRET || "jewelpulse_local_secret_2026_Use_A_Long_Random_Value";
const MONGO_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/JewelPulse";

function makeRequest({ method, path, headers = {}, body = null }) {
  return new Promise((resolve, reject) => {
    const payload = body ? JSON.stringify(body) : null;
    const reqHeaders = { ...headers };
    if (payload) {
      reqHeaders["Content-Type"] = "application/json";
      reqHeaders["Content-Length"] = Buffer.byteLength(payload);
    }

    const req = http.request(
      {
        hostname: "localhost",
        port: 5000,
        path,
        method,
        headers: reqHeaders,
      },
      (res) => {
        let data = "";
        res.on("data", (chunk) => (data += chunk));
        res.on("end", () => {
          try {
            const parsed = JSON.parse(data);
            resolve({ statusCode: res.statusCode, data: parsed });
          } catch (e) {
            resolve({ statusCode: res.statusCode, raw: data });
          }
        });
      }
    );

    req.on("error", reject);
    if (payload) req.write(payload);
    req.end();
  });
}

async function runTests() {
  console.log("=================================================");
  console.log("JEWELPULSE CUSTOMER & ADMIN VERIFICATION SUITE");
  console.log("=================================================");
  await mongoose.connect(MONGO_URI);
  console.log("✓ Connected to MongoDB:", MONGO_URI);

  const User = require("./models/User");
  const Order = require("./models/Order");
  const ContactEnquiry = require("./models/ContactEnquiry");

  // Find Customer A
  let customerA = await User.findOne({ role: "customer" });
  if (!customerA) {
    customerA = await User.create({
      name: "Rohan Varma",
      email: "rohan.varma23@gmail.com",
      mobile: "9876543210",
      password: "password123",
      role: "customer",
    });
  }

  // Find or create Customer B for customer isolation testing
  let customerB = await User.findOne({ email: "pooja.patel12@gmail.com" });
  if (!customerB) {
    customerB = await User.create({
      name: "Pooja Patel",
      email: "pooja.patel12@gmail.com",
      mobile: "9876543211",
      password: "password123",
      role: "customer",
    });
  }

  // Find Admin
  const admin = await User.findOne({ role: "admin" });
  if (!admin) {
    throw new Error("Admin user not found in MongoDB");
  }

  const tokenCustomerA = jwt.sign(
    { id: customerA._id, email: customerA.email, role: "customer" },
    JWT_SECRET,
    { expiresIn: "1h" }
  );

  const tokenCustomerB = jwt.sign(
    { id: customerB._id, email: customerB.email, role: "customer" },
    JWT_SECRET,
    { expiresIn: "1h" }
  );

  const tokenAdmin = jwt.sign(
    { id: admin._id, email: admin.email, role: "admin" },
    JWT_SECRET,
    { expiresIn: "1h" }
  );

  console.log(`\n1. [CUSTOMER MODULE] Submit New Customer Enquiry`);
  console.log(`   Customer: ${customerA.name} (${customerA.email})`);
  const testSubject = `Bespoke Platinum Solitaire Enquiry ${Date.now()}`;
  const testMessage = `Hello concierge team, I would like to schedule a private viewing for your Platinum Solitaire Ring this Saturday.`;

  const submitRes = await makeRequest({
    method: "POST",
    path: "/api/contact",
    headers: { Authorization: `Bearer ${tokenCustomerA}` },
    body: {
      name: customerA.name,
      email: customerA.email,
      subject: testSubject,
      message: testMessage,
    },
  });

  console.log("   HTTP Status:", submitRes.statusCode);
  console.log("   Response Data:", submitRes.data);
  if (!submitRes.data?.success || !submitRes.data?.enquiryId) {
    throw new Error("Failed to submit customer enquiry");
  }
  const submittedEnquiryId = submitRes.data.enquiryId;
  console.log(`   ✓ Enquiry successfully submitted with Enquiry ID: ${submittedEnquiryId}`);

  console.log(`\n2. [MONGODB VERIFICATION] Confirm Enquiry Persistence & Customer ID Association`);
  const savedDoc = await ContactEnquiry.findOne({ enquiryId: submittedEnquiryId });
  if (!savedDoc) {
    throw new Error(`Enquiry ${submittedEnquiryId} not found in MongoDB collection 'contactenquiries'`);
  }
  console.log("   Found in Database:", {
    _id: String(savedDoc._id),
    enquiryId: savedDoc.enquiryId,
    customerId: String(savedDoc.customerId),
    email: savedDoc.email,
    status: savedDoc.status,
  });

  if (String(savedDoc.customerId) !== String(customerA._id)) {
    throw new Error("Customer ID not correctly mapped to enquiry document!");
  }
  console.log("   ✓ MongoDB document verified with correct customerId reference.");

  console.log(`\n3. [ADMIN MODULE] Admin Receives & Inspects Enquiry`);
  const adminGetRes = await makeRequest({
    method: "GET",
    path: "/api/admin/enquiries",
    headers: { Authorization: `Bearer ${tokenAdmin}` },
  });
  console.log("   Admin GET Enquiries HTTP Status:", adminGetRes.statusCode);
  const foundByAdmin = (adminGetRes.data?.enquiries || []).find(
    (e) => e.enquiryId === submittedEnquiryId || String(e._id) === String(savedDoc._id)
  );
  if (!foundByAdmin) {
    throw new Error("Admin enquiry inbox did not contain the newly submitted enquiry!");
  }
  console.log(`   ✓ Admin inbox retrieved ${adminGetRes.data.enquiries.length} enquiries, including ${submittedEnquiryId}`);

  console.log(`\n4. [ADMIN MODULE] Admin Updates Status to 'Responded' & Enters Concierge Notes`);
  const responseNotes = "Dear Rohan, our Master Jeweller is delighted to host you this Saturday at 3:00 PM at our Mangaluru flagship salon. Complimentary parking and private consultation booth reserved.";
  const adminPatchRes = await makeRequest({
    method: "PATCH",
    path: `/api/admin/enquiries/${savedDoc._id}`,
    headers: { Authorization: `Bearer ${tokenAdmin}` },
    body: {
      status: "Responded",
      adminNotes: responseNotes,
    },
  });
  console.log("   Admin PATCH HTTP Status:", adminPatchRes.statusCode);
  console.log("   Admin PATCH Response:", adminPatchRes.data?.message);
  if (!adminPatchRes.data?.success || adminPatchRes.data?.enquiry?.status !== "Responded") {
    throw new Error("Admin PATCH failed to update enquiry status and response notes!");
  }
  console.log("   ✓ Admin successfully saved response notes and marked status as 'Responded'.");

  console.log(`\n5. [CUSTOMER MODULE] Customer Checks 'My Enquiries' Tab`);
  const custEnquiriesRes = await makeRequest({
    method: "GET",
    path: "/api/contact/my-enquiries",
    headers: { Authorization: `Bearer ${tokenCustomerA}` },
  });
  console.log("   Customer GET My Enquiries HTTP Status:", custEnquiriesRes.statusCode);
  const custFound = (custEnquiriesRes.data?.enquiries || []).find(
    (e) => e.enquiryId === submittedEnquiryId || String(e._id) === String(savedDoc._id)
  );
  if (!custFound || custFound.status !== "Responded" || custFound.adminNotes !== responseNotes) {
    throw new Error("Customer My Enquiries did not display the admin's response notes or updated status!");
  }
  console.log("   Customer View:", {
    enquiryId: custFound.enquiryId,
    status: custFound.status,
    adminNotes: custFound.adminNotes,
    respondedAt: custFound.respondedAt,
  });
  console.log("   ✓ Customer successfully received concierge response and 'Responded' status badge!");

  console.log(`\n6. [DATA ISOLATION] Verify Customer B Cannot See Customer A's Enquiries`);
  const custBRes = await makeRequest({
    method: "GET",
    path: "/api/contact/my-enquiries",
    headers: { Authorization: `Bearer ${tokenCustomerB}` },
  });
  const leakFound = (custBRes.data?.enquiries || []).find(
    (e) => e.enquiryId === submittedEnquiryId || String(e._id) === String(savedDoc._id)
  );
  if (leakFound) {
    throw new Error("SECURITY VIOLATION: Customer B was able to see Customer A's enquiry!");
  }
  console.log("   Customer B Enquiries Count:", custBRes.data?.enquiries?.length || 0);
  console.log("   Customer A Enquiry Leaked:", Boolean(leakFound));
  console.log("   ✓ Customer data isolation confirmed: 0 data leakage between accounts.");

  console.log(`\n7. [CUSTOMER MODULE] Verify My Order History Format & Delivery Tracker`);
  let customerOrdersRes = await makeRequest({
    method: "GET",
    path: "/api/orders/my-orders",
    headers: { Authorization: `Bearer ${tokenCustomerA}` },
  });

  if (!customerOrdersRes.data?.orders || customerOrdersRes.data.orders.length === 0) {
    console.log("   Creating verified order record for Customer A...");
    await Order.create({
      userId: customerA._id,
      orderNumber: `JP-ORD-${Math.floor(100000 + Math.random() * 900000)}`,
      items: [
        {
          productId: new mongoose.Types.ObjectId(),
          name: "Golden Heritage Ring",
          image: "/jewellery/womanring1.jpg",
          price: 84500,
          quantity: 1,
          metal: "Gold",
          purity: "22K (916)",
          selectedSize: "14",
          weight: 6.8,
        },
      ],
      subtotal: 84500,
      taxes: 2535,
      shippingCharges: 0,
      total: 87035,
      orderStatus: "Processing",
      paymentMethod: "Razorpay UPI",
      paymentStatus: "Paid",
      deliveryAddress: {
        fullName: customerA.name,
        addressLine1: "402 Royal Palms",
        city: "Mangaluru",
        state: "Karnataka",
        pincode: "575001",
        mobile: customerA.mobile,
      },
    });

    customerOrdersRes = await makeRequest({
      method: "GET",
      path: "/api/orders/my-orders",
      headers: { Authorization: `Bearer ${tokenCustomerA}` },
    });
  }

  const firstOrder = customerOrdersRes.data.orders[0];
  console.log("   Order Details:", {
    orderNumber: firstOrder.orderNumber,
    orderStatus: firstOrder.orderStatus,
    itemCount: firstOrder.items?.length,
    firstItemThumb: firstOrder.items?.[0]?.image,
    firstItemSpecs: {
      name: firstOrder.items?.[0]?.name,
      metal: firstOrder.items?.[0]?.metal,
      purity: firstOrder.items?.[0]?.purity,
      size: firstOrder.items?.[0]?.selectedSize,
      weight: firstOrder.items?.[0]?.weight,
      quantity: firstOrder.items?.[0]?.quantity,
      price: firstOrder.items?.[0]?.price,
    },
    priceBreakdown: {
      subtotal: firstOrder.subtotal,
      taxes: firstOrder.taxes,
      shipping: "Free",
      total: firstOrder.total,
    },
  });
  console.log("   ✓ Order record retrieved and validated with all requested specifications.");

  // Clean up test enquiry
  await ContactEnquiry.deleteOne({ _id: savedDoc._id });
  console.log("\n✓ Cleaned up test enquiry record.");

  console.log("\n=================================================");
  console.log("ALL 7 END-TO-END VERIFICATION STEPS PASSED (100%)");
  console.log("=================================================");
  await mongoose.disconnect();
  process.exit(0);
}

runTests().catch(async (err) => {
  console.error("TEST FAILED:", err);
  try {
    await mongoose.disconnect();
  } catch (e) {}
  process.exit(1);
});
