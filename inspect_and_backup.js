require("dotenv").config({ path: require("path").join(__dirname, ".env") });
const mongoose = require("mongoose");
const fs = require("fs");
const path = require("path");

const MONGO_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/JewelPulse";
const BACKUP_DIR = path.join(__dirname, "..", "backup_mongodb_final_20261101");

async function main() {
  await mongoose.connect(MONGO_URI);
  console.log("Connected to MongoDB:", MONGO_URI);

  if (!fs.existsSync(BACKUP_DIR)) {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
  }

  const collections = await mongoose.connection.db.listCollections().toArray();
  console.log("\nFound collections in JewelPulse database:");

  const stats = {};

  for (const col of collections) {
    const colName = col.name;
    const count = await mongoose.connection.db.collection(colName).countDocuments();
    stats[colName] = count;
    console.log(` - ${colName}: ${count} documents`);

    // Backup collection to JSON
    const docs = await mongoose.connection.db.collection(colName).find({}).toArray();
    fs.writeFileSync(
      path.join(BACKUP_DIR, `${colName}.json`),
      JSON.stringify(docs, null, 2),
      "utf-8"
    );
  }

  console.log(`\n✓ Full backup of all collections saved to: ${BACKUP_DIR}`);

  // Specifically inspect user roles
  const User = mongoose.connection.db.collection("users");
  const customerCount = await User.countDocuments({ role: "customer" });
  const adminCount = await User.countDocuments({ role: "admin" });
  const otherUsers = await User.countDocuments({ role: { $nin: ["customer", "admin"] } });

  console.log("\nUser Breakdown:");
  console.log(` - Customers: ${customerCount}`);
  console.log(` - Admins: ${adminCount}`);
  console.log(` - Others: ${otherUsers}`);

  // Specifically inspect reviews statuses
  const Review = mongoose.connection.db.collection("reviews");
  const approvedReviews = await Review.countDocuments({ status: "Approved" });
  const pendingReviews = await Review.countDocuments({ status: "Pending" });
  const rejectedReviews = await Review.countDocuments({ status: "Rejected" });
  console.log("\nReview Breakdown:");
  console.log(` - Approved: ${approvedReviews}`);
  console.log(` - Pending: ${pendingReviews}`);
  console.log(` - Rejected: ${rejectedReviews}`);

  // Specifically inspect orders statuses
  const Order = mongoose.connection.db.collection("orders");
  const orderStatuses = await Order.aggregate([
    { $group: { _id: "$orderStatus", count: { $sum: 1 } } }
  ]).toArray();
  console.log("\nOrder Status Breakdown:", orderStatuses);

  // Specifically inspect enquiries
  const Enquiry = mongoose.connection.db.collection("contactenquiries");
  const enquiryStatuses = await Enquiry.aggregate([
    { $group: { _id: "$status", count: { $sum: 1 } } }
  ]).toArray();
  console.log("\nEnquiry Status Breakdown:", enquiryStatuses);

  // Specifically inspect deliveries
  const Delivery = mongoose.connection.db.collection("deliveries");
  const deliveryStatuses = await Delivery.aggregate([
    { $group: { _id: "$fulfillmentStatus", count: { $sum: 1 } } }
  ]).toArray();
  console.log("\nDelivery Status Breakdown:", deliveryStatuses);

  // Specifically inspect exchanges
  const Exchange = mongoose.connection.db.collection("exchangerequests");
  const exchangeStatuses = await Exchange.aggregate([
    { $group: { _id: "$status", count: { $sum: 1 } } }
  ]).toArray();
  console.log("\nExchange Status Breakdown:", exchangeStatuses);

  // Specifically inspect jewelleries
  const Jewellery = mongoose.connection.db.collection("jewelleries");
  const jewelleryMaterials = await Jewellery.aggregate([
    { $group: { _id: "$material", count: { $sum: 1 } } }
  ]).toArray();
  console.log("\nJewellery Count by Material:", jewelleryMaterials);

  await mongoose.disconnect();
}

main().catch(err => {
  console.error("Error inspecting database:", err);
  process.exit(1);
});

