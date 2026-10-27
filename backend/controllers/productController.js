const Product = require('../models/Product');
const { emitUpdate } = require('../config/socket');

/* ── GET /api/products ── */
const getProducts = async (req, res) => {
  try {
    const { category, search, featured, isNew, isBestOffer, page = 1, limit = 20 } = req.query;
    const filter = { isActive: true };

    if (category && category !== 'All') filter.category = category;
    if (featured === 'true') filter.isFeatured = true;
    if (isNew === 'true') filter.isNew = true;
    if (isBestOffer === 'true') filter.isBestOffer = true;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(Math.max(1, parseInt(limit, 10) || 20), 100);
    const skip = (pageNum - 1) * limitNum;

    if (search && search.trim()) {
      const cleanTerm = search.trim();
      const escaped = cleanTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const termRegex = new RegExp(escaped, 'i');
      const startsWithRegex = new RegExp('^' + escaped, 'i');
      const wordBoundaryRegex = new RegExp('\\b' + escaped, 'i');

      filter.$or = [
        { name: termRegex },
        { category: termRegex },
        { subcategory: termRegex },
        { tags: termRegex },
        { description: termRegex }
      ];

      const total = await Product.countDocuments(filter);

      const pipeline = [
        { $match: filter },
        {
          $addFields: {
            searchScore: {
              $add: [
                // Top boost: Product name starts with search term (e.g. 'Arduino UNO...')
                { $cond: [{ $regexMatch: { input: '$name', regex: startsWithRegex } }, 100, 0] },
                // High boost: Whole word match in product name
                { $cond: [{ $regexMatch: { input: '$name', regex: wordBoundaryRegex } }, 60, 0] },
                // Medium boost: Name contains search term anywhere
                { $cond: [{ $regexMatch: { input: '$name', regex: termRegex } }, 40, 0] },
                // Category match
                { $cond: [{ $regexMatch: { input: '$category', regex: termRegex } }, 20, 0] },
                // Description match (lowest score so accessories don't overshadow main products)
                { $cond: [{ $regexMatch: { input: { $ifNull: ['$description', ''] }, regex: termRegex } }, 5, 0] }
              ]
            }
          }
        },
        { $sort: { searchScore: -1, createdAt: -1 } },
        { $skip: skip },
        { $limit: limitNum }
      ];

      const products = await Product.aggregate(pipeline);

      return res.status(200).json({
        success: true,
        total,
        page: Number(page),
        pages: Math.ceil(total / limitNum),
        products,
      });
    }

    const total = await Product.countDocuments(filter);
    const products = await Product.find(filter).skip(skip).limit(limitNum).sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      total,
      page: Number(page),
      pages: Math.ceil(total / limitNum),
      products,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/* ── GET /api/products/:id ── */
const getProduct = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ success: false, message: 'Product not found' });
    res.status(200).json({ success: true, product });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/* ── POST /api/products (Admin) ── */
const createProduct = async (req, res) => {
  try {
    const product = await Product.create(req.body);
    emitUpdate('products_update', { action: 'create', productId: product._id });
    res.status(201).json({ success: true, product });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

/* ── PUT /api/products/:id (Admin) ── */
const updateProduct = async (req, res) => {
  try {
    const { createLowStockNotification } = require('./notificationController');
    const product = await Product.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!product) return res.status(404).json({ success: false, message: 'Product not found' });

    if (product.stockQty !== undefined) {
      if (product.stockQty === 0) product.stock = 'Out of Stock';
      else if (product.stockQty <= 5) product.stock = 'Limited';
      else product.stock = 'In Stock';
      await product.save();
      await createLowStockNotification(product, product.stockQty);
    }

    emitUpdate('products_update', { action: 'update', productId: product._id });
    res.status(200).json({ success: true, product });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

/* ── DELETE /api/products/:id (Admin) ── */
const deleteProduct = async (req, res) => {
  try {
    const product = await Product.findByIdAndUpdate(req.params.id, { isActive: false }, { new: true });
    if (!product) return res.status(404).json({ success: false, message: 'Product not found' });
    emitUpdate('products_update', { action: 'delete', productId: req.params.id });
    res.status(200).json({ success: true, message: 'Product deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/* ── GET /api/products/categories (distinct list) ── */
const getCategories = async (req, res) => {
  try {
    const categories = await Product.distinct('category', { isActive: true });
    res.status(200).json({ success: true, categories });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = { getProducts, getProduct, createProduct, updateProduct, deleteProduct, getCategories };
