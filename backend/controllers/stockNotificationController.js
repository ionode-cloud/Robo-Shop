const mongoose = require('mongoose');
const Product = require('../models/Product');
const StockNotification = require('../models/StockNotification');
const { isValidObjectId, asCleanString, sendServerError } = require('../utils/securityHelpers');

const MAX_RESTOCK_POPUP_SHOWS = 2;

const normalizeClientId = (raw) => {
  const cleaned = asCleanString(raw, 80);
  if (!cleaned || !/^[a-zA-Z0-9_-]{8,80}$/.test(cleaned)) {
    return '';
  }
  return cleaned;
};

const resolveSubscriberKeys = (req, rawClientId) => {
  const keys = [];
  if (req.user && req.user._id) {
    keys.push(`user:${req.user._id.toString()}`);
  }
  const clientId = normalizeClientId(rawClientId || req.headers['x-notify-client']);
  if (clientId) {
    keys.push(`client:${clientId}`);
  }
  return {
    primaryKey: keys[0] || '',
    allKeys: Array.from(new Set(keys)),
  };
};

/* ── Helper called when admin restocks a product ── */
const markProductRestockedAlerts = async (product) => {
  if (!product || !product._id) return 0;
  const qty = Number(product.stockQty);
  const isAvailable =
    product.isActive !== false &&
    product.stock !== 'Out of Stock' &&
    (Number.isFinite(qty) ? qty > 0 : false);

  if (!isAvailable) return 0;

  const result = await StockNotification.updateMany(
    { product: product._id, status: 'pending' },
    {
      $set: {
        status: 'restocked',
        shownCount: 0,
        restockedAt: new Date(),
      },
    }
  );
  return result?.modifiedCount || 0;
};

/* ── POST /api/stock-notifications/subscribe ── */
const subscribeRestockAlert = async (req, res) => {
  try {
    const productId = asCleanString(req.body?.productId, 40);
    if (!isValidObjectId(productId)) {
      return res.status(400).json({ success: false, message: 'Invalid product ID' });
    }

    const { primaryKey, allKeys } = resolveSubscriberKeys(req, req.body?.clientId);
    if (!primaryKey) {
      return res.status(400).json({ success: false, message: 'Subscriber identifier is required' });
    }

    const product = await Product.findOne({ _id: productId, isActive: true }).select('name stock stockQty');
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }

    const isOutOfStock = product.stock === 'Out of Stock' || Number(product.stockQty || 0) <= 0;
    if (!isOutOfStock) {
      return res.status(200).json({
        success: true,
        alreadyInStock: true,
        subscribed: false,
        message: `${product.name} is already back in stock!`,
      });
    }

    await StockNotification.findOneAndUpdate(
      { product: product._id, subscriberKey: mongoose.trusted({ $in: allKeys }) },
      {
        $set: {
          product: product._id,
          user: req.user?._id || null,
          subscriberKey: primaryKey,
          status: 'pending',
          shownCount: 0,
          restockedAt: null,
        },
      },
      { upsert: true, new: true }
    );

    res.status(200).json({
      success: true,
      subscribed: true,
      productId: product._id.toString(),
      message: `We will notify you when ${product.name} is back in stock!`,
    });
  } catch (error) {
    return sendServerError(res, error, 'Failed to process stock notification');
  }
};

/* ── GET /api/stock-notifications/my ── */
const getMyRestockAlerts = async (req, res) => {
  try {
    const { allKeys } = resolveSubscriberKeys(req, req.query?.clientId);
    if (allKeys.length === 0) {
      return res.status(200).json({
        success: true,
        pendingProductIds: [],
        restockedAlerts: [],
      });
    }

    const records = await StockNotification.find({
      subscriberKey: mongoose.trusted({ $in: allKeys }),
      status: mongoose.trusted({ $in: ['pending', 'restocked'] }),
    })
      .populate('product', 'name slug price oldPrice image category stock stockQty isActive')
      .sort({ restockedAt: -1, updatedAt: -1 })
      .lean();

    const pendingProductIds = [];
    const seenRestockedProducts = new Set();
    const restockedAlerts = [];

    for (const rec of records) {
      const prod = rec.product;
      if (!prod || prod.isActive === false) continue;

      if (rec.status === 'pending') {
        pendingProductIds.push(String(prod._id));
      } else if (
        rec.status === 'restocked' &&
        Number(rec.shownCount || 0) < MAX_RESTOCK_POPUP_SHOWS &&
        prod.stock !== 'Out of Stock' &&
        Number(prod.stockQty || 0) > 0
      ) {
        const pid = String(prod._id);
        if (!seenRestockedProducts.has(pid)) {
          seenRestockedProducts.add(pid);
          restockedAlerts.push({
            _id: String(rec._id),
            shownCount: Number(rec.shownCount || 0),
            restockedAt: rec.restockedAt,
            product: prod,
          });
        }
      }
    }

    res.status(200).json({
      success: true,
      pendingProductIds: Array.from(new Set(pendingProductIds)),
      restockedAlerts,
    });
  } catch (error) {
    return sendServerError(res, error, 'Failed to process stock notification');
  }
};

/* ── POST /api/stock-notifications/acknowledge ── */
const acknowledgeRestockAlerts = async (req, res) => {
  try {
    const rawIds = Array.isArray(req.body?.notificationIds) ? req.body.notificationIds : [];
    const validIds = rawIds.map((id) => asCleanString(id, 40)).filter(isValidObjectId);
    const { allKeys } = resolveSubscriberKeys(req, req.body?.clientId);

    if (validIds.length === 0 || allKeys.length === 0) {
      return res.status(200).json({ success: true, updated: 0 });
    }

    const alerts = await StockNotification.find({
      _id: mongoose.trusted({ $in: validIds }),
      subscriberKey: mongoose.trusted({ $in: allKeys }),
      status: 'restocked',
    });

    let updated = 0;
    for (const alert of alerts) {
      const nextCount = Number(alert.shownCount || 0) + 1;
      alert.shownCount = nextCount;
      if (nextCount >= MAX_RESTOCK_POPUP_SHOWS) {
        alert.status = 'completed';
      }
      await alert.save();
      updated += 1;
    }

    res.status(200).json({ success: true, updated });
  } catch (error) {
    return sendServerError(res, error, 'Failed to process stock notification');
  }
};

module.exports = {
  MAX_RESTOCK_POPUP_SHOWS,
  markProductRestockedAlerts,
  subscribeRestockAlert,
  getMyRestockAlerts,
  acknowledgeRestockAlerts,
};
