const Product = require('../models/Product');
const Coupon = require('../models/Coupon');
const DeliveryZone = require('../models/DeliveryZone');
const DeliverySettings = require('../models/DeliverySettings');
const ExtraFee = require('../models/ExtraFee');
const { calculateExtraFees } = require('../models/ExtraFee');
const { isValidObjectId, asCleanString } = require('./securityHelpers');
const { isValidProductSlug } = require('./productSlug');

const createHttpError = (statusCode, message) => {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
};

/**
 * Authoritatively validates items, stock, delivery address, delivery zone fees,
 * coupon discount, and extra fees exclusively from MongoDB records.
 */
async function computeAuthoritativeOrderPricing({
  items,
  shippingAddress,
  couponCode = '',
  isExpress = false,
  paymentMethod = 'Razorpay',
  skipStockCheck = false,
}) {
  if (!Array.isArray(items) || items.length === 0) {
    throw createHttpError(400, 'No order items provided.');
  }

  const cleanAddress = {
    fullName: asCleanString(shippingAddress?.fullName || shippingAddress?.name, 120),
    mobile: asCleanString(shippingAddress?.mobile || shippingAddress?.phone, 20),
    addressLine: asCleanString(shippingAddress?.addressLine, 400),
    city: asCleanString(shippingAddress?.city, 100),
    state: asCleanString(shippingAddress?.state, 100),
    pincode: asCleanString(shippingAddress?.pincode, 12),
  };

  if (
    !cleanAddress.fullName ||
    !cleanAddress.mobile ||
    !cleanAddress.addressLine ||
    !cleanAddress.city ||
    !cleanAddress.state ||
    !cleanAddress.pincode
  ) {
    throw createHttpError(
      400,
      'Delivery address is incomplete. Please ensure name, mobile, address, city, state, and pincode are filled.'
    );
  }

  let verifiedSubtotal = 0;
  const validatedItems = [];

  for (const item of items) {
    const rawProductRef = asCleanString(item.product, 120);
    let prod = null;
    if (isValidObjectId(rawProductRef)) {
      prod = await Product.findById(rawProductRef);
    } else if (isValidProductSlug(rawProductRef.toLowerCase())) {
      prod = await Product.findOne({ slug: rawProductRef.toLowerCase() });
    } else {
      throw createHttpError(400, 'Invalid product in order items.');
    }

    if (!prod) {
      throw createHttpError(400, 'Product not found.');
    }

    const requestedQty = Math.max(1, parseInt(item.quantity, 10) || 1);

    if (!skipStockCheck) {
      const currentStock = prod.stockQty !== undefined ? prod.stockQty : 0;
      if (currentStock <= 0 || prod.stock === 'Out of Stock') {
        throw createHttpError(400, `Out of Stock: Product '${prod.name}' is out of stock.`);
      }
      if (currentStock < requestedQty) {
        throw createHttpError(400, `Only ${currentStock} items are available in stock for '${prod.name}'.`);
      }
    }

    let authoritativePrice = Number(prod.price);
    let matchingSide = null;
    let matchingSubVariant = null;
    if (item.side || item.variant) {
      const variantName = item.side || item.variant;
      matchingSide = (prod.sides || []).find((s) => s.name === variantName);
      if (matchingSide && matchingSide.price !== undefined && matchingSide.price !== null) {
        authoritativePrice = Number(matchingSide.price);
      }
      if (item.subVariant && matchingSide && Array.isArray(matchingSide.subVariants)) {
        const subName = String(item.subVariant).trim();
        matchingSubVariant = matchingSide.subVariants.find((sv) => sv.name === subName) || null;
        if (matchingSubVariant && matchingSubVariant.price !== undefined && matchingSubVariant.price !== null) {
          authoritativePrice = Number(matchingSubVariant.price);
        }
      }
    }
    if (item.pack) {
      const packVal = String(item.pack).trim();
      const packPool =
        matchingSubVariant && Array.isArray(matchingSubVariant.packs) && matchingSubVariant.packs.length > 0
          ? matchingSubVariant.packs
          : matchingSide && Array.isArray(matchingSide.packs) && matchingSide.packs.length > 0
            ? matchingSide.packs
            : (prod.packs || []);
      const matchingPack = packPool.find(
        (p) => p.label === packVal || String(p.packQty) === packVal
      );
      if (matchingPack && matchingPack.price !== undefined && matchingPack.price !== null) {
        authoritativePrice = Number(matchingPack.price);
      }
    }

    validatedItems.push({
      product: prod._id,
      name: prod.name,
      image: prod.image || asCleanString(item.image, 500),
      quantity: requestedQty,
      price: authoritativePrice,
    });

    verifiedSubtotal += authoritativePrice * requestedQty;
  }

  const subtotal = verifiedSubtotal;

  // Delivery Settings & Zone Calculation
  let settings = await DeliverySettings.findOne();
  if (!settings) {
    settings = await DeliverySettings.create({ shippingCharge: 0, freeDeliveryMinOrder: 0 });
  }

  const useCustomDefaultShipping = Boolean(settings.isCustomShippingConfigured);
  let shippingCharge = useCustomDefaultShipping ? Math.max(0, Number(settings.shippingCharge) || 0) : 0;

  const targetPincode = cleanAddress.pincode;
  let deliveryDays = settings.standardDeliveryDays || 5;
  let zoneName = 'Rest of India';

  if (targetPincode) {
    const zone = await DeliveryZone.findOne({ pincode: targetPincode, isActive: true });
    if (zone) {
      deliveryDays = zone.deliveryDays || deliveryDays;
      if (zone.deliveryFee !== undefined && zone.deliveryFee !== null) {
        shippingCharge = Math.max(0, Number(zone.deliveryFee) || 0);
      }
      zoneName = zone.district ? `${zone.district}, ${zone.state}` : zone.state;
    }
  }

  if (
    useCustomDefaultShipping &&
    Number(settings.freeDeliveryMinOrder) > 0 &&
    subtotal >= Number(settings.freeDeliveryMinOrder)
  ) {
    shippingCharge = 0;
  }

  if (isExpress) {
    deliveryDays = Math.max(1, settings.expressDeliveryDays || 2);
  }

  const estimatedDeliveryDate = new Date(Date.now() + deliveryDays * 24 * 60 * 60 * 1000);

  // Coupon validation
  let couponDiscount = 0;
  let validCoupon = null;
  const cleanCouponCode = asCleanString(couponCode, 40).toUpperCase();
  if (cleanCouponCode) {
    validCoupon = await Coupon.findOne({ code: cleanCouponCode, isActive: true });
    if (validCoupon) {
      const val = validCoupon.value !== undefined ? validCoupon.value : validCoupon.discount;
      if (validCoupon.type === 'fixed') {
        couponDiscount = Math.min(val, subtotal);
      } else {
        couponDiscount = Math.round((subtotal * val) / 100);
      }
    }
  }

  // Extra Fees calculation
  const activeExtraFees = await ExtraFee.find({ isActive: true }).sort({ createdAt: 1 }).lean();
  const { breakdown: rawExtraFees, total: extraFeesTotal } = calculateExtraFees(
    subtotal,
    activeExtraFees,
    paymentMethod
  );
  const extraFees = rawExtraFees
    .filter((fee) => fee.amount > 0)
    .map(({ name, type, value, amount }) => ({ name, type, value, amount }));

  const totalAmount = Math.max(0, subtotal - couponDiscount + shippingCharge + extraFeesTotal);

  return {
    cleanAddress,
    validatedItems,
    subtotal,
    couponCode: validCoupon ? validCoupon.code : '',
    couponDiscount,
    shippingCharge,
    extraFees,
    extraFeesTotal,
    totalAmount,
    deliveryDays,
    estimatedDeliveryDate,
    zoneName,
  };
}

module.exports = {
  computeAuthoritativeOrderPricing,
};
