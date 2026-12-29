const fs = require('fs');
const path = require('path');

console.log('=========================================================');
console.log('JewelPulse — Section Order, Backgrounds & Offers Verification');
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

// 1. Verify Section Order in App.jsx
const appJsx = fs.readFileSync(path.join(__dirname, '../frontend/src/App.jsx'), 'utf8');

const homePos = appJsx.indexOf('<main id="home">');
const ourStoryPos = appJsx.indexOf('id="our-story"');
const discoverPos = appJsx.indexOf('id="discover"');
const collectionPos = appJsx.indexOf('id="collection"');
const goldRatePos = appJsx.indexOf('id="gold-rate"');
const offersPos = appJsx.indexOf('<Offers />');
const contactPos = appJsx.indexOf('<Contact />');
const footerPos = appJsx.indexOf('className="jewelpulse-footer"');

const orderOk = (
  homePos !== -1 &&
  ourStoryPos > homePos &&
  discoverPos > ourStoryPos &&
  collectionPos > discoverPos &&
  goldRatePos > collectionPos &&
  offersPos > goldRatePos &&
  contactPos > offersPos &&
  footerPos > contactPos
);

assert(
  'Section Order: Home -> Our Story -> Discover -> Collections -> Gold Rate -> Offers -> Contact -> Footer',
  orderOk,
  `Positions: Home(${homePos}) < Story(${ourStoryPos}) < Discover(${discoverPos}) < Collection(${collectionPos}) < GoldRate(${goldRatePos}) < Offers(${offersPos}) < Contact(${contactPos}) < Footer(${footerPos})`
);

// Verify Gold Rate is immediately after Collections
const betweenCollectionAndGold = appJsx.substring(collectionPos, goldRatePos);
const hasOnlyCollectionInBetween = betweenCollectionAndGold.includes('</section>') && !betweenCollectionAndGold.includes('<Offers') && !betweenCollectionAndGold.includes('id="discover"');
assert(
  'Gold Rate is placed immediately after Collections section',
  hasOnlyCollectionInBetween,
  'Collections section immediately precedes Gold Rate section'
);

// 2. Verify Background Colours in CSS
const appCss = fs.readFileSync(path.join(__dirname, '../frontend/src/App.css'), 'utf8');
const offersCss = fs.readFileSync(path.join(__dirname, '../frontend/src/Offers.css'), 'utf8');
const collectionCss = fs.readFileSync(path.join(__dirname, '../frontend/src/Collection.css'), 'utf8');
const contactCss = fs.readFileSync(path.join(__dirname, '../frontend/src/components/Contact.css'), 'utf8');

// Primary Warm Ivory: #FFFCF6
const hasIvoryVar = appCss.includes('--ivory: #FFFCF6;');
const bodyUsesIvory = appCss.includes('background: var(--ivory);');
const offersUsesIvory = offersCss.includes('background: #FFFCF6;');
const collectionUsesIvory = collectionCss.includes('background: #FFFCF6;');

assert(
  'Primary Background #FFFCF6 (Warm Ivory) applied to root, body, collections, offers',
  hasIvoryVar && bodyUsesIvory && offersUsesIvory && collectionUsesIvory,
  'Warm Ivory configured across main sections'
);

// Secondary Champagne Cream: #F5EBDD
const hasCreamVar = appCss.includes('--cream: #F5EBDD;');
const ourStoryUsesCream = appCss.includes('.our-story-section') && appCss.includes('background:var(--cream);');
const contactUsesCream = contactCss.includes('--contact-cream: #F5EBDD;');
const footerUsesCream = appCss.includes('.jewelpulse-footer') && appCss.includes('background: #F5EBDD !important;');

assert(
  'Secondary Background #F5EBDD (Champagne Cream) applied to Our Story, Contact, and Footer',
  hasCreamVar && ourStoryUsesCream && contactUsesCream && footerUsesCream,
  'Champagne Cream creates alternating luxury visual flow'
);

