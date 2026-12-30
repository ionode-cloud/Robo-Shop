const mongoose = require('mongoose');
const Product = require('../models/Product');
const { emitUpdate } = require('../config/socket');
const { escapeRegex, buildFlexibleSearchPatterns, pickFields, isValidObjectId, isSafeMediaUrl, asCleanString, sendServerError } = require('../utils/securityHelpers');
const { generateProductSlug, isValidProductSlug } = require('../utils/productSlug');

const ALLOWED_PRODUCT_FIELDS = [
  'name', 'category', 'subcategory', 'mpn', 'brand', 'price', 'oldPrice', 'discount',
  'rating', 'reviews', 'image', 'gallery', 'videos', 'badge', 'badgeColor',
  'stock', 'stockQty', 'description', 'features', 'warranty', 'easyReturn',
  'specs', 'sides', 'sideLabel', 'packs', 'packLabel', 'tags', 'isBestOffer', 'isNew', 'isFeatured', 'isActive',
];

const validateProductUrls = (payload) => {
  if (payload.image && !isSafeMediaUrl(payload.image)) return false;
  if (Array.isArray(payload.gallery) && payload.gallery.some((u) => u && !isSafeMediaUrl(u))) return false;
  if (Array.isArray(payload.videos) && payload.videos.some((u) => u && !isSafeMediaUrl(u))) return false;
  if (Array.isArray(payload.sides) && payload.sides.some((s) => (
    (s?.image && !isSafeMediaUrl(s.image)) ||
    (Array.isArray(s?.images) && s.images.some((u) => u && !isSafeMediaUrl(u))) ||
    (Array.isArray(s?.subVariants) && s.subVariants.some((sv) => (
      (sv?.image && !isSafeMediaUrl(sv.image)) ||
      (Array.isArray(sv?.images) && sv.images.some((u) => u && !isSafeMediaUrl(u)))
    )))
  ))) return false;
  return true;
};

