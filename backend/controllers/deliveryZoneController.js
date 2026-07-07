const DeliveryZone = require('../models/DeliveryZone');

// Get all zones
exports.getAllZones = async (req, res) => {
  try {
    const { search } = req.query;
    const filter = {};
    if (search) {
      filter.$or = [
        { pincode: { $regex: search, $options: 'i' } },
        { city: { $regex: search, $options: 'i' } },
        { state: { $regex: search, $options: 'i' } }
      ];
    }
    const zones = await DeliveryZone.find(filter).sort({ state: 1, city: 1 });
    res.json({ success: true, zones });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// Create a zone
exports.createZone = async (req, res) => {
  try {
    const { pincode } = req.body;
    const existing = await DeliveryZone.findOne({ pincode });
    if (existing) {
      return res.status(400).json({ success: false, message: 'Delivery zone for this PIN code already exists' });
    }
    const zone = await DeliveryZone.create(req.body);
    res.status(201).json({ success: true, zone, message: 'Delivery zone created' });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

// Update a zone
exports.updateZone = async (req, res) => {
  try {
    const zone = await DeliveryZone.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!zone) return res.status(404).json({ success: false, message: 'Zone not found' });
    res.json({ success: true, zone, message: 'Delivery zone updated' });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

// Delete a zone
exports.deleteZone = async (req, res) => {
  try {
    const zone = await DeliveryZone.findByIdAndDelete(req.params.id);
    if (!zone) return res.status(404).json({ success: false, message: 'Zone not found' });
    res.json({ success: true, message: 'Delivery zone deleted successfully' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// Match a PIN code (for frontend dynamic calculations)
exports.matchPincode = async (req, res) => {
  try {
    const { pincode } = req.params;
    const zone = await DeliveryZone.findOne({ pincode, isActive: true });
    if (!zone) {
      return res.status(404).json({ success: false, message: 'Delivery not available for this PIN code' });
    }
    res.json({ success: true, zone });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
