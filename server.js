
require("dotenv").config({ path: require("path").join(__dirname, ".env") });

const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const connectDB = require("./config/db");

const authRoutes = require("./routes/authRoutes");
const jewelleryRoutes = require("./routes/jewelleryRoutes");
const goldRateRoutes = require("./routes/goldRateRoutes");
const pricingRoutes = require("./routes/pricingRoutes");
const cartRoutes = require("./routes/cartRoutes");
const wishlistRoutes = require("./routes/wishlistRoutes");
const exchangeRoutes = require("./routes/exchangeRoutes");
const adminRoutes = require("./routes/adminRoutes");
const contactRoutes = require("./routes/contactRoutes");
const reviewRoutes = require("./routes/reviewRoutes");
const feedbackRoutes = require("./routes/feedbackRoutes");
const aiRoutes = require("./routes/aiRoutes");
const { ensureAdminUser } = require("./utils/seedAdmin");
const { ensureProductVariantDefaults } = require("./utils/seedProductVariants");
const { ensureCategoryWeightConfigs } = require("./utils/seedWeightConfigs");
const weightConfigRoutes = require("./routes/weightConfigRoutes");
const certificateRoutes = require("./routes/certificateRoutes");
const PurchaseCertificate = require("./models/PurchaseCertificate");
const {
  ensureCertificateForOrder,
  isOrderEligibleForCertificate,
} = require("./services/certificateService");

const Order = require("./models/Order");
const User = require("./models/User");
const Delivery = require("./models/Delivery");
const { createDeliveryForOrder, syncMissingDeliveries } = require("./services/deliveryService");
const authMiddleware = require("./middleware/authMiddleware");

const path = require("path");
const fs = require("fs");
const http = require("http");
const { Server } = require("socket.io");
const { initSocket, emitToAdmin, emitToUser, emitGlobal } = require("./utils/socketService");

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    credentials: true,
  },
});
initSocket(io);

// Middleware - configured to support both customer (5173) and admin (5174)
const allowedOrigins = [
  "http://localhost:5173",
  "http://localhost:5174",
  "http://127.0.0.1:5173",
  "http://127.0.0.1:5174"
];
app.use(cors({
  origin: function(origin, callback) {
    if (!origin || allowedOrigins.indexOf(origin) !== -1 || process.env.NODE_ENV !== "production") {
      callback(null, true);
    } else {
      callback(null, true);
    }
  },
  credentials: true
}));
app.use(express.json({ limit: "10mb" }));

// Static uploads serving for admin jewellery images
const uploadsDir = path.join(__dirname, "uploads");
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}
app.use("/uploads", express.static(uploadsDir));

// Static jewellery photos serving
const jewelleryPublicDir = path.join(__dirname, "..", "frontend", "public", "jewellery");
if (fs.existsSync(jewelleryPublicDir)) {
  app.use("/jewellery", express.static(jewelleryPublicDir));
}

// Home test route
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "JewelPulse Backend API is running",
  });
});

// Express test route
app.get("/test-route", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Express route works!",
  });
});

// Authentication test route
app.get("/auth-check", (req, res) => {
  res.status(200).json({
    message: "Authentication test route works",
    jwtConfigured: Boolean(process.env.JWT_SECRET),
  });
});

// Authentication configuration test
app.get("/api/auth/config-status", (req, res) => {
  res.status(200).json({
    authenticationConfigured: Boolean(process.env.JWT_SECRET),
  });
});

// Existing API routes
app.use("/api/auth", authRoutes);
app.use("/api/jewellery", jewelleryRoutes);
app.use("/api/gold-rate", goldRateRoutes);
app.use("/api/gold-rates", goldRateRoutes);
app.use("/api/pricing", pricingRoutes);
app.use("/api/cart", cartRoutes);
app.use("/api/wishlist", wishlistRoutes);
app.use("/api/exchange", exchangeRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/contact", contactRoutes);
app.use("/api/reviews", reviewRoutes);
app.use("/api/feedback", feedbackRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/weight-configs", weightConfigRoutes);
app.use("/api/certificates", certificateRoutes);

// Deals routes & model
const { router: dealRoutes, ensureNineDeals } = require("./routes/dealRoutes");
const Deal = require("./models/Deal");
app.use("/api/deals", dealRoutes);

// Order History route test
app.get("/api/orders/route-check", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Order History routes are registered.",
  });
});

// In-memory idempotency cache for duplicate checkout prevention (TTL 15 minutes)
const orderIdempotencyCache = new Map();
function cleanupIdempotencyCache() {
  const now = Date.now();
  for (const [key, val] of orderIdempotencyCache.entries()) {
    if (now - val.timestamp > 15 * 60 * 1000) {
      orderIdempotencyCache.delete(key);
    }
  }
}
setInterval(cleanupIdempotencyCache, 5 * 60 * 1000);

// Automatically refresh rates daily and check date rollover (every 30 minutes)
setInterval(async () => {
  try {
    const fetchRates =
      goldRateRoutes?.getLiveMetalRates || goldRateRoutes?.getVerifiedMetalRates;
    if (typeof fetchRates === "function") {
      await fetchRates(false);
    }
  } catch (err) {
    console.error("Scheduled rate update error:", err.message);
  }
}, 30 * 60 * 1000);

const {
  calculateJewelleryPrice,
  isKarnatakaState,
  CATEGORY_WEIGHT_LIMITS,
  getCategoryKey,
  getGenderCategoryWeightLimits,
  validateJewelleryWeight,
} = require("./routes/pricingRoutes");
const Jewellery = require("./models/Jewellery");

