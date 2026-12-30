const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { COOKIE_NAMES } = require('../utils/tokenManager');

const extractAuthToken = (req) => {
  // 1. Check explicit Authorization header if valid Bearer token is provided
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
    const bearer = req.headers.authorization.split(' ')[1]?.trim();
    if (bearer && bearer !== 'null' && bearer !== 'undefined') {
      return { token: bearer, source: 'bearer' };
    }
  }

  // 2. Fallback to HttpOnly cookie based on request scope
  const cookies = req.cookies || {};
  const scopeHint = String(req.headers['x-auth-scope'] || '').toLowerCase();
  const isAdminRoute =
    scopeHint === 'admin' ||
    String(req.originalUrl || '').startsWith('/api/admin') ||
    String(req.originalUrl || '').startsWith('/api/auth/admin');

  if (isAdminRoute) {
    // Prefer dedicated admin access cookie, or allow user cookie only if live DB check in adminOnly confirms role === 'admin'
    const adminCandidate = cookies[COOKIE_NAMES.adminAccess] || cookies[COOKIE_NAMES.userAccess] || null;
    if (adminCandidate) {
      return { token: adminCandidate, source: 'cookie' };
    }
    return { token: null, source: null };
  }

  const cookieToken = cookies[COOKIE_NAMES.userAccess] || cookies[COOKIE_NAMES.adminAccess] || null;
  return { token: cookieToken, source: cookieToken ? 'cookie' : null };
};

const protect = async (req, res, next) => {
  try {
    const { token, source } = extractAuthToken(req);

    if (!token) {
      return res.status(401).json({ success: false, message: 'Not authorized — no token' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (decoded.type && decoded.type !== 'access') {
      return res.status(401).json({ success: false, message: 'Invalid token type' });
    }

    const user = await User.findById(decoded.id).select(
      '-password -plainPassword -refreshTokens -mfaSecret -mfaPendingSecret -mfaBackupCodes'
    );

    if (!user || !user.isActive) {
      return res.status(401).json({ success: false, message: 'User not found or inactive' });
    }

    // Verify tokenVersion to enforce immediate invalidation on logout / password reset
    const currentTv = user.tokenVersion || 0;
    const tokenTv = decoded.tv || 0;
    if (tokenTv !== currentTv) {
      return res.status(401).json({ success: false, message: 'Session expired — please sign in again' });
    }

    req.user = user;
    req.authSource = source;
    req.authScope = decoded.scope || (user.role === 'admin' || user.role === 'subadmin' ? 'admin' : 'user');
    next();
  } catch (error) {
    return res.status(401).json({ success: false, message: 'Not authorized — invalid token' });
  }
};

const optionalProtect = async (req, res, next) => {
  try {
    const { token, source } = extractAuthToken(req);
    if (!token) return next();

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (decoded.type && decoded.type !== 'access') return next();

    const user = await User.findById(decoded.id).select(
      '-password -plainPassword -refreshTokens -mfaSecret -mfaPendingSecret -mfaBackupCodes'
    );
    if (!user || !user.isActive) return next();

    if ((decoded.tv || 0) !== (user.tokenVersion || 0)) return next();

    req.user = user;
    req.authSource = source;
    req.authScope = decoded.scope || (user.role === 'admin' || user.role === 'subadmin' ? 'admin' : 'user');
    return next();
  } catch {
    return next();
  }
};

module.exports = { protect, optionalProtect, extractAuthToken };
