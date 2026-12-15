/**
 * Automated Payment Index Migration & Create-Order Error Handling Test Suite
 *
 * Verifies:
 *  1. Partial unique index definition on razorpayPaymentId and razorpayQrId
 *  2. Absence of explicit null defaults / null coercion on unpaid Payment documents
 *  3. Safe non-destructive Payment.migrateIndexes() behavior ($unset nulls + drop legacy index + createIndexes)
 *  4. Multiple createRazorpayOrder calls succeed with null-free documents & E11000 masked cleanly
 */

const assert = require('assert');
const mongoose = require('mongoose');
const path = require('path');

// Stub Socket & Notifier before controllers load
require.cache[require.resolve('../config/socket')] = {
  exports: { initSocket: () => {}, emitUpdate: () => {} },
};
require.cache[require.resolve('../utils/notifier')] = {
  exports: { notifyCustomer: () => {} },
};
require.cache[require.resolve('../controllers/notificationController')] = {
  exports: { createLowStockNotification: async () => {} },
};

// Mock Razorpay SDK
const rzpPkgPath = require.resolve(path.join(__dirname, '..', 'node_modules/razorpay'));
require(rzpPkgPath);
let orderSeq = 0;
let lastOrderCreateOpts = null;
require.cache[rzpPkgPath].exports = function MockRazorpay() {
  return {
    orders: {
      create: async (opts) => {
        orderSeq += 1;
        lastOrderCreateOpts = opts;
        return {
          id: `order_mock_${orderSeq}`,
          amount: opts.amount,
          currency: opts.currency || 'INR',
        };
      },
    },
    payments: {
      fetch: async () => ({}),
    },
  };
};

const Payment = require('../models/Payment');
const Product = require('../models/Product');
const DeliverySettings = require('../models/DeliverySettings');
const DeliveryZone = require('../models/DeliveryZone');
const ExtraFee = require('../models/ExtraFee');
const Coupon = require('../models/Coupon');
const { createRazorpayOrder } = require('../controllers/paymentController');

