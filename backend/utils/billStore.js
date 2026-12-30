const fs = require('fs');
const fsp = require('fs/promises');
const path = require('path');
const mongoose = require('mongoose');

const BILL_FILE_PATH = path.join(__dirname, '..', 'bill.json');

let writeQueue = Promise.resolve();

const enqueueWrite = (task) => {
  const next = writeQueue.then(task, task);
  writeQueue = next.catch(() => {});
  return next;
};

const toIso = (val, fallback = new Date()) => {
  if (!val) return fallback.toISOString();
  const d = val instanceof Date ? val : new Date(val);
  return Number.isNaN(d.getTime()) ? fallback.toISOString() : d.toISOString();
};

/**
 * Converts a Mongoose Order document (plus optional Payment metadata) into a sanitized
 * billing record without leaking secrets, signatures, passwords, or bank credentials.
 */
const formatOrderAsBill = (order, paymentMeta = null) => {
  if (!order || !order._id) return null;

  const orderId = String(order._id);
  const rawOrderNumber = order.orderNumber ? String(order.orderNumber).trim() : '';
  const billNumber = rawOrderNumber
    ? `INV-${rawOrderNumber}`
    : `INV-${orderId.slice(-6).toUpperCase()}`;

  const populatedUser = order.user && typeof order.user === 'object' && order.user._id ? order.user : null;
  const userId = populatedUser ? String(populatedUser._id) : order.user ? String(order.user) : '';

  const addr = order.shippingAddress || {};
  const items = Array.isArray(order.items)
    ? order.items.map((item) => {
        const qty = Math.max(1, Number(item.quantity) || 1);
        const unitPrice = Number(item.price) || 0;
        const prodId =
          item.product && typeof item.product === 'object' && item.product._id
            ? String(item.product._id)
            : item.product
              ? String(item.product)
              : '';
        return {
          product: prodId,
          name: String(item.name || item.product?.name || 'Item'),
          quantity: qty,
          unitPrice,
          lineTotal: Math.round(unitPrice * qty * 100) / 100,
        };
      })
    : [];

  const extraFees = Array.isArray(order.extraFees)
    ? order.extraFees.map((f) => ({
        name: String(f.name || 'Fee'),
        type: f.type === 'percentage' ? 'percentage' : 'fixed',
        value: Number(f.value) || 0,
        amount: Number(f.amount) || 0,
      }))
    : [];

  return {
    billNumber,
    orderId,
    orderNumber: rawOrderNumber || `RoBo-IND-${orderId.slice(-6).toUpperCase()}`,
    userId,
    customer: {
      fullName: String(addr.fullName || populatedUser?.fullName || ''),
      email: String(populatedUser?.email || ''),
      mobile: String(addr.mobile || populatedUser?.mobile || ''),
      addressLine: String(addr.addressLine || ''),
      city: String(addr.city || order.city || ''),
      state: String(addr.state || order.state || ''),
      pincode: String(addr.pincode || order.customerPincode || ''),
    },
    items,
    subtotal: Number(order.subtotal) || 0,
    couponCode: String(order.couponCode || ''),
    couponDiscount: Number(order.couponDiscount) || 0,
    shippingCharge: Number(order.shippingCharge) || 0,
    extraFees,
    extraFeesTotal: Number(order.extraFeesTotal) || 0,
    totalAmount: Number(order.totalAmount) || 0,
    payment: {
      method: String(paymentMeta?.paymentMethod || order.paymentMethod || 'COD'),
      status: String(order.paymentStatus || 'Pending'),
      refundStatus: String(order.refundStatus || 'N/A'),
      razorpayOrderId: String(order.razorpayOrderId || paymentMeta?.razorpayOrderId || ''),
      razorpayPaymentId: String(order.razorpayPaymentId || paymentMeta?.razorpayPaymentId || ''),
      transactionTimestamp: paymentMeta?.transactionTimestamp
        ? toIso(paymentMeta.transactionTimestamp)
        : toIso(order.orderDate || order.createdAt),
    },
    orderStatus: String(order.orderStatus || 'Placed'),
    issuedAt: toIso(order.orderDate || order.createdAt),
    updatedAt: new Date().toISOString(),
  };
};

