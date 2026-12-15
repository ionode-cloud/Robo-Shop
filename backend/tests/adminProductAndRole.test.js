/**
 * Automated Admin Role Promotion, Full Admin Panel Access & Product Add Verification Suite
 */

const assert = require('assert');
const http = require('http');
const express = require('express');
const cookieParser = require('cookie-parser');
const mongoose = require('mongoose');

require.cache[require.resolve('../config/socket')] = {
  exports: { initSocket: () => {}, emitUpdate: () => {} },
};

const User = require('../models/User');
const Product = require('../models/Product');
const { protect } = require('../middleware/authMiddleware');
const { adminOnly } = require('../middleware/adminMiddleware');
const { updateUserRole } = require('../controllers/userController');
const { createProduct } = require('../controllers/productController');
const { COOKIE_NAMES, signAccessToken } = require('../utils/tokenManager');

async function runTests() {
  const ORIGINAL_ENV = { ...process.env };
  process.env.JWT_SECRET = '0123456789abcdef0123456789abcdef0123456789abcdef';

  const rootAdminId = new mongoose.Types.ObjectId();
  const registeredUserId = new mongoose.Types.ObjectId();
  const normalUserId = new mongoose.Types.ObjectId();

  const usersStore = new Map([
    [
      String(rootAdminId),
      {
        _id: rootAdminId,
        fullName: 'Root Admin',
        email: 'root@componentsdukan.com',
        role: 'admin',
        isActive: true,
        tokenVersion: 0,
        refreshTokens: [],
      },
    ],
    [
      String(registeredUserId),
      {
        _id: registeredUserId,
        fullName: 'Registered Member',
        email: 'member@componentsdukan.com',
        role: 'user',
        isActive: true,
        tokenVersion: 0,
        refreshTokens: [{ tokenHash: 'abc', scope: 'user', family: 'f1', expiresAt: new Date(Date.now() + 86400000) }],
      },
    ],
    [
      String(normalUserId),
      {
        _id: normalUserId,
        fullName: 'Normal Customer',
        email: 'buyer@componentsdukan.com',
        role: 'user',
        isActive: true,
        tokenVersion: 0,
        refreshTokens: [],
      },
    ],
  ]);

  const createdProducts = [];

  User.findById = (id) => {
    const record = usersStore.get(String(id)) || null;
    const makeDoc = (raw) => {
      if (!raw) return null;
      const doc = { ...raw };
      doc.save = async () => {
        usersStore.set(String(doc._id), { ...doc });
        return doc;
      };
      doc.toObject = () => ({ ...doc });
      return doc;
    };
    const obj = makeDoc(record);
    return {
      select: async () => obj,
      then: (fn, rej) => Promise.resolve(obj).then(fn, rej),
    };
  };

  Product.create = async (payload) => {
    const saved = { _id: new mongoose.Types.ObjectId(), ...payload };
    createdProducts.push(saved);
    return saved;
  };

  const app = express();
  app.use(cookieParser());
  app.use(express.json());
  app.patch('/api/admin/users/:id/role', protect, adminOnly, updateUserRole);
  app.get('/api/admin/panel-check', protect, adminOnly, (req, res) =>
    res.status(200).json({ success: true, adminId: req.user._id, role: req.user.role })
  );
  app.post('/api/products', protect, adminOnly, createProduct);

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  const request = ({ method, path, cookies = [], headers = {}, body = null }) =>
    new Promise((resolve, reject) => {
      const payload = body ? JSON.stringify(body) : '';
      const req = http.request(
        {
          hostname: '127.0.0.1',
          port,
          path,
          method,
          headers: {
            ...(cookies.length ? { Cookie: cookies.join('; ') } : {}),
            ...(payload ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) } : {}),
            ...headers,
          },
        },
        (res) => {
          const chunks = [];
          res.on('data', (c) => chunks.push(c));
          res.on('end', () => {
            const text = Buffer.concat(chunks).toString('utf8');
            resolve({ status: res.statusCode, body: JSON.parse(text) });
          });
        }
      );
      req.on('error', reject);
      if (payload) req.write(payload);
      req.end();
    });

  let passed = 0;
  const test = async (name, fn) => {
    await fn();
    passed += 1;
    console.log(`PASS | ${name}`);
  };

  try {
    const rootAdminToken = signAccessToken(usersStore.get(String(rootAdminId)), 'admin');
    const registeredUserCookieToken = signAccessToken(usersStore.get(String(registeredUserId)), 'user');
    const normalUserToken = signAccessToken(usersStore.get(String(normalUserId)), 'user');

    await test('1. Normal registered user blocked from admin panel & adding product with 403', async () => {
      const panelRes = await request({
        method: 'GET',
        path: '/api/admin/panel-check',
        cookies: [`${COOKIE_NAMES.userAccess}=${normalUserToken}`],
        headers: { 'X-Auth-Scope': 'admin' },
      });
      assert.strictEqual(panelRes.status, 403);

      const addProdRes = await request({
        method: 'POST',
        path: '/api/products',
        cookies: [`${COOKIE_NAMES.userAccess}=${normalUserToken}`],
        headers: { 'X-Auth-Scope': 'admin' },
        body: { name: 'Unauthorized Item', category: 'Sensors', price: 100 },
      });
      assert.strictEqual(addProdRes.status, 403);
      assert.strictEqual(createdProducts.length, 0);
    });

    await test('2. Root admin promotes registered user to admin; self-demotion is blocked with 400', async () => {
      const promoteRes = await request({
        method: 'PATCH',
        path: `/api/admin/users/${registeredUserId}/role`,
        cookies: [`${COOKIE_NAMES.adminAccess}=${rootAdminToken}`],
        headers: { 'X-Auth-Scope': 'admin' },
        body: { role: 'admin' },
      });
      assert.strictEqual(promoteRes.status, 200);
      assert.strictEqual(promoteRes.body.user.role, 'admin');

      const selfRes = await request({
        method: 'PATCH',
        path: `/api/admin/users/${rootAdminId}/role`,
        cookies: [`${COOKIE_NAMES.adminAccess}=${rootAdminToken}`],
        headers: { 'X-Auth-Scope': 'admin' },
        body: { role: 'user' },
      });
      assert.strictEqual(selfRes.status, 400);
    });

    await test('3. Promoted registered admin can access admin panel & add product (201) even via user cookie scope fallback', async () => {
      const panelRes = await request({
        method: 'GET',
        path: '/api/admin/panel-check',
        cookies: [`${COOKIE_NAMES.userAccess}=${registeredUserCookieToken}`],
        headers: { 'X-Auth-Scope': 'admin' },
      });
      assert.strictEqual(panelRes.status, 200);
      assert.strictEqual(panelRes.body.role, 'admin');

      const addProdRes = await request({
        method: 'POST',
        path: '/api/products',
        cookies: [`${COOKIE_NAMES.userAccess}=${registeredUserCookieToken}`],
        headers: { 'X-Auth-Scope': 'admin' },
        body: {
          name: 'ESP32-S3 Board',
          category: 'Microcontrollers',
          price: 599,
          oldPrice: 699,
          stockQty: 25,
          image: 'https://api.componentsdukan.com/uploads/test-img.png',
        },
      });
      assert.strictEqual(addProdRes.status, 201);
      assert.strictEqual(addProdRes.body.product.name, 'ESP32-S3 Board');
      assert.strictEqual(createdProducts.length, 1);
    });

    await test('4. Demoting admin back to user bumps tokenVersion and immediately revokes access (401)', async () => {
      const demoteRes = await request({
        method: 'PATCH',
        path: `/api/admin/users/${registeredUserId}/role`,
        cookies: [`${COOKIE_NAMES.adminAccess}=${rootAdminToken}`],
        headers: { 'X-Auth-Scope': 'admin' },
        body: { role: 'user' },
      });
      assert.strictEqual(demoteRes.status, 200);
      assert.strictEqual(usersStore.get(String(registeredUserId)).tokenVersion, 1);
      assert.strictEqual(usersStore.get(String(registeredUserId)).refreshTokens.length, 0);

      const postDemoteRes = await request({
        method: 'POST',
        path: '/api/products',
        cookies: [`${COOKIE_NAMES.userAccess}=${registeredUserCookieToken}`],
        headers: { 'X-Auth-Scope': 'admin' },
        body: { name: 'Should Fail', category: 'Sensors', price: 100 },
      });
      assert.strictEqual(postDemoteRes.status, 401);
    });

    await test('5. Admin createProduct applies safe defaults on empty/minimal body and still rejects unsafe URLs', async () => {
      const minimalRes = await request({
        method: 'POST',
        path: '/api/products',
        cookies: [`${COOKIE_NAMES.adminAccess}=${rootAdminToken}`],
        headers: { 'X-Auth-Scope': 'admin' },
        body: {},
      });
      assert.strictEqual(minimalRes.status, 201);
      assert.strictEqual(minimalRes.body.product.name, 'Untitled Product');
      assert.strictEqual(minimalRes.body.product.category, 'General');
      assert.strictEqual(minimalRes.body.product.price, 0);
      assert.strictEqual(minimalRes.body.product.stockQty, 100);
      assert.strictEqual(minimalRes.body.product.stock, 'In Stock');
      assert.strictEqual(minimalRes.body.product.badgeColor, 'blue');

      const unsafeRes = await request({
        method: 'POST',
        path: '/api/products',
        cookies: [`${COOKIE_NAMES.adminAccess}=${rootAdminToken}`],
        headers: { 'X-Auth-Scope': 'admin' },
        body: { image: 'javascript:alert(1)' },
      });
      assert.strictEqual(unsafeRes.status, 400);

      const nameAndPriceRes = await request({
        method: 'POST',
        path: '/api/products',
        cookies: [`${COOKIE_NAMES.adminAccess}=${rootAdminToken}`],
        headers: { 'X-Auth-Scope': 'admin' },
        body: { name: 'Quick Sensor', price: 149.5 },
      });
      assert.strictEqual(nameAndPriceRes.status, 201);
      assert.strictEqual(nameAndPriceRes.body.product.name, 'Quick Sensor');
      assert.strictEqual(nameAndPriceRes.body.product.price, 149.5);
      assert.strictEqual(nameAndPriceRes.body.product.category, 'General');

      const mrpFallbackRes = await request({
        method: 'POST',
        path: '/api/products',
        cookies: [`${COOKIE_NAMES.adminAccess}=${rootAdminToken}`],
        headers: { 'X-Auth-Scope': 'admin' },
        body: { name: 'MRP Sensor', oldPrice: 200, discount: 10 },
      });
      assert.strictEqual(mrpFallbackRes.status, 201);
      assert.strictEqual(mrpFallbackRes.body.product.price, 180);
    });

    console.log(`\nALL ${passed} ADMIN ROLE & PRODUCT ADD TESTS PASSED.`);
  } finally {
    server.close();
    Object.keys(process.env).forEach((k) => {
      if (!(k in ORIGINAL_ENV)) delete process.env[k];
    });
    Object.assign(process.env, ORIGINAL_ENV);
  }
}

runTests().catch((err) => {
  console.error('ADMIN ROLE TEST FAILED:', err);
  process.exit(1);
});
