const assert = require('assert');
const http = require('http');
const express = require('express');
const cookieParser = require('cookie-parser');
const mongoose = require('mongoose');

const Product = require('../models/Product');
const StockNotification = require('../models/StockNotification');
const {
  markProductRestockedAlerts,
  subscribeRestockAlert,
  getMyRestockAlerts,
  acknowledgeRestockAlerts,
} = require('../controllers/stockNotificationController');

const runTests = async () => {
  const ORIGINAL_ENV = { ...process.env };
  process.env.JWT_SECRET = 'test_jwt_secret_key_for_stock_notifications_123456';

  const productId = new mongoose.Types.ObjectId();
  const productDoc = {
    _id: productId,
    name: 'ESP32-S3 DevKit',
    slug: 'esp32-s3-devkit-abc123',
    price: 599,
    oldPrice: 699,
    image: '/uploads/esp32.png',
    category: 'ESP32',
    stock: 'Out of Stock',
    stockQty: 0,
    isActive: true,
  };

  const alertsStore = [];

  // Stub Product.findOne
  const origProductFindOne = Product.findOne;
  Product.findOne = (query) => ({
    select: async () => {
      if (String(query._id) === String(productId) && query.isActive !== false) {
        return productDoc;
      }
      return null;
    },
  });

  // Stub StockNotification static methods
  const origFindOneAndUpdate = StockNotification.findOneAndUpdate;
  const origUpdateMany = StockNotification.updateMany;
  const origFind = StockNotification.find;

  StockNotification.findOneAndUpdate = async (filter, update) => {
    const keys = filter.subscriberKey?.$in || [filter.subscriberKey];
    let existing = alertsStore.find(
      (a) => String(a.product) === String(filter.product) && keys.includes(a.subscriberKey)
    );
    const setFields = update.$set || {};
    if (!existing) {
      existing = {
        _id: new mongoose.Types.ObjectId(),
        ...setFields,
      };
      alertsStore.push(existing);
    } else {
      Object.assign(existing, setFields);
    }
    return existing;
  };

  StockNotification.updateMany = async (filter, update) => {
    let modifiedCount = 0;
    for (const a of alertsStore) {
      if (String(a.product) === String(filter.product) && a.status === filter.status) {
        Object.assign(a, update.$set || {});
        modifiedCount += 1;
      }
    }
    return { modifiedCount };
  };

  const wrapSave = (doc) => ({
    ...doc,
    set status(val) { doc.status = val; },
    get status() { return doc.status; },
    set shownCount(val) { doc.shownCount = val; },
    get shownCount() { return doc.shownCount; },
    save: async () => doc,
  });

  StockNotification.find = (filter) => {
    const matches = () => {
      const keys = filter.subscriberKey?.$in || [];
      const ids = (filter._id?.$in || []).map(String);
      const statuses = filter.status?.$in || (filter.status ? [filter.status] : null);
      return alertsStore.filter((a) => {
        if (keys.length && !keys.includes(a.subscriberKey)) return false;
        if (ids.length && !ids.includes(String(a._id))) return false;
        if (statuses && !statuses.includes(a.status)) return false;
        return true;
      });
    };

    const resultPromise = () => Promise.resolve(matches().map(wrapSave));
    return {
      populate: () => ({
        sort: () => ({
          lean: async () =>
            matches().map((a) => ({
              ...a,
              product: productDoc,
            })),
        }),
      }),
      then: (resolve, reject) => resultPromise().then(resolve, reject),
    };
  };

  const app = express();
  app.use(cookieParser());
  app.use(express.json());
  app.post('/api/stock-notifications/subscribe', subscribeRestockAlert);
  app.get('/api/stock-notifications/my', getMyRestockAlerts);
  app.post('/api/stock-notifications/acknowledge', acknowledgeRestockAlerts);

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;

  const request = (method, path, body = null) =>
    new Promise((resolve, reject) => {
      const req = http.request({ hostname: '127.0.0.1', port, path, method, headers: { 'Content-Type': 'application/json' } }, (res) => {
        let data = '';
        res.on('data', (c) => (data += c));
        res.on('end', () => resolve({ status: res.statusCode, body: JSON.parse(data) }));
      });
      req.on('error', reject);
      if (body) req.write(JSON.stringify(body));
      req.end();
    });

  let passed = 0;
  const test = async (name, fn) => {
    await fn();
    passed += 1;
    console.log(`PASS | ${name}`);
  };

  try {
    const clientId = 'guest_client_12345678';

    await test('1. Subscribe while out of stock stores pending alert', async () => {
      const res = await request('POST', '/api/stock-notifications/subscribe', {
        productId: String(productId),
        clientId,
      });
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.subscribed, true);
      assert.strictEqual(alertsStore.length, 1);
      assert.strictEqual(alertsStore[0].status, 'pending');
    });

    await test('2. Restocking product transitions pending alert to restocked', async () => {
      productDoc.stock = 'In Stock';
      productDoc.stockQty = 25;
      const modified = await markProductRestockedAlerts(productDoc);
      assert.strictEqual(modified, 1);
      assert.strictEqual(alertsStore[0].status, 'restocked');
      assert.strictEqual(alertsStore[0].shownCount, 0);
    });

    await test('3. Popup shows on 1st and 2nd app open, then stops on 3rd app open', async () => {
      // 1st app open
      const open1 = await request('GET', `/api/stock-notifications/my?clientId=${clientId}`);
      assert.strictEqual(open1.status, 200);
      assert.strictEqual(open1.body.restockedAlerts.length, 1);
      const alertId = open1.body.restockedAlerts[0]._id;
      await request('POST', '/api/stock-notifications/acknowledge', { notificationIds: [alertId], clientId });
      assert.strictEqual(alertsStore[0].shownCount, 1);
      assert.strictEqual(alertsStore[0].status, 'restocked');

      // 2nd app open
      const open2 = await request('GET', `/api/stock-notifications/my?clientId=${clientId}`);
      assert.strictEqual(open2.body.restockedAlerts.length, 1);
      await request('POST', '/api/stock-notifications/acknowledge', { notificationIds: [alertId], clientId });
      assert.strictEqual(alertsStore[0].shownCount, 2);
      assert.strictEqual(alertsStore[0].status, 'completed');

      // 3rd app open -> no popup
      const open3 = await request('GET', `/api/stock-notifications/my?clientId=${clientId}`);
      assert.strictEqual(open3.body.restockedAlerts.length, 0);
    });

    await test('4. Mongoose sanitizeFilter preserves trusted $in queries for StockNotification', async () => {
      StockNotification.find = origFind;
      const sanitizeFilter = require('../node_modules/mongoose/lib/helpers/query/sanitizeFilter');

      const untrustedFilter = { subscriberKey: { $in: [clientId] } };
      sanitizeFilter(untrustedFilter);
      assert.throws(() => {
        const badQ = StockNotification.find(untrustedFilter);
        badQ.cast(StockNotification);
      });

      const trustedFilter = {
        _id: mongoose.trusted({ $in: [new mongoose.Types.ObjectId()] }),
        subscriberKey: mongoose.trusted({ $in: [clientId] }),
        status: mongoose.trusted({ $in: ['pending', 'restocked'] }),
      };
      sanitizeFilter(trustedFilter);
      const q = StockNotification.find(trustedFilter);
      q.cast(StockNotification);
      assert.ok(Array.isArray(q.getFilter().subscriberKey.$in));
      assert.ok(Array.isArray(q.getFilter().status.$in));
    });

    console.log(`\nALL ${passed} STOCK NOTIFICATION TESTS PASSED.`);
  } finally {
    Product.findOne = origProductFindOne;
    StockNotification.findOneAndUpdate = origFindOneAndUpdate;
    StockNotification.updateMany = origUpdateMany;
    StockNotification.find = origFind;
    server.close();
    Object.keys(process.env).forEach((k) => {
      if (!(k in ORIGINAL_ENV)) delete process.env[k];
    });
    Object.assign(process.env, ORIGINAL_ENV);
  }
};

runTests().catch((err) => {
  console.error('STOCK NOTIFICATION TEST FAILED:', err);
  process.exit(1);
});
