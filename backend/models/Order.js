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
      enum: ['COD', 'Razorpay', 'UPI', 'Card', 'NetBanking'],
      default: 'COD',
    },
    razorpayOrderId: { type: String, default: '' },
    razorpayPaymentId: { type: String, default: '' },
    razorpaySignature: { type: String, default: '', select: false },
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
    orderNumber: { type: String, default: '' },
    subtotal: { type: Number, required: true },
    couponCode: { type: String, default: '' },
    couponDiscount: { type: Number, default: 0 },
    shippingCharge: { type: Number, default: 0 },
    extraFees: [
      {
        name: { type: String, required: true },
        type: { type: String, enum: ['fixed', 'percentage'], default: 'fixed' },
        value: { type: Number, default: 0 },
        amount: { type: Number, default: 0 },
      },
    ],
    extraFeesTotal: { type: Number, default: 0 },
    totalAmount: { type: Number, required: true },
    notes: { type: String, default: '' },
    
    // Delivery & Workflow Dates
    orderDate: { type: Date, default: Date.now },
    shippingDate: { type: Date },
    expectedDeliveryDate: { type: Date },
    estimatedDeliveryDate: { type: Date },
    deliveredDate: { type: Date },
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

    // Cancellation & Return workflow fields
    cancelledDate: { type: Date },
    cancelledBy: { type: String, default: '' },
    cancellationReason: { type: String, default: '' },
    returnRequestDate: { type: Date },
    returnDate: { type: Date },
    returnCompletedDate: { type: Date },
    returnReason: { type: String, default: '' },
    returnStatus: { type: String, enum: ['None', 'Requested', 'Approved', 'Rejected', 'Completed'], default: 'None' },
    refundStatus: { type: String, enum: ['N/A', 'Pending', 'Processed', 'Refunded'], default: 'N/A' },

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
    returnImage: { type: String, default: '' },
    returnRejectReason: { type: String, default: '' },
    refundMethod: { type: String, enum: ['Original', 'Bank'], default: 'Original' },
    bankDetails: {
      accountHolderName: { type: String, default: '' },
      bankName: { type: String, default: '' },
      accountNumber: { type: String, default: '' },
      ifscCode: { type: String, default: '' }
    },
    isStockRestored: { type: Boolean, default: false }
  },
  { timestamps: true }
);

orderSchema.index({ createdAt: -1 });
orderSchema.index({ user: 1, createdAt: -1 });
orderSchema.index({ orderStatus: 1, createdAt: -1 });
orderSchema.index({ paymentStatus: 1, createdAt: -1 });
orderSchema.index({ razorpayPaymentId: 1 });
orderSchema.index(
  { razorpayOrderId: 1 },
  {
    unique: true,
    partialFilterExpression: { razorpayOrderId: { $type: 'string', $gt: '' } },
  }
);

orderSchema.statics.migrateIndexes = async function () {
  if (!this.collection) return { migrated: false };

  let existingIndexes = [];
  try {
    existingIndexes = await this.collection.indexes();
  } catch (err) {
    if (err?.codeName === 'NamespaceNotFound' || err?.code === 26) {
      await this.createIndexes();
      return { migrated: true, freshCollection: true };
    }
    throw err;
  }

  for (const idx of existingIndexes) {
    if (
      idx.name === 'razorpayOrderId_1' &&
      (!idx.unique || idx.partialFilterExpression?.razorpayOrderId?.$gt !== '')
    ) {
      await this.collection.dropIndex('razorpayOrderId_1');
    }
  }

  // Only enforce unique index when no historical duplicates exist
  const dupes = await this.collection
    .aggregate([
      { $match: { razorpayOrderId: { $type: 'string', $gt: '' } } },
      { $group: { _id: '$razorpayOrderId', count: { $sum: 1 } } },
      { $match: { count: { $gt: 1 } } },
      { $limit: 1 },
    ])
    .toArray();

  if (dupes.length === 0) {
    await this.createIndexes();
    return { migrated: true };
  }

  console.warn('Order razorpayOrderId unique index skipped due to legacy duplicate records.');
  return { migrated: false, reason: 'legacy_duplicates' };
};

orderSchema.pre('save', function (next) {
  if (!this.orderNumber && this._id) {
    this.orderNumber = `RoBo-IND-${this._id.toString().slice(-6).toUpperCase()}`;
  }
  next();
});

module.exports = mongoose.model('Order', orderSchema);
