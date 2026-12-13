/**
 * Computes active extra fee breakdown and total for a given cart/order subtotal and payment method.
 * Matches backend ExtraFee.calculateExtraFees calculation.
 * @param {number} subtotal
 * @param {Array} fees
 * @param {'all'|'COD'|'Razorpay'} paymentMethod
 */
export function computeExtraFees(subtotal, fees = [], paymentMethod = 'all') {
  const safeSubtotal = Math.max(0, Number(subtotal) || 0);
  if (safeSubtotal <= 0 || !Array.isArray(fees) || fees.length === 0) {
    return { breakdown: [], total: 0 };
  }

  const normalizedMethod = String(paymentMethod || 'all').trim().toLowerCase();
  const breakdown = [];
  let total = 0;

  for (const fee of fees) {
    if (!fee || fee.isActive === false) continue;

    const scope = fee.appliesTo === 'cod' ? 'cod' : 'all';
    if (scope === 'cod' && normalizedMethod !== 'cod') continue;

    const value = Math.max(0, Number(fee.amount) || 0);
    const minOrderFree = Math.max(0, Number(fee.minOrderFree) || 0);
    const type = fee.type === 'percentage' ? 'percentage' : 'fixed';
    const waived = minOrderFree > 0 && safeSubtotal >= minOrderFree;

    const amount = waived
      ? 0
      : type === 'percentage'
        ? Math.round((safeSubtotal * value) / 100)
        : Math.round(value);

    breakdown.push({
      _id: fee._id || fee.name,
      name: String(fee.name || 'Extra Fee').trim(),
      type,
      appliesTo: scope,
      value,
      minOrderFree,
      description: fee.description || '',
      waived,
      amount,
    });

    total += amount;
  }

  return { breakdown, total };
}
