require('dotenv').config();
const mongoose = require('mongoose');
const Product = require('./models/Product');

async function updateProductsWithSides() {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('✅ Connected to MongoDB Atlas');

  const productsList = await Product.find({ isActive: true }).limit(10);
  console.log(`Found ${productsList.length} products to update with Side variants...`);

  const sampleSideConfigs = [
    [
      { name: 'Standard Single Side (40mm)', price: 799, oldPrice: 999 },
      { name: 'High Torque Dual Side (48mm)', price: 999, oldPrice: 1299 },
      { name: 'Pro Quad Side (60mm)', price: 1299, oldPrice: 1599 }
    ],
    [
      { name: 'Basic Board Only', price: 399, oldPrice: 599 },
      { name: 'Complete Kit with Cable & Header', price: 499, oldPrice: 699 }
    ],
    [
      { name: '500mm Rail Side', price: 650, oldPrice: 850 },
      { name: '1000mm Rail Side', price: 1150, oldPrice: 1450 }
    ],
    [
      { name: '5V Single Relay Side', price: 89, oldPrice: 129 },
      { name: '5V Quad Relay Side', price: 299, oldPrice: 399 }
    ],
    [
      { name: 'Standard 18650 Holder Side', price: 149, oldPrice: 199 },
      { name: 'High Capacity BMS Shield Side', price: 349, oldPrice: 449 }
    ],
    [
      { name: 'SG90 Micro Servo Side', price: 120, oldPrice: 180 },
      { name: 'MG996R Metal Gear Servo Side', price: 450, oldPrice: 599 }
    ],
    [
      { name: '2WD Robot Chassis Kit', price: 599, oldPrice: 799 },
      { name: '4WD Metal Robot Chassis Kit', price: 1299, oldPrice: 1699 }
    ],
    [
      { name: '16x2 LCD Character Side', price: 199, oldPrice: 299 },
      { name: '20x4 LCD Backlit Display Side', price: 399, oldPrice: 499 }
    ],
    [
      { name: '12V 5A Power Adapter', price: 450, oldPrice: 599 },
      { name: '12V 10A SMPS Power Supply Side', price: 850, oldPrice: 1099 }
    ],
    [
      { name: 'Single Channel Driver Side', price: 180, oldPrice: 249 },
      { name: 'Dual H-Bridge Motor Driver Side', price: 350, oldPrice: 499 }
    ]
  ];

  for (let i = 0; i < productsList.length; i++) {
    const prod = productsList[i];
    const sideConfig = sampleSideConfigs[i % sampleSideConfigs.length];
    prod.sides = sideConfig;
    await prod.save();
    console.log(`🎉 Updated product '${prod.name}' with ${sideConfig.length} Side variants.`);
  }

  await mongoose.disconnect();
  console.log('✅ Done updating 10 products with Side variants.');
  process.exit(0);
}

updateProductsWithSides().catch(err => {
  console.error('❌ Error updating products:', err);
  process.exit(1);
});
