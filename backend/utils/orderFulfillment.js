const mongoose = require('mongoose');
const Order = require('../models/Order');
const Product = require('../models/Product');
const { emitUpdate } = require('../config/socket');
const { notifyCustomer } = require('./notifier');
const { computeAuthoritativeOrderPricing } = require('./orderPricing');
const { upsertBillFromOrder } = require('./billStore');

const createHttpError = (statusCode, message) => {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
};

const normalizeRazorpayMethod = (rzpPayment) => {
  if (!rzpPayment) return 'razorpay';
  const method = String(rzpPayment.method || '').toLowerCase();
  if (method === 'upi') {
    const flow = String(rzpPayment.upi?.flow || '').toLowerCase();
    return flow === 'qr' ? 'upi_qr' : 'upi_intent';
  }
  return method || 'razorpay';
};

/**
 * Atomically decrements product stock and creates an Order document with full rollback protection.
 */
async function createOrderWithStockDecrement({
  userId,
  validatedItems,
  cleanAddress,
  finalPaymentMethod,
  finalPaymentStatus,
  razorpayOrderId = '',
  razorpayPaymentId = '',
  razorpaySignature = '',
  subtotal,
  couponCode = '',
  couponDiscount = 0,
  shippingCharge = 0,
  extraFees = [],
  extraFeesTotal = 0,
  totalAmount,
  deliveryDays = 5,
  estimatedDeliveryDate,
  zoneName = 'Rest of India',
  isExpress = false,
}) {
  const { createLowStockNotification } = require('../controllers/notificationController');
  const decrementedItems = [];
  const updatedProds = [];

  // 1. Reserve & decrement stock atomically before creating order
  for (const item of validatedItems) {
    const updatedProd = await Product.findOneAndUpdate(
      { _id: item.product, stockQty: mongoose.trusted({ $gte: item.quantity }) },
      { $inc: { stockQty: -item.quantity } },
      { new: true }
    );

    if (!updatedProd) {
      for (const dec of decrementedItems) {
        await Product.findByIdAndUpdate(dec.product, { $inc: { stockQty: dec.quantity } });
      }
      throw createHttpError(400, 'Stock reservation failed due to concurrent order updates. Please try again.');
    }

    decrementedItems.push(item);
    updatedProds.push(updatedProd);
  }

  // 2. Create Order (rollback stock if creation fails)
  const newOrderId = new mongoose.Types.ObjectId();
  const orderNumber = `RoBo-IND-${newOrderId.toString().slice(-6).toUpperCase()}`;

  let order;
  try {
    order = await Order.create({
      _id: newOrderId,
      orderNumber,
      user: userId,
      items: validatedItems,
      shippingAddress: cleanAddress,
      paymentMethod: finalPaymentMethod,
      paymentStatus: finalPaymentStatus,
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
      subtotal,
      couponCode,
      couponDiscount,
      shippingCharge,
      extraFees,
      extraFeesTotal,
      totalAmount,
      deliveryDays,
      estimatedDeliveryDate,
      deliveryZone: zoneName,
      customerPincode: cleanAddress.pincode,
      city: cleanAddress.city,
      state: cleanAddress.state,
      isExpress: Boolean(isExpress),
      trackingHistory: [
        {
          status: 'Placed',
          notes:
            finalPaymentMethod === 'Razorpay'
              ? 'Order placed successfully via Razorpay Online Payment.'
              : 'Your order has been placed successfully via Cash on Delivery.',
        },
      ],
    });
  } catch (err) {
    for (const dec of decrementedItems) {
      await Product.findByIdAndUpdate(dec.product, { $inc: { stockQty: dec.quantity } });
    }
    throw err;
  }

  // 3. Sync Product stock status badge and trigger low-stock alert
  for (const updatedProd of updatedProds) {
    const nextStockStatus =
      updatedProd.stockQty === 0
        ? 'Out of Stock'
        : updatedProd.stockQty <= 5
          ? 'Limited'
          : 'In Stock';

    if (updatedProd.stock !== nextStockStatus) {
      await Product.findByIdAndUpdate(updatedProd._id, { $set: { stock: nextStockStatus } });
    }
    await createLowStockNotification(updatedProd, updatedProd.stockQty);
  }

  emitUpdate('orders_update', { action: 'create', orderId: order._id });
  emitUpdate('products_update', { action: 'stock_change' });
  notifyCustomer(order, 'Confirmed');
  await upsertBillFromOrder(order);

  return order;
}

/**
 * Idempotently converts a CAPTURED Razorpay payment into a persisted Order & links Payment.
 */
