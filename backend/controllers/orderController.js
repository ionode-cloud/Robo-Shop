const mongoose = require('mongoose');
const Order = require('../models/Order');
const Product = require('../models/Product');
const Coupon = require('../models/Coupon');
const DeliveryZone = require('../models/DeliveryZone');
const DeliverySettings = require('../models/DeliverySettings');
const CourierPartner = require('../models/CourierPartner');
const Payment = require('../models/Payment');
const { emitUpdate } = require('../config/socket');
const { notifyCustomer } = require('../utils/notifier');
const { escapeRegex, isValidObjectId, isSafeMediaUrl, asCleanString, sendServerError } = require('../utils/securityHelpers');
const { computeAuthoritativeOrderPricing } = require('../utils/orderPricing');
const { createOrderWithStockDecrement, normalizeRazorpayMethod } = require('../utils/orderFulfillment');
const { upsertBillFromOrder } = require('../utils/billStore');

/* Helper: Restore stock for cancelled/returned orders */
const restoreOrderStock = async (order) => {
  if (!order || !order.items || order.isStockRestored) return;
  for (const item of order.items) {
    const prodId = item.product?._id || item.product;
    if (!prodId) continue;
    const qty = Number(item.quantity) || 1;
    const prod = await Product.findByIdAndUpdate(
      prodId,
      { $inc: { stockQty: qty } },
      { new: true }
    );
    if (prod) {
      if (prod.stockQty > 5) {
        prod.stock = 'In Stock';
      } else if (prod.stockQty > 0) {
        prod.stock = 'Limited';
      }
      await prod.save();
      try {
        const { markProductRestockedAlerts } = require('./stockNotificationController');
        await markProductRestockedAlerts(prod);
      } catch {
        // Non-fatal alert update
      }
    }
  }
  order.isStockRestored = true;
};

