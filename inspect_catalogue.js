const mongoose = require('./node_modules/mongoose');

async function inspect() {
  await mongoose.connect('mongodb://127.0.0.1:27017/JewelPulse');
  const col = mongoose.connection.db.collection('jewelleries');
  const count = await col.countDocuments();
  console.log('Total jewellery products in MongoDB:', count);

  const materials = await col.distinct('material');
  console.log('Materials:', materials);

  const categories = await col.distinct('category');
  console.log('Categories:', categories);

  const genders = await col.distinct('genderCategory');
  console.log('GenderCategories:', genders);

  const breakdown = await col.aggregate([
    { $group: { _id: { material: '$material', gender: '$genderCategory', category: '$category' }, count: { $sum: 1 } } }
  ]).toArray();
  console.log('Breakdown count:', breakdown.length);
  breakdown.forEach(b => console.log(JSON.stringify(b._id), '=>', b.count));

  await mongoose.disconnect();
}

inspect().catch(console.error);

