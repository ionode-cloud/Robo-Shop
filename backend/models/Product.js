const mongoose = require('mongoose');
const { generateProductSlug } = require('../utils/productSlug');

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Product name is required'],
      trim: true,
    },
    slug: {
      type: String,
      trim: true,
      lowercase: true,
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      trim: true,
    },
    subcategory: {
      type: String,
      default: '',
    },
    price: {
      type: Number,
      required: [true, 'Price is required'],
      min: 0,
    },
    oldPrice: {
      type: Number,
      default: null,
    },
    discount: {
      type: Number,
      default: 0,
    },
    rating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },
    reviews: {
      type: Number,
      default: 0,
    },
    image: {
      type: String,
      default: '',
    },
    gallery: {
      type: [String],
      default: [],
    },
    videos: {
      type: [String],
      default: [],
    },
    badge: {
      type: String,
      default: '',
    },
    badgeColor: {
      type: String,
      enum: ['red', 'blue', 'green'],
      default: 'blue',
    },
    stock: {
      type: String,
      enum: ['In Stock', 'Out of Stock', 'Limited'],
      default: 'In Stock',
    },
    stockQty: {
      type: Number,
      default: 100,
    },
    description: {
      type: String,
      default: '',
    },
    features: {
      type: [String],
      default: [],
    },
    warranty: {
      type: String,
      default: '1 Year',
    },
    easyReturn: {
      type: String,
      default: '7 Days',
    },
    specs: {
      type: Map,
      of: String,
      default: {},
    },
    sides: [
      {
        name: { type: String, required: true },
        price: { type: Number, required: true },
        oldPrice: { type: Number, default: null },
        stockQty: { type: Number, default: 50 },
        image: { type: String, default: '' }
      }
    ],
    sideLabel: {
      type: String,
      default: 'Select Side / Size Option',
    },
    tags: {
      type: [String],
      default: [],
    },
    isBestOffer: {
      type: Boolean,
      default: false,
    },
    isNew: {
      type: Boolean,
      default: false,
    },
    isFeatured: {
      type: Boolean,
      default: false,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

// Indexes for search and fast storefront/admin listing
productSchema.index({ slug: 1 }, { unique: true, sparse: true });
productSchema.index({ name: 'text', category: 'text', description: 'text' });
productSchema.index({ isActive: 1, createdAt: -1 });
productSchema.index({ isActive: 1, category: 1, createdAt: -1 });

productSchema.pre('save', function (next) {
  if (!this.slug) {
    this.slug = generateProductSlug(this.name);
  }
  next();
});

module.exports = mongoose.model('Product', productSchema);