/* ── POST /api/orders (User - Create Order) ── */
const createOrder = async (req, res) => {
  try {
    const { items, shippingAddress, paymentMethod, couponCode = '', isExpress = false } = req.body;
    const finalPaymentMethod = (paymentMethod || '').toLowerCase() === 'razorpay' ? 'Razorpay' : 'COD';

    // 1. Idempotency check if Razorpay payment was already finalized via /api/payment/verify or webhook
    if (finalPaymentMethod === 'Razorpay') {
      const { razorpayOrderId, razorpayPaymentId } = req.body;
      if (razorpayPaymentId) {
        const existingByPayment = await Order.findOne({ razorpayPaymentId: String(razorpayPaymentId) });
        if (existingByPayment) {
          if (String(existingByPayment.user) !== String(req.user._id)) {
            return res.status(409).json({
              success: false,
              message: 'This payment has already been recorded for an existing order.'
            });
          }
          return res.status(200).json({ success: true, order: existingByPayment, alreadyProcessed: true });
        }
      }
      if (razorpayOrderId) {
        const linkedPayment = await Payment.findOne({ razorpayOrderId: String(razorpayOrderId) });
        if (linkedPayment?.order) {
          if (String(linkedPayment.user) !== String(req.user._id)) {
            return res.status(403).json({ success: false, message: 'Access denied.' });
          }
          const existingOrder = await Order.findById(linkedPayment.order);
          if (existingOrder) {
            return res.status(200).json({ success: true, order: existingOrder, alreadyProcessed: true });
          }
        }
      }
    }

    // 2. Authoritative server-side pricing, stock, delivery, coupon & extra-fee validation
    const pricing = await computeAuthoritativeOrderPricing({
      items,
      shippingAddress,
      couponCode,
      isExpress: Boolean(isExpress),
      paymentMethod: finalPaymentMethod,
    });

    const crypto = require('crypto');
    const { getRazorpayInstance } = require('./paymentController');
    let finalPaymentStatus = 'Pending';
    let rzpPayment = null;

    if (finalPaymentMethod === 'Razorpay') {
      const { razorpayOrderId, razorpayPaymentId, razorpaySignature } = req.body;
      const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();

      if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature || !keySecret) {
        return res.status(400).json({
          success: false,
          message: 'Missing Razorpay payment verification details.'
        });
      }

      const expectedSig = crypto
        .createHmac('sha256', keySecret)
        .update(`${razorpayOrderId}|${razorpayPaymentId}`)
        .digest('hex');

      const expBuf = Buffer.from(expectedSig, 'utf8');
      const actBuf = Buffer.from(String(razorpaySignature), 'utf8');

      const isSignatureValid =
        expBuf.length === actBuf.length && crypto.timingSafeEqual(expBuf, actBuf);

      if (!isSignatureValid) {
        return res.status(400).json({
          success: false,
          message: 'Invalid Razorpay payment signature.'
        });
      }

      const rzpInstance = getRazorpayInstance();
      rzpPayment = await rzpInstance.payments.fetch(String(razorpayPaymentId));
      const expectedPaise = Math.round(pricing.totalAmount * 100);

      if (
        !rzpPayment ||
        rzpPayment.order_id !== String(razorpayOrderId) ||
        String(rzpPayment.currency).toUpperCase() !== 'INR' ||
        Number(rzpPayment.amount) < expectedPaise
      ) {
        return res.status(400).json({
          success: false,
          message: 'Razorpay payment could not be confirmed for the full order amount.'
        });
      }

      if (rzpPayment.status === 'authorized') {
        try {
          rzpPayment =
            (await rzpInstance.payments.capture(String(razorpayPaymentId), expectedPaise, 'INR')) ||
            (await rzpInstance.payments.fetch(String(razorpayPaymentId)));
        } catch {
          rzpPayment = await rzpInstance.payments.fetch(String(razorpayPaymentId));
        }
      }

      if (rzpPayment.status !== 'captured') {
        return res.status(400).json({
          success: false,
          message: 'Razorpay payment has not been captured yet.'
        });
      }

      finalPaymentStatus = 'Paid';
    }

    const order = await createOrderWithStockDecrement({
      userId: req.user._id,
      validatedItems: pricing.validatedItems,
      cleanAddress: pricing.cleanAddress,
      finalPaymentMethod,
      finalPaymentStatus,
      razorpayOrderId: req.body.razorpayOrderId || '',
      razorpayPaymentId: req.body.razorpayPaymentId || '',
      razorpaySignature: req.body.razorpaySignature || '',
      subtotal: pricing.subtotal,
      couponCode: pricing.couponCode,
      couponDiscount: pricing.couponDiscount,
      shippingCharge: pricing.shippingCharge,
      extraFees: pricing.extraFees,
      extraFeesTotal: pricing.extraFeesTotal,
      totalAmount: pricing.totalAmount,
      deliveryDays: pricing.deliveryDays,
      estimatedDeliveryDate: pricing.estimatedDeliveryDate,
      zoneName: pricing.zoneName,
      isExpress: Boolean(isExpress),
    });

    if (finalPaymentMethod === 'Razorpay' && req.body.razorpayOrderId) {
      await Payment.findOneAndUpdate(
        { razorpayOrderId: String(req.body.razorpayOrderId) },
        {
          $set: {
            user: req.user._id,
            order: order._id,
            razorpayPaymentId: String(req.body.razorpayPaymentId),
            paymentMethod: normalizeRazorpayMethod(rzpPayment),
            status: 'CAPTURED',
            transactionTimestamp: new Date(),
          },
        },
        { upsert: true }
      );
    }

    res.status(201).json({ success: true, order });
  } catch (error) {
    const statusCode = error?.statusCode && error.statusCode >= 400 && error.statusCode < 600 ? error.statusCode : 400;
    res.status(statusCode).json({ success: false, message: error.message });
  }
};

/* ── GET /api/orders/mine (User — own orders) ── */
const getMyOrders = async (req, res) => {
  try {
    const orders = await Order.find({ user: req.user._id })
      .populate('items.product', 'name image')
      .populate('courierId')
      .sort({ createdAt: -1 });
    res.status(200).json({ success: true, orders });
  } catch (error) {
    return sendServerError(res, error, 'Failed to load orders');
  }
};

