require('dotenv').config();
const mongoose = require('mongoose');
const Product = require('./models/Product');

const productsWith5Sides = [
  {
    name: 'NEMA 17 Stepper Motor 1.8° High Torque',
    category: '3D Printing',
    price: 799,
    oldPrice: 999,
    discount: 20,
    rating: 4.9,
    reviews: 86,
    image: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?w=500',
    badge: 'Best Seller',
    badgeColor: 'blue',
    stock: 'In Stock',
    stockQty: 150,
    description: 'High precision 1.8 degree bipolar stepper motor for 3D printers, CNC routers, and robotics applications.',
    warranty: '1 Year',
    easyReturn: '7 Days',
    isBestOffer: true,
    isNew: true,
    isFeatured: true,
    specs: {
      'Step Angle': '1.8°',
      'Holding Torque': '45N.cm',
      'Rated Current': '1.5A',
      'Frame Size': '42 x 42 mm'
    },
    sides: [
      { name: '20mm Compact Side', price: 599, oldPrice: 799 },
      { name: '34mm Standard Side', price: 699, oldPrice: 899 },
      { name: '40mm Medium Torque Side', price: 799, oldPrice: 999 },
      { name: '48mm High Torque Side', price: 899, oldPrice: 1199 },
      { name: '60mm Pro Heavy Duty Side', price: 1099, oldPrice: 1399 }
    ]
  },
  {
    name: '2020 Aluminum Profile Extrusion Frame',
    category: '3D Printing',
    price: 349,
    oldPrice: 499,
    discount: 30,
    rating: 4.8,
    reviews: 54,
    image: 'https://images.unsplash.com/photo-1504328345606-18bbc8c9d7d1?w=500',
    badge: 'Popular',
    badgeColor: 'blue',
    stock: 'In Stock',
    stockQty: 300,
    description: 'Anodized 2020 T-Slot aluminum extrusion profile for building 3D printers, CNC machines, and custom frames.',
    warranty: '6 Months',
    easyReturn: '7 Days',
    isBestOffer: true,
    isNew: false,
    isFeatured: true,
    specs: {
      'Profile': '2020 T-Slot',
      'Material': '6063-T5 Aluminum',
      'Finish': 'Silver Anodized'
    },
    sides: [
      { name: '250mm Length Side', price: 199, oldPrice: 299 },
      { name: '500mm Length Side', price: 349, oldPrice: 499 },
      { name: '750mm Length Side', price: 499, oldPrice: 699 },
      { name: '1000mm Length Side', price: 649, oldPrice: 899 },
      { name: '1500mm Length Side', price: 949, oldPrice: 1299 }
    ]
  },
  {
    name: 'Arduino & Raspberry Pi Acrylic Enclosure Case',
    category: 'Arduino',
    price: 349,
    oldPrice: 499,
    discount: 30,
    rating: 4.7,
    reviews: 42,
    image: 'https://images.unsplash.com/photo-1555680202-c86f0e12f086?w=500',
    badge: 'Trending',
    badgeColor: 'green',
    stock: 'In Stock',
    stockQty: 180,
    description: 'Laser cut transparent acrylic protective case with precision port cutouts for microcontrollers and single board computers.',
    warranty: '6 Months',
    easyReturn: '7 Days',
    isBestOffer: false,
    isNew: true,
    isFeatured: true,
    specs: {
      'Material': '3mm Clear Acrylic',
      'Mounting': 'Snap-fit & Screws',
      'Compatibility': 'Uno / Mega / Pi'
    },
    sides: [
      { name: 'Size XS (Basic Case)', price: 149, oldPrice: 199 },
      { name: 'Size Small (Case + Cooling Fan)', price: 249, oldPrice: 349 },
      { name: 'Size Medium (Case + Fan + Heatsinks)', price: 349, oldPrice: 499 },
      { name: 'Size Large (Dual Fan Metal Armor Case)', price: 549, oldPrice: 749 },
      { name: 'Size XL (Pro DIN Rail Mount Case)', price: 749, oldPrice: 999 }
    ]
  },
  {
    name: 'MG996R Metal Gear Servo Motor 180°',
    category: 'Robotics',
    price: 449,
    oldPrice: 599,
    discount: 25,
    rating: 4.9,
    reviews: 110,
    image: 'https://images.unsplash.com/photo-1563770660941-20978e870e26?w=500',
    badge: 'Top Rated',
    badgeColor: 'blue',
    stock: 'In Stock',
    stockQty: 220,
    description: 'High torque metal gear digital servo motor designed for robotic arms, RC cars, and bipedal walkers.',
    warranty: '1 Year',
    easyReturn: '7 Days',
    isBestOffer: true,
    isNew: false,
    isFeatured: true,
    specs: {
      'Gears': 'Full Metal',
      'Torque': '15 kg/cm at 6V',
      'Rotation': '180 Degrees'
    },
    sides: [
      { name: 'Size XS (Plastic Gear Micro 9g)', price: 129, oldPrice: 179 },
      { name: 'Size Small (Metal Gear 13kg/cm)', price: 349, oldPrice: 499 },
      { name: 'Size Medium (High Torque 15kg/cm)', price: 449, oldPrice: 599 },
      { name: 'Size Large (Digital 20kg/cm Waterproof)', price: 649, oldPrice: 899 },
      { name: 'Size XL (Heavy Duty 35kg/cm Digital)', price: 999, oldPrice: 1299 }
    ]
  },
  {
    name: 'ESP32 IoT Development Board with Display',
    category: 'ESP32',
    price: 599,
    oldPrice: 799,
    discount: 25,
    rating: 4.9,
    reviews: 95,
    image: 'https://images.unsplash.com/photo-1553406830-ef2513450d76?w=500',
    badge: 'Hot Item',
    badgeColor: 'red',
    stock: 'In Stock',
    stockQty: 140,
    description: 'Dual-Core ESP32 Wi-Fi & Bluetooth microcontroller integrated with high resolution display for smart IoT dashboards.',
    warranty: '1 Year',
    easyReturn: '7 Days',
    isBestOffer: true,
    isNew: true,
    isFeatured: true,
    specs: {
      'Core': 'Dual Core 240MHz',
      'Wireless': 'Wi-Fi + BLE 4.2',
      'Display': 'Integrated OLED/TFT'
    },
    sides: [
      { name: 'Size XS (ESP32-CAM Module)', price: 299, oldPrice: 399 },
      { name: 'Size Small (ESP32 NodeMCU Board)', price: 399, oldPrice: 549 },
      { name: 'Size Medium (ESP32 0.96" OLED Board)', price: 599, oldPrice: 799 },
      { name: 'Size Large (ESP32-S3 1.69" Color Touch)', price: 899, oldPrice: 1199 },
      { name: 'Size XL (ESP32-S3 2.8" Capacitive Touch)', price: 1299, oldPrice: 1699 }
    ]
  },
  {
    name: 'LiFePO4 Lithium Battery Storage Pack 3.2V',
    category: 'Batteries',
    price: 399,
    oldPrice: 549,
    discount: 27,
    rating: 4.8,
    reviews: 67,
    image: 'https://images.unsplash.com/photo-1619642751034-765dfdf7c58e?w=500',
    badge: 'Long Life',
    badgeColor: 'green',
    stock: 'In Stock',
    stockQty: 200,
    description: 'High capacity safety LiFePO4 battery cell for solar storage, robotics power supplies, and DIY powerbanks.',
    warranty: '1 Year',
    easyReturn: '7 Days',
    isBestOffer: false,
    isNew: true,
    isFeatured: true,
    specs: {
      'Chemistry': 'Lithium Iron Phosphate',
      'Nominal Voltage': '3.2V / 12.8V',
      'Cycle Life': '>2000 Cycles'
    },
    sides: [
      { name: 'Size XS (18650 2200mAh Cell)', price: 149, oldPrice: 199 },
      { name: 'Size Small (21700 4000mAh Cell)', price: 249, oldPrice: 349 },
      { name: 'Size Medium (32700 6000mAh Cell)', price: 399, oldPrice: 549 },
      { name: 'Size Large (4S 12.8V 12Ah Pack + BMS)', price: 1499, oldPrice: 1999 },
      { name: 'Size XL (4S 12.8V 24Ah Pro Pack)', price: 2799, oldPrice: 3499 }
    ]
  },
  {
    name: 'Robotics Smart Robot Car Chassis Frame',
    category: 'Robotics',
    price: 799,
    oldPrice: 999,
    discount: 20,
    rating: 4.7,
    reviews: 78,
    image: 'https://images.unsplash.com/photo-1485827404703-89b55fcc595e?w=500',
    badge: 'Top Seller',
    badgeColor: 'blue',
    stock: 'In Stock',
    stockQty: 110,
    description: 'Modular robot car platform with encoder wheels, DC gear motors, and mounting holes for Arduino and Raspberry Pi.',
    warranty: '6 Months',
    easyReturn: '7 Days',
    isBestOffer: true,
    isNew: false,
    isFeatured: true,
    specs: {
      'Drive': '2WD / 4WD / 6WD',
      'Motors': 'TT Gear Motors 1:48',
      'Wheels': '65mm Rubber Tires'
    },
    sides: [
      { name: 'Size XS (2WD Acrylic Chassis)', price: 399, oldPrice: 549 },
      { name: 'Size Small (2WD Metal Chassis)', price: 599, oldPrice: 799 },
      { name: 'Size Medium (4WD Dual Acrylic Chassis)', price: 799, oldPrice: 999 },
      { name: 'Size Large (4WD Heavy Metal Chassis)', price: 1299, oldPrice: 1699 },
      { name: 'Size XL (6WD Metal Tank Track Chassis)', price: 2499, oldPrice: 3199 }
    ]
  },
  {
    name: 'T8 Lead Screw & Brass Nut Assembly',
    category: '3D Printing',
    price: 399,
    oldPrice: 499,
    discount: 20,
    rating: 4.9,
    reviews: 62,
    image: 'https://images.unsplash.com/photo-1581092335397-9583fe92d232?w=500',
    badge: 'Precision',
    badgeColor: 'blue',
    stock: 'In Stock',
    stockQty: 160,
    description: 'Precision stainless steel T8 lead screw with anti-backlash brass nut for 3D printer Z-axis and linear actuators.',
    warranty: '6 Months',
    easyReturn: '7 Days',
    isBestOffer: false,
    isNew: true,
    isFeatured: true,
    specs: {
      'Diameter': '8mm',
      'Pitch': '2mm',
      'Lead': '8mm (4-start)'
    },
    sides: [
      { name: '200mm Length Side', price: 199, oldPrice: 299 },
      { name: '300mm Length Side', price: 299, oldPrice: 399 },
      { name: '400mm Length Side', price: 399, oldPrice: 499 },
      { name: '500mm Length Side', price: 499, oldPrice: 649 },
      { name: '600mm Length Side', price: 599, oldPrice: 799 }
    ]
  },
  {
    name: 'DC Switching Power Supply 12V / 24V SMPS',
    category: 'Power Supply',
    price: 699,
    oldPrice: 899,
    discount: 22,
    rating: 4.8,
    reviews: 89,
    image: 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=500',
    badge: 'Heavy Duty',
    badgeColor: 'red',
    stock: 'In Stock',
    stockQty: 130,
    description: 'Regulated industrial SMPS switching power supply with overload, overvoltage, and short-circuit protection.',
    warranty: '1 Year',
    easyReturn: '7 Days',
    isBestOffer: true,
    isNew: false,
    isFeatured: true,
    specs: {
      'Input Voltage': '110V / 220V AC',
      'Efficiency': '>85%',
      'Protection': 'Short Circuit / Overload'
    },
    sides: [
      { name: '12V 3A Power Side', price: 299, oldPrice: 399 },
      { name: '12V 5A Power Side', price: 449, oldPrice: 599 },
      { name: '12V 10A Power Side', price: 699, oldPrice: 899 },
      { name: '24V 15A Power Side', price: 1199, oldPrice: 1499 },
      { name: '24V 30A Pro Power Side', price: 1899, oldPrice: 2399 }
    ]
  },
  {
    name: 'OLED & TFT LCD Color Display Module',
    category: 'Displays',
    price: 199,
    oldPrice: 299,
    discount: 33,
    rating: 4.9,
    reviews: 130,
    image: 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?w=500',
    badge: 'Crisp Display',
    badgeColor: 'blue',
    stock: 'In Stock',
    stockQty: 250,
    description: 'High contrast graphic display module supporting SPI and I2C interfaces for microcontrollers.',
    warranty: '6 Months',
    easyReturn: '7 Days',
    isBestOffer: true,
    isNew: true,
    isFeatured: true,
    specs: {
      'Interface': 'I2C / SPI',
      'Voltage': '3.3V - 5V',
      'Viewing Angle': '>160 Degrees'
    },
    sides: [
      { name: '0.91" OLED Monochrome (128x32)', price: 149, oldPrice: 199 },
      { name: '0.96" OLED I2C Display (128x64)', price: 199, oldPrice: 299 },
      { name: '1.44" TFT Color Display (128x128)', price: 299, oldPrice: 399 },
      { name: '2.4" TFT LCD Touch Shield (240x320)', price: 549, oldPrice: 749 },
      { name: '3.5" IPS High-Res Touch (320x480)', price: 899, oldPrice: 1199 }
    ]
  }
];

async function seed10Products5Sides() {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('✅ Connected to MongoDB Atlas');

  for (const item of productsWith5Sides) {
    let p = await Product.findOne({ name: item.name });
    if (p) {
      Object.assign(p, item);
      await p.save();
      console.log(`🎉 Updated existing product: '${p.name}' with ${item.sides.length} Side options.`);
    } else {
      p = await Product.create(item);
      console.log(`✨ Created new product: '${p.name}' with ${item.sides.length} Side options.`);
    }
  }

  await mongoose.disconnect();
  console.log('🚀 Successfully seeded 10 products each with 5 Side options!');
  process.exit(0);
}

seed10Products5Sides().catch(err => {
  console.error('❌ Error seeding products:', err);
  process.exit(1);
});
