/**
 * Automated Razorpay Webhook Security & Event Handling Test Suite
 *
 * Covers:
 *  1. Valid webhook signature (Express raw body before express.json & csrfProtect)
 *  2. Invalid webhook signature rejection
 *  3. Missing signature rejection
 *  4. Tampered request body & invalid content-type rejection
 *  5. Duplicate webhook event idempotency (no double fulfillment / stock deduction)
 *  6. Payment captured event (+ authorized & order.paid)
 *  7. Payment failed event (never overwrites CAPTURED)
 *  8. QR payment completed event (qr_code.paid + qr_code.closed)
 *  9. Refund processed event (refund.processed + out-of-order refund.created)
 * 10. Missing webhook secret in production + controlled secret rotation
 */

const assert = require('assert');
const crypto = require('crypto');
const http = require('http');
const express = require('express');
const mongoose = require('mongoose');

// Stub Socket.IO & Customer Notifier before loading controllers
require.cache[require.resolve('../config/socket')] = {
  exports: {
    initSocket: () => {},
    emitUpdate: () => {},
  },
};

require.cache[require.resolve('../utils/notifier')] = {
  exports: {
    notifyCustomer: () => {},
  },
};

require.cache[require.resolve('../controllers/notificationController')] = {
  exports: {
    createLowStockNotification: async () => {},
  },
};

require.cache[require.resolve('../utils/billStore')] = {
  exports: {
    upsertBillFromOrder: async () => null,
    syncAllBillsFromDatabase: async () => ({ bills: [] }),
    readBillsStore: async () => ({ bills: [] }),
  },
};

const Payment = require('../models/Payment');
const Order = require('../models/Order');
const Product = require('../models/Product');
const validateEnv = require('../config/validateEnv');
const { csrfProtect } = require('../middleware/csrfMiddleware');
const {
  handleRazorpayWebhook,
  verifyRazorpayWebhookSignature,
} = require('../controllers/paymentController');

// ── In-Memory Mongoose Store Mocks ──
const makeStores = () => ({
  payments: new Map(),
  orders: new Map(),
  products: new Map(),
});

let stores = makeStores();
let stockDecrementCount = 0;

const wrapPaymentDoc = (raw) => {
  const doc = { ...raw };
  doc.save = async () => {
    stores.payments.set(String(doc._id), { ...doc });
    return doc;
  };
  return doc;
};

// Override Mongoose methods deterministically for offline testing
Payment.findOne = async (query) => {
  for (const record of stores.payments.values()) {
    if (query.razorpayOrderId && record.razorpayOrderId === query.razorpayOrderId) {
      return wrapPaymentDoc(record);
    }
    if (query.razorpayQrId && record.razorpayQrId === query.razorpayQrId) {
      return wrapPaymentDoc(record);
    }
    if (query.razorpayPaymentId && record.razorpayPaymentId === query.razorpayPaymentId) {
      return wrapPaymentDoc(record);
    }
  }
  return null;
};

Payment.findOneAndUpdate = async (query, update) => {
  const record = stores.payments.get(String(query._id));
  if (!record) return null;

  const neEvent = query.processedWebhookEvents?.$ne;
  if (neEvent && record.processedWebhookEvents.includes(neEvent)) {
    return null;
  }

  if (update?.$push?.processedWebhookEvents?.$each) {
    const nextEvents = [...record.processedWebhookEvents, ...update.$push.processedWebhookEvents.$each].slice(-50);
    record.processedWebhookEvents = nextEvents;
    stores.payments.set(String(record._id), record);
  }
  return wrapPaymentDoc(record);
};

Payment.updateOne = async (query, update) => {
  const record = stores.payments.get(String(query._id));
  if (!record) return { modifiedCount: 0 };
  if (update?.$pull?.processedWebhookEvents) {
    record.processedWebhookEvents = record.processedWebhookEvents.filter(
      (evt) => evt !== update.$pull.processedWebhookEvents
    );
    stores.payments.set(String(record._id), record);
    return { modifiedCount: 1 };
  }
  return { modifiedCount: 0 };
};

Order.findById = async (id) => stores.orders.get(String(id)) || null;