/* ── GET /api/products ── */
const getProducts = async (req, res) => {
  try {
    const { category, search, featured, isNew, isBestOffer, ids, page = 1, limit = 20 } = req.query;
    const filter = { isActive: true };

    if (category && typeof category === 'string' && category !== 'All') filter.category = asCleanString(category, 80);
    if (featured === 'true') filter.isFeatured = true;
    if (isNew === 'true') filter.isNew = true;
    if (isBestOffer === 'true') filter.isBestOffer = true;
    if (ids && typeof ids === 'string') {
      const idList = ids
        .split(',')
        .map((s) => s.trim())
        .filter((val) => isValidObjectId(val))
        .slice(0, 50);
      filter._id = mongoose.trusted({ $in: idList });
    }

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
      const searchFields = ['name', 'category', 'subcategory', 'mpn', 'brand', 'tags', 'sides.name', 'sides.subVariants.name', 'sides.subVariants.packs.label', 'sides.packs.label', 'packs.label', 'description'];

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
    if ('mpn' in payload) {
      payload.mpn = asCleanString(payload.mpn, 120) || 'N/A';
    }
    if ('brand' in payload) {
      payload.brand = asCleanString(payload.brand, 120) || 'ComponentsDukan Pro';
    }

    // Apply safe defaults so admins can create products even with minimal/partial fields
    payload.name = asCleanString(payload.name, 200) || 'Untitled Product';
    payload.category = asCleanString(payload.category, 80) || 'General';
    payload.mpn = asCleanString(payload.mpn, 120) || 'N/A';
    payload.brand = asCleanString(payload.brand, 120) || 'ComponentsDukan Pro';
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
    if ('mpn' in payload) {
      payload.mpn = asCleanString(payload.mpn, 120) || 'N/A';
    }
    if ('brand' in payload) {
      payload.brand = asCleanString(payload.brand, 120) || 'ComponentsDukan Pro';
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

const escapeHtmlAttr = (str = '') =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

/* ── GET /api/products/share/:id (Social Link Preview: 1st Image, 2nd Details, 3rd Link) ── */
const shareProductPreview = async (req, res) => {
  try {
    const rawParam = asCleanString(req.params.id, 120).toLowerCase();
    let product = null;

    if (isValidObjectId(rawParam)) {
      product = await Product.findById(rawParam).lean();
    } else if (isValidProductSlug(rawParam)) {
      product = await Product.findOne({ slug: rawParam }).lean();
    }

    const frontendBase = (process.env.FRONTEND_URL || 'https://componentsdukan.com').replace(/\/+$/, '');
    const apiBase = `${req.protocol}://${req.get('host')}`;

    if (!product) {
      return res.redirect(302, `${frontendBase}/products`);
    }

    const variantQuery = typeof req.query.variant === 'string' ? req.query.variant.trim() : '';
    const matchedSide = variantQuery && Array.isArray(product.sides)
      ? product.sides.find((s) => String(s?.name || '').trim().toLowerCase() === variantQuery.toLowerCase())
      : null;

    const effectivePrice = Number(matchedSide?.price ?? product.price ?? 0);
    const effectiveOldPrice = matchedSide?.oldPrice ?? product.oldPrice;
    const rawImg = matchedSide?.images?.[0] || matchedSide?.image || product.image || '/images/componentsdukan-icon.png';

    const resolveShareImage = (src) => {
      const val = String(src || '').trim();
      if (!val) return `${frontendBase}/images/componentsdukan-icon.png`;
      if (/^https?:\/\//i.test(val)) return val;
      if (val.startsWith('/uploads/') || val.startsWith('uploads/')) {
        return `${apiBase}/${val.replace(/^\/+/, '')}`;
      }
      return `${frontendBase}/${val.replace(/^\/+/, '')}`;
    };

    const imageUrl = resolveShareImage(rawImg);
    const productSlug = product.slug || generateProductSlug(product.name) || String(product._id);
    const productUrl = variantQuery
      ? `${frontendBase}/products/${encodeURIComponent(productSlug)}?variant=${encodeURIComponent(variantQuery)}`
      : `${frontendBase}/products/${encodeURIComponent(productSlug)}`;

    const brand = String(product.brand || 'ComponentsDukan Pro').trim() || 'ComponentsDukan Pro';
    const mpn = String(product.mpn || 'N/A').trim() || 'N/A';
    const stockText =
      product.stock === 'Out of Stock' || Number(product.stockQty) <= 0
        ? 'Out of Stock'
        : `In Stock (${product.stockQty ?? 0} available)`;

    const priceLine = effectiveOldPrice && Number(effectiveOldPrice) > effectivePrice
      ? `Price: Rs.${effectivePrice.toLocaleString('en-IN')} (MRP Rs.${Number(effectiveOldPrice).toLocaleString('en-IN')})`
      : `Price: Rs.${effectivePrice.toLocaleString('en-IN')}`;

    const rawDescription = matchedSide?.description || product.description || '';
    const descSnippet = String(rawDescription).replace(/\s+/g, ' ').trim().slice(0, 140);
    const fullTitle = matchedSide
      ? `${product.name} (${matchedSide.name}) - Rs.${effectivePrice.toLocaleString('en-IN')} | ComponentsDukan`
      : `${product.name} - Rs.${effectivePrice.toLocaleString('en-IN')} | ComponentsDukan`;

    const fullDetails = [
      priceLine,
      `Brand: ${brand} | Category: ${product.category || 'Components'} | MPN: ${mpn}`,
      `Availability: ${stockText}`,
      descSnippet,
    ]
      .filter(Boolean)
      .join(' | ');

    const ua = String(req.get('user-agent') || '');
    const isSocialCrawler = /(WhatsApp|TelegramBot|facebookexternalhit|Facebot|Twitterbot|LinkedInBot|Discordbot|Slackbot|Pinterest|SkypeUriPreview|Applebot|Googlebot|bingbot)/i.test(ua);

    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; img-src * data: https:; style-src 'unsafe-inline'"
    );
    res.setHeader('Content-Type', 'text/html; charset=utf-8');

    return res.status(200).send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <!-- 1. Product Image -->
  <meta property="og:image" content="${escapeHtmlAttr(imageUrl)}" />
  <meta property="og:image:secure_url" content="${escapeHtmlAttr(imageUrl)}" />
  <meta property="og:image:alt" content="${escapeHtmlAttr(product.name)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:image" content="${escapeHtmlAttr(imageUrl)}" />
  <!-- 2. Product Details -->
  <title>${escapeHtmlAttr(fullTitle)}</title>
  <meta name="description" content="${escapeHtmlAttr(fullDetails)}" />
  <meta property="og:type" content="product" />
  <meta property="og:site_name" content="ComponentsDukan" />
  <meta property="og:title" content="${escapeHtmlAttr(fullTitle)}" />
  <meta property="og:description" content="${escapeHtmlAttr(fullDetails)}" />
  <meta name="twitter:title" content="${escapeHtmlAttr(fullTitle)}" />
  <meta name="twitter:description" content="${escapeHtmlAttr(fullDetails)}" />
  <!-- 3. Product Link -->
  <meta property="og:url" content="${escapeHtmlAttr(productUrl)}" />
  <link rel="canonical" href="${escapeHtmlAttr(productUrl)}" />
  ${isSocialCrawler ? '' : `<meta http-equiv="refresh" content="0;url=${escapeHtmlAttr(productUrl)}" />`}
</head>
<body style="font-family:Arial,sans-serif;background:#f8fafc;color:#0f172a;margin:0;padding:24px;display:flex;justify-content:center;">
  <main style="max-width:520px;width:100%;background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:20px;">
    <img src="${escapeHtmlAttr(imageUrl)}" alt="${escapeHtmlAttr(product.name)}" style="width:100%;max-height:300px;object-fit:contain;border-radius:12px;background:#fff;margin-bottom:16px;" />
    <h1 style="font-size:18px;margin:0 0 8px;">${escapeHtmlAttr(product.name)}</h1>
    <p style="font-size:14px;color:#334155;margin:0 0 12px;line-height:1.5;">${escapeHtmlAttr(fullDetails)}</p>
    <a href="${escapeHtmlAttr(productUrl)}" style="display:inline-block;padding:10px 16px;background:#005274;color:#fff;text-decoration:none;border-radius:10px;font-weight:bold;font-size:14px;">View Product Link</a>
  </main>
</body>
</html>`);
  } catch (error) {
    return sendServerError(res, error, 'Failed to build product share preview');
  }
};

module.exports = { getProducts, getProduct, createProduct, updateProduct, deleteProduct, getCategories, shareProductPreview };