/* ── GET /api/orders (Admin — all orders with status/search filters) ── */
const getAllOrders = async (req, res) => {
  try {
    const { status, page = 1, limit = 1000, search, courierPartner, paymentStatus } = req.query;
    const filter = {};

    // Map query status parameter
    if (status) {
      if (status === 'Pending') {
        filter.orderStatus = mongoose.trusted({ $in: ['Placed', 'Confirmed', 'Pending'] });
      } else if (status === 'Delayed' || status === 'Delivery Delayed') {
        filter.$or = [{ orderStatus: 'Delayed' }, { delayDays: mongoose.trusted({ $gt: 0 }) }];
      } else {
        filter.orderStatus = status;
      }
    }

    if (courierPartner) {
      filter.courierPartner = courierPartner;
    }

    if (paymentStatus) {
      filter.paymentStatus = paymentStatus;
    }

    // Dynamic search filtering
    if (search && typeof search === 'string' && search.trim()) {
      const term = asCleanString(search, 120);
      const safeTerm = escapeRegex(term);
      const isObjId = mongoose.Types.ObjectId.isValid(term) && term.length === 24;
      filter.$or = [
        ...(isObjId ? [{ _id: new mongoose.Types.ObjectId(term) }] : []),
        { orderNumber: mongoose.trusted({ $regex: safeTerm, $options: 'i' }) },
        { trackingNumber: mongoose.trusted({ $regex: safeTerm, $options: 'i' }) },
        { customerPincode: mongoose.trusted({ $regex: safeTerm, $options: 'i' }) },
        { city: mongoose.trusted({ $regex: safeTerm, $options: 'i' }) },
        { state: mongoose.trusted({ $regex: safeTerm, $options: 'i' }) },
        { 'shippingAddress.fullName': mongoose.trusted({ $regex: safeTerm, $options: 'i' }) },
        { 'shippingAddress.mobile': mongoose.trusted({ $regex: safeTerm, $options: 'i' }) },
        { 'shippingAddress.city': mongoose.trusted({ $regex: safeTerm, $options: 'i' }) }
      ];
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(Math.max(1, parseInt(limit, 10) || 1000), 1000);
    const skip = (pageNum - 1) * limitNum;
    const [total, orders] = await Promise.all([
      Order.countDocuments(filter),
      Order.find(filter)
        .populate('user', 'fullName email mobile')
        .populate('items.product', 'name image')
        .populate('courierId')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .lean(),
    ]);

    res.status(200).json({ success: true, total, orders });
  } catch (error) {
    return sendServerError(res, error, 'Failed to load orders');
  }
};

/* ── GET /api/orders/:id ── */
const getOrder = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid order ID' });
    }
    const order = await Order.findById(req.params.id)
      .populate('user', 'fullName email mobile')
      .populate('items.product', 'name image price')
      .populate('courierId');

    if (!order) return res.status(404).json({ success: false, message: 'Order not found' });

    // Only admin/subadmin or owner can see it
    const orderUserId = order.user?._id ? order.user._id.toString() : (order.user ? order.user.toString() : null);
    const isAdminOrSubAdmin = req.user.role === 'admin' || (req.user.role === 'subadmin' && (req.user.allowedTabs?.includes('orders') || req.user.allowedTabs?.includes('revenue')));
    if (!orderUserId || (orderUserId !== req.user._id.toString() && !isAdminOrSubAdmin)) {
      return res.status(403).json({ success: false, message: 'Not authorized to view this order' });
    }

    res.status(200).json({ success: true, order });
  } catch (error) {
    return sendServerError(res, error, 'Failed to load orders');
  }
};

/* ── PUT /api/orders/:id/status (Admin - Status Update) ── */
const updateOrderStatus = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid order ID' });
    }
    const { orderStatus, paymentStatus, trackingNumber, notes, cancellationReason, returnReason } = req.body;
    
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ success: false, message: 'Order not found' });

    if (orderStatus) order.orderStatus = orderStatus;
    if (paymentStatus) order.paymentStatus = paymentStatus;
    if (trackingNumber) order.trackingNumber = trackingNumber;

    // Date & Workflow handling
    if (orderStatus === 'Packed') {
      order.orderStatus = 'Packed';
    } else if (orderStatus === 'Shipped') {
      order.shippingDate = order.shippingDate || new Date();
    } else if (orderStatus === 'Delivered') {
      order.deliveredDate = new Date();
      order.actualDeliveryDate = new Date();
      if (order.paymentMethod === 'COD') {
        order.paymentStatus = 'Paid';
      }
    } else if (orderStatus === 'Cancelled') {
      order.cancelledDate = new Date();
      order.cancelledBy = req.user?.role === 'admin' || req.user?.role === 'subadmin' ? 'Admin' : 'Customer';
      if (cancellationReason || notes) {
        order.cancellationReason = cancellationReason || notes;
      }
      await restoreOrderStock(order);
    } else if (orderStatus === 'Returned') {
      order.returnDate = new Date();
      order.returnRequestDate = order.returnRequestDate || new Date();
      order.returnStatus = 'Requested';
      if (returnReason || notes) {
        order.returnReason = returnReason || notes;
      }
    }

    // Save history log
    if (orderStatus) {
      order.trackingHistory.push({
        status: orderStatus,
        notes: notes || `Order status updated to: ${orderStatus}`
      });
    }

    await order.save();
    await upsertBillFromOrder(order);

    emitUpdate('orders_update', { action: 'status_change', orderId: order._id, orderStatus: order.orderStatus });
    if (orderStatus) {
      notifyCustomer(order, orderStatus);
    }
    res.status(200).json({ success: true, order });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

