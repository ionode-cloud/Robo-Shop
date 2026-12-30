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
    mpn: {
      type: String,
      trim: true,
      default: 'N/A',
    },
    brand: {
      type: String,
      trim: true,
      default: 'ComponentsDukan Pro',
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
        image: { type: String, default: '' },
        images: { type: [String], default: [] },
        description: { type: String, default: '' },
        features: { type: [String], default: [] },
        specs: {
          type: Map,
          of: String,
          default: {},
        },
        packLabel: { type: String, default: 'Pack size' },
        packs: [
          {
            label: { type: String, required: true, trim: true },
            packQty: { type: Number, required: true, min: 1 },
            price: { type: Number, required: true, min: 0 },
            oldPrice: { type: Number, default: null },
            stockQty: { type: Number, default: 50, min: 0 },
          },
        ],
        subVariantLabel: { type: String, default: 'Select Option' },
        subVariants: [
          {
            name: { type: String, required: true, trim: true },
            price: { type: Number, required: true, min: 0 },
            oldPrice: { type: Number, default: null },
            stockQty: { type: Number, default: 50, min: 0 },
            image: { type: String, default: '' },
            images: { type: [String], default: [] },
            description: { type: String, default: '' },
            features: { type: [String], default: [] },
            specs: {
              type: Map,
              of: String,
              default: {},
            },
            packLabel: { type: String, default: 'Pack size' },
            packs: [
              {
                label: { type: String, required: true, trim: true },
                packQty: { type: Number, required: true, min: 1 },
                price: { type: Number, required: true, min: 0 },
                oldPrice: { type: Number, default: null },
                stockQty: { type: Number, default: 50, min: 0 },
              },
            ],
          },
        ],
      }
    ],
    sideLabel: {
      type: String,
      default: 'Select Side / Size Option',
    },
    packs: [
      {
        label: { type: String, required: true },
        packQty: { type: Number, required: true, min: 1 },
        price: { type: Number, required: true },
        oldPrice: { type: Number, default: null },
        stockQty: { type: Number, default: 50 },
      }
    ],
    packLabel: {
      type: String,
      default: 'Pack size',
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
