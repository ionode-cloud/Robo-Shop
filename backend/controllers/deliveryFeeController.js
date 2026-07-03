const DeliveryFee = require('../models/DeliveryFee');

// Fetch all delivery fees
exports.getDeliveryFees = async (req, res) => {
  try {
    const fees = await DeliveryFee.find({}).sort({ city: 1 });
    res.json({ success: true, fees });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// Calculate delivery fee for a specific city
exports.calculateFee = async (req, res) => {
  try {
    const searchCity = (req.query.city || '').trim().toLowerCase();
    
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
    res.status(500).json({ success: false, message: err.message });
  }
};

// Create or update a delivery fee
exports.saveDeliveryFee = async (req, res) => {
  try {
    const { city, fee, isActive } = req.body;
    if (!city) {
      return res.status(400).json({ success: false, message: 'City is required' });
    }
    if (fee === undefined || fee < 0) {
      return res.status(400).json({ success: false, message: 'Valid fee is required' });
    }

    const targetCity = city.trim().toLowerCase();
    
    // Find if already exists
    let feeConfig = await DeliveryFee.findOne({ city: targetCity });
    if (feeConfig) {
      feeConfig.fee = fee;
      feeConfig.isActive = isActive !== undefined ? isActive : feeConfig.isActive;
      await feeConfig.save();
    } else {
      feeConfig = await DeliveryFee.create({
        city: targetCity,
        fee,
        isActive: isActive !== undefined ? isActive : true
      });
    }

    res.json({ success: true, message: 'Delivery fee configuration saved successfully', feeConfig });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// Delete a delivery fee config
exports.deleteDeliveryFee = async (req, res) => {
  try {
    const { id } = req.params;
    await DeliveryFee.findByIdAndDelete(id);
    res.json({ success: true, message: 'Delivery fee configuration deleted' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
