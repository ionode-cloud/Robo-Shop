const DeliveryFee = require('../models/DeliveryFee');
const { isValidObjectId, asCleanString, sendServerError } = require('../utils/securityHelpers');

// Fetch all delivery fees
exports.getDeliveryFees = async (req, res) => {
  try {
    const fees = await DeliveryFee.find({}).sort({ city: 1 });
    res.json({ success: true, fees });
  } catch (err) {
    return sendServerError(res, err, 'Delivery fee operation failed');
  }
};

// Calculate delivery fee for a specific city
exports.calculateFee = async (req, res) => {
  try {
    const searchCity = asCleanString(req.query.city, 100).toLowerCase();
    
    let feeConfig = null;
    if (searchCity) {
      feeConfig = await DeliveryFee.findOne({ city: searchCity, isActive: true });
    }
    
    if (!feeConfig) {
      // Fallback to default config
      feeConfig = await DeliveryFee.findOne({ city: 'default', isActive: true });
    }

    const fee = feeConfig ? feeConfig.fee : 100; // Fallback to 100 if default config is missing
    res.json({ success: true, fee, city: feeConfig ? feeConfig.city : 'fallback' });
  } catch (err) {
    return sendServerError(res, err, 'Delivery fee operation failed');
  }
};

// Create or update a delivery fee
exports.saveDeliveryFee = async (req, res) => {
  try {
    const targetCity = asCleanString(req.body.city, 100).toLowerCase();
    const numericFee = Number(req.body.fee);
    if (!targetCity) {
      return res.status(400).json({ success: false, message: 'City is required' });
    }
    if (!Number.isFinite(numericFee) || numericFee < 0) {
      return res.status(400).json({ success: false, message: 'Valid fee is required' });
    }

    const isActiveFlag = req.body.isActive !== undefined ? Boolean(req.body.isActive) : undefined;
    
    // Find if already exists
    let feeConfig = await DeliveryFee.findOne({ city: targetCity });
    if (feeConfig) {
      feeConfig.fee = numericFee;
      feeConfig.isActive = isActiveFlag !== undefined ? isActiveFlag : feeConfig.isActive;
      await feeConfig.save();
    } else {
      feeConfig = await DeliveryFee.create({
        city: targetCity,
        fee: numericFee,
        isActive: isActiveFlag !== undefined ? isActiveFlag : true
      });
    }

    res.json({ success: true, message: 'Delivery fee configuration saved successfully', feeConfig });
  } catch (err) {
    return sendServerError(res, err, 'Delivery fee operation failed');
  }
};

// Delete a delivery fee config
exports.deleteDeliveryFee = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid delivery fee ID' });
    }
    const deleted = await DeliveryFee.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Delivery fee configuration not found' });
    }
    res.json({ success: true, message: 'Delivery fee configuration deleted' });
  } catch (err) {
    return sendServerError(res, err, 'Delivery fee operation failed');
  }
};
