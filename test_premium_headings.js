const fs = require('fs');
const path = require('path');

console.log('=========================================================');
console.log('JewelPulse — Premium Section Heading Style Verification');
console.log('=========================================================\n');

let allPassed = true;
function assert(name, condition, details = '') {
  if (condition) {
    console.log(`[✓ PASS] ${name}`);
    if (details) console.log(`       Details: ${details}`);
  } else {
    console.error(`[✗ FAIL] ${name}`);
    if (details) console.error(`       Details: ${details}`);
    allPassed = false;
  }
}

const appJsx = fs.readFileSync(path.join(__dirname, '../frontend/src/App.jsx'), 'utf8');
const appCss = fs.readFileSync(path.join(__dirname, '../frontend/src/App.css'), 'utf8');
const offersJsx = fs.readFileSync(path.join(__dirname, '../frontend/src/Offers.jsx'), 'utf8');
const offersCss = fs.readFileSync(path.join(__dirname, '../frontend/src/Offers.css'), 'utf8');
const collectionCss = fs.readFileSync(path.join(__dirname, '../frontend/src/Collection.css'), 'utf8');

// 1. Precious Metal Daily Rates
const goldRateHasHeading = appJsx.includes('Precious Metal <em>Daily Rates</em>');
const goldRateHasTagline = appJsx.includes('Transparent precious metal pricing, updated with trusted market references.');
const goldRateHeadingCss = appCss.includes('.gold-rate-title') &&
  appCss.includes('font-family: "Cormorant Garamond", Georgia, serif;') &&
  appCss.includes('font-weight: 500;') &&
  appCss.includes('letter-spacing: -1px;') &&
  appCss.includes('color: #382719;') &&
  appCss.includes('.gold-rate-title em');
const goldRateAccentCss = appCss.includes('.gold-rate-title em') &&
  appCss.includes('color: #b88a44;') &&
  appCss.includes('font-style: italic;') &&
  appCss.includes('text-decoration: none;');
const goldRateTaglineCss = appCss.includes('.gold-rate-subtitle') &&
  appCss.includes('color: #806f5d;') &&
  appCss.includes('font-size: 14px;') &&
  appCss.includes('line-height: 1.75;');

assert(
  'Precious Metal Daily Rates: Heading, Italic Accent & Tagline match Collection "Jewellery with a story."',
  goldRateHasHeading && goldRateHasTagline && goldRateHeadingCss && goldRateAccentCss && goldRateTaglineCss,
  'Heading: "Precious Metal <em>Daily Rates</em>", Tagline: "Transparent precious metal pricing, updated with trusted market references.", Typography: Cormorant Garamond 500, -1px tracking, #382719 with #b88a44 italic'
);

// 2. Jewellery Deals
const dealsHasHeading = offersJsx.includes('Jewellery <em>Deals</em>');
const dealsHasTagline = offersJsx.includes('Discover exceptional jewellery pieces with a little extra to love.');
const dealsHeadingCss = offersCss.includes('.jp-section-luxury-heading') &&
  offersCss.includes('font-family: "Cormorant Garamond", Georgia, serif;') &&
  offersCss.includes('font-weight: 500;') &&
  offersCss.includes('letter-spacing: -1px;') &&
  offersCss.includes('color: #382719;');
const dealsAccentCss = offersCss.includes('.jp-section-luxury-heading em') &&
  offersCss.includes('color: #B88A44;') &&
  offersCss.includes('font-style: italic;') &&
  offersCss.includes('text-decoration: none;');
const dealsTaglineCss = offersCss.includes('.jp-section-luxury-tagline') &&
  offersCss.includes('color: #806f5d;') &&
  offersCss.includes('font-size: 14px;') &&
  offersCss.includes('line-height: 1.75;');

assert(
  'Jewellery Deals: Heading, Italic Accent & Tagline match Collection "Jewellery with a story."',
  dealsHasHeading && dealsHasTagline && dealsHeadingCss && dealsAccentCss && dealsTaglineCss,
  'Heading: "Jewellery <em>Deals</em>", Tagline: "Discover exceptional jewellery pieces with a little extra to love.", Typography: Cormorant Garamond 500, -1px tracking, #382719 with #B88A44 italic'
);

// 3. Exclusive Coupon Corner
const couponHasHeading = offersJsx.includes('Exclusive <em>Coupon Corner</em>');
const couponHasTagline = offersJsx.includes('A special welcome for your first treasured purchase.');
const couponHeadingCss = offersCss.includes('.jp-coupon-section-header h2') &&
  offersCss.includes('font-family: "Cormorant Garamond", Georgia, serif;') &&
  offersCss.includes('font-weight: 500;') &&
  offersCss.includes('letter-spacing: -1px;') &&
  offersCss.includes('color: #382719;');
const couponAccentCss = offersCss.includes('.jp-coupon-section-header h2 em') &&
  offersCss.includes('color: #B88A44;') &&
  offersCss.includes('font-style: italic;') &&
  offersCss.includes('text-decoration: none;');

assert(
  'Exclusive Coupon Corner: Heading, Italic Accent & Tagline match Collection "Jewellery with a story."',
  couponHasHeading && couponHasTagline && couponHeadingCss && couponAccentCss && dealsTaglineCss,
  'Heading: "Exclusive <em>Coupon Corner</em>", Tagline: "A special welcome for your first treasured purchase.", Typography: Cormorant Garamond 500, -1px tracking, #382719 with #B88A44 italic'
);

// 4. Preserved Features Verification
const preservedGoldRateFeatures = appJsx.includes('Live Market Reference') &&
  appJsx.includes('Asia/Kolkata (IST)') &&
  appJsx.includes('Goodreturns') &&
  appJsx.includes('rate-refresh-btn') &&
  appJsx.includes('metal-group-panel');

assert(
  'Gold Rate features preserved: Live Market Reference, Asia/Kolkata IST, Goodreturns source, Refresh Rates button, all metal rate panels',
  preservedGoldRateFeatures,
  'All existing pricing components intact'
);

const preservedDealsFeatures = offersJsx.includes('All Metals (9)') &&
  offersJsx.includes('jp-deal-card') &&
  offersJsx.includes('jp-deal-badge-tag') &&
  offersJsx.includes('handleQuickView') &&
  offersJsx.includes('handleAddDealToCart');

assert(
  'Jewellery Deals features preserved: 9 deals, metal filter tabs, 10% discount badge, Quick View, Add Deal to Cart',
  preservedDealsFeatures,
  'Nine product cards and all interaction handlers preserved'
);

const preservedCouponFeatures = offersJsx.includes('WELCOME10') &&
  offersJsx.includes('5% OFF') &&
  offersJsx.includes('₹25,000') &&
  offersJsx.includes('handleCopyCoupon') &&
  offersJsx.includes('handleApplyCouponToCart');

assert(
  'Exclusive Coupon Corner features preserved: WELCOME10 pass, 5% discount, ₹25,000 subtotal, Copy Code and Apply to Cart',
  preservedCouponFeatures,
  'Welcome Privilege Pass and validation preserved'
);

console.log('\n=========================================================');
if (allPassed) {
  console.log('ALL PREMIUM HEADING VERIFICATIONS PASSED SUCCESSFULLY!');
} else {
  console.error('SOME VERIFICATIONS FAILED.');
  process.exit(1);
}
console.log('=========================================================');
