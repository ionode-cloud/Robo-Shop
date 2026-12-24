const mongoose = require('mongoose');

const stockNotificationSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
      index: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    subscriberKey: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    status: {
      type: String,
      enum: ['pending', 'restocked', 'completed'],
      default: 'pending',
      index: true,
    },
    shownCount: {
      type: Number,
      default: 0,
      min: 0,
      max: 10,
    },
    restockedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

stockNotificationSchema.index({ product: 1, subscriberKey: 1 }, { unique: true });
stockNotificationSchema.index({ subscriberKey: 1, status: 1, shownCount: 1 });

module.exports = mongoose.model('StockNotification', stockNotificationSchema);