/* ── PUT /api/orders/:id/courier (Admin - Assign Courier & Ship) ── */
const assignCourier = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid order ID' });
    }
    const { courierId, courierPartner, trackingNumber, shippingDate, expectedDeliveryDate } = req.body;

    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ success: false, message: 'Order not found' });

    let partnerName = courierPartner;
    if (courierId) {
      const courier = await CourierPartner.findById(courierId);
      if (courier) {
        order.courierId = courier._id;
        partnerName = courier.name;
      }
    }

    if (partnerName) {
      order.courierPartner = partnerName;
    }

    order.trackingNumber = trackingNumber || order.trackingNumber || '';
    if (shippingDate) order.shippingDate = new Date(shippingDate);
    else order.shippingDate = order.shippingDate || new Date();

    if (expectedDeliveryDate) {
      order.expectedDeliveryDate = new Date(expectedDeliveryDate);
      order.estimatedDeliveryDate = new Date(expectedDeliveryDate);
    }

    order.orderStatus = 'Shipped';
    
    order.trackingHistory.push({
      status: 'Shipped',
      notes: `Shipped via ${order.courierPartner || 'Courier'}. Tracking ID: ${order.trackingNumber || 'N/A'}`
    });

    await order.save();

    emitUpdate('orders_update', { action: 'courier_assigned', orderId: order._id });
    notifyCustomer(order, 'Shipped');
    res.json({ success: true, order, message: 'Courier assigned and order marked as Shipped' });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

/* ── PUT /api/orders/:id/delay (Admin - Delay Order) ── */
const markDelayed = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid order ID' });
    }
    const { delayDays, delayReason, delayMessage } = req.body;

    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ success: false, message: 'Order not found' });

    const oldDeliveryDate = new Date(order.estimatedDeliveryDate);
    const addedTime = Number(delayDays) * 24 * 60 * 60 * 1000;
    const newDeliveryDate = new Date(oldDeliveryDate.getTime() + addedTime);

    order.delayDays = (order.delayDays || 0) + Number(delayDays);
    order.delayReason = delayReason || 'Courier Delay';
    order.delayMessage = delayMessage || '';
    order.estimatedDeliveryDate = newDeliveryDate;
    
    // Push to delay history
    order.delayHistory.push({
      delayDays: Number(delayDays),
      delayReason: delayReason || 'Courier Delay',
      delayMessage: delayMessage || '',
      oldDeliveryDate,
      newDeliveryDate
    });

    // Push tracking record
    order.trackingHistory.push({
      status: 'Delayed',
      notes: `Delivery delayed by ${delayDays} days. Reason: ${delayReason}. New Est Date: ${newDeliveryDate.toLocaleDateString()}`
    });

    await order.save();

    emitUpdate('orders_update', { action: 'order_delayed', orderId: order._id });
    notifyCustomer(order, 'Delayed', { days: delayDays });
    res.json({ success: true, order, message: 'Order flagged as delayed' });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

/* ── PUT /api/orders/:id/edit (Admin - Edit Order Properties) ── */
const editOrder = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid order ID' });
    }
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ success: false, message: 'Order not found' });

    const fieldsToUpdate = [
      'estimatedDeliveryDate',
      'deliveryDays',
      'shippingCharge',
      'totalAmount',
      'shippingAddress'
    ];

    fieldsToUpdate.forEach(f => {
      if (req.body[f] !== undefined) {
        order[f] = req.body[f];
      }
    });

    await order.save();
    await upsertBillFromOrder(order);
    emitUpdate('orders_update', { action: 'edit_order', orderId: order._id });
    res.json({ success: true, order, message: 'Order updated successfully' });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

