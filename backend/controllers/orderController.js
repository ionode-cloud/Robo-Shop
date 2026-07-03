const Order = require('../models/Order');
const Product = require('../models/Product');
const DeliveryFee = require('../models/DeliveryFee');

/* ── POST /api/orders (User) ── */
const createOrder = async (req, res) => {
  try {
    const { items, shippingAddress, paymentMethod, couponCode } = req.body;

    if (!items || items.length === 0) {
      return res.status(400).json({ success: false, message: 'No order items' });
    }

    const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    
    // Query delivery charge dynamically for the selected shipping city
    const targetCity = (shippingAddress?.city || '').trim().toLowerCase();
    let feeConfig = null;
    if (targetCity) {
      feeConfig = await DeliveryFee.findOne({ city: targetCity, isActive: true });
    }
    if (!feeConfig) {
      feeConfig = await DeliveryFee.findOne({ city: 'default', isActive: true });
    }
    const shippingCharge = feeConfig ? feeConfig.fee : 100;

    // Validate and calculate coupon discount dynamically on the backend
    let couponDiscount = 0;
    let validCoupon = null;
    if (couponCode) {
      const Coupon = require('../models/Coupon');
      validCoupon = await Coupon.findOne({ code: couponCode.trim().toUpperCase(), isActive: true });
      if (validCoupon) {
        const val = validCoupon.value !== undefined ? validCoupon.value : validCoupon.discount;
        if (validCoupon.type === 'fixed') {
          couponDiscount = Math.min(val, subtotal);
        } else {
          couponDiscount = Math.round(subtotal * val / 100);
        }
      }
    }

    const totalAmount = subtotal - couponDiscount + shippingCharge;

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
    });

    // Decrement stock quantity for each ordered item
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
      .sort({ createdAt: -1 });
    res.status(200).json({ success: true, orders });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/* ── GET /api/orders (Admin — all orders) ── */
const getAllOrders = async (req, res) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    const filter = {};
    if (status) filter.orderStatus = status;

    const skip = (Number(page) - 1) * Number(limit);
    const total = await Order.countDocuments(filter);
    const orders = await Order.find(filter)
      .populate('user', 'fullName email mobile')
      .populate('items.product', 'name image')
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
      .populate('items.product', 'name image price');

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

/* ── PUT /api/orders/:id/status (Admin) ── */
const updateOrderStatus = async (req, res) => {
  try {
    const { orderStatus, paymentStatus, trackingNumber } = req.body;
    const order = await Order.findByIdAndUpdate(
      req.params.id,
      { orderStatus, paymentStatus, trackingNumber },
      { new: true, runValidators: true }
    );
    if (!order) return res.status(404).json({ success: false, message: 'Order not found' });
    res.status(200).json({ success: true, order });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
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
    }

    if (status === 'Returned') {
      if (order.orderStatus !== 'Delivered') {
        return res.status(400).json({ success: false, message: 'Order can only be returned after delivery' });
      }
      order.orderStatus = 'Returned';
    }

    await order.save();
    res.status(200).json({ success: true, order });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

module.exports = { createOrder, getMyOrders, getAllOrders, getOrder, updateOrderStatus, updateUserOrderStatus };
