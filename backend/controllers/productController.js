const Product = require('../models/Product');
const { emitUpdate } = require('../config/socket');
const { escapeRegex, buildFlexibleSearchPatterns, pickFields, isValidObjectId, isSafeMediaUrl, asCleanString, sendServerError } = require('../utils/securityHelpers');
const { generateProductSlug, isValidProductSlug } = require('../utils/productSlug');

const ALLOWED_PRODUCT_FIELDS = [
  'name', 'category', 'subcategory', 'price', 'oldPrice', 'discount',
  'rating', 'reviews', 'image', 'gallery', 'videos', 'badge', 'badgeColor',
  'stock', 'stockQty', 'description', 'features', 'warranty', 'easyReturn',
  'specs', 'sides', 'sideLabel', 'tags', 'isBestOffer', 'isNew', 'isFeatured', 'isActive',
];

const validateProductUrls = (payload) => {
  if (payload.image && !isSafeMediaUrl(payload.image)) return false;
  if (Array.isArray(payload.gallery) && payload.gallery.some((u) => u && !isSafeMediaUrl(u))) return false;
  if (Array.isArray(payload.videos) && payload.videos.some((u) => u && !isSafeMediaUrl(u))) return false;
  if (Array.isArray(payload.sides) && payload.sides.some((s) => s?.image && !isSafeMediaUrl(s.image))) return false;
  return true;
};

