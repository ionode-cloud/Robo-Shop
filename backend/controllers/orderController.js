const Order = require('../models/Order');
const Product = require('../models/Product');
const Coupon = require('../models/Coupon');
const DeliveryZone = require('../models/DeliveryZone');
const DeliverySettings = require('../models/DeliverySettings');
const CourierPartner = require('../models/CourierPartner');
const { emitUpdate } = require('../config/socket');
const { notifyCustomer } = require('../utils/notifier');

/* ── POST /api/orders (User - Create Order) ── */
const createOrder = async (req, res) => {
  try {
    const { items, shippingAddress, paymentMethod, couponCode, isExpress = false } = req.body;

    if (!items || items.length === 0) {
      return res.status(400).json({ success: false, message: 'No order items' });
    }

    const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

    // 1. Resolve Delivery Settings and Shipping Charge
    let settings = await DeliverySettings.findOne();
    if (!settings) {
      settings = await DeliverySettings.create({});
    }

    let shippingCharge = settings.shippingCharge;
    if (subtotal >= settings.freeDeliveryMinOrder) {
      shippingCharge = 0; // FREE Delivery threshold reached
    }

    // 2. Automatic Delivery Calculation based on Pincode / Zone
    const targetPincode = (shippingAddress?.pincode || '').trim();
    let deliveryDays = settings.standardDeliveryDays;
    let zoneName = 'Rest of India';

    if (targetPincode) {
      const zone = await DeliveryZone.findOne({ pincode: targetPincode, isActive: true });
      if (zone) {
        deliveryDays = zone.deliveryDays;
        zoneName = zone.state;
      }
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
      validCoupon = await Coupon.findOne({ code: couponCode.trim().toUpperCase(), isActive: true });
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

    // 4. Create the Order
    const order = await Order.create({
      user: req.user._id,
      items,
      shippingAddress,
      paymentMethod,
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
          notes: 'Your order has been placed successfully.'
        }
      ]
    });

    // 5. Decrement stock quantity for each ordered item
    for (const item of items) {
      const prod = await Product.findById(item.product);
      if (prod) {
        let newQty = (prod.stockQty || 0) - item.quantity;
        if (newQty < 0) newQty = 0;
        prod.stockQty = newQty;
        
        // Auto update stock status string
        if (newQty === 0) {
          prod.stock = 'Out of Stock';
        } else if (newQty <= 5) {
          prod.stock = 'Limited';
        } else {
          prod.stock = 'In Stock';
        }
        await prod.save();
      }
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

/* ── GET /api/orders (Admin — all orders) ── */
const getAllOrders = async (req, res) => {
  try {
    const { status, page = 1, limit = 20, search } = req.query;
    const filter = {};

    // Map query status parameter
    if (status) {
      if (status === 'Pending') {
        filter.orderStatus = { $in: ['Placed', 'Confirmed'] };
      } else if (status === 'Delayed') {
        filter.delayDays = { $gt: 0 };
      } else {
        filter.orderStatus = status;
      }
    }

    // Dynamic search filtering
    if (search) {
      filter.$or = [
        { _id: { $regex: search, $options: 'i' } },
        { customerPincode: { $regex: search, $options: 'i' } },
        { city: { $regex: search, $options: 'i' } },
        { state: { $regex: search, $options: 'i' } }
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
    if (order.user._id.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    res.status(200).json({ success: true, order });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/* ── PUT /api/orders/:id/status (Admin - Status Update) ── */
const updateOrderStatus = async (req, res) => {
  try {
    const { orderStatus, paymentStatus, trackingNumber, notes } = req.body;
    
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ success: false, message: 'Order not found' });

    if (orderStatus) order.orderStatus = orderStatus;
    if (paymentStatus) order.paymentStatus = paymentStatus;
    if (trackingNumber) order.trackingNumber = trackingNumber;

    // Save history log
    if (orderStatus) {
      order.trackingHistory.push({
        status: orderStatus,
        notes: notes || `Order updated to: ${orderStatus}`
      });

      if (orderStatus === 'Delivered') {
        order.actualDeliveryDate = new Date();
      }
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

/* ── PUT /api/orders/:id/courier (Admin - Assign Courier) ── */
const assignCourier = async (req, res) => {
  try {
    const { courierId, trackingNumber } = req.body;

    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ success: false, message: 'Order not found' });

    const courier = await CourierPartner.findById(courierId);
    if (!courier) return res.status(404).json({ success: false, message: 'Courier partner not found' });

    order.courierId = courier._id;
    order.courierPartner = courier.name;
    order.trackingNumber = trackingNumber || '';
    order.orderStatus = 'Shipped';
    
    order.trackingHistory.push({
      status: 'Shipped',
      notes: `Shipped via ${courier.name}. Tracking ID: ${trackingNumber || 'N/A'}`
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