async function runTests() {
  const ORIGINAL_ENV = { ...process.env };
  process.env.RAZORPAY_KEY_ID = 'rzp_test_unit_mock';
  process.env.RAZORPAY_KEY_SECRET = 'rzp_test_unit_mock_secret';
  process.env.RAZORPAY_WEBHOOK_SECRET = 'unit_webhook_secret_test';

  let passed = 0;
  const test = async (name, fn) => {
    await fn();
    passed += 1;
    console.log(`PASS | ${name}`);
  };

  try {
    await test('1. Schema indexes define partial unique index with $type string (no sparse null bug)', async () => {
      const schemaIndexes = Payment.schema.indexes();
      const payIdx = schemaIndexes.find(([keys]) => keys.razorpayPaymentId === 1);
      const qrIdx = schemaIndexes.find(([keys]) => keys.razorpayQrId === 1);
      assert.ok(payIdx, 'Expected razorpayPaymentId index');
      assert.strictEqual(payIdx[1].unique, true);
      assert.strictEqual(payIdx[1].sparse, undefined);
      assert.deepStrictEqual(payIdx[1].partialFilterExpression, { razorpayPaymentId: { $type: 'string' } });

      assert.ok(qrIdx, 'Expected razorpayQrId index');
      assert.strictEqual(qrIdx[1].unique, true);
      assert.deepStrictEqual(qrIdx[1].partialFilterExpression, { razorpayQrId: { $type: 'string' } });
    });

    await test('2. Unpaid Payment documents omit razorpayPaymentId and razorpayQrId instead of storing null', async () => {
      const userId = new mongoose.Types.ObjectId();
      const doc1 = new Payment({
        user: userId,
        razorpayOrderId: 'order_omit_null_1',
        amount: 500,
        amountPaise: 50000,
      });
      const doc2 = new Payment({
        user: userId,
        razorpayOrderId: 'order_omit_null_2',
        razorpayPaymentId: null,
        razorpayQrId: '',
        amount: 500,
        amountPaise: 50000,
      });
      const obj1 = doc1.toObject();
      const obj2 = doc2.toObject();
      assert.strictEqual('razorpayPaymentId' in obj1, false);
      assert.strictEqual('razorpayQrId' in obj1, false);
      assert.strictEqual('razorpayPaymentId' in obj2, false);
      assert.strictEqual('razorpayQrId' in obj2, false);
    });

    await test('3. Payment.migrateIndexes() unsets null/empty fields without deleting records and drops stale non-partial index', async () => {
      const storedDocs = [
        { _id: '1', razorpayOrderId: 'ord_1', razorpayPaymentId: null, razorpayQrId: null, amount: 100 },
        { _id: '2', razorpayOrderId: 'ord_2', razorpayPaymentId: 'pay_real_123', razorpayQrId: '', amount: 200 },
      ];
      let currentIndexes = [
        { name: '_id_', key: { _id: 1 } },
        { name: 'razorpayOrderId_1', key: { razorpayOrderId: 1 }, unique: true },
        { name: 'razorpayPaymentId_1', key: { razorpayPaymentId: 1 }, unique: true, sparse: true },
        { name: 'razorpayQrId_1', key: { razorpayQrId: 1 }, sparse: true },
      ];
      const dropped = [];
      let createIndexesCalled = false;

      const origCollection = Payment.collection;
      const origCreateIndexes = Payment.createIndexes;

      Object.defineProperty(Payment, 'collection', {
        configurable: true,
        get: () => ({
          updateMany: async (filter, update) => {
            const fields = Object.keys(update.$unset || {});
            for (const doc of storedDocs) {
              for (const f of fields) {
                if (doc[f] === null || doc[f] === '') {
                  delete doc[f];
                }
              }
            }
            return { modifiedCount: 1 };
          },
          indexes: async () => currentIndexes,
          dropIndex: async (name) => {
            dropped.push(name);
            currentIndexes = currentIndexes.filter((idx) => idx.name !== name);
          },
        }),
      });
      Payment.createIndexes = async () => {
        createIndexesCalled = true;
      };

      try {
        const res = await Payment.migrateIndexes();
        assert.strictEqual(res.migrated, true);
        assert.strictEqual(storedDocs.length, 2, 'No existing records may be deleted');
        assert.strictEqual('razorpayPaymentId' in storedDocs[0], false);
        assert.strictEqual('razorpayQrId' in storedDocs[0], false);
        assert.strictEqual(storedDocs[1].razorpayPaymentId, 'pay_real_123');
        assert.strictEqual('razorpayQrId' in storedDocs[1], false);
        assert.deepStrictEqual(dropped, ['razorpayPaymentId_1', 'razorpayQrId_1']);
        assert.strictEqual(createIndexesCalled, true);
      } finally {
        Object.defineProperty(Payment, 'collection', { configurable: true, value: origCollection });
        Payment.createIndexes = origCreateIndexes;
      }
    });

    await test('4. Multiple createRazorpayOrder calls succeed & E11000 errors are masked safely', async () => {
      const prodId = new mongoose.Types.ObjectId();
      const userId = new mongoose.Types.ObjectId();

      // Mock pricing lookups cleanly
      Product.findById = async () => ({ _id: prodId, name: 'Arduino Uno', price: 499, stockQty: 10, image: '' });
      DeliverySettings.findOne = async () => ({ isCustomShippingConfigured: false, standardDeliveryDays: 4 });
      DeliveryZone.findOne = async () => null;
      ExtraFee.find = () => ({ sort: () => ({ lean: async () => [] }) });
      Coupon.findOne = async () => null;

      const createdDocs = [];
      const seenPaymentStrings = new Set();
      Payment.migrateIndexes = async () => ({ migrated: true });
      Payment.create = async (payload) => {
        // Simulate partial unique index behavior on real string IDs (never indexing absent/null)
        assert.strictEqual('razorpayPaymentId' in payload, false);
        assert.strictEqual('razorpayQrId' in payload, false);
        if (typeof payload.razorpayPaymentId === 'string') {
          if (seenPaymentStrings.has(payload.razorpayPaymentId)) {
            const dup = new Error('E11000 duplicate key error');
            dup.code = 11000;
            throw dup;
          }
          seenPaymentStrings.add(payload.razorpayPaymentId);
        }
        const saved = { _id: new mongoose.Types.ObjectId(), ...payload };
        createdDocs.push(saved);
        return saved;
      };

      const makeReq = () => ({
        user: { _id: userId },
        body: {
          items: [{ product: String(prodId), quantity: 1 }],
          shippingAddress: {
            fullName: 'Buyer',
            mobile: '+919853583228',
            addressLine: 'Patrapada',
            city: 'Bhubaneswar',
            state: 'Odisha',
            pincode: '751019',
          },
          upiMode: 'standard',
        },
      });
      const callCreate = async () => {
        let status = 0;
        let body = null;
        await createRazorpayOrder(makeReq(), {
          status(code) {
            status = code;
            return { json(obj) { body = obj; } };
          },
        });
        return { status, body };
      };

      const res1 = await callCreate();
      assert.strictEqual(res1.body.checkoutConfigId, undefined);
      assert.strictEqual(lastOrderCreateOpts.checkout_config_id, undefined);

      process.env.RAZORPAY_CHECKOUT_CONFIG_ID = 'config_test_upi_first';
      const res2 = await callCreate();
      delete process.env.RAZORPAY_CHECKOUT_CONFIG_ID;

      assert.strictEqual(res1.status, 200);
      assert.strictEqual(res2.status, 200);
      assert.strictEqual(res2.body.checkoutConfigId, 'config_test_upi_first');
      assert.strictEqual(lastOrderCreateOpts.checkout_config_id, 'config_test_upi_first');
      assert.notStrictEqual(res1.body.orderId, res2.body.orderId);
      assert.strictEqual(createdDocs.length, 2);

      // Simulate unexpected E11000 error during create -> never leaks MongoDB index/collection names
      Payment.create = async () => {
        const err = new Error('E11000 duplicate key error collection: Robo-Shop.payments index: secret_idx');
        err.code = 11000;
        throw err;
      };
      const dupRes = await callCreate();
      assert.strictEqual(dupRes.status, 409);
      assert.strictEqual(dupRes.body.message.includes('E11000'), false);
      assert.strictEqual(dupRes.body.message.includes('Robo-Shop'), false);
    });

    console.log(`\nALL ${passed} PAYMENT INDEX & CREATE-ORDER TESTS PASSED.`);
  } finally {
    Object.keys(process.env).forEach((k) => {
      if (!(k in ORIGINAL_ENV)) delete process.env[k];
    });
    Object.assign(process.env, ORIGINAL_ENV);
  }
}

runTests().catch((err) => {
  console.error('PAYMENT INDEX TEST FAILED:', err);
  process.exit(1);
});