/* ── GET /api/products ── */
const getProducts = async (req, res) => {
  try {
    const { category, search, featured, isNew, isBestOffer, page = 1, limit = 20 } = req.query;
    const filter = { isActive: true };

    if (category && typeof category === 'string' && category !== 'All') filter.category = asCleanString(category, 80);
    if (featured === 'true') filter.isFeatured = true;
    if (isNew === 'true') filter.isNew = true;
    if (isBestOffer === 'true') filter.isBestOffer = true;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(Math.max(1, parseInt(limit, 10) || 20), 1000);
    const skip = (pageNum - 1) * limitNum;

    if (search && typeof search === 'string' && search.trim()) {
      const cleanTerm = asCleanString(search, 120);
      const escaped = escapeRegex(cleanTerm);
      const termRegex = new RegExp(escaped, 'i');
      const startsWithRegex = new RegExp('^' + escaped, 'i');
      const wordBoundaryRegex = new RegExp('\\b' + escaped, 'i');
      const flexPatterns = buildFlexibleSearchPatterns(cleanTerm);
      const searchFields = ['name', 'category', 'subcategory', 'tags', 'sides.name', 'description'];

      const buildFieldConditions = (term) => {
        const safeEscaped = escapeRegex(term);
        const literalRe = new RegExp(safeEscaped, 'i');
        const flex = buildFlexibleSearchPatterns(term);
        const conds = searchFields.map((field) => ({ [field]: literalRe }));
        if (flex) {
          for (const field of searchFields) {
            conds.push({ [field]: flex.contains });
          }
        }
        return conds;
      };

      const fullStringOr = buildFieldConditions(cleanTerm);
      const tokens = cleanTerm.split(/\s+/).filter(Boolean).slice(0, 6);

      if (tokens.length > 1) {
        const tokenAndConditions = tokens.map((tok) => ({ $or: buildFieldConditions(tok) }));
        filter.$or = [...fullStringOr, { $and: tokenAndConditions }];
      } else {
        filter.$or = fullStringOr;
      }

      const total = await Product.countDocuments(filter);

      const pipeline = [
        { $match: filter },
        {
          $addFields: {
            searchScore: {
              $add: [
                // Top boost: Product name starts with search term (e.g. 'Arduino UNO...')
                { $cond: [{ $regexMatch: { input: { $ifNull: ['$name', ''] }, regex: startsWithRegex } }, 100, 0] },
                ...(flexPatterns
                  ? [{ $cond: [{ $regexMatch: { input: { $ifNull: ['$name', ''] }, regex: flexPatterns.startsWith } }, 80, 0] }]
                  : []),
                // High boost: Whole word match in product name
                { $cond: [{ $regexMatch: { input: { $ifNull: ['$name', ''] }, regex: wordBoundaryRegex } }, 60, 0] },
                // Medium boost: Name contains exact or symbol-insensitive search term anywhere
                { $cond: [{ $regexMatch: { input: { $ifNull: ['$name', ''] }, regex: termRegex } }, 50, 0] },
                ...(flexPatterns
                  ? [{ $cond: [{ $regexMatch: { input: { $ifNull: ['$name', ''] }, regex: flexPatterns.contains } }, 40, 0] }]
                  : []),
                // Variant / Side Name match boost
                {
                  $cond: [
                    {
                      $anyElementTrue: {
                        $map: {
                          input: { $ifNull: ['$sides', []] },
                          as: 'side',
                          in: { $regexMatch: { input: { $ifNull: ['$$side.name', ''] }, regex: termRegex } }
                        }
                      }
                    },
                    35,
                    0
                  ]
                },
                ...(flexPatterns
                  ? [{
                      $cond: [
                        {
                          $anyElementTrue: {
                            $map: {
                              input: { $ifNull: ['$sides', []] },
                              as: 'side',
                              in: { $regexMatch: { input: { $ifNull: ['$$side.name', ''] }, regex: flexPatterns.contains } }
                            }
                          }
                        },
                        30,
                        0
                      ]
                    }]
                  : []),
                // Category match
                { $cond: [{ $regexMatch: { input: { $ifNull: ['$category', ''] }, regex: termRegex } }, 20, 0] },
                ...(flexPatterns
                  ? [{ $cond: [{ $regexMatch: { input: { $ifNull: ['$category', ''] }, regex: flexPatterns.contains } }, 15, 0] }]
                  : []),
                // Subcategory match
                ...(flexPatterns
                  ? [{ $cond: [{ $regexMatch: { input: { $ifNull: ['$subcategory', ''] }, regex: flexPatterns.contains } }, 12, 0] }]
                  : []),
                // Description match (lowest score so accessories don't overshadow main products)
                { $cond: [{ $regexMatch: { input: { $ifNull: ['$description', ''] }, regex: termRegex } }, 5, 0] },
                ...(flexPatterns
                  ? [{ $cond: [{ $regexMatch: { input: { $ifNull: ['$description', ''] }, regex: flexPatterns.contains } }, 3, 0] }]
                  : [])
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

    const [total, products] = await Promise.all([
      Product.countDocuments(filter),
      Product.find(filter).skip(skip).limit(limitNum).sort({ createdAt: -1 }).lean(),
    ]);

    res.status(200).json({
      success: true,
      total,
      page: Number(page),
      pages: Math.ceil(total / limitNum),
      products,
    });
  } catch (error) {
    return sendServerError(res, error, 'Failed to load products');
  }
};

/* ── GET /api/products/:id (supports slug or legacy ObjectId) ── */
const getProduct = async (req, res) => {
  try {
    const rawParam = asCleanString(req.params.id, 120).toLowerCase();
    let product = null;

    if (isValidObjectId(rawParam)) {
      product = await Product.findById(rawParam);
    } else if (isValidProductSlug(rawParam)) {
      product = await Product.findOne({ slug: rawParam });
    } else {
      return res.status(400).json({ success: false, message: 'Invalid product identifier' });
    }

    if (!product) return res.status(404).json({ success: false, message: 'Product not found' });

    if (!product.slug) {
      product.slug = generateProductSlug(product.name);
      await product.save();
    }

    res.status(200).json({ success: true, product });
  } catch (error) {
    return sendServerError(res, error, 'Failed to load product');
  }
};

/* ── POST /api/products (Admin) ── */
const createProduct = async (req, res) => {
  try {
    const payload = pickFields(req.body, ALLOWED_PRODUCT_FIELDS);
    if (!validateProductUrls(payload)) {
      return res.status(400).json({ success: false, message: 'Invalid media URL provided' });
    }

    // Apply safe defaults so admins can create products even with minimal/partial fields
    payload.name = asCleanString(payload.name, 200) || 'Untitled Product';
    payload.category = asCleanString(payload.category, 80) || 'General';
    payload.oldPrice =
      payload.oldPrice !== undefined && payload.oldPrice !== null && payload.oldPrice !== ''
        ? Math.max(0, Number(payload.oldPrice) || 0)
        : null;
    payload.discount = Math.min(100, Math.max(0, Number(payload.discount) || 0));
    const hasExplicitPrice =
      payload.price !== undefined && payload.price !== null && payload.price !== '';
    payload.price = hasExplicitPrice
      ? Math.max(0, Number(payload.price) || 0)
      : payload.oldPrice !== null
        ? Math.round((payload.oldPrice - (payload.oldPrice * payload.discount) / 100) * 100) / 100
        : 0;
    payload.stockQty =
      payload.stockQty !== undefined && payload.stockQty !== null && payload.stockQty !== ''
        ? Math.max(0, Number(payload.stockQty) || 0)
        : 100;
    payload.stock =
      payload.stockQty === 0 ? 'Out of Stock' : payload.stockQty <= 5 ? 'Limited' : 'In Stock';
    payload.badgeColor = ['red', 'blue', 'green'].includes(payload.badgeColor)
      ? payload.badgeColor
      : 'blue';

    const product = await Product.create(payload);
    emitUpdate('products_update', { action: 'create', productId: product._id });
    res.status(201).json({ success: true, product });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

/* ── PUT /api/products/:id (Admin) ── */
const updateProduct = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid product ID' });
    }
    const payload = pickFields(req.body, ALLOWED_PRODUCT_FIELDS);
    if (!validateProductUrls(payload)) {
      return res.status(400).json({ success: false, message: 'Invalid media URL provided' });
    }
    const { createLowStockNotification } = require('./notificationController');
    const { markProductRestockedAlerts } = require('./stockNotificationController');
    const product = await Product.findByIdAndUpdate(req.params.id, payload, {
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

    await markProductRestockedAlerts(product);

    emitUpdate('products_update', { action: 'update', productId: product._id });
    res.status(200).json({ success: true, product });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

/* ── DELETE /api/products/:id (Admin) ── */
const deleteProduct = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid product ID' });
    }
    const product = await Product.findByIdAndUpdate(req.params.id, { isActive: false }, { new: true });
    if (!product) return res.status(404).json({ success: false, message: 'Product not found' });
    emitUpdate('products_update', { action: 'delete', productId: req.params.id });
    res.status(200).json({ success: true, message: 'Product deleted successfully' });
  } catch (error) {
    return sendServerError(res, error, 'Failed to delete product');
  }
};

/* ── GET /api/products/categories (distinct list) ── */
const getCategories = async (req, res) => {
  try {
    const categories = await Product.distinct('category', { isActive: true });
    res.status(200).json({ success: true, categories });
  } catch (error) {
    return sendServerError(res, error, 'Failed to load categories');
  }
};

module.exports = { getProducts, getProduct, createProduct, updateProduct, deleteProduct, getCategories };
