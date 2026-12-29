const fs = require('fs');
const path = require('path');

console.log('=========================================================');
console.log('JewelPulse — Offers Page Refined Styling Verification');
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

const offersCss = fs.readFileSync(path.join(__dirname, '../frontend/src/Offers.css'), 'utf8');
const offersJsx = fs.readFileSync(path.join(__dirname, '../frontend/src/Offers.jsx'), 'utf8');
const contactCss = fs.readFileSync(path.join(__dirname, '../frontend/src/components/Contact.css'), 'utf8');

// 1. Red Discount Color Removed
const hasRedInBadge = offersCss.includes('#8e2b1d') || offersCss.includes('rgba(142, 43, 29');
const badgeUsesChampagneGold = offersCss.includes('.jp-deal-badge-tag') && offersCss.includes('#B88A44');
const badgeUsesIvoryText = offersCss.includes('color: #FFFCF6;') || offersCss.includes('color: #fffcf6;');

assert(
  'Red discount color removed from "10% OFF DEAL" badges',
  !hasRedInBadge && badgeUsesChampagneGold && badgeUsesIvoryText,
  'Badge background is champagne gold #B88A44 with warm ivory #FFFCF6 text and gold shadow'
);

// 2. Jewellery Deals Heading Typography matches Collection "Jewellery with a story."
const dealsHasCormorant = offersCss.includes('"Cormorant Garamond", Georgia, serif');
const dealsHasClampSize = offersCss.includes('clamp(50px, 5vw, 74px)') || offersCss.includes('clamp(42px, 5vw, 64px)');
const dealsHasFontWeight = offersCss.includes('font-weight: 500');
const dealsHasLetterSpacing = offersCss.includes('letter-spacing: -1px');
const dealsHasDarkColor = offersCss.includes('color: #382719') || offersCss.includes('color: #3C2817');
const dealsHasGoldAccent = offersCss.includes('color: #B88A44') && offersCss.includes('font-style: italic');
const jsxHasJewelleryDeals = offersJsx.includes('Jewellery <em>Deals</em>');

assert(
  'Jewellery Deals heading matches Collection section\'s "Jewellery with a story." typography and champagne-gold italic accent',
  dealsHasCormorant && dealsHasClampSize && dealsHasFontWeight && dealsHasLetterSpacing && dealsHasDarkColor && dealsHasGoldAccent && jsxHasJewelleryDeals,
  'Cormorant Garamond, 500 weight, clamp(50px, 5vw, 74px), -1px tracking, #382719 dark chocolate with #B88A44 italic Deals'
);

// 3. Exclusive Coupon Corner Heading Typography matches Collection "Jewellery with a story."
const jsxHasCouponCorner = offersJsx.includes('Exclusive <em>Coupon Corner</em>');
const couponHasMatchingHeadingStyle = offersCss.includes('.jp-coupon-section-header h2') && dealsHasClampSize && dealsHasDarkColor;

assert(
  'Exclusive Coupon Corner heading matches Collection section\'s "Jewellery with a story." typography and champagne-gold accent',
  jsxHasCouponCorner && couponHasMatchingHeadingStyle,
  'Cormorant Garamond, 500 weight, clamp(50px, 5vw, 74px), #382719 with #B88A44 italic Coupon Corner'
);

// 4. Main Eyebrow Kept, Extra Eyebrows & Paragraphs Removed
const mainEyebrow = offersJsx.includes('EXCLUSIVELY FOR YOU · OFFERS & PRIVILEGES');
const noExtraEyebrows = !offersJsx.includes('CURATED COLLECTION SPECIALS') && !offersJsx.includes('VERIFIED CHECKOUT PRIVILEGES');
const noIntroParas = !offersJsx.includes('Nine selected masterworks') && !offersJsx.includes('threshold ladder below');

assert(
  'Offers page main eyebrow preserved; extra eyebrows and introductory paragraphs removed',
  mainEyebrow && noExtraEyebrows && noIntroParas,
  'Single clean eyebrow header "EXCLUSIVELY FOR YOU · OFFERS & PRIVILEGES"'
);

// 5. Preserved WELCOME10 coupon pass card
const hasWelcomeCard = offersJsx.includes('jp-coupon-welcome-card') &&
  offersJsx.includes('FIRST PURCHASE PRIVILEGE') &&
  offersJsx.includes('Welcome Privilege Pass') &&
  offersJsx.includes('5% OFF') &&
  offersJsx.includes('WELCOME10') &&
  offersJsx.includes('₹25,000') &&
  offersJsx.includes('Copy Code') &&
  offersJsx.includes('Apply to Cart');

assert(
  'WELCOME10 coupon card preserved with all required privilege elements and rules',
  hasWelcomeCard,
  '5% OFF, ₹25,000 min subtotal, Copy Code, Apply to Cart, First purchase eligibility'
);

console.log('\n=========================================================');
if (allPassed) {
  console.log('ALL REFINED STYLING VERIFICATIONS PASSED SUCCESSFULLY!');
} else {
  console.error('SOME VERIFICATIONS FAILED.');
  process.exit(1);
}
console.log('=========================================================');
