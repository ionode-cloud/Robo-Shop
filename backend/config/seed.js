const mongoose = require('mongoose');
const DeliverySettings = require('../models/DeliverySettings');
const DeliveryZone = require('../models/DeliveryZone');
const CourierPartner = require('../models/CourierPartner');
const Product = require('../models/Product');
const { generateProductSlug } = require('../utils/productSlug');

const seedData = async () => {
  try {
    // 1. Seed Delivery Settings
    const settingsCount = await DeliverySettings.countDocuments();
    if (settingsCount === 0) {
      await DeliverySettings.create({
        standardDeliveryDays: 5,
        expressDeliveryDays: 2,
        sameDayDelivery: true,
        freeDeliveryMinOrder: 0,
        shippingCharge: 0,
        isCustomShippingConfigured: false,
        codAvailable: true
      });
      console.log('🌱 Seeded default delivery settings');
    }

    // 2. Seed Delivery Zones
    const zonesCount = await DeliveryZone.countDocuments();
    if (zonesCount === 0) {
      const defaultZones = [
        { pincode: '560001', city: 'Bengaluru', state: 'Karnataka', deliveryDays: 1, isActive: true },
        { pincode: '560002', city: 'Bengaluru', state: 'Karnataka', deliveryDays: 1, isActive: true },
        { pincode: '600001', city: 'Chennai', state: 'Tamil Nadu', deliveryDays: 3, isActive: true },
        { pincode: '400001', city: 'Mumbai', state: 'Maharashtra', deliveryDays: 4, isActive: true },
        { pincode: '110001', city: 'New Delhi', state: 'Delhi', deliveryDays: 5, isActive: true }
      ];
      await DeliveryZone.insertMany(defaultZones);
      console.log('🌱 Seeded default delivery zones');
    }

    // 3. Seed Courier Partners
    const couriersCount = await CourierPartner.countDocuments();
    if (couriersCount === 0) {
      const defaultCouriers = [
        { name: 'BlueDart', contact: '1800-266-1234', website: 'https://www.bluedart.com', trackingUrl: 'https://www.bluedart.com/track?id=', isActive: true },
        { name: 'Delhivery', contact: '1800-103-6354', website: 'https://www.delhivery.com', trackingUrl: 'https://www.delhivery.com/track/package/', isActive: true },
        { name: 'DTDC', contact: '1800-209-3832', website: 'https://www.dtdc.in', trackingUrl: 'https://www.dtdc.in/tracking/tracking_results.asp?pinNo=', isActive: true }
      ];
      await CourierPartner.insertMany(defaultCouriers);
      console.log('🌱 Seeded default courier partners');
    }

    // 4. Non-destructively assign SEO slug + random code to existing products missing one
    const missingSlugProducts = await Product.find({
      $or: [{ slug: mongoose.trusted({ $exists: false }) }, { slug: '' }, { slug: null }],
    })
      .select('_id name')
      .lean();

    if (missingSlugProducts.length > 0) {
      const bulkOps = missingSlugProducts.map((prod) => ({
        updateOne: {
          filter: { _id: prod._id },
          update: { $set: { slug: generateProductSlug(prod.name) } },
        },
      }));
      await Product.bulkWrite(bulkOps);
      console.log(`🔗 Assigned public SEO slugs for ${missingSlugProducts.length} existing products`);
    }
  } catch (err) {
    console.error('⚠️ Seeding error:', err.message);
  }
};

module.exports = seedData;