const readStoreUnsafe = async (filePath = BILL_FILE_PATH) => {
  try {
    if (!fs.existsSync(filePath)) {
      return { updatedAt: null, totalBills: 0, bills: [] };
    }
    const raw = await fsp.readFile(filePath, 'utf8');
    if (!raw || !raw.trim()) {
      return { updatedAt: null, totalBills: 0, bills: [] };
    }
    const parsed = JSON.parse(raw);
    const bills = Array.isArray(parsed?.bills) ? parsed.bills : [];
    return {
      updatedAt: parsed?.updatedAt || null,
      totalBills: bills.length,
      bills,
    };
  } catch {
    return { updatedAt: null, totalBills: 0, bills: [] };
  }
};

const writeStoreUnsafe = async (bills, filePath = BILL_FILE_PATH) => {
  const sorted = [...bills].sort(
    (a, b) => new Date(b.issuedAt || 0).getTime() - new Date(a.issuedAt || 0).getTime()
  );
  const payload = {
    updatedAt: new Date().toISOString(),
    totalBills: sorted.length,
    bills: sorted,
  };
  const jsonText = JSON.stringify(payload, null, 2) + '\n';
  const tempPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;

  try {
    await fsp.writeFile(tempPath, jsonText, 'utf8');
    await fsp.rename(tempPath, filePath);
  } catch {
    // Fallback direct write if atomic rename fails under Windows AV/locking
    await fsp.unlink(tempPath).catch(() => {});
    await fsp.writeFile(filePath, jsonText, 'utf8');
  }

  return payload;
};

/**
 * Inserts or updates a single order's bill inside backend/bill.json atomically.
 */
const upsertBillFromOrder = (order, paymentMeta = null, filePath = BILL_FILE_PATH) => {
  const bill = formatOrderAsBill(order, paymentMeta);
  if (!bill) return Promise.resolve(null);

  return enqueueWrite(async () => {
    const store = await readStoreUnsafe(filePath);
    const idx = store.bills.findIndex((b) => String(b.orderId) === bill.orderId);
    if (idx >= 0) {
      // Preserve previously enriched email/payment details if caller didn't populate them
      const prev = store.bills[idx];
      if (!bill.customer.email && prev.customer?.email) {
        bill.customer.email = prev.customer.email;
      }
      if (!bill.payment.razorpayPaymentId && prev.payment?.razorpayPaymentId) {
        bill.payment.razorpayPaymentId = prev.payment.razorpayPaymentId;
      }
      store.bills[idx] = bill;
    } else {
      store.bills.unshift(bill);
    }
    await writeStoreUnsafe(store.bills, filePath);
    return bill;
  }).catch((err) => {
    console.warn('Bill Store Update Warning:', err.message);
    return null;
  });
};

/**
 * Backfills & synchronizes all existing MongoDB orders into backend/bill.json without
 * modifying any database documents.
 */
const syncAllBillsFromDatabase = async (filePath = BILL_FILE_PATH) => {
  const Order = require('../models/Order');
  const Payment = require('../models/Payment');

  const [orders, payments] = await Promise.all([
    Order.find()
      .populate('user', 'fullName email mobile')
      .sort({ createdAt: -1 })
      .lean(),
    Payment.find({ order: mongoose.trusted({ $ne: null }) })
      .select('order paymentMethod razorpayOrderId razorpayPaymentId transactionTimestamp')
      .lean()
      .catch(() => []),
  ]);

  const paymentByOrderId = new Map();
  for (const p of payments) {
    if (p?.order) paymentByOrderId.set(String(p.order), p);
  }

  return enqueueWrite(async () => {
    const existingStore = await readStoreUnsafe(filePath);
    const bills = [];
    for (const order of orders) {
      const pMeta = paymentByOrderId.get(String(order._id)) || null;
      const formatted = formatOrderAsBill(order, pMeta);
      if (formatted) {
        formatted.updatedAt = order.updatedAt ? toIso(order.updatedAt) : formatted.issuedAt;
        bills.push(formatted);
      }
    }

    const sortedNext = [...bills].sort(
      (a, b) => new Date(b.issuedAt || 0).getTime() - new Date(a.issuedAt || 0).getTime()
    );
    const stripVolatile = (arr) => arr.map(({ updatedAt: _u, ...rest }) => rest);
    if (
      existingStore.bills.length === sortedNext.length &&
      JSON.stringify(stripVolatile(existingStore.bills)) === JSON.stringify(stripVolatile(sortedNext))
    ) {
      return existingStore;
    }

    return writeStoreUnsafe(sortedNext, filePath);
  });
};

const readBillsStore = (filePath = BILL_FILE_PATH) => enqueueWrite(() => readStoreUnsafe(filePath));

module.exports = {
  BILL_FILE_PATH,
  formatOrderAsBill,
  upsertBillFromOrder,
  syncAllBillsFromDatabase,
  readBillsStore,
};
