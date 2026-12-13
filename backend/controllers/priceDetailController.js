const ExtraFee = require('../models/ExtraFee');
const { emitUpdate } = require('../config/socket');
const { pickFields, isValidObjectId, asCleanString } = require('../utils/securityHelpers');

const ALLOWED_FEE_FIELDS = ['name', 'type', 'appliesTo', 'amount', 'minOrderFree', 'description', 'isActive'];

const validateAndNormalizePayload = (body, isUpdate = false) => {
  const raw = pickFields(body, ALLOWED_FEE_FIELDS);
  const data = {};

  if (!isUpdate || raw.name !== undefined) {
    const name = asCleanString(raw.name, 80);
    if (!name) {
      return { error: 'Fee name is required' };
    }
    data.name = name;
  }

  if (!isUpdate || raw.type !== undefined) {
    const type = asCleanString(raw.type || 'fixed', 20).toLowerCase();
    if (!['fixed', 'percentage'].includes(type)) {
      return { error: 'Fee type must be either fixed or percentage' };
    }
    data.type = type;
  }

  if (!isUpdate || raw.appliesTo !== undefined) {
    const appliesTo = asCleanString(raw.appliesTo || 'all', 20).toLowerCase();
    if (!['all', 'cod'].includes(appliesTo)) {
      return { error: 'appliesTo must be either all or cod' };
    }
    data.appliesTo = appliesTo;
  }

  if (!isUpdate || raw.amount !== undefined) {
    const amount = Number(raw.amount);
    if (!Number.isFinite(amount) || amount < 0) {
      return { error: 'Fee amount must be a valid non-negative number' };
    }
    data.amount = Math.round(amount * 100) / 100;
  }

  const effectiveType = data.type;
  if (effectiveType === 'percentage' && data.amount !== undefined && data.amount > 100) {
    return { error: 'Percentage fee cannot exceed 100%' };
  }

  if (raw.minOrderFree !== undefined) {
    const minOrderFree = Number(raw.minOrderFree);
    if (!Number.isFinite(minOrderFree) || minOrderFree < 0) {
      return { error: 'Free above order amount must be a valid non-negative number' };
    }
    data.minOrderFree = Math.round(minOrderFree * 100) / 100;
  }

  if (raw.description !== undefined) {
    data.description = asCleanString(raw.description, 200);
  }

  if (raw.isActive !== undefined) {
    data.isActive = Boolean(raw.isActive);
  }

  return { data };
};

// Public: Get active extra fees for Cart & Checkout
exports.getPublicExtraFees = async (req, res) => {
  try {
    const fees = await ExtraFee.find({ isActive: true }).sort({ createdAt: 1 }).lean();
    res.json({ success: true, fees });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to load extra fees' });
  }
};

// Admin: Get all extra fees
exports.getAdminExtraFees = async (req, res) => {
  try {
    const fees = await ExtraFee.find().sort({ createdAt: -1 }).lean();
    res.json({ success: true, fees });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to load price details' });
  }
};

// Admin: Create extra fee
exports.createExtraFee = async (req, res) => {
  try {
    const { data, error } = validateAndNormalizePayload(req.body, false);
    if (error) {
      return res.status(400).json({ success: false, message: error });
    }

    const fee = await ExtraFee.create(data);
    emitUpdate('price_details_update', { action: 'create', feeId: fee._id });
    res.status(201).json({ success: true, fee, message: 'Extra fee added successfully' });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message || 'Failed to add extra fee' });
  }
};

// Admin: Update extra fee
exports.updateExtraFee = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid fee ID' });
    }

    const existing = await ExtraFee.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Extra fee not found' });
    }

    const { data, error } = validateAndNormalizePayload(req.body, true);
    if (error) {
      return res.status(400).json({ success: false, message: error });
    }

    const finalType = data.type !== undefined ? data.type : existing.type;
    const finalAmount = data.amount !== undefined ? data.amount : existing.amount;
    if (finalType === 'percentage' && finalAmount > 100) {
      return res.status(400).json({ success: false, message: 'Percentage fee cannot exceed 100%' });
    }

    Object.assign(existing, data);
    await existing.save();

    emitUpdate('price_details_update', { action: 'update', feeId: existing._id });
    res.json({ success: true, fee: existing, message: 'Extra fee updated successfully' });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message || 'Failed to update extra fee' });
  }
};

// Admin: Delete extra fee
exports.deleteExtraFee = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid fee ID' });
    }

    const fee = await ExtraFee.findByIdAndDelete(req.params.id);
    if (!fee) {
      return res.status(404).json({ success: false, message: 'Extra fee not found' });
    }

    emitUpdate('price_details_update', { action: 'delete', feeId: fee._id });
    res.json({ success: true, message: 'Extra fee removed successfully' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to delete extra fee' });
  }
};