async function finalizeCapturedRazorpayOrder({ paymentDoc, rzpPayment, razorpaySignature = '', fallbackPayload = null }) {
  if (!paymentDoc) {
    throw createHttpError(404, 'Payment record not found.');
  }
  if (!rzpPayment || rzpPayment.status !== 'captured') {
    throw createHttpError(400, 'Payment is not yet captured.');
  }

  // 1. Check if already linked to an Order
  if (paymentDoc.order) {
    const existingOrder = await Order.findById(paymentDoc.order);
    if (existingOrder) {
      return { order: existingOrder, alreadyProcessed: true };
    }
  }

  // 2. Check if another request/webhook already created an Order for this payment/order ID
  const existingByPayment = await Order.findOne({
    $or: [
      { razorpayPaymentId: String(rzpPayment.id) },
      { razorpayOrderId: String(paymentDoc.razorpayOrderId) },
    ],
  });
  if (existingByPayment) {
    paymentDoc.order = existingByPayment._id;
    paymentDoc.razorpayPaymentId = String(rzpPayment.id);
    paymentDoc.status = 'CAPTURED';
    paymentDoc.paymentMethod = normalizeRazorpayMethod(rzpPayment);
    paymentDoc.transactionTimestamp = new Date();
    await paymentDoc.save();
    return { order: existingByPayment, alreadyProcessed: true };
  }

  // 3. Build order data from trusted checkoutSnapshot (or recompute from fallback payload)
  const snapshot = paymentDoc.checkoutSnapshot;
  let orderInputs;

  if (snapshot && Array.isArray(snapshot.items) && snapshot.items.length > 0 && snapshot.shippingAddress?.pincode) {
    orderInputs = {
      cleanAddress: snapshot.shippingAddress,
      validatedItems: snapshot.items.map((item) => ({
        product: item.product,
        name: item.name,
        image: item.image || '',
        quantity: Number(item.quantity) || 1,
        price: Number(item.price) || 0,
      })),
      subtotal: Number(snapshot.subtotal) || paymentDoc.amount,
      couponCode: snapshot.couponCode || '',
      couponDiscount: Number(snapshot.couponDiscount) || 0,
      shippingCharge: Number(snapshot.shippingCharge) || 0,
      extraFees: Array.isArray(snapshot.extraFees) ? snapshot.extraFees : [],
      extraFeesTotal: Number(snapshot.extraFeesTotal) || 0,
      totalAmount: paymentDoc.amount,
      deliveryDays: Number(snapshot.deliveryDays) || 5,
      estimatedDeliveryDate: new Date(Date.now() + (Number(snapshot.deliveryDays) || 5) * 24 * 60 * 60 * 1000),
      zoneName: snapshot.deliveryZone || 'Rest of India',
      isExpress: Boolean(snapshot.isExpress),
    };
  } else if (fallbackPayload && Array.isArray(fallbackPayload.items) && fallbackPayload.items.length > 0) {
    const computed = await computeAuthoritativeOrderPricing({
      items: fallbackPayload.items,
      shippingAddress: fallbackPayload.shippingAddress,
      couponCode: fallbackPayload.couponCode || '',
      isExpress: Boolean(fallbackPayload.isExpress),
      paymentMethod: 'Razorpay',
    });
    if (Math.round(computed.totalAmount * 100) > Number(rzpPayment.amount)) {
      throw createHttpError(400, 'Paid Razorpay amount is less than current authoritative order total.');
    }
    orderInputs = {
      ...computed,
      isExpress: Boolean(fallbackPayload.isExpress),
    };
  } else {
    throw createHttpError(400, 'Missing checkout details required to finalize order.');
  }

  const order = await createOrderWithStockDecrement({
    userId: paymentDoc.user,
    validatedItems: orderInputs.validatedItems,
    cleanAddress: orderInputs.cleanAddress,
    finalPaymentMethod: 'Razorpay',
    finalPaymentStatus: 'Paid',
    razorpayOrderId: paymentDoc.razorpayOrderId,
    razorpayPaymentId: String(rzpPayment.id),
    razorpaySignature: razorpaySignature || '',
    subtotal: orderInputs.subtotal,
    couponCode: orderInputs.couponCode,
    couponDiscount: orderInputs.couponDiscount,
    shippingCharge: orderInputs.shippingCharge,
    extraFees: orderInputs.extraFees,
    extraFeesTotal: orderInputs.extraFeesTotal,
    totalAmount: orderInputs.totalAmount,
    deliveryDays: orderInputs.deliveryDays,
    estimatedDeliveryDate: orderInputs.estimatedDeliveryDate,
    zoneName: orderInputs.zoneName,
    isExpress: orderInputs.isExpress,
  });

  paymentDoc.order = order._id;
  paymentDoc.razorpayPaymentId = String(rzpPayment.id);
  paymentDoc.paymentMethod = normalizeRazorpayMethod(rzpPayment);
  paymentDoc.status = 'CAPTURED';
  paymentDoc.failureReason = '';
  paymentDoc.transactionTimestamp = new Date();
  await paymentDoc.save();
  await upsertBillFromOrder(order, paymentDoc);

  emitUpdate('payment_status_update', {
    razorpayOrderId: paymentDoc.razorpayOrderId,
    orderId: order._id,
    orderNumber: order.orderNumber,
    status: 'CAPTURED',
    userId: String(paymentDoc.user),
  });

  return { order, alreadyProcessed: false };
}

module.exports = {
  createOrderWithStockDecrement,
  finalizeCapturedRazorpayOrder,
  normalizeRazorpayMethod,
};
