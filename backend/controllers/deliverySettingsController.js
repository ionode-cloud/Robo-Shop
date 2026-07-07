const DeliverySettings = require('../models/DeliverySettings');

// Get current delivery settings
exports.getSettings = async (req, res) => {
  try {
    let settings = await DeliverySettings.findOne();
    if (!settings) {
      // Create default
      settings = await DeliverySettings.create({});
    }
    res.json({ success: true, settings });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// Update delivery settings
exports.updateSettings = async (req, res) => {
  try {
    let settings = await DeliverySettings.findOne();
    if (!settings) {
      settings = new DeliverySettings(req.body);
    } else {
      Object.assign(settings, req.body);
    }
    await settings.save();
    res.json({ success: true, settings, message: 'Delivery settings updated successfully' });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};
