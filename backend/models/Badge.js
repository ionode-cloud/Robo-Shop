const mongoose = require('mongoose');

const badgeSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Badge text is required'],
      unique: true,
      trim: true,
    },
    color: {
      type: String,
      default: 'blue',
      enum: ['blue', 'red', 'green'],
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Badge', badgeSchema);
