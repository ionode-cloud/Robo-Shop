const DeliverySettings = require('../models/DeliverySettings');
const { emitUpdate } = require('../config/socket');
const { pickFields, sendServerError } = require('../utils/securityHelpers');

const ALLOWED_SETTINGS_FIELDS = [
  'standardDeliveryDays',
  'expressDeliveryDays',
  'sameDayDelivery',
  'freeDeliveryMinOrder',
  'shippingCharge',
  'codAvailable',
];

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
    return sendServerError(res, err, 'Failed to load delivery settings');
  }
};

// Update delivery settings
exports.updateSettings = async (req, res) => {
  try {
    const payload = pickFields(req.body, ALLOWED_SETTINGS_FIELDS);
    for (const numField of ['standardDeliveryDays', 'expressDeliveryDays', 'freeDeliveryMinOrder', 'shippingCharge']) {
      if (payload[numField] !== undefined) {
        const val = Number(payload[numField]);
        if (!Number.isFinite(val) || val < 0) {
          return res.status(400).json({ success: false, message: `Invalid value for ${numField}` });
        }
        payload[numField] = val;
      }
    }

    payload.isCustomShippingConfigured = true;

    let settings = await DeliverySettings.findOne();
    if (!settings) {
      settings = new DeliverySettings(payload);
    } else {
      Object.assign(settings, payload);
    }
    await settings.save();
    emitUpdate('delivery_settings_update', { action: 'update' });
    res.json({ success: true, settings, message: 'Delivery settings updated successfully' });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};