// Create an order for the logged-in customer
app.post("/api/orders", authMiddleware, async (req, res) => {
  try {
    const {
      customerName,
      mobile,
      address,
      locality,
      landmark,
      addressType,
      city,
      state,
      pincode,
      items,
      paymentMethod,
      promoCode,
      coupon,
      idempotencyKey,
      clientKey: clientKeyBody,
    } = req.body;

    // Check for idempotency to prevent duplicate orders from repeated requests
    const clientKey = idempotencyKey || clientKeyBody || req.headers["x-idempotency-key"];
    if (clientKey && typeof clientKey === "string") {
      const existing = orderIdempotencyCache.get(clientKey);
      if (existing && existing.order) {
        return res.status(200).json({
          success: true,
          message: "Order already processed.",
          order: existing.order,
        });
      }
    }

    // Validate delivery address fields
    const cleanName = typeof customerName === "string" ? customerName.trim() : "";
    const cleanAddress = typeof address === "string" ? address.trim() : "";
    const cleanCity = typeof city === "string" ? city.trim() : "";
    const cleanState = typeof state === "string" ? state.trim() : "";
    const cleanPincode = typeof pincode === "string" ? pincode.trim() : "";

    // Normalize and validate mobile
    let cleanMobile = typeof mobile === "string" ? mobile.trim() : "";
    cleanMobile = cleanMobile.replace(/[\s\-\(\)]/g, "");
    if (cleanMobile.startsWith("+91")) cleanMobile = cleanMobile.slice(3);
    else if (cleanMobile.startsWith("91") && cleanMobile.length === 12) cleanMobile = cleanMobile.slice(2);
    else if (cleanMobile.startsWith("0") && cleanMobile.length === 11) cleanMobile = cleanMobile.slice(1);

    const PLACEHOLDER_NAMES = ["test", "test user", "asdf", "placeholder", "none", "n/a", "admin", "xxx", "abc", "na", "null", "undefined"];
    if (!cleanName || cleanName.length < 2 || PLACEHOLDER_NAMES.includes(cleanName.toLowerCase()) || !/[a-zA-Z]/.test(cleanName)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid recipient full name.",
      });
    }

    if (!/^[6-9]\d{9}$/.test(cleanMobile)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid 10-digit Indian mobile number.",
      });
    }

    if (!cleanAddress || cleanAddress.length < 5) {
      return res.status(400).json({
        success: false,
        message: "Please enter a complete delivery address.",
      });
    }

    if (!cleanCity || cleanCity.length < 2) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid city.",
      });
    }

    // Validate delivery state - Karnataka restriction
    if (!cleanState || cleanState.trim().length < 2) {
      return res.status(400).json({
        success: false,
        message: "Please enter or select a valid delivery state.",
        errors: { state: "Please enter or select a valid delivery state." },
      });
    }

    if (cleanState.toLowerCase() !== "karnataka") {
      return res.status(400).json({
        success: false,
        message: "Delivery is currently available exclusively across Karnataka.",
        errors: { state: "Delivery is currently available exclusively across Karnataka." },
      });
    }

    // Validate 6-digit Indian PIN code & Karnataka range (560001 - 591999)
    if (!/^[1-9]\d{5}$/.test(cleanPincode)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid 6-digit Indian PIN code.",
      });
    }

    const pinNum = Number(cleanPincode);
    if (pinNum < 560001 || pinNum > 591999) {
      return res.status(400).json({
        success: false,
        message: "Delivery is currently restricted to Karnataka PIN codes (560001 - 591999).",
      });
    }

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Your cart is empty. Add jewellery before checkout.",
      });
    }

    // Requirement 15: Payment method validation
    const validPaymentMethods = ["cod", "upi", "card", "netbanking"];
    const normPaymentMethod = String(paymentMethod || "").trim().toLowerCase();
    if (!paymentMethod || !validPaymentMethods.includes(normPaymentMethod)) {
      return res.status(400).json({
        success: false,
        message: "Please choose a valid payment method (Cash on Delivery, UPI, Debit / Credit Card, or Net Banking).",
      });
    }

    // Recalculate every item on the backend using official Goodreturns rates and pricing engine
    let calculatedSubtotal = 0;
    let totalMetalValue = 0;
    let totalMakingCharges = 0;
    let totalStoneCharges = 0;
    let totalTaxes = 0;
    let totalBaseSubtotal = 0;
    let totalDealDiscount = 0;
    const verifiedItems = [];

    for (const item of items) {
      const productId = item.productId || item._id;
      if (!productId || !mongoose.Types.ObjectId.isValid(String(productId))) {
        return res.status(400).json({
          success: false,
          message: `The item "${item.name || 'Selected item'}" has an invalid or missing product reference. Please remove it from your cart.`,
        });
      }

      const product = await Jewellery.findById(productId);
      if (!product) {
        return res.status(400).json({
          success: false,
          message: `The product "${item.name || 'Selected item'}" is no longer in the catalogue. Please remove it from your cart.`,
        });
      }
      if (product.isPublished === false) {
        return res.status(400).json({
          success: false,
          message: `The product "${product.name}" is currently unpublished and cannot be purchased.`,
        });
      }
      if (product.available === false) {
        return res.status(400).json({
          success: false,
          message: `The product "${product.name}" is currently unavailable for purchase.`,
        });
      }

      const rawQty = item.quantity;
      if (rawQty === undefined || rawQty === null || rawQty === "" || !Number.isInteger(Number(rawQty)) || Number(rawQty) < 1 || Number(rawQty) > 10) {
        return res.status(400).json({
          success: false,
          message: `Invalid quantity for ${product.name}. Quantity must be a positive integer between 1 and 10.`,
        });
      }
      const qty = Number(rawQty);

      // Check inventory stock strictly (single source of truth in MongoDB)
      const stock = Number(product.stockQuantity ?? 0);
      if (stock < qty) {
        return res.status(400).json({
          success: false,
          message: stock <= 0
            ? `The piece "${product.name}" is currently out of stock.`
            : `Not enough stock available for ${product.name}. Only ${stock} left in stock.`,
        });
      }

      // Validate category and gender match (prevent category/gender combination tampering)
      if (item.category && String(item.category).trim().toLowerCase() !== String(product.category).trim().toLowerCase()) {
        return res.status(400).json({
          success: false,
          message: `Category mismatch for product ${product.name}. Selected: "${item.category}", product category: "${product.category}".`,
        });
      }
      const prodGender = String(product.genderCategory || product.gender || "Women").trim();
      const prodGenderLower = prodGender.toLowerCase();
      const itemGenderLower = String(item.genderCategory || "").trim().toLowerCase();
      const isGenderCompatible =
        !itemGenderLower ||
        itemGenderLower === prodGenderLower ||
        (prodGenderLower === "unisex" && ["men", "women", "unisex"].includes(itemGenderLower));
      if (!isGenderCompatible) {
        return res.status(400).json({
          success: false,
          message: `Gender audience mismatch for product ${product.name}. Selected: "${item.genderCategory}", product audience: "${prodGender}".`,
        });
      }

      // Validate weight (Gender-based category limits & product-specific limits)
      const rawWeight = item.weight !== undefined && item.weight !== null && String(item.weight).trim() !== ""
        ? item.weight
        : product.weight;
      if (rawWeight === undefined || rawWeight === null || String(rawWeight).trim() === "") {
        return res.status(400).json({
          success: false,
          message: `Weight is required for ${product.name}.`,
        });
      }
      const weight = Number(rawWeight);
      if (!Number.isFinite(weight) || weight <= 0) {
        return res.status(400).json({
          success: false,
          message: `Invalid weight for ${product.name}. Weight must be a positive numeric value in grams.`,
        });
      }

      const weightValidation = validateJewelleryWeight(weight, product, item.genderCategory || item.gender);
      if (!weightValidation.valid) {
        return res.status(400).json({
          success: false,
          message: weightValidation.error,
        });
      }

      // Validate purity: disallow 14K, and disallow 24K on wearable gold jewellery
      const rawPurity = String(item.purity || product.purity || "").trim();
      if (rawPurity.toUpperCase().includes("14K")) {
        return res.status(400).json({
          success: false,
          message: "14K Gold has been removed from selection. Please select 18K or 22K Gold.",
        });
      }
      if (String(product.material || "").toLowerCase() === "gold" && rawPurity.toUpperCase().includes("24")) {
        return res.status(400).json({
          success: false,
          message: "24K Gold has been removed from gold jewellery selection. Please select 18K or 22K Gold.",
        });
      }

      const catLower = String(product.category || "").toLowerCase();
      const isEarring = catLower.includes("earring");
      const isRing = catLower.includes("ring") && !isEarring;
      const isBangle = catLower.includes("bangle");
      const isBracelet = catLower.includes("bracelet") && !isBangle;
      const isPendant = catLower.includes("pendant");
      const isBridal = catLower.includes("bridal");

      let resolvedSize = "";
      let resolvedChainLength = "";
      if (isEarring || catLower.includes("cufflink")) {
        resolvedSize = "";
      } else if (isRing) {
        // Indian ring sizes: 6 to 24 (or product's enabled custom sizes)
        const ringDigits = String(item.size || "").match(/[\d.]+/);
        const ringNum = ringDigits ? Number(ringDigits[0]) : null;
        const validRingSizes = Array.isArray(product.supportedRingSizes) && product.supportedRingSizes.length > 0
          ? product.supportedRingSizes.map(Number)
          : [6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24];
        if (!ringNum || !validRingSizes.includes(ringNum)) {
          return res.status(400).json({
            success: false,
            message: `Please select an available Indian ring size (${validRingSizes.join(", ")}) for ${product.name}.`,
          });
        }
        resolvedSize = `Size ${ringNum}`;
      } else if (isBangle) {
        const rawBangle = String(item.size || "").trim();
        const validBangles = Array.isArray(product.supportedBangleSizes) && product.supportedBangleSizes.length > 0
          ? product.supportedBangleSizes
          : ["2.2", "2.4", "2.6", "2.8"];
        const matchBangle = validBangles.find((b) => rawBangle === b || rawBangle.replace("-", ".") === b.replace("-", ".") || rawBangle.includes(b));
        if (!matchBangle) {
          return res.status(400).json({
            success: false,
            message: `Please select an available Bangle Size (${validBangles.join(", ")}) for ${product.name}.`,
          });
        }
        resolvedSize = matchBangle;
      } else if (isBracelet) {
        const rawBracelet = String(item.size || "").trim();
        const normVal = (v) => String(v || "").toLowerCase().replace(/inches|inch|"/g, "").trim();
        const validLengths = Array.isArray(product.supportedBraceletLengths) && product.supportedBraceletLengths.length > 0
          ? product.supportedBraceletLengths
          : ["6.5 inches", "7 inches", "7.5 inches", "8 inches"];
        const matchBracelet = validLengths.find((b) => {
          const nb = normVal(b);
          const nr = normVal(rawBracelet);
          if (!nr) return false;
          if (nb === nr) return true;
          const fb = parseFloat(nb);
          const fr = parseFloat(nr);
          return Number.isFinite(fb) && Number.isFinite(fr) && fb === fr;
        });
        if (!matchBracelet) {
          return res.status(400).json({
            success: false,
            message: `Please select an available Bracelet Length (${validLengths.join(", ")}) for ${product.name}.`,
          });
        }
        resolvedSize = matchBracelet;
      } else if (catLower.includes("necklace") || catLower.includes("chain")) {
        const rawLength = String(item.size || item.length || "").trim();
        const normVal = (v) => String(v || "").toLowerCase().replace(/inches|inch|"/g, "").trim();
        const productLengths = Array.isArray(product.supportedNecklaceLengths) && product.supportedNecklaceLengths.length > 0
          ? product.supportedNecklaceLengths
          : null;
        const standardLengths = catLower.includes("chain")
          ? ["18 inches", "20 inches", "22 inches", "24 inches", "26 inches", "28 inches"]
          : ["16 inches", "18 inches", "20 inches", "22 inches", "24 inches"];
        const validLengths = productLengths || standardLengths;

        if (rawLength) {
          const matchLength = validLengths.find((l) => {
            const nl = normVal(l);
            const nr = normVal(rawLength);
            if (nl === nr) return true;
            const fl = parseFloat(nl);
            const fr = parseFloat(nr);
            return Number.isFinite(fl) && Number.isFinite(fr) && fl === fr;
          });
          if (!matchLength) {
            return res.status(400).json({
              success: false,
              message: `Please select an available length (${validLengths.join(", ")}) for ${product.name}.`,
            });
          }
          resolvedSize = matchLength;
        } else if (validLengths.length === 1) {
          resolvedSize = validLengths[0];
        } else {
          return res.status(400).json({
            success: false,
            message: `Please select an available length (${validLengths.join(", ")}) for ${product.name}.`,
          });
        }
      } else if (isPendant) {
        const validPendantSizes = Array.isArray(product.supportedPendantSizes) ? product.supportedPendantSizes : [];
        const rawPendantSize = String(item.size || "").trim();
        if (validPendantSizes.length > 0) {
          const matchP = validPendantSizes.find((s) => s.toLowerCase() === rawPendantSize.toLowerCase());
          if (rawPendantSize && !matchP) {
            return res.status(400).json({
              success: false,
              message: `Please select an available Pendant Size (${validPendantSizes.join(", ")}) for ${product.name}.`,
            });
          }
          resolvedSize = matchP || (validPendantSizes.length === 1 ? validPendantSizes[0] : "");
        } else {
          resolvedSize = rawPendantSize;
        }
        if (product.dimensions?.includesChain && Array.isArray(product.supportedNecklaceLengths) && product.supportedNecklaceLengths.length > 0) {
          const rawChain = String(item.chainLength || "").trim();
          const normVal = (v) => String(v || "").toLowerCase().replace(/inches|inch|"/g, "").trim();
          if (rawChain) {
            const matchChain = product.supportedNecklaceLengths.find((l) => normVal(l) === normVal(rawChain));
            if (!matchChain) {
              return res.status(400).json({
                success: false,
                message: `Please select an available Chain Length (${product.supportedNecklaceLengths.join(", ")}) for ${product.name}.`,
              });
            }
            resolvedChainLength = matchChain;
          } else if (product.supportedNecklaceLengths.length === 1) {
            resolvedChainLength = product.supportedNecklaceLengths[0];
          }
        }
      } else if (isBridal) {
        const bridalLengths = Array.isArray(product.supportedNecklaceLengths) ? product.supportedNecklaceLengths : [];
        const rawLength = String(item.size || "").trim();
        if (bridalLengths.length > 0 && rawLength) {
          const normVal = (v) => String(v || "").toLowerCase().replace(/inches|inch|"/g, "").trim();
          const matchL = bridalLengths.find((l) => normVal(l) === normVal(rawLength));
          if (!matchL) {
            return res.status(400).json({
              success: false,
              message: `Please select an available Bridal Necklace Length (${bridalLengths.join(", ")}) for ${product.name}.`,
            });
          }
          resolvedSize = matchL;
        } else {
          resolvedSize = bridalLengths.length === 1 ? bridalLengths[0] : "";
        }
      } else {
        resolvedSize = "";
      }

      // Recalculate price on backend
      let quote;
      try {
        quote = await calculateJewelleryPrice(product, {
          purity: rawPurity,
          weight,
          quantity: qty,
          stoneType: item.stoneType || product.stoneDetails?.stoneType,
        });
      } catch (err) {
        return res.status(400).json({
          success: false,
          message: `Pricing calculation failed for ${product.name}: ${err.message}`,
        });
      }

      // Check if product has an active deal discount
      const activeDeal = await Deal.findOne({ productId: product._id, active: true });
      let dealDiscountRate = 0;
      if (activeDeal && Number(activeDeal.discountPercentage) > 0) {
        dealDiscountRate = Number(activeDeal.discountPercentage) / 100;
      }

      const finalUnitPrice = dealDiscountRate > 0
        ? Math.round(Number(quote.unitPrice) * (1 - dealDiscountRate) * 100) / 100
        : Number(quote.unitPrice);
      const lineSubtotal = Math.round(finalUnitPrice * qty * 100) / 100;

      const metalVal = Math.round(Number(quote.pricingBreakdown?.metalValue || 0) * qty * 100) / 100;
      const makingVal = Math.round(Number(quote.makingCharges || 0) * qty * 100) / 100;
      const taxesVal = Math.round(Number(quote.gstAmount || 0) * qty * 100) / 100;
      const baseSub = Math.round((metalVal + makingVal) * 100) / 100;
      const undiscountedTotal = Math.round((baseSub + taxesVal) * 100) / 100;
      const dealDisc = Math.round((undiscountedTotal - lineSubtotal) * 100) / 100;

      totalMetalValue += metalVal;
      totalMakingCharges += makingVal;
      totalStoneCharges = 0;
      totalTaxes += taxesVal;
      totalBaseSubtotal += baseSub;
      totalDealDiscount += dealDisc;
      calculatedSubtotal += lineSubtotal;

      verifiedItems.push({
        productId: String(product._id),
        name: product.name,
        material: product.material,
        category: product.category,
        genderCategory: item.genderCategory || product.genderCategory || product.gender || "Women",
        occasion: item.occasion || "Daily Wear",
        suggestedWeight: Number(item.suggestedWeight || weight),
        image: item.image || product.image,
        price: finalUnitPrice,
        originalPrice: quote.unitPrice,
        dealDiscount: activeDeal ? activeDeal.discountPercentage : 0,
        dealId: activeDeal ? String(activeDeal._id) : (item.dealId || ""),
        badge: activeDeal ? activeDeal.badge : (item.badge || ""),
        subtotal: lineSubtotal,
        quantity: qty,
        purity: quote.purity,
        weight,
        weightUnit: weightValidation.unit || product.weightUnit || "one piece",
        perUnitWeight: weight,
        totalWeight: Math.round(weight * qty * 100) / 100,
        size: resolvedSize,
        chainLength: resolvedChainLength,
        stoneType: "None",
        pricingBreakdown: quote.pricingBreakdown,
      });
    }

    calculatedSubtotal = Math.round(calculatedSubtotal * 100) / 100;
    totalMetalValue = Math.round(totalMetalValue * 100) / 100;
    totalMakingCharges = Math.round(totalMakingCharges * 100) / 100;
    totalStoneCharges = 0;
    totalTaxes = Math.round(totalTaxes * 100) / 100;
    totalBaseSubtotal = Math.round(totalBaseSubtotal * 100) / 100;
    totalDealDiscount = Math.round(totalDealDiscount * 100) / 100;

    // Check if any deal items exist and compute non-deal subtotal for WELCOME10 eligibility
    let nonDealSubtotal = 0;
    let hasDealItems = false;
    for (const vItem of verifiedItems) {
      if (vItem.dealDiscount > 0) {
        hasDealItems = true;
      } else {
        nonDealSubtotal += vItem.subtotal;
      }
    }
    nonDealSubtotal = Math.round(nonDealSubtotal * 100) / 100;

    // Validate promo code and compute eligible discount (WELCOME10 only, 5%, min ₹25,000 on regular items)
    const submittedCode = String(promoCode || coupon || req.body.code || "").trim().toUpperCase();
    let verifiedDiscount = 0;
    let appliedCode = "";

    if (submittedCode) {
      if (submittedCode === "WELCOME10") {
        // Strict check: verified first order only
        const pastOrders = await Order.countDocuments({
          customerId: req.user.id,
          orderStatus: { $ne: "Cancelled" }
        });
        if (pastOrders > 0) {
          return res.status(400).json({
            success: false,
            message: "Promo code WELCOME10 is valid only on your first order. You have already placed an order with JewelPulse.",
          });
        }
        if (hasDealItems && nonDealSubtotal === 0) {
          return res.status(400).json({
            success: false,
            message: "Promo code WELCOME10 cannot be stacked with Jewellery Deals. Deals already include an exclusive 10% discount.",
          });
        }
        if (nonDealSubtotal < 25000) {
          return res.status(400).json({
            success: false,
            message: hasDealItems
              ? `Minimum eligible regular collection subtotal of ₹25,000 is required for WELCOME10. Jewellery Deals already include an exclusive 10% discount and cannot be stacked. Current eligible subtotal: ₹${nonDealSubtotal.toLocaleString("en-IN")}.`
              : `Minimum eligible merchandise subtotal of ₹25,000 is required for WELCOME10. Current subtotal: ₹${calculatedSubtotal.toLocaleString("en-IN")}.`,
          });
        }
        verifiedDiscount = Math.round(nonDealSubtotal * 0.05 * 100) / 100;
        appliedCode = "WELCOME10";
      } else {
        // Old promo codes (GOLD10, PLATINUM10, DIAMOND10) and unrecognized codes are rejected
        return res.status(400).json({
          success: false,
          message: `Invalid promo code "${submittedCode}". Please check the code and try again.`,
        });
      }
    }

    // All orders qualify for free luxury delivery across India
    const shipping = 0;

    const calculatedTotal = Math.max(
      0,
      Math.round((calculatedSubtotal - verifiedDiscount + shipping) * 100) / 100
    );

    // Payment and order status
    const isCod = String(paymentMethod).toLowerCase() === "cod";
    let paymentStatus = isCod ? "Pending (Cash on Delivery)" : "Pending Payment";
    let orderStatus = isCod ? "Placed" : "Pending Payment";

    // If online payment was already confirmed/verified
    if (!isCod && req.body.paymentStatus === "Verified (Sandbox Payment)") {
      paymentStatus = "Verified (Sandbox Payment)";
      orderStatus = "Confirmed";
    }

    // Generate unique order number
    const orderNumber = `JP-${Date.now()}`;

    // Rapid duplicate order prevention (within 10 seconds for identical customer, payment method and total when no clientKey is supplied)
    if (!clientKey) {
      const tenSecondsAgo = new Date(Date.now() - 10 * 1000);
      const recentDuplicateOrder = await Order.findOne({
        customerId: req.user.id,
        total: calculatedTotal,
        paymentMethod,
        createdAt: { $gte: tenSecondsAgo },
      });
      if (recentDuplicateOrder && recentDuplicateOrder.items?.length === verifiedItems.length) {
        return res.status(200).json({
          success: true,
          message: "Order already processed.",
          order: recentDuplicateOrder,
          isDuplicatePrevented: true,
        });
      }
    }

    // Capture real-time metal rates snapshot for historical order integrity
    let currentMetalRates = null;
    try {
      if (goldRateRoutes && typeof goldRateRoutes.getLiveMetalRates === "function") {
        currentMetalRates = await goldRateRoutes.getLiveMetalRates(false);
      }
    } catch (ratesErr) {
      console.warn("Could not capture metal rates snapshot:", ratesErr.message);
    }

    const ratesSnapshot = currentMetalRates
      ? {
          provider: currentMetalRates.provider || "Metals.Dev",
          retrievedAt:
            currentMetalRates.actualRefreshTimeIST ||
            currentMetalRates.lastVerifiedUpdate ||
            new Date().toISOString(),
          goldRates: currentMetalRates.goldRates || {},
          silverRates: currentMetalRates.silverRates || {},
          platinumRates: currentMetalRates.platinumRates || {},
          status: currentMetalRates.status || "live",
          isLive: currentMetalRates.isLive ?? true,
        }
      : null;

    // Save verified order with itemized breakdown
    const customerObjId = mongoose.Types.ObjectId.isValid(req.user.id)
      ? new mongoose.Types.ObjectId(req.user.id)
      : req.user.id;

    const newOrder = await Order.create({
      customerId: customerObjId,
      orderNumber,
      customerName: cleanName,
      customerEmail: req.user.email ? String(req.user.email).trim().toLowerCase() : "",
      mobile: cleanMobile,
      address: cleanAddress,
      locality: typeof locality === "string" ? locality.trim() : "",
      landmark: typeof landmark === "string" ? landmark.trim() : "",
      addressType: typeof addressType === "string" ? addressType.trim() : "Home",
      city: cleanCity,
      state: cleanState,
      pincode: cleanPincode,
      items: verifiedItems,
      subtotal: calculatedSubtotal,
      metalValue: totalMetalValue,
      makingCharges: totalMakingCharges,
      stoneCharges: totalStoneCharges,
      taxes: totalTaxes,
      shipping,
      promoCode: appliedCode,
      discount: verifiedDiscount,
      total: calculatedTotal,
      metalRatesSnapshot: ratesSnapshot,
      itemizedBreakdown: {
        metalValue: totalMetalValue,
        makingCharges: totalMakingCharges,
        stoneCharges: totalStoneCharges,
        baseSubtotal: totalBaseSubtotal,
        dealDiscount: totalDealDiscount,
        merchandiseSubtotal: calculatedSubtotal,
        discount: verifiedDiscount,
        promoDiscount: verifiedDiscount,
        promoCode: appliedCode,
        taxes: totalTaxes,
        shipping,
        finalTotal: calculatedTotal,
      },
      paymentMethod,
      paymentStatus,
      orderStatus,
      statusHistory: [
        {
          status: orderStatus,
          changedAt: new Date(),
          updatedBy: "customer",
          note: isCod
            ? "Order placed with Cash on Delivery"
            : paymentStatus === "Verified (Sandbox Payment)"
            ? "Online payment verified"
            : "Order initiated - online payment pending",
        },
      ],
    });

    // Automatically save new delivery address to the customer's MongoDB account for future checkouts
    try {
      const userDoc = await User.findById(req.user.id);
      if (userDoc) {
        if (!Array.isArray(userDoc.addresses)) userDoc.addresses = [];
        const norm = (s) => String(s || "").trim().toLowerCase().replace(/\s+/g, " ");
        const alreadySaved = userDoc.addresses.some(
          (a) =>
            norm(a.fullName) === norm(cleanName) &&
            norm(a.phone) === norm(cleanMobile) &&
            norm(a.address) === norm(cleanAddress) &&
            norm(a.city) === norm(cleanCity) &&
            norm(a.pincode) === norm(cleanPincode)
        );
        if (!alreadySaved) {
          userDoc.addresses.unshift({
            fullName: cleanName,
            phone: cleanMobile,
            address: cleanAddress,
            landmark: typeof landmark === "string" ? landmark.trim() : "",
            city: cleanCity,
            state: cleanState,
            pincode: cleanPincode,
            addressType: typeof addressType === "string" ? addressType.trim() : "Home",
            createdAt: new Date(),
          });
          await userDoc.save();
        }
      }
    } catch (saveAddrErr) {
      console.warn("Auto-saving delivery address warning:", saveAddrErr.message);
    }

    // Atomically decrement stock from MongoDB to keep storefront and admin synchronized
    for (const item of verifiedItems) {
      if (item.productId) {
        await Jewellery.findByIdAndUpdate(
          item.productId,
          { $inc: { stockQuantity: -item.quantity } },
          { new: true }
        );
      }
    }

    // Cache the created order under clientKey if provided for idempotency
    if (clientKey && typeof clientKey === "string") {
      orderIdempotencyCache.set(clientKey, {
        order: newOrder,
        timestamp: Date.now(),
      });
    }

    // Automatically create corresponding delivery record for placed order (COD or confirmed online payment)
    let createdDelivery = null;
    if (newOrder.orderStatus !== "Pending Payment" && newOrder.orderStatus !== "Payment Failed") {
      try {
        createdDelivery = await createDeliveryForOrder(newOrder);
      } catch (delErr) {
        console.warn("Delivery creation warning:", delErr.message);
      }
    }

    let generatedCert = null;
    if (isOrderEligibleForCertificate(newOrder)) {
      try {
        generatedCert = await ensureCertificateForOrder(newOrder);
      } catch (certErr) {
        console.warn("Purchase certificate generation warning:", certErr.message);
      }
    }

    try {
      emitToAdmin("new_order", newOrder);
      if (createdDelivery) {
        emitToAdmin("delivery_updated", { delivery: createdDelivery, order: newOrder });
        emitToAdmin("new_delivery", { delivery: createdDelivery, order: newOrder });
      }
      emitToAdmin("admin_stats_updated");
      emitGlobal("inventory_updated");
    } catch (sockErr) {
      console.warn("Socket broadcast notice on new order:", sockErr.message);
    }

    return res.status(201).json({
      success: true,
      message: "Order placed successfully.",
      order: newOrder,
      certificate: generatedCert,
    });
  } catch (error) {
    console.error("Order saving error:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Unable to save order. Please check your order details and try again.",
    });
  }
});


