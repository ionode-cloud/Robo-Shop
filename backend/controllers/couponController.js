const Coupon = require('../models/Coupon');
const { emitUpdate } = require('../config/socket');

// Fetch all coupons (Admin)
exports.getCoupons = async (req, res) => {
  try {
    const coupons = await Coupon.find({}).sort({ createdAt: -1 });
    res.json({ success: true, coupons });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// Validate coupon (Cart / Checkout)
exports.validateCoupon = async (req, res) => {
  try {
    const targetCode = (req.query.code || '').trim().toUpperCase();
    if (!targetCode) {
      return res.status(400).json({ success: false, message: 'Coupon code is required' });
    }

    const coupon = await Coupon.findOne({ code: targetCode, isActive: true });
    if (!coupon) {
      return res.status(404).json({ success: false, message: 'Invalid or expired coupon' });
    }

    res.json({
      success: true,
      code: coupon.code,
      type: coupon.type,
      value: coupon.value,
      discount: coupon.value // Fallback for any legacy code
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// Save coupon (Create or Update - Admin)
exports.saveCoupon = async (req, res) => {
  try {
    const { code, type, value, discount, isActive } = req.body;
    if (!code) {
      return res.status(400).json({ success: false, message: 'Coupon code is required' });
    }

    const targetCode = code.trim().toUpperCase();
    const finalType = type || 'percentage';
    const finalValue = value !== undefined ? value : discount;

    if (finalValue === undefined || finalValue < 1) {
      return res.status(400).json({ success: false, message: 'Discount value is required and must be at least 1' });
    }
    if (finalType === 'percentage' && finalValue > 100) {
      return res.status(400).json({ success: false, message: 'Percentage discount cannot exceed 100%' });
    }

    // Check if exists
    let coupon = await Coupon.findOne({ code: targetCode });
    if (coupon) {
      coupon.type = finalType;
      coupon.value = finalValue;
      coupon.isActive = isActive !== undefined ? isActive : coupon.isActive;
      await coupon.save();
    } else {
      coupon = await Coupon.create({
        code: targetCode,
        type: finalType,
        value: finalValue,
        isActive: isActive !== undefined ? isActive : true
      });
    }

    emitUpdate('coupons_update', { action: 'save', couponId: coupon._id });
    res.json({ success: true, message: 'Coupon saved successfully', coupon });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// Delete coupon (Admin)
exports.deleteCoupon = async (req, res) => {
  try {
    const { id } = req.params;
    await Coupon.findByIdAndDelete(id);
    emitUpdate('coupons_update', { action: 'delete', couponId: id });
    res.json({ success: true, message: 'Coupon deleted successfully' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

