require('dotenv').config();
const mongoose = require('mongoose');
const Coupon = require('./models/Coupon');

const coupons = [
  { code: 'ROBO10', type: 'percentage', value: 10 },
  { code: 'SAVE20', type: 'percentage', value: 20 },
  { code: 'IOT15', type: 'percentage', value: 15 }
];

async function seed() {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('✅ Connected to MongoDB Atlas');

  // Clear existing configs
  await Coupon.deleteMany({});
  console.log('Cleared existing coupons.');

  // Create new configs
  const created = await Coupon.insertMany(coupons);
  console.log(`🎉 Seeded ${created.length} coupons in database:`);
  created.forEach(c => console.log(`  - ${c.code}: ${c.value}${c.type === 'percentage' ? '%' : ' flat'} discount`));

  await mongoose.disconnect();
  process.exit(0);
}

seed().catch(err => {
  console.error('❌ Seeding coupons failed:', err);
  process.exit(1);
});
