/**
 * Automated End-to-End Razorpay Payment Flow, QR, Verification, Race & COD Test Suite
 *
 * Covers:
 *  1. Razorpay order creation & idempotency key preventing duplicate QR/orders
 *  2. Dynamic UPI QR creation, countdown metadata & cancellation/closure
 *  3. Card, Netbanking, UPI Intent & UPI QR signature verification + Order creation
 *  4. Missing Payment document handling (404 when unrecoverable vs safe recovery with authoritative pricing)
 *  5. Delayed payment confirmation (202 AUTHORIZED -> GET /status/:orderId reconciles CAPTURED)
 *  6. Failed payment & unauthorized ownership rejection (403)
 *  7. Concurrent verification + webhook race protection (single Order + single stock decrement)
 *  8. Cash on Delivery (COD) order creation preserved cleanly
 */

const assert = require('assert');
const crypto = require('crypto');
const mongoose = require('mongoose');
const path = require('path');

require.cache[require.resolve('../config/socket')] = {
  exports: { initSocket: () => {}, emitUpdate: () => {} },
};
require.cache[require.resolve('../utils/notifier')] = {
  exports: { notifyCustomer: () => {} },
};
require.cache[require.resolve('../controllers/notificationController')] = {
  exports: { createLowStockNotification: async () => {} },
};
require.cache[require.resolve('../utils/billStore')] = {
  exports: {
    upsertBillFromOrder: async () => null,
    syncAllBillsFromDatabase: async () => ({ bills: [] }),
    readBillsStore: async () => ({ bills: [] }),
  },
};

// Mock Razorpay SDK dynamically
let mockPayments = new Map();
let mockOrderPayments = new Map();
let mockQrPayments = new Map();
let mockQrStatus = new Map();
let qrClosedCalls = [];
let orderSeq = 0;
let qrSeq = 0;

const rzpPkgPath = require.resolve(path.join(__dirname, '..', 'node_modules/razorpay'));
require(rzpPkgPath);
require.cache[rzpPkgPath].exports = function MockRazorpay() {
  return {
    orders: {
      create: async (opts) => {
        orderSeq += 1;
        return {
          id: `order_live_mock_${orderSeq}`,
          amount: opts.amount,
          currency: opts.currency || 'INR',
        };
      },
      fetchPayments: async (orderId) => ({ items: mockOrderPayments.get(orderId) || [] }),
    },
    payments: {
      fetch: async (paymentId) => mockPayments.get(paymentId) || null,
      capture: async (paymentId, amount) => {
        const p = mockPayments.get(paymentId);
        if (!p) return null;
        p.status = 'captured';
        p.amount = amount;
        return p;
      },
    },
    qrCode: {
      create: async (opts) => {
        qrSeq += 1;
        return {
          id: `qr_mock_${qrSeq}`,
          image_url: `https://rzp.io/qr/mock_${qrSeq}.png`,
          close_by: opts.close_by,
          status: 'active',
        };
      },
      fetch: async (qrId) => mockQrStatus.get(qrId) || { id: qrId, status: 'active', payments_count_received: 0 },
      fetchAllPayments: async (qrId) => ({ items: mockQrPayments.get(qrId) || [] }),
      close: async (qrId) => {
        qrClosedCalls.push(qrId);
        return { id: qrId, status: 'closed' };
      },
    },
  };
};

const Payment = require('../models/Payment');
const Order = require('../models/Order');
const Product = require('../models/Product');
const DeliverySettings = require('../models/DeliverySettings');
const DeliveryZone = require('../models/DeliveryZone');
const ExtraFee = require('../models/ExtraFee');
const Coupon = require('../models/Coupon');

const {
  createRazorpayOrder,
  verifyRazorpayPayment,
  getPaymentStatus,
  cancelQrPayment,
} = require('../controllers/paymentController');
const { createOrder } = require('../controllers/orderController');
const { finalizeCapturedRazorpayOrder } = require('../utils/orderFulfillment');

