const mongoose = require('mongoose');

const deliveryZoneSchema = new mongoose.Schema({
  country: { type: String, default: 'India' },
  state: { type: String, required: true },
  district: { type: String, default: '' },
  city: { type: String, required: true },
  pincode: { type: String, required: true, unique: true },
  deliveryFee: { type: Number, required: true, default: 40 },
  deliveryDays: { type: Number, required: true, default: 3 },
  isActive: { type: Boolean, default: true }
}, { timestamps: true });

module.exports = mongoose.model('DeliveryZone', deliveryZoneSchema);
