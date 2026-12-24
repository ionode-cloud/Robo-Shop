const Coupon = require('../models/Coupon');
const { emitUpdate } = require('../config/socket');
const { isValidObjectId, asCleanString, sendServerError } = require('../utils/securityHelpers');

// Fetch all coupons (Admin)
exports.getCoupons = async (req, res) => {
  try {
    const coupons = await Coupon.find({}).sort({ createdAt: -1 });
    res.json({ success: true, coupons });
  } catch (err) {
    return sendServerError(res, err, 'Coupon operation failed');
  }
};

// Validate coupon (Cart / Checkout)
exports.validateCoupon = async (req, res) => {
  try {
    const targetCode = asCleanString(req.query.code, 40).toUpperCase();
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
    return sendServerError(res, err, 'Coupon operation failed');
  }
};

// Save coupon (Create or Update - Admin)
exports.saveCoupon = async (req, res) => {
  try {
    const targetCode = asCleanString(req.body.code, 40).toUpperCase();
    if (!targetCode) {
      return res.status(400).json({ success: false, message: 'Coupon code is required' });
    }

    const finalType = req.body.type === 'fixed' ? 'fixed' : 'percentage';
    const rawVal = req.body.value !== undefined ? req.body.value : req.body.discount;
    const finalValue = Number(rawVal);

    if (!Number.isFinite(finalValue) || finalValue < 1) {
      return res.status(400).json({ success: false, message: 'Discount value is required and must be at least 1' });
    }
    if (finalType === 'percentage' && finalValue > 100) {
      return res.status(400).json({ success: false, message: 'Percentage discount cannot exceed 100%' });
    }

    const isActiveFlag = req.body.isActive !== undefined ? Boolean(req.body.isActive) : undefined;

    // Check if exists
    let coupon = await Coupon.findOne({ code: targetCode });
    if (coupon) {
      coupon.type = finalType;
      coupon.value = finalValue;
      coupon.isActive = isActiveFlag !== undefined ? isActiveFlag : coupon.isActive;
      await coupon.save();
    } else {
      coupon = await Coupon.create({
        code: targetCode,
        type: finalType,
        value: finalValue,
        isActive: isActiveFlag !== undefined ? isActiveFlag : true
      });
    }

    emitUpdate('coupons_update', { action: 'save', couponId: coupon._id });
    res.json({ success: true, message: 'Coupon saved successfully', coupon });
  } catch (err) {
    return sendServerError(res, err, 'Coupon operation failed');
  }
};

// Delete coupon (Admin)
exports.deleteCoupon = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid coupon ID' });
    }
    const deleted = await Coupon.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Coupon not found' });
    }
    emitUpdate('coupons_update', { action: 'delete', couponId: id });
    res.json({ success: true, message: 'Coupon deleted successfully' });
  } catch (err) {
    return sendServerError(res, err, 'Coupon operation failed');
  }
};