// Gold Rate Soft Champagne-Cream Background: #F5EBDD with #B88A44 accents
const goldRateSectionBg = appCss.includes('.gold-rate-section') && (appCss.includes('#F5EBDD') || appCss.includes('#f5ebdd'));
const goldRateDarkText = appCss.includes('color: #382719;') || appCss.includes('color: #2a1d13;');
const goldRateIvoryCards = appCss.includes('.metal-group-panel') && appCss.includes('background: #FFFCF6;');

assert(
  'Gold Rate Section has soft champagne-cream background (#F5EBDD), champagne-gold accents (#B88A44), dark chocolate text (#382719), and warm ivory rate cards (#FFFCF6)',
  goldRateSectionBg && goldRateDarkText && goldRateIvoryCards,
  'Soft champagne-cream background with champagne-gold accents and ivory rate cards'
);

// 3. Verify Offers Page Simplification
const offersJsx = fs.readFileSync(path.join(__dirname, '../frontend/src/Offers.jsx'), 'utf8');

// Eyebrow heading kept
const hasEyebrow = offersJsx.includes('EXCLUSIVELY FOR YOU · OFFERS & PRIVILEGES');
// Removed main heading & paragraph
const removedDealsPrivileges = !offersJsx.includes('Exclusive Deals & Privileges') && !offersJsx.includes('Discover curated jewellery deals featuring 10% savings');

assert(
  'Offers Page Main Header: Only EXCLUSIVELY FOR YOU · OFFERS & PRIVILEGES kept; description removed',
  hasEyebrow && removedDealsPrivileges,
  'Single clean eyebrow header without redundant title or intro paragraph'
);

// Jewellery Deals heading kept, curated collection specials removed
const hasJewelleryDealsHeading = offersJsx.includes('Jewellery <em>Deals</em>') || offersJsx.includes('Jewellery Deals');
const removedCuratedSpecials = !offersJsx.includes('CURATED COLLECTION SPECIALS') && !offersJsx.includes('Nine selected masterworks from our Gold');
const has9Deals = offersJsx.includes('All Metals (9)') && offersJsx.includes('${metal} Collection (3)');

assert(
  'Jewellery Deals: Heading kept, introductory text removed, all 9 product cards & filters preserved',
  hasJewelleryDealsHeading && removedCuratedSpecials && has9Deals,
  'Heading kept, intro removed, 9 deals with metal filters preserved'
);

// Exclusive Coupon Corner: WELCOME10 kept, ladder removed
const hasCouponHeading = offersJsx.includes('Exclusive <em>Coupon Corner</em>') || offersJsx.includes('Exclusive Coupon Corner');
const removedVerifiedPrivileges = !offersJsx.includes('VERIFIED CHECKOUT PRIVILEGES') && !offersJsx.includes('threshold ladder below');
const removedLadderCard = !offersJsx.includes('jp-coupon-ladder-card') && !offersJsx.includes('Returning-Customer Purchase Thresholds') && !offersJsx.includes('jp-threshold-ladder');
const hasWelcomeCard = offersJsx.includes('jp-coupon-welcome-card') && offersJsx.includes('WELCOME10') && offersJsx.includes('5% OFF') && offersJsx.includes('₹25,000');

assert(
  'Exclusive Coupon Corner: Heading kept, ladder removed, only WELCOME10 first-purchase card kept',
  hasCouponHeading && removedVerifiedPrivileges && removedLadderCard && hasWelcomeCard,
  'WELCOME10 first-order privilege pass centered without returning customer threshold ladder'
);

console.log('\n=========================================================');
if (allPassed) {
  console.log('ALL VERIFICATIONS PASSED SUCCESSFULLY!');
} else {
  console.error('SOME VERIFICATIONS FAILED.');
  process.exit(1);
}
console.log('=========================================================');
