const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    mobile: {
      type: String,
      trim: true,
      default: '',
    },
    password: {
      type: String,
      required: function() {
        return !this.googleId;
      },
      minlength: 6,
      select: false,
    },
    role: {
      type: String,
      enum: ['user', 'admin', 'subadmin'],
      default: 'user',
    },
    allowedTabs: {
      type: [String],
      default: [],
    },
    avatar: {
      type: String,
      default: '',
    },
    googleId: {
      type: String,
      default: '',
    },
    authProvider: {
      type: String,
      enum: ['local', 'google'],
      default: 'local',
    },
    address: {
      type: String,
      default: '',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    plainPassword: {
      type: String,
      default: '',
      select: false,
    },
    tokenVersion: {
      type: Number,
      default: 0,
    },
    refreshTokens: {
      type: [
        {
          tokenHash: { type: String, required: true },
          scope: { type: String, enum: ['user', 'admin'], default: 'user' },
          family: { type: String, required: true },
          expiresAt: { type: Date, required: true },
        },
      ],
      default: [],
      select: false,
    },
    mfaEnabled: {
      type: Boolean,
      default: false,
    },
    mfaSecret: {
      type: String,
      default: '',
      select: false,
    },
    mfaPendingSecret: {
      type: String,
      default: '',
      select: false,
    },
    mfaBackupCodes: {
      type: [String],
      default: [],
      select: false,
    },
    wishlist: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Product' }],
  },
  { timestamps: true }
);

// Hash password before saving
userSchema.pre('save', async function (next) {
  if (!this.password || !this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

// Compare password
userSchema.methods.comparePassword = async function (candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password);
};

userSchema.index({ role: 1, createdAt: -1 });
userSchema.index({ createdAt: -1 });

const User = mongoose.model('User', userSchema);

// Drop legacy non-sparse unique index on mobile_1 if present in MongoDB
User.collection.dropIndex('mobile_1').catch(() => {});

module.exports = User;
