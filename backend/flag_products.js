require('dotenv').config();
const mongoose = require('mongoose');
const Product = require('./models/Product');

async function run() {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('✅ Connected to MongoDB Atlas');

  const products = await Product.find({});
  console.log(`Total products found in database: ${products.length}`);

  if (products.length === 0) {
    console.log('❌ No products found in database. Cannot flag products.');
    await mongoose.disconnect();
    return;
  }

  // Reset all flags first
  await Product.updateMany({}, {
    isBestOffer: false,
    isNew: false,
    isFeatured: false
  });
  console.log('Reset all product flags to false.');

  // Flag 10 best offers
  const bestOfferCount = Math.min(products.length, 10);
  for (let i = 0; i < bestOfferCount; i++) {
    await Product.findByIdAndUpdate(products[i]._id, { isBestOffer: true });
  }
  console.log(`Flagged ${bestOfferCount} products as isBestOffer.`);

  // Flag 10 new arrivals
  const newArrivalsStart = products.length >= 15 ? 5 : 0;
  const newArrivalsCount = Math.min(products.length, 10);
  for (let i = 0; i < newArrivalsCount; i++) {
    const idx = (newArrivalsStart + i) % products.length;
    await Product.findByIdAndUpdate(products[idx]._id, { isNew: true });
  }
  console.log(`Flagged ${newArrivalsCount} products as isNew.`);

  // Flag 10 featured products
  const featuredStart = products.length >= 20 ? 10 : 0;
  const featuredCount = Math.min(products.length, 10);
  for (let i = 0; i < featuredCount; i++) {
    const idx = (featuredStart + i) % products.length;
    await Product.findByIdAndUpdate(products[idx]._id, { isFeatured: true });
  }
  console.log(`Flagged ${featuredCount} products as isFeatured.`);

  console.log('✅ Seeding flags completed successfully!');
  await mongoose.disconnect();
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
