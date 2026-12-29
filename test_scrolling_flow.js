const fs = require('fs');
const path = require('path');
const assert = require('assert');

console.log('=====================================================');
console.log('  JEWELPULSE SCROLLING & USER JOURNEY CODE AUDIT     ');
console.log('=====================================================\n');

let passed = 0;
let total = 0;

function test(description, fn) {
  total++;
  try {
    fn();
    console.log(`  ✓ PASS: ${description}`);
    passed++;
  } catch (err) {
    console.error(`  ✗ FAIL: ${description} - ${err.message}`);
  }
}

const collectionJsxPath = path.join(__dirname, '../frontend/src/Collection.jsx');
const appJsxPath = path.join(__dirname, '../frontend/src/App.jsx');
const cartPagePath = path.join(__dirname, '../frontend/src/CartPage.jsx');
const checkoutPagePath = path.join(__dirname, '../frontend/src/CheckoutPage.jsx');
const checkoutCssPath = path.join(__dirname, '../frontend/src/Checkout.css');
const appCssPath = path.join(__dirname, '../frontend/src/App.css');
const cartCssPath = path.join(__dirname, '../frontend/src/Cart.css');

const collectionJsx = fs.readFileSync(collectionJsxPath, 'utf8').replace(/\r\n/g, '\n');
const appJsx = fs.readFileSync(appJsxPath, 'utf8').replace(/\r\n/g, '\n');
const cartPage = fs.readFileSync(cartPagePath, 'utf8').replace(/\r\n/g, '\n');
const checkoutPage = fs.readFileSync(checkoutPagePath, 'utf8').replace(/\r\n/g, '\n');
const checkoutCss = fs.readFileSync(checkoutCssPath, 'utf8').replace(/\r\n/g, '\n');
const appCss = fs.readFileSync(appCssPath, 'utf8').replace(/\r\n/g, '\n');
const cartCss = fs.readFileSync(cartCssPath, 'utf8').replace(/\r\n/g, '\n');

// TEST 1: Collection.jsx - Declarative Scroll Lock
test('Collection.jsx does NOT contain imperative document.body.style.overflow in openProduct', () => {
  // Find openProduct function
  const openProductMatch = collectionJsx.match(/const openProduct = \((?:.|\n)*?^  \};/m);
  assert(openProductMatch, 'openProduct found');
  assert(!openProductMatch[0].includes('document.body.style.overflow'), 'openProduct should not imperatively set overflow');
});

test('Collection.jsx uses useEffect for selectedProduct with cleanup restoring document.body.style.overflow = ""', () => {
  const hasEffect = collectionJsx.includes('document.body.style.overflow = "hidden";') &&
    collectionJsx.includes('document.body.style.overflow = "";') &&
    collectionJsx.includes('return () => {\n      document.body.style.overflow = "";\n    };');
  assert(hasEffect, 'Declarative scroll lock useEffect with cleanup must be present');
});

// TEST 2: Collection.jsx - Modal Cleanup on Add to Cart / Navigation
test('Collection.jsx calls closeQuickView() inside addToCart() before navigating to cart', () => {
  const addCartMatch = collectionJsx.match(/const addToCart = async \((?:.|\n)*?^  \};/m);
  assert(addCartMatch, 'addToCart found');
  const occurrences = (addCartMatch[0].match(/closeQuickView\(\)/g) || []).length;
  assert(occurrences >= 2, `addToCart should call closeQuickView() before onOpenCart (found ${occurrences} calls)`);
});

test('Collection.jsx calls closeQuickView() when login is required in addToCart and addToWishlist', () => {
  assert(collectionJsx.includes('closeQuickView();\n      onLoginRequired?.();'), 'closeQuickView must be called before onLoginRequired');
});

// TEST 3: App.jsx - Route Navigation Scroll & Overflow Reset
test('App.jsx has useEffect watching currentPage that resets document.body.style.overflow = "" and calls window.scrollTo(0, 0)', () => {
  const hasPageReset = appJsx.includes('useEffect(() => {\n    document.body.style.overflow = "";\n    window.scrollTo(0, 0);\n  }, [currentPage]);');
  assert(hasPageReset, 'App.jsx must reset body overflow and scroll to top on page change');
});

// TEST 4: CartPage.jsx - Mount Scroll Reset
test('CartPage.jsx resets document.body.style.overflow = "" and calls window.scrollTo(0, 0) on mount', () => {
  const hasMountReset = cartPage.includes('useEffect(() => {\n    document.body.style.overflow = "";\n    window.scrollTo(0, 0);\n  }, []);');
  assert(hasMountReset, 'CartPage must reset body overflow and scroll to top on mount');
});

// TEST 5: CheckoutPage.jsx - Mount & Order Confirmation Scroll Reset
test('CheckoutPage.jsx resets document.body.style.overflow = "" and calls window.scrollTo(0, 0) when order changes', () => {
  const hasOrderReset = checkoutPage.includes('useEffect(() => {\n    document.body.style.overflow = "";\n    window.scrollTo(0, 0);\n  }, [order]);');
  assert(hasOrderReset, 'CheckoutPage must reset body overflow and scroll to top when order state changes');
});

// TEST 6: Checkout.css - Order Confirmation Page Scrolling
test('Checkout.css: .jp-confirmation-page does NOT have overflow: hidden', () => {
  const confBlockMatch = checkoutCss.match(/\.jp-confirmation-page\s*\{([^}]+)\}/);
  assert(confBlockMatch, '.jp-confirmation-page rule found');
  assert(!confBlockMatch[1].includes('overflow: hidden'), '.jp-confirmation-page must not have overflow: hidden');
  assert(confBlockMatch[1].includes('overflow-x: hidden'), '.jp-confirmation-page should have overflow-x: hidden to prevent horizontal scroll');
});

// TEST 7: Page Containers & CSS sanity
test('Global CSS: body has overflow-x: hidden and does NOT lock vertical overflow', () => {
  const bodyMatch = appCss.match(/body\s*\{([^}]+)\}/);
  assert(bodyMatch, 'body rule found in App.css');
  assert(!bodyMatch[1].includes('overflow: hidden') && !bodyMatch[1].includes('overflow-y: hidden'), 'body must not have overflow-y: hidden');
});

test('Cart.css: .jp-cart-page does not contain overflow: hidden', () => {
  const cartMatch = cartCss.match(/\.jp-cart-page\s*\{([^}]+)\}/);
  assert(cartMatch, '.jp-cart-page rule found');
  assert(!cartMatch[1].includes('overflow: hidden'), '.jp-cart-page must not have overflow: hidden');
});

test('Checkout.css: .jp-checkout-page does not contain overflow: hidden', () => {
  const checkoutMatch = checkoutCss.match(/\.jp-checkout-page\s*\{([^}]+)\}/);
  assert(checkoutMatch, '.jp-checkout-page rule found');
  assert(!checkoutMatch[1].includes('overflow: hidden'), '.jp-checkout-page must not have overflow: hidden');
});

console.log(`\n=====================================================`);
console.log(`  AUDIT RESULT: ${passed} / ${total} CHECKS PASSED`);
console.log(`=====================================================\n`);

if (passed !== total) {
  process.exit(1);
}