// Get orders belonging strictly to the logged-in customer (Strict Customer Data Isolation)
app.get(
  "/api/orders/my-orders",
  authMiddleware,
  async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({
          success: false,
          message: "Please log in to view your orders.",
        });
      }

      const isHexId = mongoose.Types.ObjectId.isValid(userId);
      const customerObjId = isHexId ? new mongoose.Types.ObjectId(userId) : null;

      // Strict customer-wise isolation: query strictly by authenticated customer ID
      const query = customerObjId
        ? { $or: [{ customerId: customerObjId }, { customerId: String(userId) }] }
        : { customerId: String(userId) };

      const orders = await Order.find(query).sort({ createdAt: -1 }).lean();
      const orderIds = orders.map((o) => o._id);
      const certs = orderIds.length > 0
        ? await PurchaseCertificate.find({ orderId: { $in: orderIds } }).select("_id orderId certificateNumber issuedAt").lean()
        : [];
      const certMap = new Map(certs.map((c) => [String(c.orderId), c]));

      const enrichedOrders = orders.map((o) => {
        const c = certMap.get(String(o._id));
        const eligible = isOrderEligibleForCertificate(o);
        return {
          ...o,
          certificateId: c ? String(c._id) : null,
          certificateNumber: c ? c.certificateNumber : (o.certificateNumber || ""),
          certificateEligible: eligible,
          certificateStatus: c ? "Generated" : "Not Generated",
        };
      });

      return res.status(200).json({
        success: true,
        orders: enrichedOrders,
      });
    } catch (error) {
      console.error("Fetching customer orders failed:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to fetch your orders.",
      });
    }
  }
);

