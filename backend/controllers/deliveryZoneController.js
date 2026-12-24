const mongoose = require('mongoose');
const DeliveryZone = require('../models/DeliveryZone');
const { emitUpdate } = require('../config/socket');
const { escapeRegex, pickFields, isValidObjectId, asCleanString, sendServerError } = require('../utils/securityHelpers');

const ALLOWED_ZONE_FIELDS = [
  'country',
  'state',
  'district',
  'city',
  'pincode',
  'deliveryFee',
  'deliveryDays',
  'isActive',
];

// Get all zones
exports.getAllZones = async (req, res) => {
  try {
    const search = asCleanString(req.query.search, 80);
    const filter = {};
    if (search) {
      const safeTerm = escapeRegex(search);
      filter.$or = [
        { pincode: mongoose.trusted({ $regex: safeTerm, $options: 'i' }) },
        { city: mongoose.trusted({ $regex: safeTerm, $options: 'i' }) },
        { state: mongoose.trusted({ $regex: safeTerm, $options: 'i' }) }
      ];
    }
    const zones = await DeliveryZone.find(filter).sort({ state: 1, city: 1 });
    res.json({ success: true, zones });
  } catch (err) {
    return sendServerError(res, err, 'Delivery zone operation failed');
  }
};

// Create a zone
exports.createZone = async (req, res) => {
  try {
    const payload = pickFields(req.body, ALLOWED_ZONE_FIELDS);
    const cleanPincode = asCleanString(payload.pincode, 12);
    if (!cleanPincode) {
      return res.status(400).json({ success: false, message: 'PIN code is required' });
    }
    payload.pincode = cleanPincode;

    const existing = await DeliveryZone.findOne({ pincode: cleanPincode });
    if (existing) {
      return res.status(400).json({ success: false, message: 'Delivery zone for this PIN code already exists' });
    }
    const zone = await DeliveryZone.create(payload);
    emitUpdate('delivery_zones_update', { action: 'create', zoneId: zone._id });
    res.status(201).json({ success: true, zone, message: 'Delivery zone created' });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

// Update a zone
exports.updateZone = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid zone ID' });
    }
    const payload = pickFields(req.body, ALLOWED_ZONE_FIELDS);
    const zone = await DeliveryZone.findByIdAndUpdate(req.params.id, payload, { new: true, runValidators: true });
    if (!zone) return res.status(404).json({ success: false, message: 'Zone not found' });
    emitUpdate('delivery_zones_update', { action: 'update', zoneId: zone._id });
    res.json({ success: true, zone, message: 'Delivery zone updated' });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

// Delete a zone
exports.deleteZone = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid zone ID' });
    }
    const zone = await DeliveryZone.findByIdAndDelete(req.params.id);
    if (!zone) return res.status(404).json({ success: false, message: 'Zone not found' });
    emitUpdate('delivery_zones_update', { action: 'delete', zoneId: req.params.id });
    res.json({ success: true, message: 'Delivery zone deleted successfully' });
  } catch (err) {
    return sendServerError(res, err, 'Delivery zone operation failed');
  }
};

// Match a PIN code (for frontend dynamic calculations)
exports.matchPincode = async (req, res) => {
  try {
    const cleanPincode = asCleanString(req.params.pincode, 12);
    if (!cleanPincode) {
      return res.status(400).json({ success: false, message: 'Valid PIN code is required' });
    }
    const zone = await DeliveryZone.findOne({ pincode: cleanPincode, isActive: true });
    if (!zone) {
      return res.status(200).json({ success: true, zone: null, message: 'Default regional delivery applies for this PIN code' });
    }
    res.json({ success: true, zone });
  } catch (err) {
    return sendServerError(res, err, 'Delivery zone operation failed');
  }
};
