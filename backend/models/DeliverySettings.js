const mongoose = require('mongoose');

const deliverySettingsSchema = new mongoose.Schema({
  standardDeliveryDays: { type: Number, default: 5 },
  expressDeliveryDays: { type: Number, default: 2 },
  sameDayDelivery: { type: Boolean, default: false },
  freeDeliveryMinOrder: { type: Number, default: 0 },
  shippingCharge: { type: Number, default: 0 },
  isCustomShippingConfigured: { type: Boolean, default: false },
  codAvailable: { type: Boolean, default: true }
}, { timestamps: true });

module.exports = mongoose.model('DeliverySettings', deliverySettingsSchema);