// Get single order with strict customer ownership check
app.get("/api/orders/:id", authMiddleware, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid order ID." });
    }
    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found." });
    }
    // Strict customer ownership check
    if (!order.customerId || order.customerId.toString() !== req.user.id.toString()) {
      return res.status(403).json({ success: false, message: "Access denied. You do not own this order." });
    }
    return res.status(200).json({ success: true, order });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Failed to fetch order details." });
  }
});

// Retry or complete payment for pending / failed online orders
app.post("/api/orders/:id/retry-payment", authMiddleware, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid order ID." });
    }
    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found." });
    }
    // Strict customer ownership check
    if (!order.customerId || order.customerId.toString() !== req.user.id.toString()) {
      return res.status(403).json({ success: false, message: "Access denied. You do not own this order." });
    }
    if (order.orderStatus === "Cancelled") {
      return res.status(400).json({ success: false, message: "Cannot pay for a cancelled order." });
    }
    if (order.paymentStatus === "Verified (Sandbox Payment)" || order.paymentStatus === "Paid") {
      return res.status(200).json({ success: true, message: "Order payment is already verified.", order });
    }

    const { paymentMethod: newPaymentMethod, simulateFailure } = req.body || {};

    if (simulateFailure) {
      order.paymentStatus = "Payment Failed";
      order.orderStatus = "Payment Failed";
      if (!Array.isArray(order.statusHistory)) order.statusHistory = [];
      order.statusHistory.push({
        status: "Payment Failed",
        changedAt: new Date(),
        updatedBy: "customer",
        note: "Online payment simulation failed.",
      });
      await order.save();

      try {
        emitToAdmin("order_updated", order);
        emitToAdmin("admin_stats_updated");
      } catch (sockErr) {}

      return res.status(400).json({
        success: false,
        message: "Payment failed. Please retry your payment.",
        order,
      });
    }

    if (newPaymentMethod && ["cod", "upi", "card", "netbanking"].includes(newPaymentMethod)) {
      order.paymentMethod = newPaymentMethod;
    }

    if (order.paymentMethod === "cod") {
      order.paymentStatus = "Pending (Cash on Delivery)";
      order.orderStatus = "Placed";
    } else {
      order.paymentStatus = "Verified (Sandbox Payment)";
      order.orderStatus = "Confirmed";
    }

    if (!Array.isArray(order.statusHistory)) order.statusHistory = [];
    order.statusHistory.push({
      status: order.orderStatus,
      changedAt: new Date(),
      updatedBy: "customer",
      note: `Payment completed via ${order.paymentMethod}. Status: ${order.paymentStatus}`,
    });

    await order.save();

    // Automatically create or synchronize corresponding delivery record on successful payment completion
    let createdDelivery = null;
    if (order.orderStatus !== "Pending Payment" && order.orderStatus !== "Payment Failed") {
      try {
        createdDelivery = await createDeliveryForOrder(order);
      } catch (delErr) {
        console.warn("Delivery creation on payment retry warning:", delErr.message);
      }
    }

    let generatedCert = null;
    if (isOrderEligibleForCertificate(order)) {
      try {
        generatedCert = await ensureCertificateForOrder(order);
      } catch (certErr) {
        console.warn("Certificate generation on payment retry warning:", certErr.message);
      }
    }

    try {
      emitToAdmin("order_updated", order);
      if (createdDelivery) {
        emitToAdmin("delivery_updated", { delivery: createdDelivery, order });
      }
      emitToAdmin("admin_stats_updated");
    } catch (sockErr) {}

    return res.status(200).json({
      success: true,
      message: "Payment successfully verified and completed.",
      order,
      certificate: generatedCert,
    });
  } catch (error) {
    console.error("Retry payment error:", error);
    return res.status(500).json({ success: false, message: "Payment processing failed. Please try again." });
  }
});

