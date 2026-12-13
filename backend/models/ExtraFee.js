const mongoose = require('mongoose');

const extraFeeSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Fee name is required'],
      trim: true,
      maxlength: [80, 'Fee name cannot exceed 80 characters'],
    },
    type: {
      type: String,
      enum: ['fixed', 'percentage'],
      default: 'fixed',
    },
    appliesTo: {
      type: String,
      enum: ['all', 'cod'],
      default: 'all',
    },
    amount: {
      type: Number,
      required: [true, 'Fee amount is required'],
      min: [0, 'Fee amount cannot be negative'],
    },
    minOrderFree: {
      type: Number,
      default: 0,
      min: [0, 'Free threshold cannot be negative'],
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: [200, 'Description cannot exceed 200 characters'],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

extraFeeSchema.index({ isActive: 1, createdAt: 1 });

const ExtraFee = mongoose.model('ExtraFee', extraFeeSchema);

/**
 * Computes active extra fees and total extra fee amount for a given subtotal and payment method.
 * @param {number} subtotal
 * @param {Array} fees
 * @param {'all'|'COD'|'Razorpay'} paymentMethod
 * @returns {{ breakdown: Array, total: number }}
 */
const calculateExtraFees = (subtotal, fees = [], paymentMethod = 'all') => {
  const safeSubtotal = Math.max(0, Number(subtotal) || 0);
  if (safeSubtotal <= 0 || !Array.isArray(fees) || fees.length === 0) {
    return { breakdown: [], total: 0 };
  }

  const normalizedMethod = String(paymentMethod || 'all').trim().toLowerCase();
  const breakdown = [];
  let total = 0;

  for (const fee of fees) {
    if (!fee || fee.isActive === false) continue;

    const feeScope = fee.appliesTo === 'cod' ? 'cod' : 'all';
    if (feeScope === 'cod' && normalizedMethod !== 'cod') continue;

    const value = Math.max(0, Number(fee.amount) || 0);
    const minFree = Math.max(0, Number(fee.minOrderFree) || 0);
    const feeType = fee.type === 'percentage' ? 'percentage' : 'fixed';
    const waived = minFree > 0 && safeSubtotal >= minFree;

    const computedAmount = waived
      ? 0
      : feeType === 'percentage'
        ? Math.round((safeSubtotal * value) / 100)
        : Math.round(value);

    breakdown.push({
      _id: fee._id,
      name: String(fee.name || 'Extra Fee').trim(),
      type: feeType,
      appliesTo: feeScope,
      value,
      minOrderFree: minFree,
      waived,
      amount: computedAmount,
    });

    total += computedAmount;
  }

  return { breakdown, total };
};

module.exports = ExtraFee;
module.exports.calculateExtraFees = calculateExtraFees;
