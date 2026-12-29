const mongoose = require('mongoose');
const { getStylistRecommendations } = require('./services/aiStylistService');

async function testAll12Queries() {
  await mongoose.connect('mongodb://127.0.0.1:27017/JewelPulse');
  console.log('Connected to MongoDB. Testing all 12 required AI Stylist queries...\n');

  const testCases = [
    {
      id: 1,
      query: "I want a Gold Ring weighing 20 grams.",
      verify: (res) => {
        const hasGoldRing = res.recommendations.some(p => p.material === "Gold" && p.category === "Rings");
        const mentions20g = res.stylistAdvice.includes("20g") || res.stylistAdvice.includes("20 grams");
        return hasGoldRing && mentions20g && res.intent.requestedWeight === 20;
      }
    },
    {
      id: 2,
      query: "Suggest a Silver Necklace for engagement.",
      verify: (res) => {
        const hasSilverNecklace = res.recommendations.some(p => p.material === "Silver" && p.category === "Necklaces");
        const mentionsEngagement = res.intent.occasion === "Engagement" || /engagement/i.test(res.stylistAdvice);
        return hasSilverNecklace && mentionsEngagement;
      }
    },
    {
      id: 3,
      query: "What jewellery should a bride wear for her wedding?",
      verify: (res) => {
        const mentionsBridal = /bridal|bride|wedding/i.test(res.stylistAdvice);
        const hasRecommendations = res.recommendations.length > 0;
        return mentionsBridal && hasRecommendations;
      }
    },
    {
      id: 4,
      query: "Suggest jewellery for a groom.",
      verify: (res) => {
        const mentionsGroom = /groom|men|masculine/i.test(res.stylistAdvice);
        const hasMenPieces = res.recommendations.some(p => p.genderCategory === "Men" || p.genderCategory === "Unisex");
        return mentionsGroom && hasMenPieces;
      }
    },
    {
      id: 5,
      query: "Do you have Platinum Bracelets for men?",
      verify: (res) => {
        const hasMenPlatBracelets = res.recommendations.some(p => p.material === "Platinum" && p.category === "Bracelets" && p.genderCategory === "Men");
        return hasMenPlatBracelets;
      }
    },
    {
      id: 6,
      query: "Do you have Diamond Necklaces?",
      verify: (res) => {
        const statesUnavailable = /unavailable/i.test(res.stylistAdvice) && /diamond/i.test(res.stylistAdvice);
        const offersAlts = res.recommendations.length > 0 && res.recommendations.every(p => p.material !== "Diamond");
        return statesUnavailable && offersAlts;
      }
    },
    {
      id: 7,
      query: "Suggest earrings for daily wear.",
      verify: (res) => {
        const hasEarrings = res.recommendations.some(p => p.category === "Earrings");
        const mentionsDaily = /daily wear|everyday|lightweight/i.test(res.stylistAdvice);
        return hasEarrings && mentionsDaily;
      }
    },
    {
      id: 8,
      query: "I need a Gold Necklace under ₹50,000.",
      verify: (res) => {
        const mentionsGoldNecklace = res.intent.metal === "Gold" && res.intent.category === "Necklaces";
        const budgetHandled = res.stylistAdvice.includes("Budget") || res.stylistAdvice.includes("50,000") || res.intent.budgetMax === 50000;
        return mentionsGoldNecklace && budgetHandled;
      }
    },
    {
      id: 9,
      query: "What is the difference between 22K and 18K gold?",
      verify: (res) => {
        const explains22k = /22k/i.test(res.stylistAdvice) && /91\.6%/i.test(res.stylistAdvice);
        const explains18k = /18k/i.test(res.stylistAdvice) && /75/i.test(res.stylistAdvice);
        return explains22k && explains18k;
      }
    },
    {
      id: 10,
      query: "Suggest elegant jewellery for a reception.",
      verify: (res) => {
        const mentionsReception = /reception|evening|cocktail/i.test(res.stylistAdvice);
        return mentionsReception && res.recommendations.length > 0;
      }
    },
    {
      id: 11,
      query: "I want a jewellery gift for my mother.",
      verify: (res) => {
        const mentionsMother = /mother|mom|gifting/i.test(res.stylistAdvice);
        return mentionsMother && res.recommendations.length > 0;
      }
    },
    {
      id: 12,
      query: "Show me all available Men's Gold Rings.",
      verify: (res) => {
        const onlyMenGoldRings = res.recommendations.every(p => p.material === "Gold" && p.category === "Rings" && p.genderCategory === "Men");
        return onlyMenGoldRings && res.recommendations.length > 0;
      }
    }
  ];

  let passed = 0;
  for (const tc of testCases) {
    console.log(`------------------------------------------------------------------`);
    console.log(`TEST CASE ${tc.id}: "${tc.query}"`);
    const res = await getStylistRecommendations({ userPrompt: tc.query });
    console.log(`Intent parsed:`, JSON.stringify(res.intent));
    console.log(`Stylist Advice Preview:`, res.stylistAdvice.slice(0, 160) + "...");
    console.log(`Recommendations Count:`, res.recommendations?.length || 0);
    if (res.recommendations?.length > 0) {
      console.log(`Sample Recommendation:`, res.recommendations[0].name, `(${res.recommendations[0].material} ${res.recommendations[0].category}, ₹${res.recommendations[0].price})`);
    }

    const ok = tc.verify(res);
    if (ok) {
      console.log(`Result: [PASSED]`);
      passed++;
    } else {
      console.error(`Result: [FAILED] - Verification check failed`);
    }
  }

  console.log(`\n==================================================================`);
  console.log(`TEST RESULTS: ${passed}/${testCases.length} PASSED`);
  console.log(`==================================================================\n`);

  await mongoose.disconnect();
  if (passed !== testCases.length) {
    process.exit(1);
  }
}

testAll12Queries().catch(err => {
  console.error("Test execution failed:", err);
  process.exit(1);
});