// Cancel customer order with strict customer ownership check
app.patch("/api/orders/:id/cancel", authMiddleware, async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found." });
    }
    // Strict customer ownership check
    if (order.customerId && order.customerId.toString() !== req.user.id.toString()) {
      return res.status(403).json({ success: false, message: "Access denied. You do not own this order." });
    }
    if (!/^(cod|cash\s*on\s*delivery)$/i.test(String(order.paymentMethod || "").trim())) {
      return res.status(400).json({
        success: false,
        message: "Only Cash on Delivery orders can be cancelled from Order History.",
      });
    }
    if (["Delivered", "Cancelled", "Shipped", "Out for Delivery"].includes(order.orderStatus)) {
      return res.status(400).json({
        success: false,
        message: `Cannot cancel an order that is already ${order.orderStatus}.`,
      });
    }

    order.orderStatus = "Cancelled";
    if (order.paymentStatus === "Verified (Sandbox Payment)" || order.paymentStatus === "Paid") {
      order.paymentStatus = "Refund Initiated";
    } else {
      order.paymentStatus = "Cancelled";
    }

    if (!Array.isArray(order.statusHistory)) order.statusHistory = [];
    order.statusHistory.push({
      status: "Cancelled",
      changedAt: new Date(),
      updatedBy: "customer",
      note: req.body?.reason || "Cancelled by customer from Order History.",
    });

    await order.save();

    // Synchronize linked Delivery record if present
    try {
      const linkedDelivery = await Delivery.findOne({ orderId: order._id });
      if (linkedDelivery) {
        linkedDelivery.fulfillmentStatus = "Cancelled";
        await linkedDelivery.save();
      }
    } catch (delErr) {
      console.warn("Delivery cancel sync error:", delErr.message);
    }

    try {
      if (order.customerId) {
        emitToUser(order.customerId, "order_updated", order);
      }
      emitToAdmin("admin_order_updated", order);
      emitToAdmin("admin_stats_updated");
    } catch (sockErr) {}

    return res.status(200).json({
      success: true,
      message: "Order has been cancelled successfully.",
      order,
    });
  } catch (error) {
    console.error("Cancel order error:", error);
    return res.status(500).json({ success: false, message: "Unable to cancel order." });
  }
});