Order.findOne = async (query) => {
  const clauses = query.$or || [query];
  for (const ord of stores.orders.values()) {
    for (const c of clauses) {
      if (c.razorpayPaymentId && ord.razorpayPaymentId === c.razorpayPaymentId) return ord;
      if (c.razorpayOrderId && ord.razorpayOrderId === c.razorpayOrderId) return ord;
    }
  }
  return null;
};

Order.create = async (payload) => {
  const saved = { ...payload };
  stores.orders.set(String(saved._id), saved);
  return saved;
};

Order.findByIdAndUpdate = async (id, update) => {
  const ord = stores.orders.get(String(id));
  if (!ord) return null;
  if (update?.$set) Object.assign(ord, update.$set);
  stores.orders.set(String(id), ord);
  return ord;
};

Order.updateOne = async (query, update) => {
  const ord = stores.orders.get(String(query._id));
  if (!ord) return { modifiedCount: 0 };
  const neVal = query.refundStatus?.$ne;
  if (neVal && ord.refundStatus === neVal) return { modifiedCount: 0 };
  if (query.refundStatus && typeof query.refundStatus === 'string' && ord.refundStatus !== query.refundStatus) {
    return { modifiedCount: 0 };
  }
  if (update?.$set) Object.assign(ord, update.$set);
  stores.orders.set(String(query._id), ord);
  return { modifiedCount: 1 };
};

Product.findOneAndUpdate = async (query, update) => {
  const prod = stores.products.get(String(query._id));
  if (!prod) return null;
  const requiredQty = query.stockQty?.$gte || 0;
  if (prod.stockQty < requiredQty) return null;
  if (update?.$inc?.stockQty) {
    prod.stockQty += update.$inc.stockQty;
    stockDecrementCount += 1;
  }
  stores.products.set(String(prod._id), prod);
  return prod;
};

Product.findByIdAndUpdate = async () => ({});

const seedFixture = () => {
  stores = makeStores();
  stockDecrementCount = 0;

  const userId = new mongoose.Types.ObjectId();
  const prodId = new mongoose.Types.ObjectId();
  const payIdCard = new mongoose.Types.ObjectId();
  const payIdQr = new mongoose.Types.ObjectId();

  stores.products.set(String(prodId), {
    _id: prodId,
    name: 'ESP32 DevKit V1',
    stockQty: 20,
    stock: 'In Stock',
  });

  const snapshot = {
    items: [{ product: prodId, name: 'ESP32 DevKit V1', image: '', quantity: 2, price: 450 }],
    shippingAddress: {
      fullName: 'Test Buyer',
      mobile: '+919853583228',
      addressLine: '2nd Floor Plot 282',
      city: 'Bhubaneswar',
      state: 'Odisha',
      pincode: '751019',
    },
    couponCode: '',
    isExpress: false,
    subtotal: 900,
    couponDiscount: 0,
    shippingCharge: 50,
    extraFees: [],
    extraFeesTotal: 0,
    deliveryDays: 4,
    deliveryZone: 'Odisha',
  };

  stores.payments.set(String(payIdCard), {
    _id: payIdCard,
    user: userId,
    order: null,
    razorpayOrderId: 'order_test_capture_001',
    razorpayPaymentId: null,
    razorpayQrId: null,
    amount: 950,
    amountPaise: 95000,
    currency: 'INR',
    paymentMethod: 'razorpay',
    upiFlow: 'standard',
    status: 'CREATED',
    failureReason: '',
    processedWebhookEvents: [],
    checkoutSnapshot: snapshot,
  });

  stores.payments.set(String(payIdQr), {
    _id: payIdQr,
    user: userId,
    order: null,
    razorpayOrderId: 'order_test_qr_002',
    razorpayPaymentId: null,
    razorpayQrId: 'qr_test_upi_002',
    amount: 950,
    amountPaise: 95000,
    currency: 'INR',
    paymentMethod: 'upi_qr',
    upiFlow: 'qr',
    status: 'PENDING',
    failureReason: '',
    processedWebhookEvents: [],
    checkoutSnapshot: snapshot,
  });

  return { payIdCard, payIdQr, prodId };
};

