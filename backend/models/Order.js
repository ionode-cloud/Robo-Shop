const mongoose = require('mongoose');

const orderItemSchema = new mongoose.Schema({
  product: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: true,
  },
  name: { type: String, required: true },
  image: { type: String },
  price: { type: Number, required: true },
  quantity: { type: Number, required: true, min: 1 },
});

const addressSchema = new mongoose.Schema({
  fullName: { type: String, required: true },
  mobile: { type: String, required: true },
  addressLine: { type: String, required: true },
  city: { type: String, required: true },
  state: { type: String, required: true },
  pincode: { type: String, required: true },
});

const orderSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    items: [orderItemSchema],
    shippingAddress: addressSchema,
    paymentMethod: {
      type: String,
      enum: ['COD', 'UPI', 'Card', 'NetBanking'],
      default: 'COD',
    },
    paymentStatus: {
      type: String,
      enum: ['Pending', 'Paid', 'Failed', 'Refunded'],
      default: 'Pending',
    },
    orderStatus: {
      type: String,
      enum: ['Placed', 'Confirmed', 'Processing', 'Packed', 'Shipped', 'Out for Delivery', 'Delivered', 'Delayed', 'Cancelled', 'Returned'],
      default: 'Placed',
    },
    subtotal: { type: Number, required: true },
    couponCode: { type: String, default: '' },
    couponDiscount: { type: Number, default: 0 },
    shippingCharge: { type: Number, default: 0 },
    totalAmount: { type: Number, required: true },
    notes: { type: String, default: '' },
    
    // Delivery Management & Estimated Calculations
    orderDate: { type: Date, default: Date.now },
    estimatedDeliveryDate: { type: Date },
    actualDeliveryDate: { type: Date },
    deliveryDays: { type: Number, default: 4 },
    delayDays: { type: Number, default: 0 },
    delayReason: { type: String, default: '' },
    delayMessage: { type: String, default: '' },
    courierPartner: { type: String, default: '' },
    courierId: { type: mongoose.Schema.Types.ObjectId, ref: 'CourierPartner' },
    trackingNumber: { type: String, default: '' },
    deliveryZone: { type: String, default: '' },
    customerPincode: { type: String, default: '' },
    city: { type: String, default: '' },
    state: { type: String, default: '' },
    isExpress: { type: Boolean, default: false },

    // Tracking & Delay logs
    trackingHistory: [
      {
        status: { type: String },
        updatedAt: { type: Date, default: Date.now },
        notes: { type: String, default: '' }
      }
    ],
    delayHistory: [
      {
        delayDays: { type: Number },
        delayReason: { type: String },
        delayMessage: { type: String },
        oldDeliveryDate: { type: Date },
        newDeliveryDate: { type: Date },
        updatedAt: { type: Date, default: Date.now }
      }
    ],
    returnReason: { type: String, default: '' },
    returnImage: { type: String, default: '' },
    returnRejectReason: { type: String, default: '' },
    refundMethod: { type: String, enum: ['Original', 'Bank'], default: 'Original' },
    bankDetails: {
      accountHolderName: { type: String, default: '' },
      bankName: { type: String, default: '' },
      accountNumber: { type: String, default: '' },
      ifscCode: { type: String, default: '' }
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Order', orderSchema);
