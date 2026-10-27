const Order = require('../models/Order');
const Product = require('../models/Product');
const Coupon = require('../models/Coupon');
const DeliveryZone = require('../models/DeliveryZone');
const DeliverySettings = require('../models/DeliverySettings');
const CourierPartner = require('../models/CourierPartner');
const { emitUpdate } = require('../config/socket');
const { notifyCustomer } = require('../utils/notifier');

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
    }
  }
  order.isStockRestored = true;
};

/* ── POST /api/orders (User - Create Order) ── */
const createOrder = async (req, res) => {
  try {
    const { items, shippingAddress, paymentMethod, couponCode, isExpress = false } = req.body;

    if (!items || items.length === 0) {
      return res.status(400).json({ success: false, message: 'No order items' });
    }

    // 0. STOCK, QUANTITY & AUTHORITATIVE PRICE VALIDATION
    let verifiedSubtotal = 0;
    const validatedItems = [];

    for (const item of items) {
      if (!item.product) {
        return res.status(400).json({ success: false, message: 'Invalid product in order items.' });
      }
      const prod = await Product.findById(item.product);
      if (!prod) {
        return res.status(400).json({ success: false, message: 'Product not found.' });
      }

      const requestedQty = Math.max(1, parseInt(item.quantity, 10) || 1);

      // Out of stock or Insufficient stock check
      const currentStock = prod.stockQty !== undefined ? prod.stockQty : 0;
      if (currentStock <= 0 || prod.stock === 'Out of Stock') {
        return res.status(400).json({
          success: false,
          message: `Out of Stock: Product '${prod.name}' is out of stock.`
        });
      }

      if (currentStock < requestedQty) {
        return res.status(400).json({
          success: false,
          message: `Only ${currentStock} items are available in stock for '${prod.name}'.`
        });
      }

      // Determine authoritative price from database (prevents price tampering)
      let authoritativePrice = Number(prod.price);
      if (item.side || item.variant) {
        const variantName = item.side || item.variant;
        const matchingSide = (prod.sides || []).find(s => s.name === variantName);
        if (matchingSide && matchingSide.price !== undefined && matchingSide.price !== null) {
          authoritativePrice = Number(matchingSide.price);
        }
      }

      validatedItems.push({
        ...item,
        quantity: requestedQty,
        price: authoritativePrice
      });

      verifiedSubtotal += authoritativePrice * requestedQty;
    }

    const subtotal = verifiedSubtotal;

    // 1. Resolve Delivery Settings and Shipping Charge
    let settings = await DeliverySettings.findOne();
    if (!settings) {
      settings = await DeliverySettings.create({});
    }

    let shippingCharge = settings.shippingCharge;
    if (subtotal >= settings.freeDeliveryMinOrder) {
      shippingCharge = 0; // FREE Delivery threshold reached
    }

    // 2. Automatic Delivery & Fee Calculation based on Pincode / District Zone
    const targetPincode = (shippingAddress?.pincode || '').trim();
    let deliveryDays = settings.standardDeliveryDays;
    let zoneName = 'Rest of India';

    if (targetPincode) {
      const zone = await DeliveryZone.findOne({ pincode: targetPincode, isActive: true });
      if (zone) {
        deliveryDays = zone.deliveryDays;
        if (zone.deliveryFee !== undefined && zone.deliveryFee !== null) {
          shippingCharge = zone.deliveryFee;
        }
        zoneName = zone.district ? `${zone.district}, ${zone.state}` : zone.state;
      }
    }

    if (subtotal >= settings.freeDeliveryMinOrder) {
      shippingCharge = 0; // FREE Delivery threshold reached
    }

    // Adjust if Express Shipping is chosen
    if (isExpress) {
      deliveryDays = Math.max(1, settings.expressDeliveryDays);
    }

    const estimatedDeliveryDate = new Date(Date.now() + deliveryDays * 24 * 60 * 60 * 1000);

    // 3. Validate & calculate coupon discount dynamically on the backend
    let couponDiscount = 0;
    let validCoupon = null;
    if (couponCode) {
      validCoupon = await Coupon.findOne({ code: String(couponCode).trim().toUpperCase(), isActive: true });
      if (validCoupon) {
        const val = validCoupon.value !== undefined ? validCoupon.value : validCoupon.discount;
        if (validCoupon.type === 'fixed') {
          couponDiscount = Math.min(val, subtotal);
        } else {
          couponDiscount = Math.round((subtotal * val) / 100);
        }
      }
    }

    const totalAmount = subtotal - couponDiscount + shippingCharge;
    const mongoose = require('mongoose');
    const newOrderId = new mongoose.Types.ObjectId();
    const orderNumber = `RoBo-IND-${newOrderId.toString().slice(-6).toUpperCase()}`;

    // Cryptographic signature verification for Razorpay payment
    const crypto = require('crypto');
    const finalPaymentMethod = (paymentMethod || '').toLowerCase() === 'razorpay' ? 'Razorpay' : 'COD';
    let finalPaymentStatus = 'Pending';

    if (finalPaymentMethod === 'Razorpay') {
      const { razorpayOrderId, razorpayPaymentId, razorpaySignature } = req.body;
      const keySecret = process.env.RAZORPAY_KEY_SECRET;

      if (razorpayOrderId && razorpayPaymentId && razorpaySignature && keySecret) {
        const expectedSig = crypto
          .createHmac('sha256', keySecret)
          .update(`${razorpayOrderId}|${razorpayPaymentId}`)
          .digest('hex');

        const expBuf = Buffer.from(expectedSig, 'utf8');
        const actBuf = Buffer.from(String(razorpaySignature), 'utf8');

        if (expBuf.length === actBuf.length && crypto.timingSafeEqual(expBuf, actBuf)) {
          finalPaymentStatus = 'Paid';
        }
      }
    }

    // 4. Create the Order
    const order = await Order.create({
      _id: newOrderId,
      orderNumber,
      user: req.user._id,
      items: validatedItems,
      shippingAddress,
      paymentMethod: finalPaymentMethod,
      paymentStatus: finalPaymentStatus,
      razorpayOrderId: req.body.razorpayOrderId || '',
      razorpayPaymentId: req.body.razorpayPaymentId || '',
      razorpaySignature: req.body.razorpaySignature || '',
      subtotal,
      couponCode: validCoupon ? validCoupon.code : '',
      couponDiscount,
      shippingCharge,
      totalAmount,
      deliveryDays,
      estimatedDeliveryDate,
      deliveryZone: zoneName,
      customerPincode: targetPincode,
      city: shippingAddress?.city || '',
      state: shippingAddress?.state || '',
      isExpress,
      trackingHistory: [
        {
          status: 'Placed',
          notes: finalPaymentMethod === 'Razorpay' 
            ? 'Order placed successfully via Razorpay Online Payment.' 
            : 'Your order has been placed successfully via Cash on Delivery.'
        }
      ]
    });

    // 5. Decrement stock quantity atomically for each ordered item with race condition protection
    const { createLowStockNotification } = require('./notificationController');
    const decrementedItems = [];

    for (const item of items) {
      const updatedProd = await Product.findOneAndUpdate(
        { _id: item.product, stockQty: { $gte: item.quantity } },
        { $inc: { stockQty: -item.quantity } },
        { new: true }
      );

      if (!updatedProd) {
        // Rollback any previously decremented items in this order loop
        for (const dec of decrementedItems) {
          await Product.findByIdAndUpdate(dec.product, { $inc: { stockQty: dec.quantity } });
        }
        await Order.findByIdAndDelete(newOrderId);
        return res.status(400).json({
          success: false,
          message: 'Stock reservation failed due to concurrent order updates. Please try again.'
        });
      }

      decrementedItems.push(item);

      // Auto update stock enum string
      if (updatedProd.stockQty === 0) {
        updatedProd.stock = 'Out of Stock';
      } else if (updatedProd.stockQty <= 5) {
        updatedProd.stock = 'Limited';
      } else {
        updatedProd.stock = 'In Stock';
      }
      await updatedProd.save();

      // Trigger Low Stock Notification if stock <= 5 or === 0
      await createLowStockNotification(updatedProd, updatedProd.stockQty);
    }

    emitUpdate('orders_update', { action: 'create', orderId: order._id });
    emitUpdate('products_update', { action: 'stock_change' });
    notifyCustomer(order, 'Confirmed');

    res.status(201).json({ success: true, order });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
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
    res.status(500).json({ success: false, message: error.message });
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
        filter.orderStatus = { $in: ['Placed', 'Confirmed', 'Pending'] };
      } else if (status === 'Delayed' || status === 'Delivery Delayed') {
        filter.$or = [{ orderStatus: 'Delayed' }, { delayDays: { $gt: 0 } }];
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
    if (search) {
      const term = search.trim();
      const mongoose = require('mongoose');
      const isObjectId = mongoose.Types.ObjectId.isValid(term) && term.length === 24;
      filter.$or = [
        ...(isObjectId ? [{ _id: new mongoose.Types.ObjectId(term) }] : []),
        { orderNumber: { $regex: term, $options: 'i' } },
        { trackingNumber: { $regex: term, $options: 'i' } },
        { customerPincode: { $regex: term, $options: 'i' } },
        { city: { $regex: term, $options: 'i' } },
        { state: { $regex: term, $options: 'i' } },
        { 'shippingAddress.fullName': { $regex: term, $options: 'i' } },
        { 'shippingAddress.mobile': { $regex: term, $options: 'i' } },
        { 'shippingAddress.city': { $regex: term, $options: 'i' } }
      ];
    }

    const skip = (Number(page) - 1) * Number(limit);
    const total = await Order.countDocuments(filter);
    
    const orders = await Order.find(filter)
      .populate('user', 'fullName email mobile')
      .populate('items.product', 'name image')
      .populate('courierId')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit));

    res.status(200).json({ success: true, total, orders });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/* ── GET /api/orders/:id ── */
const getOrder = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id)
      .populate('user', 'fullName email mobile')
      .populate('items.product', 'name image price')
      .populate('courierId');

    if (!order) return res.status(404).json({ success: false, message: 'Order not found' });

    // Only admin or owner can see it
    const orderUserId = order.user?._id ? order.user._id.toString() : (order.user ? order.user.toString() : null);
    if (!orderUserId || (orderUserId !== req.user._id.toString() && req.user.role !== 'admin')) {
      return res.status(403).json({ success: false, message: 'Not authorized to view this order' });
    }

    res.status(200).json({ success: true, order });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/* ── PUT /api/orders/:id/status (Admin - Status Update) ── */
const updateOrderStatus = async (req, res) => {
  try {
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
      order.cancelledBy = req.user?.role === 'admin' ? 'Admin' : 'Customer';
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

    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    if (order.user.toString() !== req.user._id.toString()) {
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

      if (!returnImage || !returnImage.trim()) {
        return res.status(400).json({ success: false, message: 'Mandatory product condition image is required' });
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