// Helper to build Express server matching server.js middleware ordering
const startTestServer = () =>
  new Promise((resolve) => {
    const app = express();
    app.post(
      '/api/payment/webhook',
      (req, res, next) => {
        if (!req.is('application/json')) {
          return res.status(415).json({ success: false, message: 'Unsupported Media Type' });
        }
        next();
      },
      express.raw({ type: 'application/json', limit: '512kb' }),
      handleRazorpayWebhook
    );
    app.use(express.json());
    app.use('/api/', csrfProtect);
    app.post('/api/protected-check', (req, res) => res.json({ ok: true }));

    const server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, port: addr.port });
    });
  });

const sendHttpRequest = ({ port, path = '/api/payment/webhook', method = 'POST', headers = {}, body = '' }) =>
  new Promise((resolve, reject) => {
    const rawBuf = Buffer.isBuffer(body) ? body : Buffer.from(body, 'utf8');
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        path,
        method,
        headers: {
          'Content-Length': rawBuf.length,
          ...headers,
        },
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          let json = null;
          try {
            json = JSON.parse(text);
          } catch {
            json = { raw: text };
          }
          resolve({ status: res.statusCode, body: json });
        });
      }
    );
    req.on('error', reject);
    req.write(rawBuf);
    req.end();
  });

const signRaw = (rawStr, secret) => crypto.createHmac('sha256', secret).update(rawStr, 'utf8').digest('hex');

