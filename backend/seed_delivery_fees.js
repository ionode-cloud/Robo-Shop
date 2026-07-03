require('dotenv').config();
const mongoose = require('mongoose');
const DeliveryFee = require('./models/DeliveryFee');

const fees = [
  { city: 'default', fee: 100 },
  { city: 'mumbai', fee: 150 },
  { city: 'pune', fee: 80 },
  { city: 'bangalore', fee: 120 },
  { city: 'delhi', fee: 130 }
];

async function seed() {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('✅ Connected to MongoDB Atlas');

  // Clear existing configs
  await DeliveryFee.deleteMany({});
  console.log('Cleared existing delivery fees.');

  // Create new configs
  const created = await DeliveryFee.insertMany(fees);
  console.log(`🎉 Seeded ${created.length} delivery fee configurations:`);
  created.forEach(c => console.log(`  - ${c.city}: ₹${c.fee}`));

  await mongoose.disconnect();
  process.exit(0);
}

seed().catch(err => {
  console.error('❌ Seeding delivery fees failed:', err);
  process.exit(1);
});
