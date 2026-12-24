/**
 * Comprehensive Application Security Verification Suite
 * Covers: NoSQL/HPP sanitization, XSS URL guards, CSRF, BOLA/IDOR, RBAC,
 * Rate limiting, Malicious file upload blocking, CORS, JWT/Logout verification,
 * SSRF protection, and Production error masking.
 */

const assert = require('assert');
const http = require('http');
const fs = require('fs');
const path = require('path');
const express = require('express');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');

require.cache[require.resolve('../config/socket')] = {
  exports: { initSocket: () => {}, emitUpdate: () => {} },
};

const User = require('../models/User');
const Order = require('../models/Order');
const { sanitizeInput } = require('../middleware/sanitizeMiddleware');
const { csrfProtect } = require('../middleware/csrfMiddleware');
const { protect } = require('../middleware/authMiddleware');
const { adminOnly } = require('../middleware/adminMiddleware');
const { getOrder } = require('../controllers/orderController');
const { logout } = require('../controllers/authController');
const uploadRouter = require('../routes/uploadRoutes');
const { isOriginAllowed } = require('../config/cors');
const {
  isSafeMediaUrl,
  sendServerError,
  buildFlexibleSearchPatterns,
} = require('../utils/securityHelpers');
const { COOKIE_NAMES, signAccessToken, signRefreshToken } = require('../utils/tokenManager');

