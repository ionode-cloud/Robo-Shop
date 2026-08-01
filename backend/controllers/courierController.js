const CourierPartner = require('../models/CourierPartner');
const { emitUpdate } = require('../config/socket');

const DEFAULT_COURIERS = [
  'Delhivery',
  'Shadowfax',
  'Blue Dart',
  'DTDC',
  'Xpressbees',
  'India Post',
  'Ekart',
  'Ecom Express',
  'Other'
];

// Get all courier partners
exports.getAllCouriers = async (req, res) => {
  try {
    const count = await CourierPartner.countDocuments();
    if (count === 0) {
      await CourierPartner.insertMany(DEFAULT_COURIERS.map(name => ({ name, isActive: true })));
    }

    const { activeOnly } = req.query;
    const filter = {};
    if (activeOnly === 'true') filter.isActive = true;
    const couriers = await CourierPartner.find(filter).sort({ name: 1 });
    res.json({ success: true, couriers });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// Create a courier
exports.createCourier = async (req, res) => {
  try {
    const courier = await CourierPartner.create(req.body);
    emitUpdate('couriers_update', { action: 'create', courierId: courier._id });
    res.status(201).json({ success: true, courier, message: 'Courier partner added' });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

// Update a courier
exports.updateCourier = async (req, res) => {
  try {
    const courier = await CourierPartner.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!courier) return res.status(404).json({ success: false, message: 'Courier partner not found' });
    emitUpdate('couriers_update', { action: 'update', courierId: courier._id });
    res.json({ success: true, courier, message: 'Courier partner updated' });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

// Delete a courier
exports.deleteCourier = async (req, res) => {
  try {
    const courier = await CourierPartner.findByIdAndDelete(req.params.id);
    if (!courier) return res.status(404).json({ success: false, message: 'Courier partner not found' });
    emitUpdate('couriers_update', { action: 'delete', courierId: req.params.id });
    res.json({ success: true, message: 'Courier partner deleted successfully' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
