const crypto = require('crypto');
const { buildAllowedOrigins, isOriginAllowed } = require('../config/cors');
const { COOKIE_NAMES } = require('../utils/tokenManager');

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

const timingSafeStringEqual = (a, b) => {
  if (typeof a !== 'string' || typeof b !== 'string' || !a || !b) return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
};

/**
 * CSRF defense-in-depth middleware:
 * 1. Validates Origin / Referer against allowed origins on state-changing requests.
 * 2. Enforces double-submit CSRF token (cd_csrf cookie === X-CSRF-Token header) whenever
 *    cookie-based credentials or browser Origin are present without explicit Bearer auth.
 */
const csrfProtect = (req, res, next) => {
  if (SAFE_METHODS.has(req.method)) {
    return next();
  }

  const allowedOrigins = buildAllowedOrigins();
  const origin = req.headers.origin;
  const referer = req.headers.referer;

  if (origin && !isOriginAllowed(origin, allowedOrigins)) {
    return res.status(403).json({ success: false, message: 'CSRF validation failed: origin not allowed' });
  }

  if (!origin && referer) {
    try {
      const refOrigin = new URL(referer).origin;
      if (!isOriginAllowed(refOrigin, allowedOrigins)) {
        return res.status(403).json({ success: false, message: 'CSRF validation failed: referer not allowed' });
      }
    } catch {
      return res.status(403).json({ success: false, message: 'CSRF validation failed: invalid referer' });
    }
  }

  const cookies = req.cookies || {};
  const hasAuthCookie = Boolean(
    cookies[COOKIE_NAMES.userAccess] ||
    cookies[COOKIE_NAMES.userRefresh] ||
    cookies[COOKIE_NAMES.adminAccess] ||
    cookies[COOKIE_NAMES.adminRefresh]
  );

  const authHeader = req.headers.authorization || '';
  const hasExplicitBearer =
    authHeader.startsWith('Bearer ') &&
    !['', 'null', 'undefined'].includes(authHeader.split(' ')[1]?.trim() || '');

  // Pre-session stateless endpoints (no session cookies yet) only require Origin check unless cd_csrf is already issued
  const preAuthStateless = new Set([
    '/api/auth/login',
    '/api/auth/register',
    '/api/auth/google-login',
    '/api/auth/admin/login',
    '/api/auth/mfa/verify-login',
    '/api/auth/logout',
    '/api/contact',
  ]);

  if (!hasAuthCookie && (hasExplicitBearer || (!origin && !cookies[COOKIE_NAMES.csrf]))) {
    return next();
  }

  if (!hasAuthCookie && preAuthStateless.has(req.originalUrl.split('?')[0]) && !cookies[COOKIE_NAMES.csrf]) {
    return next();
  }

  const cookieToken = cookies[COOKIE_NAMES.csrf];
  const headerToken = req.headers['x-csrf-token'];

  if (!timingSafeStringEqual(cookieToken, headerToken)) {
    return res.status(403).json({
      success: false,
      message: 'Invalid or missing CSRF token. Please refresh the page and try again.',
    });
  }

  next();
};

module.exports = { csrfProtect };