async function runTests() {
  const ORIGINAL_ENV = { ...process.env };
  process.env.JWT_SECRET = '0123456789abcdef0123456789abcdef0123456789abcdef';
  process.env.JWT_REFRESH_SECRET = 'fedcba9876543210fedcba9876543210fedcba9876543210';
  process.env.NODE_ENV = 'production';
  process.env.FRONTEND_URL = 'https://componentsdukan.com';

  const userAId = new mongoose.Types.ObjectId();
  const userBId = new mongoose.Types.ObjectId();
  const adminId = new mongoose.Types.ObjectId();
  const orderAId = new mongoose.Types.ObjectId();

  const usersStore = new Map([
    [
      String(userAId),
      { _id: userAId, fullName: 'User A', email: 'a@componentsdukan.com', role: 'user', isActive: true, tokenVersion: 0 },
    ],
    [
      String(userBId),
      { _id: userBId, fullName: 'User B', email: 'b@componentsdukan.com', role: 'user', isActive: true, tokenVersion: 0 },
    ],
    [
      String(adminId),
      { _id: adminId, fullName: 'Admin', email: 'admin@componentsdukan.com', role: 'admin', isActive: true, tokenVersion: 0 },
    ],
  ]);

  let logoutUpdateAttempted = false;
  const origUserFindById = User.findById;
  const origUserFindByIdAndUpdate = User.findByIdAndUpdate;
  const origOrderFindById = Order.findById;

  User.findById = (id) => ({
    select: async () => usersStore.get(String(id)) || null,
  });
  User.findByIdAndUpdate = async (id, update) => {
    logoutUpdateAttempted = true;
    const u = usersStore.get(String(id));
    if (u && update?.$inc?.tokenVersion) {
      u.tokenVersion += update.$inc.tokenVersion;
    }
    return u || null;
  };
  Order.findById = () => {
    const chain = {
      populate: () => chain,
      then: (resolve) =>
        resolve({
          _id: orderAId,
          user: { _id: userAId, fullName: 'User A' },
          orderNumber: 'RoBo-IND-TEST01',
          totalAmount: 500,
        }),
    };
    return chain;
  };

  // Build isolated Express test server mirroring production security middleware
  const app = express();
  app.use(cookieParser());
  app.use(express.json({ limit: '100kb' }));
  app.use(sanitizeInput);
  app.use('/api/', csrfProtect);

  const authRateLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 3,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message: 'Rate limit exceeded' },
  });

  app.post('/api/test/echo', (req, res) => {
    res.json({ body: req.body, query: req.query });
  });
  app.post('/api/test/csrf-protected', protect, (req, res) => {
    res.json({ ok: true });
  });
  app.get('/api/orders/:id', protect, getOrder);
  app.get('/api/admin/check', protect, adminOnly, (req, res) => res.json({ ok: true }));
  app.post('/api/auth/logout', logout);
  app.post('/api/auth/rate-test', authRateLimiter, (req, res) => res.json({ ok: true }));
  app.use('/api/upload', uploadRouter);
  app.get('/api/test/prod-error', (req, res) => sendServerError(res, new Error('E11000 internal mongo leak')));

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    // 1. NoSQL Injection, Prototype Pollution & HPP
    const injRes = await fetch(`${baseUrl}/api/test/echo?search=ok&search=polluted&filter[$ne]=1`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: { $gt: '' },
        safeField: 'hello',
        'nested.dot': 'bad',
        __proto__: { polluted: true },
        constructor: { prototype: { polluted: true } },
      }),
    });
    const injData = await injRes.json();
    assert.strictEqual(injRes.status, 200);
    assert.deepStrictEqual(injData.body.email, {});
    assert.strictEqual(injData.body['nested.dot'], undefined);
    assert.strictEqual(({}).polluted, undefined);
    assert.strictEqual(injData.query.search, 'polluted');
    assert.strictEqual(injData.query['filter[$ne]'], undefined);
    const flexRe = buildFlexibleSearchPatterns('xyz');
    assert(flexRe.contains.test('XY/Z'));
    console.log('PASS | 1. NoSQL operator stripping, Prototype Pollution guard, HPP collapse, and safe regex search');

    // 2. XSS & SSRF URL guards
    assert.strictEqual(isSafeMediaUrl('javascript:alert(1)'), false);
    assert.strictEqual(isSafeMediaUrl('data:text/html,<script>alert(1)</script>'), false);
    assert.strictEqual(isSafeMediaUrl('http://169.254.169.254/latest/meta-data/'), false);
    assert.strictEqual(isSafeMediaUrl('http://127.0.0.1:5226/uploads/a.png', { allowHttpLocalDev: false }), false);
    assert.strictEqual(isSafeMediaUrl('http://10.0.0.5/secret'), false);
    assert.strictEqual(isSafeMediaUrl('https://api.componentsdukan.com/uploads/item.webp'), true);
    console.log('PASS | 2. XSS (javascript:/data:html) and SSRF (metadata/loopback/private IP) URLs rejected');

    // 3. CSRF protection on cookie-authenticated mutations
    const userAToken = signAccessToken(usersStore.get(String(userAId)), 'user');
    const csrfVal = 'a'.repeat(64);

    const csrfBadOrigin = await fetch(`${baseUrl}/api/test/csrf-protected`, {
      method: 'POST',
      headers: {
        Origin: 'https://evil-attacker.example',
        Cookie: `${COOKIE_NAMES.userAccess}=${userAToken}; ${COOKIE_NAMES.csrf}=${csrfVal}`,
        'X-CSRF-Token': csrfVal,
      },
    });
    assert.strictEqual(csrfBadOrigin.status, 403);

    const csrfMissingToken = await fetch(`${baseUrl}/api/test/csrf-protected`, {
      method: 'POST',
      headers: {
        Origin: 'https://componentsdukan.com',
        Cookie: `${COOKIE_NAMES.userAccess}=${userAToken}; ${COOKIE_NAMES.csrf}=${csrfVal}`,
      },
    });
    assert.strictEqual(csrfMissingToken.status, 403);

    const csrfValid = await fetch(`${baseUrl}/api/test/csrf-protected`, {
      method: 'POST',
      headers: {
        Origin: 'https://componentsdukan.com',
        Cookie: `${COOKIE_NAMES.userAccess}=${userAToken}; ${COOKIE_NAMES.csrf}=${csrfVal}`,
        'X-CSRF-Token': csrfVal,
      },
    });
    assert.strictEqual(csrfValid.status, 200);
    console.log('PASS | 3. CSRF protection blocks untrusted Origin & missing X-CSRF-Token, allows matching token');

    // 4. BOLA / IDOR & RBAC checks
    const userBToken = signAccessToken(usersStore.get(String(userBId)), 'user');
    const adminToken = signAccessToken(usersStore.get(String(adminId)), 'admin');

    const bolaRead = await fetch(`${baseUrl}/api/orders/${orderAId}`, {
      headers: { Cookie: `${COOKIE_NAMES.userAccess}=${userBToken}` },
    });
    assert.strictEqual(bolaRead.status, 403);

    const ownerRead = await fetch(`${baseUrl}/api/orders/${orderAId}`, {
      headers: { Cookie: `${COOKIE_NAMES.userAccess}=${userAToken}` },
    });
    assert.strictEqual(ownerRead.status, 200);

    const adminRouteDenied = await fetch(`${baseUrl}/api/admin/check`, {
      headers: { Cookie: `${COOKIE_NAMES.userAccess}=${userAToken}` },
    });
    assert.strictEqual(adminRouteDenied.status, 403);

    const adminRouteAllowed = await fetch(`${baseUrl}/api/admin/check`, {
      headers: { Cookie: `${COOKIE_NAMES.adminAccess}=${adminToken}` },
    });
    assert.strictEqual(adminRouteAllowed.status, 200);
    console.log('PASS | 4. BOLA/IDOR blocks cross-user order access (403); RBAC blocks non-admin routes (403)');

    // 5. JWT expiration, wrong type, tokenVersion revocation, and forged logout cookie protection
    const expiredJwt = jwt.sign(
      { id: String(userAId), role: 'user', tv: 0, scope: 'user', type: 'access' },
      process.env.JWT_SECRET,
      { expiresIn: -10 }
    );
    const expiredRes = await fetch(`${baseUrl}/api/orders/${orderAId}`, {
      headers: { Cookie: `${COOKIE_NAMES.userAccess}=${expiredJwt}` },
    });
    assert.strictEqual(expiredRes.status, 401);

    const wrongTypeJwt = signRefreshToken(usersStore.get(String(userAId)), 'user');
    const wrongTypeRes = await fetch(`${baseUrl}/api/orders/${orderAId}`, {
      headers: { Cookie: `${COOKIE_NAMES.userAccess}=${wrongTypeJwt}` },
    });
    assert.strictEqual(wrongTypeRes.status, 401);

    // Unsigned forged cookie sent to logout MUST NOT increment userA tokenVersion
    const forgedUnsigned = jwt.sign(
      { id: String(userAId), role: 'user', tv: 0, scope: 'user', type: 'refresh' },
      'wrong_attacker_secret'
    );
    const forgedLogoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: {
        Origin: 'https://componentsdukan.com',
        Cookie: `${COOKIE_NAMES.userRefresh}=${forgedUnsigned}; ${COOKIE_NAMES.csrf}=${csrfVal}`,
        'X-CSRF-Token': csrfVal,
      },
    });
    assert.strictEqual(forgedLogoutRes.status, 200);
    assert.strictEqual(logoutUpdateAttempted, false);
    assert.strictEqual(usersStore.get(String(userAId)).tokenVersion, 0);
    console.log('PASS | 5. Expired/wrong-type JWT rejected (401); forged logout cookie cannot revoke victim session');

    // 6. Malicious file upload check (HTML/script disguised with .jpg extension)
    const boundary = '----SecurityAuditBoundary123';
    const maliciousBody =
      `--${boundary}\r\n` +
      `Content-Disposition: form-data; name="file"; filename="exploit.jpg"\r\n` +
      `Content-Type: image/jpeg\r\n\r\n` +
      `<script>alert('xss')</script>\r\n` +
      `--${boundary}--\r\n`;

    const badUploadRes = await fetch(`${baseUrl}/api/upload`, {
      method: 'POST',
      headers: {
        Origin: 'https://componentsdukan.com',
        Cookie: `${COOKIE_NAMES.userAccess}=${userAToken}; ${COOKIE_NAMES.csrf}=${csrfVal}`,
        'X-CSRF-Token': csrfVal,
        'Content-Type': `multipart/form-data; boundary=${boundary}`,
      },
      body: maliciousBody,
    });
    assert.strictEqual(badUploadRes.status, 400);
    const badUploadJson = await badUploadRes.json();
    assert(/magic|signature|invalid/i.test(badUploadJson.message));

    // Confirm valid JPEG magic bytes upload succeeds and clean up test file
    const validJpgBytes = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);
    const validPrefix = Buffer.from(
      `--${boundary}\r\n` +
        `Content-Disposition: form-data; name="file"; filename="valid.jpg"\r\n` +
        `Content-Type: image/jpeg\r\n\r\n`
    );
    const validSuffix = Buffer.from(`\r\n--${boundary}--\r\n`);
    const validUploadRes = await fetch(`${baseUrl}/api/upload`, {
      method: 'POST',
      headers: {
        Origin: 'https://componentsdukan.com',
        Cookie: `${COOKIE_NAMES.userAccess}=${userAToken}; ${COOKIE_NAMES.csrf}=${csrfVal}`,
        'X-CSRF-Token': csrfVal,
        'Content-Type': `multipart/form-data; boundary=${boundary}`,
      },
      body: Buffer.concat([validPrefix, validJpgBytes, validSuffix]),
    });
    assert.strictEqual(validUploadRes.status, 200);
    const validUploadJson = await validUploadRes.json();
    assert(validUploadJson.url.includes('/uploads/'));
    const createdFile = path.join(__dirname, '../uploads', path.basename(validUploadJson.url));
    if (fs.existsSync(createdFile)) fs.unlinkSync(createdFile);
    console.log('PASS | 6. Disguised .jpg script payload blocked (400) via magic-byte check; real JPEG allowed');

    // 7. Rate limiting check
    for (let i = 0; i < 3; i++) {
      const r = await fetch(`${baseUrl}/api/auth/rate-test`, { method: 'POST' });
      assert.strictEqual(r.status, 200);
    }
    const rateLimited = await fetch(`${baseUrl}/api/auth/rate-test`, { method: 'POST' });
    assert.strictEqual(rateLimited.status, 429);
    console.log('PASS | 7. Rate limiting enforces HTTP 429 after threshold');

    // 8. CORS, Production Error Masking & Order razorpaySignature projection
    assert.strictEqual(isOriginAllowed('https://componentsdukan.com'), true);
    assert.strictEqual(isOriginAllowed('https://www.componentsdukan.com'), true);
    assert.strictEqual(isOriginAllowed('https://evil.example.com'), false);
    assert.strictEqual(isOriginAllowed('https://robo-shop.ionode.cloud'), false);

    const prodErrRes = await fetch(`${baseUrl}/api/test/prod-error`);
    assert.strictEqual(prodErrRes.status, 500);
    const prodErrJson = await prodErrRes.json();
    assert(!prodErrJson.message.includes('E11000'));
    assert.strictEqual(Order.schema.path('razorpaySignature').options.select, false);
    console.log('PASS | 8. Strict CORS enforced, production 500 errors masked, Order.razorpaySignature hidden (select: false)');

    console.log('\nALL 8 APPLICATION SECURITY VERIFICATION TESTS PASSED.');
  } finally {
    User.findById = origUserFindById;
    User.findByIdAndUpdate = origUserFindByIdAndUpdate;
    Order.findById = origOrderFindById;
    Object.assign(process.env, ORIGINAL_ENV);
    await new Promise((resolve) => server.close(resolve));
  }
}

runTests().catch((err) => {
  console.error('SECURITY TEST FAILED:', err);
  process.exit(1);
});