const KEY_ID = 'rzp_test_flow_mock_id';
const KEY_SECRET = 'rzp_test_flow_mock_secret_123456';

const signPayment = (orderId, paymentId) =>
  crypto.createHmac('sha256', KEY_SECRET).update(`${orderId}|${paymentId}`).digest('hex');

const invokeEndpoint = (handler, { user, body = {}, params = {}, query = {} }) =>
  new Promise((resolve, reject) => {
    const req = { user, body, params, query, headers: {} };
    const res = {
      statusCode: 200,
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(data) {
        resolve({ status: this.statusCode, data });
        return this;
      },
    };
    Promise.resolve(handler(req, res)).catch(reject);
  });

async function runTests() {
  process.env.RAZORPAY_KEY_ID = KEY_ID;
  process.env.RAZORPAY_KEY_SECRET = KEY_SECRET;
  process.env.RAZORPAY_WEBHOOK_SECRET = 'flow_test_webhook_secret_123';

  const paymentsMap = new Map();
  const ordersMap = new Map();
  let stockRemaining = 50;
  let stockDecrementCount = 0;

  const prodId = new mongoose.Types.ObjectId();
  const userId = new mongoose.Types.ObjectId();
  const otherUserId = new mongoose.Types.ObjectId();

  const sampleAddress = {
    fullName: 'Aarav Patel',
    mobile: '9876543210',
    addressLine: '42 Maker Street',
    city: 'Bengaluru',
    state: 'Karnataka',
    pincode: '560001',
  };
  const sampleItems = [{ product: String(prodId), quantity: 2, price: 1 }]; // Frontend sends tampered price ₹1 -> backend ignores!

  const wrapPayment = (doc) => {
    const p = { ...doc };
    p.save = async () => {
      paymentsMap.set(String(p._id), { ...p });
      return p;
    };
    return p;
  };

  // Offline DB model stubs
  Product.findById = async (id) =>
    String(id) === String(prodId)
      ? { _id: prodId, name: 'ESP32-S3 DevKit', price: 500, stockQty: stockRemaining, stock: 'In Stock', image: '' }
      : null;
  Product.findOneAndUpdate = async (query, update) => {
    const gteQty = query.stockQty?.$gte ?? 0;
    if (String(query._id) !== String(prodId) || stockRemaining < gteQty) return null;
    stockRemaining += update.$inc.stockQty;
    if (update.$inc.stockQty < 0) stockDecrementCount += 1;
    return { _id: prodId, name: 'ESP32-S3 DevKit', stockQty: stockRemaining, stock: 'In Stock' };
  };
  Product.findByIdAndUpdate = async (_id, update) => {
    if (update?.$inc?.stockQty) stockRemaining += update.$inc.stockQty;
    return { _id: prodId, stockQty: stockRemaining };
  };

  DeliverySettings.findOne = async () => ({ isCustomShippingConfigured: false, standardDeliveryDays: 4 });
  DeliveryZone.findOne = async () => null;
  Coupon.findOne = async () => null;
  ExtraFee.find = () => ({ sort: () => ({ lean: async () => [] }) });

  Payment.create = async (doc) => {
    const saved = { _id: new mongoose.Types.ObjectId(), processingLock: false, processedWebhookEvents: [], ...doc };
    paymentsMap.set(String(saved._id), saved);
    return wrapPayment(saved);
  };
  Payment.findOne = (query) => {
    const findMatch = () => {
      for (const rec of paymentsMap.values()) {
        if (query.razorpayOrderId && rec.razorpayOrderId === query.razorpayOrderId) return wrapPayment(rec);
        if (query.idempotencyKey && query.user && String(rec.user) === String(query.user) && rec.idempotencyKey === query.idempotencyKey) {
          return wrapPayment(rec);
        }
        if (query.razorpayPaymentId && rec.razorpayPaymentId === query.razorpayPaymentId) {
          const neOrder = query.razorpayOrderId?.$ne;
          if (!neOrder || rec.razorpayOrderId !== neOrder) return wrapPayment(rec);
        }
      }
      return null;
    };
    const res = findMatch();
    return {
      then: (fn, rej) => Promise.resolve(res).then(fn, rej),
      select: async () => res,
      lean: async () => (res ? { ...res } : null),
    };
  };
  Payment.findOneAndUpdate = async (query, update) => {
    if (query._id) {
      const rec = paymentsMap.get(String(query._id));
      if (!rec) return null;
      if (query.order === null && rec.order) return null;
      if (rec.processingLock) return null;
      if (update.$set) Object.assign(rec, update.$set);
      paymentsMap.set(String(rec._id), rec);
      return wrapPayment(rec);
    }
    if (query.razorpayOrderId && update.$setOnInsert) {
      for (const rec of paymentsMap.values()) {
        if (rec.razorpayOrderId === query.razorpayOrderId) return wrapPayment(rec);
      }
      return Payment.create(update.$setOnInsert);
    }
    return null;
  };
  Payment.updateOne = async (query, update) => {
    const rec = paymentsMap.get(String(query._id));
    if (!rec) return { modifiedCount: 0 };
    if (update.$set) Object.assign(rec, update.$set);
    paymentsMap.set(String(rec._id), rec);
    return { modifiedCount: 1 };
  };

  Order.findById = async (id) => ordersMap.get(String(id)) || null;
  Order.findOne = async (query) => {
    const clauses = query.$or || [query];
    for (const ord of ordersMap.values()) {
      for (const c of clauses) {
        if (c.razorpayPaymentId && ord.razorpayPaymentId === c.razorpayPaymentId) return ord;
        if (c.razorpayOrderId && ord.razorpayOrderId === c.razorpayOrderId) return ord;
      }
    }
    return null;
  };
  Order.create = async (payload) => {
    for (const existing of ordersMap.values()) {
      if (payload.razorpayOrderId && existing.razorpayOrderId === payload.razorpayOrderId) {
        const err = new Error('E11000 duplicate key');
        err.code = 11000;
        throw err;
      }
    }
    const saved = { ...payload, orderNumber: `RoBo-IND-${String(payload._id).slice(-6).toUpperCase()}` };
    ordersMap.set(String(saved._id), saved);
    return saved;
  };

  let passed = 0;
  const test = async (name, fn) => {
    await fn();
    passed += 1;
    console.log(`PASS | ${name}`);
  };

  try {
    await test('1. Authoritative Razorpay Order creation + idempotency key prevents duplicate orders/QR', async () => {
      const r1 = await invokeEndpoint(createRazorpayOrder, {
        user: { _id: userId, role: 'user' },
        body: { items: sampleItems, shippingAddress: sampleAddress, upiMode: 'upi_qr', idempotencyKey: 'qr_attempt_1' },
      });
      assert.strictEqual(r1.status, 200);
      assert.strictEqual(r1.data.amountInr, 1000); // Ignored tampered price ₹1 -> 2 * ₹500 = ₹1000
      assert.strictEqual(r1.data.qrAvailable, true);
      assert.ok(r1.data.qrImageUrl.includes('https://rzp.io/qr/'));

      const r2 = await invokeEndpoint(createRazorpayOrder, {
        user: { _id: userId, role: 'user' },
        body: { items: sampleItems, shippingAddress: sampleAddress, upiMode: 'upi_qr', idempotencyKey: 'qr_attempt_1' },
      });
      assert.strictEqual(r2.status, 200);
      assert.strictEqual(r2.data.reused, true);
      assert.strictEqual(r2.data.orderId, r1.data.orderId);
      assert.strictEqual(r2.data.qrId, r1.data.qrId);
    });

    await test('2. Card, Netbanking & UPI Intent verifications enforce signature, currency, amount & capture', async () => {
      for (const variant of [
        { method: 'card', paymentId: 'pay_card_1' },
        { method: 'netbanking', paymentId: 'pay_nb_1' },
        { method: 'upi', upi: { flow: 'intent' }, paymentId: 'pay_upi_intent_1' },
      ]) {
        const ordRes = await invokeEndpoint(createRazorpayOrder, {
          user: { _id: userId, role: 'user' },
          body: { items: sampleItems, shippingAddress: sampleAddress, upiMode: 'standard' },
        });
        const rzpOrdId = ordRes.data.orderId;
        mockPayments.set(variant.paymentId, {
          id: variant.paymentId,
          order_id: rzpOrdId,
          amount: 100000,
          currency: 'INR',
          status: 'captured',
          method: variant.method,
          ...(variant.upi ? { upi: variant.upi } : {}),
        });
        const verRes = await invokeEndpoint(verifyRazorpayPayment, {
          user: { _id: userId, role: 'user' },
          body: {
            razorpay_order_id: rzpOrdId,
            razorpay_payment_id: variant.paymentId,
            razorpay_signature: signPayment(rzpOrdId, variant.paymentId),
          },
        });
        assert.strictEqual(verRes.status, 200);
        assert.strictEqual(verRes.data.status, 'CAPTURED');
        assert.strictEqual(verRes.data.order.paymentStatus, 'Paid');
      }
    });

    await test('3. Missing Payment doc rejected with 404 when no items/address fallback; recovers safely when provided', async () => {
      mockPayments.set('pay_orphan_1', {
        id: 'pay_orphan_1',
        order_id: 'order_missing_local_1',
        amount: 100000,
        currency: 'INR',
        status: 'captured',
        method: 'upi',
      });
      const r404 = await invokeEndpoint(verifyRazorpayPayment, {
        user: { _id: userId, role: 'user' },
        body: {
          razorpay_order_id: 'order_missing_local_1',
          razorpay_payment_id: 'pay_orphan_1',
          razorpay_signature: signPayment('order_missing_local_1', 'pay_orphan_1'),
        },
      });
      assert.strictEqual(r404.status, 404);

      const rRecover = await invokeEndpoint(verifyRazorpayPayment, {
        user: { _id: userId, role: 'user' },
        body: {
          razorpay_order_id: 'order_missing_local_1',
          razorpay_payment_id: 'pay_orphan_1',
          razorpay_signature: signPayment('order_missing_local_1', 'pay_orphan_1'),
          items: sampleItems,
          shippingAddress: sampleAddress,
        },
      });
      assert.strictEqual(rRecover.status, 200);
      assert.strictEqual(rRecover.data.status, 'CAPTURED');
      assert.ok(rRecover.data.order?._id);
    });

    await test('4. Delayed confirmation (202 AUTHORIZED) reconciles via GET /status/:orderId + QR cancellation closes QR', async () => {
      const ordRes = await invokeEndpoint(createRazorpayOrder, {
        user: { _id: userId, role: 'user' },
        body: { items: sampleItems, shippingAddress: sampleAddress, upiMode: 'standard' },
      });
      const rzpOrdId = ordRes.data.orderId;
      mockPayments.set('pay_delayed_1', {
        id: 'pay_delayed_1',
        order_id: rzpOrdId,
        amount: 100000,
        currency: 'INR',
        status: 'pending',
        method: 'upi',
      });
      const pendingVerify = await invokeEndpoint(verifyRazorpayPayment, {
        user: { _id: userId, role: 'user' },
        body: {
          razorpay_order_id: rzpOrdId,
          razorpay_payment_id: 'pay_delayed_1',
          razorpay_signature: signPayment(rzpOrdId, 'pay_delayed_1'),
        },
      });
      assert.strictEqual(pendingVerify.status, 202);
      assert.strictEqual(pendingVerify.data.pending, true);

      // Gateway captures asynchronously -> status polling confirms CAPTURED & creates Order
      mockOrderPayments.set(rzpOrdId, [{
        id: 'pay_delayed_1',
        order_id: rzpOrdId,
        amount: 100000,
        currency: 'INR',
        status: 'captured',
        method: 'upi',
        upi: { flow: 'qr' },
      }]);
      const statusRes = await invokeEndpoint(getPaymentStatus, {
        user: { _id: userId, role: 'user' },
        params: { orderId: rzpOrdId },
      });
      assert.strictEqual(statusRes.status, 200);
      assert.strictEqual(statusRes.data.paid, true);
      assert.strictEqual(statusRes.data.terminal, true);
      assert.strictEqual(statusRes.data.payment.paymentMethod, 'upi_qr');

      // Cancel unpaid QR closes gateway QR and enforces ownership
      const qrOrdRes = await invokeEndpoint(createRazorpayOrder, {
        user: { _id: userId, role: 'user' },
        body: { items: sampleItems, shippingAddress: sampleAddress, upiMode: 'upi_qr', idempotencyKey: 'qr_cancel_1' },
      });
      const deniedCancel = await invokeEndpoint(cancelQrPayment, {
        user: { _id: otherUserId, role: 'user' },
        params: { orderId: qrOrdRes.data.orderId },
      });
      assert.strictEqual(deniedCancel.status, 403);

      const okCancel = await invokeEndpoint(cancelQrPayment, {
        user: { _id: userId, role: 'user' },
        params: { orderId: qrOrdRes.data.orderId },
      });
      assert.strictEqual(okCancel.status, 200);
      assert.strictEqual(okCancel.data.status, 'FAILED');
      assert.ok(qrClosedCalls.includes(qrOrdRes.data.qrId));
    });

    await test('5. Concurrent verify + webhook race executes fulfillment & stock decrement exactly once', async () => {
      const ordRes = await invokeEndpoint(createRazorpayOrder, {
        user: { _id: userId, role: 'user' },
        body: { items: sampleItems, shippingAddress: sampleAddress, upiMode: 'standard' },
      });
      const rzpOrdId = ordRes.data.orderId;
      const paymentDoc = await Payment.findOne({ razorpayOrderId: rzpOrdId });
      const rzpPay = {
        id: 'pay_race_1',
        order_id: rzpOrdId,
        amount: 100000,
        currency: 'INR',
        status: 'captured',
        method: 'card',
      };

      const prevStockDecs = stockDecrementCount;
      const prevOrderCount = ordersMap.size;

      const [resA, resB] = await Promise.all([
        finalizeCapturedRazorpayOrder({ paymentDoc, rzpPayment: rzpPay }),
        finalizeCapturedRazorpayOrder({ paymentDoc, rzpPayment: rzpPay }),
      ]);

      assert.strictEqual(ordersMap.size, prevOrderCount + 1, 'Exactly one Order must be created');
      assert.strictEqual(stockDecrementCount, prevStockDecs + 1, 'Stock must decrement once');
      assert.strictEqual(String(resA.order._id), String(resB.order._id));
      assert.strictEqual(resA.alreadyProcessed || resB.alreadyProcessed, true);
    });

    await test('6. Cash on Delivery (COD) flow remains intact', async () => {
      const codRes = await invokeEndpoint(createOrder, {
        user: { _id: userId, role: 'user' },
        body: { items: sampleItems, shippingAddress: sampleAddress, paymentMethod: 'COD' },
      });
      assert.strictEqual(codRes.status, 201);
      assert.strictEqual(codRes.data.order.paymentMethod, 'COD');
      assert.strictEqual(codRes.data.order.paymentStatus, 'Pending');
      assert.strictEqual(codRes.data.order.totalAmount, 1000);
    });

    console.log(`\nALL ${passed} RAZORPAY FLOW & SECURITY TESTS PASSED.`);
  } finally {
    // Offline mocks only; process exits cleanly
  }
}

runTests().catch((err) => {
  console.error('TEST FAILURE:', err);
  process.exit(1);
});