async function runTests() {
  const ORIGINAL_ENV = { ...process.env };
  const TEST_SECRET = crypto.randomBytes(32).toString('hex');
  const OLD_ROTATION_SECRET = crypto.randomBytes(32).toString('hex');

  process.env.RAZORPAY_WEBHOOK_SECRET = TEST_SECRET;
  delete process.env.RAZORPAY_WEBHOOK_SECRET_PREVIOUS;
  process.env.RAZORPAY_KEY_ID = 'rzp_test_unit_mock';
  process.env.RAZORPAY_KEY_SECRET = 'rzp_test_unit_mock_secret';

  const { server, port } = await startTestServer();
  let passed = 0;

  const test = async (name, fn) => {
    await fn();
    passed += 1;
    console.log(`PASS | ${name}`);
  };

  try {
    // 1. Valid webhook signature + Payment authorized
    await test('1. Valid webhook signature accepted before express.json() & csrfProtect', async () => {
      const { payIdCard } = seedFixture();
      const rawPayload = JSON.stringify({
        event: 'payment.authorized',
        created_at: 1734240001,
        payload: {
          payment: {
            entity: {
              id: 'pay_test_auth_001',
              order_id: 'order_test_capture_001',
              status: 'authorized',
              method: 'upi',
              upi: { flow: 'intent' },
              amount: 95000,
              currency: 'INR',
            },
          },
        },
      });
      const res = await sendHttpRequest({
        port,
        headers: {
          'Content-Type': 'application/json',
          'X-Razorpay-Signature': signRaw(rawPayload, TEST_SECRET),
          'X-Razorpay-Event-Id': 'evt_auth_001',
        },
        body: rawPayload,
      });
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.success, true);
      assert.strictEqual(stores.payments.get(String(payIdCard)).status, 'AUTHORIZED');
    });

    // 2. Invalid webhook signature
    await test('2. Invalid webhook signature rejected with 401 and zero DB mutation', async () => {
      const { payIdCard } = seedFixture();
      const rawPayload = JSON.stringify({
        event: 'payment.captured',
        payload: { payment: { entity: { id: 'pay_evil', order_id: 'order_test_capture_001', status: 'captured', amount: 95000, currency: 'INR' } } },
      });
      const res = await sendHttpRequest({
        port,
        headers: {
          'Content-Type': 'application/json',
          'X-Razorpay-Signature': signRaw(rawPayload, 'wrong_secret_value'),
        },
        body: rawPayload,
      });
      assert.strictEqual(res.status, 401);
      assert.strictEqual(stores.payments.get(String(payIdCard)).status, 'CREATED');
      assert.strictEqual(stores.orders.size, 0);
    });

    // 3. Missing signature
    await test('3. Missing X-Razorpay-Signature rejected with 401', async () => {
      const { payIdCard } = seedFixture();
      const rawPayload = JSON.stringify({
        event: 'payment.captured',
        payload: { payment: { entity: { id: 'pay_nosig', order_id: 'order_test_capture_001', status: 'captured', amount: 95000, currency: 'INR' } } },
      });
      const res = await sendHttpRequest({
        port,
        headers: { 'Content-Type': 'application/json' },
        body: rawPayload,
      });
      assert.strictEqual(res.status, 401);
      assert.strictEqual(stores.payments.get(String(payIdCard)).status, 'CREATED');
    });

    // 4. Tampered request body + non-JSON Content-Type + parsed object rejection
    await test('4. Tampered raw body (401), invalid Content-Type (415), and parsed JSON object (400) rejected', async () => {
      const { payIdCard } = seedFixture();
      const originalRaw = JSON.stringify({
        event: 'payment.captured',
        payload: { payment: { entity: { id: 'pay_tamper', order_id: 'order_test_capture_001', status: 'captured', amount: 95000, currency: 'INR' } } },
      });
      // Valid signature for originalRaw, but body tampered by 1 rupee
      const tamperedRaw = originalRaw.replace('95000', '100');
      const sigForOriginal = signRaw(originalRaw, TEST_SECRET);

      const tamperedRes = await sendHttpRequest({
        port,
        headers: {
          'Content-Type': 'application/json',
          'X-Razorpay-Signature': sigForOriginal,
        },
        body: tamperedRaw,
      });
      assert.strictEqual(tamperedRes.status, 401);
      assert.strictEqual(stores.payments.get(String(payIdCard)).status, 'CREATED');

      // Wrong Content-Type rejected before parsing
      const wrongTypeRes = await sendHttpRequest({
        port,
        headers: {
          'Content-Type': 'text/plain',
          'X-Razorpay-Signature': sigForOriginal,
        },
        body: originalRaw,
      });
      assert.strictEqual(wrongTypeRes.status, 415);

      // Direct controller invocation with parsed JSON object must be rejected (never stringify parsed body)
      let directStatus = 0;
      await handleRazorpayWebhook(
        {
          headers: { 'x-razorpay-signature': sigForOriginal },
          body: JSON.parse(originalRaw),
          get: (h) => (h.toLowerCase() === 'x-razorpay-signature' ? sigForOriginal : undefined),
          is: () => true,
        },
        {
          status(code) {
            directStatus = code;
            return { json: (obj) => obj };
          },
        }
      );
      assert.strictEqual(directStatus, 400);
    });

    // 5. Duplicate webhook event idempotency
    await test('5. Duplicate webhook event processed once with zero double fulfillment', async () => {
      const { prodId } = seedFixture();
      const capturedPayload = JSON.stringify({
        event: 'payment.captured',
        created_at: 1734240100,
        payload: {
          payment: {
            entity: {
              id: 'pay_dup_001',
              order_id: 'order_test_capture_001',
              status: 'captured',
              method: 'upi',
              upi: { flow: 'intent' },
              amount: 95000,
              currency: 'INR',
            },
          },
        },
      });
      const sig = signRaw(capturedPayload, TEST_SECRET);

      const firstRes = await sendHttpRequest({
        port,
        headers: {
          'Content-Type': 'application/json',
          'X-Razorpay-Signature': sig,
          'X-Razorpay-Event-Id': 'evt_dup_unique_001',
        },
        body: capturedPayload,
      });
      assert.strictEqual(firstRes.status, 200);
      assert.strictEqual(stores.orders.size, 1);
      assert.strictEqual(stockDecrementCount, 1);

      const dupRes = await sendHttpRequest({
        port,
        headers: {
          'Content-Type': 'application/json',
          'X-Razorpay-Signature': sig,
          'X-Razorpay-Event-Id': 'evt_dup_unique_001',
        },
        body: capturedPayload,
      });
      assert.strictEqual(dupRes.status, 200);
      assert.strictEqual(dupRes.body.duplicate, true);
      assert.strictEqual(stores.orders.size, 1);
      assert.strictEqual(stockDecrementCount, 1);
      assert.strictEqual(stores.products.get(String(prodId)).stockQty, 18);
    });

    // 6. Payment captured event (+ order.paid idempotency)
    await test('6. payment.captured marks CAPTURED & Paid; subsequent order.paid stays idempotent', async () => {
      const { payIdCard, prodId } = seedFixture();
      const capturedPayload = JSON.stringify({
        event: 'payment.captured',
        created_at: 1734240100,
        payload: {
          payment: {
            entity: {
              id: 'pay_live_captured_001',
              order_id: 'order_test_capture_001',
              status: 'captured',
              method: 'upi',
              upi: { flow: 'intent' },
              amount: 95000,
              currency: 'INR',
            },
          },
        },
      });
      const sig = signRaw(capturedPayload, TEST_SECRET);

      const firstRes = await sendHttpRequest({
        port,
        headers: {
          'Content-Type': 'application/json',
          'X-Razorpay-Signature': sig,
          'X-Razorpay-Event-Id': 'evt_capture_unique_001',
        },
        body: capturedPayload,
      });
      assert.strictEqual(firstRes.status, 200);
      assert.strictEqual(firstRes.body.status, 'CAPTURED');
      assert.strictEqual(stores.orders.size, 1);
      assert.strictEqual(stockDecrementCount, 1);
      assert.strictEqual(stores.products.get(String(prodId)).stockQty, 18);

      // Delayed order.paid for the same Razorpay order (different event ID) must also stay idempotent
      const orderPaidPayload = JSON.stringify({
        event: 'order.paid',
        created_at: 1734240105,
        payload: {
          order: { entity: { id: 'order_test_capture_001', status: 'paid' } },
          payment: {
            entity: {
              id: 'pay_live_captured_001',
              order_id: 'order_test_capture_001',
              status: 'captured',
              method: 'upi',
              amount: 95000,
              currency: 'INR',
            },
          },
        },
      });
      const orderPaidRes = await sendHttpRequest({
        port,
        headers: {
          'Content-Type': 'application/json',
          'X-Razorpay-Signature': signRaw(orderPaidPayload, TEST_SECRET),
          'X-Razorpay-Event-Id': 'evt_order_paid_001',
        },
        body: orderPaidPayload,
      });
      assert.strictEqual(orderPaidRes.status, 200);
      assert.strictEqual(orderPaidRes.body.alreadyProcessed, true);
      assert.strictEqual(stores.orders.size, 1);
      assert.strictEqual(stockDecrementCount, 1);
      assert.strictEqual(stores.payments.get(String(payIdCard)).status, 'CAPTURED');
    });

    // 7. Payment failed event (+ never overwrites CAPTURED)
    await test('7. payment.failed marks FAILED with reason and never downgrades CAPTURED', async () => {
      const { payIdCard } = seedFixture();
      const failPayload = JSON.stringify({
        event: 'payment.failed',
        created_at: 1734240200,
        payload: {
          payment: {
            entity: {
              id: 'pay_failed_001',
              order_id: 'order_test_capture_001',
              status: 'failed',
              error_description: 'UPI PIN incorrect or timed out',
            },
          },
        },
      });
      const failRes = await sendHttpRequest({
        port,
        headers: {
          'Content-Type': 'application/json',
          'X-Razorpay-Signature': signRaw(failPayload, TEST_SECRET),
          'X-Razorpay-Event-Id': 'evt_fail_001',
        },
        body: failPayload,
      });
      assert.strictEqual(failRes.status, 200);
      const rec = stores.payments.get(String(payIdCard));
      assert.strictEqual(rec.status, 'FAILED');
      assert.strictEqual(rec.failureReason, 'UPI PIN incorrect or timed out');
      assert.strictEqual(stores.orders.size, 0);

      // Force CAPTURED state and send delayed payment.failed -> status remains CAPTURED
      rec.status = 'CAPTURED';
      stores.payments.set(String(payIdCard), rec);
      const lateFailRes = await sendHttpRequest({
        port,
        headers: {
          'Content-Type': 'application/json',
          'X-Razorpay-Signature': signRaw(failPayload, TEST_SECRET),
          'X-Razorpay-Event-Id': 'evt_fail_late_002',
        },
        body: failPayload,
      });
      assert.strictEqual(lateFailRes.status, 200);
      assert.strictEqual(stores.payments.get(String(payIdCard)).status, 'CAPTURED');
    });

    // 8. QR payment completed event (qr_code.paid + qr_code.closed)
    await test('8. qr_code.paid fulfills QR order even when payment.order_id is null; qr_code.closed handles expiry', async () => {
      const { payIdQr } = seedFixture();
      const qrPaidPayload = JSON.stringify({
        event: 'qr_code.paid',
        created_at: 1734240300,
        payload: {
          qr_code: {
            entity: {
              id: 'qr_test_upi_002',
              status: 'closed',
              notes: { razorpay_order_id: 'order_test_qr_002' },
            },
          },
          payment: {
            entity: {
              id: 'pay_qr_completed_002',
              order_id: null,
              status: 'captured',
              method: 'upi',
              amount: 95000,
              currency: 'INR',
            },
          },
        },
      });
      const qrRes = await sendHttpRequest({
        port,
        headers: {
          'Content-Type': 'application/json',
          'X-Razorpay-Signature': signRaw(qrPaidPayload, TEST_SECRET),
          'X-Razorpay-Event-Id': 'evt_qr_paid_001',
        },
        body: qrPaidPayload,
      });
      assert.strictEqual(qrRes.status, 200);
      assert.strictEqual(stores.payments.get(String(payIdQr)).status, 'CAPTURED');
      assert.strictEqual(stores.payments.get(String(payIdQr)).paymentMethod, 'upi_qr');
      assert.strictEqual(stores.orders.size, 1);

      // Fresh QR expiry via qr_code.closed
      const { payIdQr: freshQrId } = seedFixture();
      const qrClosedPayload = JSON.stringify({
        event: 'qr_code.closed',
        created_at: 1734240350,
        payload: {
          qr_code: {
            entity: {
              id: 'qr_test_upi_002',
              status: 'closed',
              close_reason: 'expired',
            },
          },
        },
      });
      const closeRes = await sendHttpRequest({
        port,
        headers: {
          'Content-Type': 'application/json',
          'X-Razorpay-Signature': signRaw(qrClosedPayload, TEST_SECRET),
          'X-Razorpay-Event-Id': 'evt_qr_closed_001',
        },
        body: qrClosedPayload,
      });
      assert.strictEqual(closeRes.status, 200);
      assert.strictEqual(stores.payments.get(String(freshQrId)).status, 'FAILED');
    });

    // 9. Refund processed event (and out-of-order refund.created protection)
    await test('9. refund.processed updates Payment=REFUNDED and Order=Refunded; delayed refund.created cannot downgrade', async () => {
      const { payIdCard } = seedFixture();
      const capturePayload = JSON.stringify({
        event: 'payment.captured',
        created_at: 1734240400,
        payload: {
          payment: {
            entity: {
              id: 'pay_refund_target_001',
              order_id: 'order_test_capture_001',
              status: 'captured',
              method: 'upi',
              amount: 95000,
              currency: 'INR',
            },
          },
        },
      });
      await sendHttpRequest({
        port,
        headers: {
          'Content-Type': 'application/json',
          'X-Razorpay-Signature': signRaw(capturePayload, TEST_SECRET),
          'X-Razorpay-Event-Id': 'evt_cap_before_refund',
        },
        body: capturePayload,
      });

      const refundProcessedPayload = JSON.stringify({
        event: 'refund.processed',
        created_at: 1734240500,
        payload: {
          refund: { entity: { id: 'rfnd_001', payment_id: 'pay_refund_target_001', amount: 95000, status: 'processed' } },
          payment: { entity: { id: 'pay_refund_target_001', order_id: 'order_test_capture_001' } },
        },
      });
      const refRes = await sendHttpRequest({
        port,
        headers: {
          'Content-Type': 'application/json',
          'X-Razorpay-Signature': signRaw(refundProcessedPayload, TEST_SECRET),
          'X-Razorpay-Event-Id': 'evt_refund_processed_001',
        },
        body: refundProcessedPayload,
      });
      assert.strictEqual(refRes.status, 200);
      const updatedPay = stores.payments.get(String(payIdCard));
      assert.strictEqual(updatedPay.status, 'REFUNDED');
      const updatedOrd = stores.orders.get(String(updatedPay.order));
      assert.strictEqual(updatedOrd.paymentStatus, 'Refunded');
      assert.strictEqual(updatedOrd.refundStatus, 'Refunded');

      // Out-of-order delayed refund.created arrives afterwards
      const delayedCreatedPayload = JSON.stringify({
        event: 'refund.created',
        created_at: 1734240450,
        payload: {
          refund: { entity: { id: 'rfnd_001', payment_id: 'pay_refund_target_001', amount: 95000, status: 'pending' } },
        },
      });
      await sendHttpRequest({
        port,
        headers: {
          'Content-Type': 'application/json',
          'X-Razorpay-Signature': signRaw(delayedCreatedPayload, TEST_SECRET),
          'X-Razorpay-Event-Id': 'evt_refund_created_late',
        },
        body: delayedCreatedPayload,
      });
      assert.strictEqual(stores.orders.get(String(updatedPay.order)).refundStatus, 'Refunded');
    });

    // 10. Missing webhook secret in production + controlled rotation check
    await test('10. Missing webhook secret in production fails validation & rejects webhooks (503); rotation works safely', async () => {
      // Check production validateEnv when RAZORPAY_WEBHOOK_SECRET is missing
      process.env.NODE_ENV = 'production';
      process.env.MONGODB_URI = 'mongodb://localhost:27017/test';
      process.env.JWT_SECRET = 'x'.repeat(40);
      delete process.env.RAZORPAY_WEBHOOK_SECRET;

      const missingValidation = validateEnv({ exitOnError: false });
      assert.strictEqual(missingValidation.valid, false);
      assert.ok(missingValidation.errors.some((e) => e.includes('RAZORPAY_WEBHOOK_SECRET')));

      // Webhook endpoint must reject with 503 when secret missing
      const rawPayload = JSON.stringify({ event: 'payment.captured', payload: {} });
      const res503 = await sendHttpRequest({
        port,
        headers: {
          'Content-Type': 'application/json',
          'X-Razorpay-Signature': signRaw(rawPayload, TEST_SECRET),
        },
        body: rawPayload,
      });
      assert.strictEqual(res503.status, 503);

      // Controlled secret rotation: primary + previous supported during transition, invalid rejected
      process.env.RAZORPAY_WEBHOOK_SECRET = TEST_SECRET;
      process.env.RAZORPAY_WEBHOOK_SECRET_PREVIOUS = OLD_ROTATION_SECRET;
      const validWithProd = validateEnv({ exitOnError: false });
      assert.strictEqual(validWithProd.valid, true);

      const rawBuf = Buffer.from(rawPayload, 'utf8');
      assert.strictEqual(
        verifyRazorpayWebhookSignature(rawBuf, signRaw(rawPayload, TEST_SECRET), [TEST_SECRET, OLD_ROTATION_SECRET]),
        true
      );
      assert.strictEqual(
        verifyRazorpayWebhookSignature(rawBuf, signRaw(rawPayload, OLD_ROTATION_SECRET), [TEST_SECRET, OLD_ROTATION_SECRET]),
        true
      );
      assert.strictEqual(
        verifyRazorpayWebhookSignature(rawBuf, signRaw(rawPayload, 'unauthorized_secret'), [TEST_SECRET, OLD_ROTATION_SECRET]),
        false
      );
    });

    console.log(`\nALL ${passed} RAZORPAY WEBHOOK SECURITY TESTS PASSED.`);
  } finally {
    server.close();
    Object.keys(process.env).forEach((k) => {
      if (!(k in ORIGINAL_ENV)) delete process.env[k];
    });
    Object.assign(process.env, ORIGINAL_ENV);
  }
}

runTests().catch((err) => {
  console.error('WEBHOOK TEST SUITE FAILED:', err);
  process.exit(1);
});
