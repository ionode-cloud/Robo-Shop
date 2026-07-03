const mongoose = require('mongoose');

const deliveryFeeSchema = new mongoose.Schema(
  {
    city: {
      type: String,
      required: [true, 'City name is required'],
      trim: true,
      lowercase: true,
      unique: true,
    },
    fee: {
      type: Number,
      required: [true, 'Delivery fee is required'],
      min: [0, 'Fee cannot be negative'],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('DeliveryFee', deliveryFeeSchema);
