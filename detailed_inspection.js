require("dotenv").config({ path: require("path").join(__dirname, ".env") });
const mongoose = require("mongoose");

const MONGO_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/JewelPulse";

async function main() {
  await mongoose.connect(MONGO_URI);

  console.log("=== 1. JEWELLERY INSPECTION ===");
  const Jewellery = mongoose.connection.db.collection("jewelleries");
  const platinums = await Jewellery.find({ material: "Platinum" }).toArray();
  console.log(`Total Platinum products: ${platinums.length}`);
  const catCounts = {};
  for (const p of platinums) {
    catCounts[p.category] = (catCounts[p.category] || 0) + 1;
    console.log(` - [${p.category}] ${p.name} (id: ${p._id}, image: ${p.image})`);
  }
  console.log("Platinum categories:", catCounts);

  console.log("\n=== 2. REVIEWS INSPECTION ===");
  const Review = mongoose.connection.db.collection("reviews");
  const sampleReview = await Review.findOne({});
  console.log("Sample review doc:", sampleReview);
  const reviewStatuses = await Review.aggregate([
    { $group: { _id: "$status", count: { $sum: 1 } } }
  ]).toArray();
  console.log("Review statuses in DB:", reviewStatuses);
  const reviewApproval = await Review.aggregate([
    { $group: { _id: { status: "$status", isApproved: "$isApproved" }, count: { $sum: 1 } } }
  ]).toArray();
  console.log("Review approval groups:", reviewApproval);

  console.log("\n=== 3. ORDERS INSPECTION ===");
  const Order = mongoose.connection.db.collection("orders");
  const sampleOrder = await Order.findOne({});
  console.log("Sample order keys:", Object.keys(sampleOrder));
  console.log("Sample order _id, orderNumber, isDemo, createdAt:", {
    _id: sampleOrder._id,
    orderNumber: sampleOrder.orderNumber,
    isDemo: sampleOrder.isDemo,
    createdAt: sampleOrder.createdAt,
    customerName: sampleOrder.customerName,
    customerEmail: sampleOrder.customerEmail,
  });
  const demoOrders = await Order.countDocuments({ isDemo: true });
  const nonDemoOrders = await Order.countDocuments({ isDemo: { $ne: true } });
  console.log(`Orders: ${demoOrders} marked isDemo:true, ${nonDemoOrders} non-demo`);

  console.log("\n=== 4. DELIVERIES INSPECTION ===");
  const Delivery = mongoose.connection.db.collection("deliveries");
  const sampleDelivery = await Delivery.findOne({});
  console.log("Sample delivery:", {
    _id: sampleDelivery?._id,
    deliveryId: sampleDelivery?.deliveryId,
    orderId: sampleDelivery?.orderId,
    orderNumber: sampleDelivery?.orderNumber,
    fulfillmentStatus: sampleDelivery?.fulfillmentStatus,
    isDemo: sampleDelivery?.isDemo
  });
  const demoDeliveries = await Delivery.countDocuments({ isDemo: true });
  const nonDemoDeliveries = await Delivery.countDocuments({ isDemo: { $ne: true } });
  console.log(`Deliveries: ${demoDeliveries} marked isDemo:true, ${nonDemoDeliveries} non-demo`);

  console.log("\n=== 5. ENQUIRIES INSPECTION ===");
  const Enquiry = mongoose.connection.db.collection("contactenquiries");
  const sampleEnquiry = await Enquiry.findOne({});
  console.log("Sample enquiry:", {
    _id: sampleEnquiry?._id,
    enquiryId: sampleEnquiry?.enquiryId,
    customerId: sampleEnquiry?.customerId,
    email: sampleEnquiry?.email,
    subject: sampleEnquiry?.subject,
    status: sampleEnquiry?.status,
    isDemo: sampleEnquiry?.isDemo
  });
  const demoEnquiries = await Enquiry.countDocuments({ isDemo: true });
  const nonDemoEnquiries = await Enquiry.countDocuments({ isDemo: { $ne: true } });
  console.log(`Enquiries: ${demoEnquiries} marked isDemo:true, ${nonDemoEnquiries} non-demo`);

  console.log("\n=== 6. EXCHANGES INSPECTION ===");
  const Exchange = mongoose.connection.db.collection("exchangerequests");
  const sampleExchange = await Exchange.findOne({});
  console.log("Sample exchange:", {
    _id: sampleExchange?._id,
    requestNumber: sampleExchange?.requestNumber,
    customerId: sampleExchange?.customerId,
    customerName: sampleExchange?.customerName,
    status: sampleExchange?.status,
    isDemo: sampleExchange?.isDemo
  });
  const demoExchanges = await Exchange.countDocuments({ isDemo: true });
  const nonDemoExchanges = await Exchange.countDocuments({ isDemo: { $ne: true } });
  console.log(`Exchanges: ${demoExchanges} marked isDemo:true, ${nonDemoExchanges} non-demo`);

  console.log("\n=== 7. USERS INSPECTION ===");
  const User = mongoose.connection.db.collection("users");
  const demoUsers = await User.countDocuments({ isDemo: true });
  const nonDemoUsers = await User.countDocuments({ isDemo: { $ne: true } });
  console.log(`Users: ${demoUsers} marked isDemo:true, ${nonDemoUsers} non-demo`);

  // Check how AdminDashboard calculates stats:
  // Let's inspect backend/routes/adminRoutes.js to see what queries it runs for dashboard stats
  await mongoose.disconnect();
}

main().catch(err => {
  console.error("Error:", err);
  process.exit(1);
});