/* ── PUT /api/orders/:id/user-status (User — Cancel/Return) ── */
const updateUserOrderStatus = async (req, res) => {
  try {
    const { status } = req.body;

    if (!['Cancelled', 'Returned'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status request' });
    }

    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid order ID' });
    }
    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    if (!order.user || order.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized to modify this order' });
    }

    if (status === 'Cancelled') {
      if (!['Placed', 'Confirmed'].includes(order.orderStatus)) {
        return res.status(400).json({ success: false, message: 'Order cannot be cancelled at this stage' });
      }
      order.orderStatus = 'Cancelled';
      order.trackingHistory.push({
        status: 'Cancelled',
        notes: 'Order cancelled by customer.'
      });
      await restoreOrderStock(order);
    }

    if (status === 'Returned') {
      if (order.orderStatus !== 'Delivered') {
        return res.status(400).json({ success: false, message: 'Order can only be returned after delivery' });
      }

      const { returnReason, returnImage, refundMethod, bankDetails } = req.body;

      if (!returnReason || !returnReason.trim()) {
        return res.status(400).json({ success: false, message: 'Reason for return is required' });
      }

      if (!returnImage || !returnImage.trim() || !isSafeMediaUrl(returnImage)) {
        return res.status(400).json({ success: false, message: 'A valid product condition image is required' });
      }

      if (!['Original', 'Bank'].includes(refundMethod)) {
        return res.status(400).json({ success: false, message: 'Invalid refund method specified' });
      }

      if (refundMethod === 'Bank') {
        if (!bankDetails || 
            !bankDetails.accountHolderName?.trim() || 
            !bankDetails.bankName?.trim() || 
            !bankDetails.accountNumber?.trim() || 
            !bankDetails.ifscCode?.trim()) {
          return res.status(400).json({ success: false, message: 'All bank transfer fields (account holder, bank name, account number, IFSC code) are required' });
        }
        order.bankDetails = {
          accountHolderName: bankDetails.accountHolderName.trim(),
          bankName: bankDetails.bankName.trim(),
          accountNumber: bankDetails.accountNumber.trim(),
          ifscCode: bankDetails.ifscCode.trim()
        };
      }

      order.returnReason = returnReason.trim();
      order.returnImage = returnImage.trim();
      order.refundMethod = refundMethod;
      order.orderStatus = 'Returned';
      order.trackingHistory.push({
        status: 'Returned',
        notes: `Return requested by customer. Reason: ${returnReason.trim()}. Refund Method: ${refundMethod}`
      });
    }

    await order.save();
    await upsertBillFromOrder(order);
    emitUpdate('orders_update', { action: 'user_status_change', orderId: order._id, orderStatus: order.orderStatus });
    notifyCustomer(order, status);
    res.status(200).json({ success: true, order });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

/* ── PUT /api/orders/:id/reject-return (Admin - Reject Return) ── */
const rejectReturn = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid order ID' });
    }
    const { reason } = req.body;

    if (!reason || !reason.trim()) {
      return res.status(400).json({ success: false, message: 'Reason for return rejection is required' });
    }

    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ success: false, message: 'Order not found' });

    if (order.orderStatus !== 'Returned') {
      return res.status(400).json({ success: false, message: 'Order does not have a pending return request' });
    }

    order.returnRejectReason = reason.trim();
    order.returnStatus = 'Rejected';
    order.orderStatus = 'Delivered'; // Revert back to Delivered
    order.trackingHistory.push({
      status: 'Delivered',
      notes: `Return request rejected by admin. Reason: ${reason.trim()}`
    });

    await order.save();
    await upsertBillFromOrder(order);

    emitUpdate('orders_update', { action: 'return_rejected', orderId: order._id, orderStatus: order.orderStatus });
    notifyCustomer(order, 'Return Rejected', { reason: reason.trim() });

    res.status(200).json({ success: true, order, message: 'Return request rejected successfully.' });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

module.exports = {
  createOrder,
  getMyOrders,
  getAllOrders,
  getOrder,
  updateOrderStatus,
  updateUserOrderStatus,
  assignCourier,
  markDelayed,
  editOrder,
  rejectReturn
};