// Unknown route handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
});

// Error handler
app.use((err, req, res, next) => {
  console.error("Server error:", err);

  res.status(500).json({
    success: false,
    message: "Internal server error",
  });
});

// Start the backend
const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    await connectDB();
    await ensureNineDeals();
    await ensureAdminUser();
    await ensureProductVariantDefaults();
    await ensureCategoryWeightConfigs();
    const resolveMobileDuplicates = require("./utils/resolveMobileDuplicates");
    await resolveMobileDuplicates();
    const syncProductImagePaths = require("./utils/syncProductImagePaths");
    await syncProductImagePaths();
    const syncedDeliveriesCount = await syncMissingDeliveries();
    if (syncedDeliveriesCount > 0) {
      console.log(`[Delivery Sync] Synchronized ${syncedDeliveriesCount} missing delivery records for existing orders.`);
    }

    server.listen(PORT, () => {
      console.log(
        `JewelPulse Backend running on http://localhost:${PORT} (with Socket.IO enabled)`
      );

      console.log(
        process.env.JWT_SECRET
          ? "JWT authentication configuration loaded."
          : "JWT_SECRET is missing. Check backend/.env"
      );
    });
  } catch (error) {
    console.error("Failed to start JewelPulse backend:", error);
    process.exit(1);
  }
}

startServer();
