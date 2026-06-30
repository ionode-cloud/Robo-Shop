require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt   = require('bcryptjs');

async function seed() {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('✅ Connected to MongoDB Atlas');

  const User = require('./models/User');

  // Remove existing admin if any
  await User.deleteOne({ email: 'admin@roboshop.in' });

  await User.create({
    fullName: 'Super Admin',
    email:    'admin@roboshop.in',
    password: 'Admin@1234',
    role:     'admin',
    isActive: true,
    mobile:   '9999999999',
    plainPassword: 'Admin@1234',
  });

  console.log('\n🎉 Admin created successfully!');
  console.log('──────────────────────────────');
  console.log('  Email    : admin@roboshop.in');
  console.log('  Password : Admin@1234');
  console.log('  Role     : admin');
  console.log('──────────────────────────────\n');

  await mongoose.disconnect();
  process.exit(0);
}

seed().catch(err => { console.error('❌ Seed failed:', err); process.exit(1); });
