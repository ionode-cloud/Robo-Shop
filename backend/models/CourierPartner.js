const mongoose = require('mongoose');

const courierPartnerSchema = new mongoose.Schema({
  name: { type: String, required: true },
  contact: { type: String, default: '' },
  website: { type: String, default: '' },
  trackingUrl: { type: String, default: '' },
  isActive: { type: Boolean, default: true }
}, { timestamps: true });

module.exports = mongoose.model('CourierPartner', courierPartnerSchema);
