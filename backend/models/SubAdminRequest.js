const mongoose = require('mongoose');

const subAdminRequestSchema = new mongoose.Schema(
  {
    subAdmin: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    subAdminName: {
      type: String,
      required: true,
      trim: true,
    },
    subAdminEmail: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    tabKey: {
      type: String,
      default: '',
      trim: true,
    },
    module: {
      type: String,
      required: true,
      trim: true,
    },
    action: {
      type: String,
      required: true,
      trim: true,
    },
    targetLabel: {
      type: String,
      default: '',
      trim: true,
    },
    method: {
      type: String,
      enum: ['POST', 'PUT', 'PATCH', 'DELETE'],
      required: true,
    },
    apiPath: {
      type: String,
      required: true,
      trim: true,
    },
    payload: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    previousSnapshot: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reviewedByName: {
      type: String,
      default: '',
      trim: true,
    },
    reviewNote: {
      type: String,
      default: '',
      trim: true,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

subAdminRequestSchema.index({ status: 1, createdAt: -1 });
subAdminRequestSchema.index({ subAdmin: 1, createdAt: -1 });
subAdminRequestSchema.index({ status: 1, reviewedAt: -1 });

module.exports = mongoose.model('SubAdminRequest', subAdminRequestSchema);
