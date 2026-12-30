const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      default: null,
      index: true,
    },
    razorpayOrderId: {
      type: String,
      required: true,
      trim: true,
    },
    razorpayPaymentId: {
      type: String,
      trim: true,
      set: (val) => (val && String(val).trim() ? String(val).trim() : undefined),
    },
    razorpayQrId: {
      type: String,
      trim: true,
      set: (val) => (val && String(val).trim() ? String(val).trim() : undefined),
    },
    idempotencyKey: {
      type: String,
      trim: true,
      set: (val) => (val && String(val).trim() ? String(val).trim() : undefined),
    },
    processingLock: {
      type: Boolean,
      default: false,
    },
    processingLockedAt: {
      type: Date,
      default: null,
    },
    qrImageUrl: {
      type: String,
      default: '',
    },
    qrCloseBy: {
      type: Date,
      default: null,
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    amountPaise: {
      type: Number,
      required: true,
      min: 100,
    },
    currency: {
      type: String,
      default: 'INR',
      uppercase: true,
      trim: true,
    },
    paymentMethod: {
      type: String,
      default: 'razorpay',
      trim: true,
    },
    upiFlow: {
      type: String,
      default: '',
      trim: true,
    },
    upiApp: {
      type: String,
      default: '',
      trim: true,
    },
    status: {
      type: String,
      enum: ['CREATED', 'PENDING', 'AUTHORIZED', 'CAPTURED', 'FAILED', 'REFUNDED'],
      default: 'CREATED',
      index: true,
    },
    failureReason: {
      type: String,
      default: '',
      trim: true,
    },
    processedWebhookEvents: {
      type: [String],
      default: [],
    },
    checkoutSnapshot: {
      items: [
        {
          product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
          name: { type: String, required: true },
          image: { type: String, default: '' },
          quantity: { type: Number, required: true, min: 1 },
          price: { type: Number, required: true },
        },
      ],
      shippingAddress: {
        fullName: { type: String, default: '' },
        mobile: { type: String, default: '' },
        addressLine: { type: String, default: '' },
        city: { type: String, default: '' },
        state: { type: String, default: '' },
        pincode: { type: String, default: '' },
      },
      couponCode: { type: String, default: '' },
      isExpress: { type: Boolean, default: false },
      subtotal: { type: Number, default: 0 },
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
      deliveryDays: { type: Number, default: 5 },
      deliveryZone: { type: String, default: 'Rest of India' },
    },
    transactionTimestamp: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

paymentSchema.index({ user: 1, createdAt: -1 });
paymentSchema.index({ razorpayOrderId: 1 }, { unique: true });
paymentSchema.index(
  { razorpayPaymentId: 1 },
  {
    unique: true,
    partialFilterExpression: { razorpayPaymentId: { $type: 'string' } },
  }
);
paymentSchema.index(
  { razorpayQrId: 1 },
  {
    unique: true,
    partialFilterExpression: { razorpayQrId: { $type: 'string' } },
  }
);
paymentSchema.index(
  { idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: 'string' } },
  }
);
paymentSchema.index({ status: 1, createdAt: -1 });

/**
 * Safely migrates legacy null/sparse unique indexes on the `payments` collection
 * without deleting any payment history or orders.
 */
paymentSchema.statics.migrateIndexes = async function () {
  if (!this.collection) return { migrated: false };

  // 1. Remove explicit null/empty values so partialFilterExpression skips unpaid/non-QR rows
  await this.collection.updateMany(
    { $or: [{ razorpayPaymentId: null }, { razorpayPaymentId: '' }] },
    { $unset: { razorpayPaymentId: '' } }
  );
  await this.collection.updateMany(
    { $or: [{ razorpayQrId: null }, { razorpayQrId: '' }] },
    { $unset: { razorpayQrId: '' } }
  );
  await this.collection.updateMany(
    { $or: [{ idempotencyKey: null }, { idempotencyKey: '' }] },
    { $unset: { idempotencyKey: '' } }
  );

  // 2. Drop legacy non-partial indexes if present so they can be recreated with partialFilterExpression
  let existingIndexes = [];
  try {
    existingIndexes = await this.collection.indexes();
  } catch (err) {
    // Collection may not exist yet on a fresh database
    if (err?.codeName === 'NamespaceNotFound' || err?.code === 26) {
      await this.createIndexes();
      return { migrated: true, freshCollection: true };
    }
    throw err;
  }

  for (const idx of existingIndexes) {
    if (
      idx.name === 'razorpayPaymentId_1' &&
      idx.partialFilterExpression?.razorpayPaymentId?.$type !== 'string'
    ) {
      await this.collection.dropIndex('razorpayPaymentId_1');
    }
    if (
      idx.name === 'razorpayQrId_1' &&
      (!idx.unique || idx.partialFilterExpression?.razorpayQrId?.$type !== 'string')
    ) {
      await this.collection.dropIndex('razorpayQrId_1');
    }
    if (
      idx.name === 'idempotencyKey_1' &&
      (!idx.unique || idx.partialFilterExpression?.idempotencyKey?.$type !== 'string')
    ) {
      await this.collection.dropIndex('idempotencyKey_1');
    }
  }

  await this.createIndexes();
  return { migrated: true };
};

module.exports = mongoose.model('Payment', paymentSchema);
