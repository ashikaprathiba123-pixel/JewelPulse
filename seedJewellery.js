const mongoose = require("mongoose");

const MONGO_URI = "mongodb://127.0.0.1:27017/JewelPulse";

const jewellerySchema = new mongoose.Schema({
  name: String,
  material: String,
  category: String,
  purity: String,
  price: Number,
  image: String,
});

const Jewellery = mongoose.model("Jewellery", jewellerySchema);

const materials = [
  {
    name: "Gold",
    purity: "22K",
  },
  {
    name: "Diamond",
    purity: "18K Gold with Diamonds",
  },
  {
    name: "Platinum",
    purity: "950 Platinum",
  },
  {
    name: "Silver",
    purity: "925 Sterling Silver",
  },
];

const categories = [
  "Rings",
  "Necklaces",
  "Earrings",
  "Bangles",
  "Bracelets",
  "Bridal",
];

const designs = [
  "royal floral design",
  "minimal oval design",
  "intricate Indian heritage design",
  "modern geometric design",
  "delicate leaf design",
  "luxury solitaire design",
  "ornamental vintage design",
  "elegant twisted design",
  "contemporary sculptural design",
  "traditional temple jewellery design",
];

const gemstones = [
  "diamond",
  "emerald",
  "ruby",
  "sapphire",
  "pearl",
  "white gemstone",
  "champagne gemstone",
  "rose gemstone",
  "clear crystal",
  "no gemstone",
];

function createPrompt(
  material,
  category,
  design,
  gemstone,
  number
) {
  return (
    `luxury ${material} ${category}, ${design}, ` +
    `${gemstone}, high-end Indian jewellery catalogue photography, ` +
    `single jewellery product, centered composition, ` +
    `ivory warm neutral studio background, soft champagne lighting, ` +
    `realistic metal reflections, extremely detailed craftsmanship, ` +
    `photorealistic, premium luxury jewellery advertisement, ` +
    `no person, no hands, no text, no watermark, ` +
    `unique design number ${number}`
  );
}

function createImageUrl(prompt) {
  return (
    "https://gen.pollinations.ai/image/" +
    encodeURIComponent(prompt) +
    "?model=flux"
  );
}

async function seedDatabase() {
  try {
    await mongoose.connect(MONGO_URI);

    console.log("MongoDB connected");

    await Jewellery.deleteMany({});

    const products = [];

    let id = 1;

    for (const material of materials) {
      for (const category of categories) {
        for (let i = 0; i < 10; i++) {

          const design = designs[i];
          const gemstone = gemstones[i];

          const prompt = createPrompt(
            material.name,
            category,
            design,
            gemstone,
            id
          );

          const product = {
            name:
              `${material.name} ` +
              `${category} ` +
              `${i + 1}`,

            material: material.name,

            category: category,

            purity: material.purity,

            price: 0,

            image: createImageUrl(prompt),
          };

          products.push(product);

          id++;
        }
      }
    }

    await Jewellery.insertMany(products);

    console.log(
      `Successfully inserted ${products.length} jewellery products`
    );

    console.log("Gold: 60");
    console.log("Diamond: 60");
    console.log("Platinum: 60");
    console.log("Silver: 60");
    console.log("Total: 240");

    process.exit(0);

  } catch (error) {
    console.error("Seed error:", error);

    process.exit(1);
  }
}

seedDatabase();