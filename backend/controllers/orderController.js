const mongoose = require('mongoose');
const Order = require('../models/Order');
const Product = require('../models/Product');
const Coupon = require('../models/Coupon');
const DeliveryZone = require('../models/DeliveryZone');
const DeliverySettings = require('../models/DeliverySettings');
const CourierPartner = require('../models/CourierPartner');
const ExtraFee = require('../models/ExtraFee');
const { calculateExtraFees } = require('../models/ExtraFee');
const { emitUpdate } = require('../config/socket');
const { notifyCustomer } = require('../utils/notifier');
const { escapeRegex, isValidObjectId, isSafeMediaUrl, asCleanString } = require('../utils/securityHelpers');
const { isValidProductSlug } = require('../utils/productSlug');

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
      return res.status(400).json({
        success: false,
        message: 'Delivery address is incomplete. Please ensure name, mobile, address, city, state, and pincode are filled.'
      });
    }

    // 0. STOCK, QUANTITY & AUTHORITATIVE PRICE VALIDATION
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
        return res.status(400).json({ success: false, message: 'Invalid product in order items.' });
      }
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
        product: prod._id,
        name: prod.name,
        image: prod.image || asCleanString(item.image, 500),
        quantity: requestedQty,
        price: authoritativePrice
      });

      verifiedSubtotal += authoritativePrice * requestedQty;
    }

    const subtotal = verifiedSubtotal;

    // 1. Resolve Delivery Settings and Shipping Charge
    let settings = await DeliverySettings.findOne();
    if (!settings) {
      settings = await DeliverySettings.create({ shippingCharge: 0, freeDeliveryMinOrder: 0 });
    }

    const useCustomDefaultShipping = Boolean(settings.isCustomShippingConfigured);
    let shippingCharge = useCustomDefaultShipping ? Math.max(0, Number(settings.shippingCharge) || 0) : 0;

    // 2. Automatic Delivery & Fee Calculation based on Pincode / District Zone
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

    const finalPaymentMethod = (paymentMethod || '').toLowerCase() === 'razorpay' ? 'Razorpay' : 'COD';

    // 3b. Calculate active extra fees (platform/extra fees + COD fee if COD) authoritatively from DB
    const activeExtraFees = await ExtraFee.find({ isActive: true }).sort({ createdAt: 1 }).lean();
    const { breakdown: rawExtraFees, total: extraFeesTotal } = calculateExtraFees(
      subtotal,
      activeExtraFees,
      finalPaymentMethod
    );
    const extraFees = rawExtraFees
      .filter((fee) => fee.amount > 0)
      .map(({ name, type, value, amount }) => ({ name, type, value, amount }));

    const totalAmount = Math.max(0, subtotal - couponDiscount + shippingCharge + extraFeesTotal);
    const newOrderId = new mongoose.Types.ObjectId();
    const orderNumber = `RoBo-IND-${newOrderId.toString().slice(-6).toUpperCase()}`;

    // Cryptographic signature & payment verification for Razorpay payment
    const crypto = require('crypto');
    const { getRazorpayInstance } = require('./paymentController');
    let finalPaymentStatus = 'Pending';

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

      // Prevent reusing a payment ID across multiple orders
      const duplicatePaymentOrder = await Order.findOne({ razorpayPaymentId: String(razorpayPaymentId) }).select('_id');
      if (duplicatePaymentOrder) {
        return res.status(409).json({
          success: false,
          message: 'This payment has already been recorded for an existing order.'
        });
      }

      // Verify payment status and amount directly with Razorpay
      const rzpInstance = getRazorpayInstance();
      const rzpPayment = await rzpInstance.payments.fetch(String(razorpayPaymentId));
      const expectedPaise = Math.round(totalAmount * 100);

      if (
        !rzpPayment ||
        rzpPayment.order_id !== String(razorpayOrderId) ||
        !['captured', 'authorized'].includes(rzpPayment.status) ||
        Number(rzpPayment.amount) < expectedPaise
      ) {
        return res.status(400).json({
          success: false,
          message: 'Razorpay payment could not be confirmed for the full order amount.'
        });
      }

      finalPaymentStatus = 'Paid';
    }

    // 4. Create the Order
    const order = await Order.create({
      _id: newOrderId,
      orderNumber,
      user: req.user._id,
      items: validatedItems,
      shippingAddress: cleanAddress,
      paymentMethod: finalPaymentMethod,
      paymentStatus: finalPaymentStatus,
      razorpayOrderId: req.body.razorpayOrderId || '',
      razorpayPaymentId: req.body.razorpayPaymentId || '',
      razorpaySignature: req.body.razorpaySignature || '',
      subtotal,
      couponCode: validCoupon ? validCoupon.code : '',
      couponDiscount,
      shippingCharge,
      extraFees,
      extraFeesTotal,
      totalAmount,
      deliveryDays,
      estimatedDeliveryDate,
      deliveryZone: zoneName,
      customerPincode: targetPincode,
      city: cleanAddress.city,
      state: cleanAddress.state,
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

    for (const item of validatedItems) {
      const updatedProd = await Product.findOneAndUpdate(
        { _id: item.product, stockQty: mongoose.trusted({ $gte: item.quantity }) },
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

      // Auto update stock enum string without full-document re-validation on legacy products
      const nextStockStatus =
        updatedProd.stockQty === 0
          ? 'Out of Stock'
          : updatedProd.stockQty <= 5
            ? 'Limited'
            : 'In Stock';

      if (updatedProd.stock !== nextStockStatus) {
        await Product.findByIdAndUpdate(updatedProd._id, { $set: { stock: nextStockStatus } });
      }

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
    res.status(500).json({ success: false, message: error.message });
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
