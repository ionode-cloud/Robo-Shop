const crypto = require('crypto');
const jwt = require('jsonwebtoken');

const COOKIE_NAMES = {
  userAccess: 'cd_user_token',
  userRefresh: 'cd_user_refresh',
  adminAccess: 'cd_admin_token',
  adminRefresh: 'cd_admin_refresh',
  csrf: 'cd_csrf',
};

const ACCESS_EXPIRES_IN = process.env.JWT_ACCESS_EXPIRES_IN || '15m';
const REFRESH_EXPIRES_IN = process.env.JWT_REFRESH_EXPIRES_IN || '7d';
const ACCESS_MAX_AGE_MS = 15 * 60 * 1000;
const REFRESH_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

const hashToken = (token) =>
  crypto.createHash('sha256').update(String(token)).digest('hex');

const isHttpsRequest = (req) => {
  const host = String(req.get('host') || '').toLowerCase();
  const isLocalhost = host.startsWith('localhost') || host.startsWith('127.0.0.1');
  if (isLocalhost) return false;

  const forwardedProto = String(req.headers['x-forwarded-proto'] || '')
    .split(',')[0]
    .trim()
    .toLowerCase();

  return Boolean(req.secure || forwardedProto === 'https' || process.env.NODE_ENV === 'production');
};

const getCookieOptions = (req, { httpOnly = true, maxAge = REFRESH_MAX_AGE_MS } = {}) => {
  const secure = isHttpsRequest(req);
  return {
    httpOnly,
    secure,
    sameSite: secure ? 'none' : 'lax',
    path: '/',
    maxAge,
  };
};

const getClearCookieOptions = (req, { httpOnly = true } = {}) => {
  const secure = isHttpsRequest(req);
  return {
    httpOnly,
    secure,
    sameSite: secure ? 'none' : 'lax',
    path: '/',
  };
};

const signAccessToken = (user, scope = 'user') =>
  jwt.sign(
    {
      id: user._id.toString(),
      role: user.role,
      tv: user.tokenVersion || 0,
      scope,
      type: 'access',
    },
    process.env.JWT_SECRET,
    { expiresIn: ACCESS_EXPIRES_IN }
  );

const signRefreshToken = (user, scope = 'user', family = crypto.randomUUID()) =>
  jwt.sign(
    {
      id: user._id.toString(),
      tv: user.tokenVersion || 0,
      scope,
      family,
      jti: crypto.randomUUID(),
      type: 'refresh',
    },
    process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET,
    { expiresIn: REFRESH_EXPIRES_IN }
  );

const ensureCsrfCookie = (req, res) => {
  let csrfToken = req.cookies?.[COOKIE_NAMES.csrf];
  if (!csrfToken || typeof csrfToken !== 'string' || csrfToken.length < 32) {
    csrfToken = crypto.randomBytes(32).toString('hex');
  }
  res.cookie(
    COOKIE_NAMES.csrf,
    csrfToken,
    getCookieOptions(req, { httpOnly: false, maxAge: REFRESH_MAX_AGE_MS })
  );
  return csrfToken;
};

const sanitizeUserPayload = (userDoc) => {
  const obj = typeof userDoc.toObject === 'function' ? userDoc.toObject() : { ...userDoc };
  delete obj.password;
  delete obj.plainPassword;
  delete obj.refreshTokens;
  delete obj.mfaSecret;
  delete obj.mfaPendingSecret;
  delete obj.mfaBackupCodes;
  return obj;
};

const issueSessionCookies = async (req, res, user, scope = 'user', existingFamily = null) => {
  const User = require('../models/User');
  const family = existingFamily || crypto.randomUUID();
  const accessToken = signAccessToken(user, scope);
  const refreshToken = signRefreshToken(user, scope, family);
  const tokenHash = hashToken(refreshToken);
  const expiresAt = new Date(Date.now() + REFRESH_MAX_AGE_MS);

  // Load current refreshTokens cleanly without exposing them in responses
  const userWithTokens = await User.findById(user._id).select('+refreshTokens');
  const now = new Date();
  const activeTokens = (userWithTokens?.refreshTokens || [])
    .filter((entry) => entry.expiresAt > now && entry.family !== family)
    .slice(-4);

  activeTokens.push({ tokenHash, scope, family, expiresAt });
  await User.findByIdAndUpdate(user._id, { refreshTokens: activeTokens });

  const accessCookie = scope === 'admin' ? COOKIE_NAMES.adminAccess : COOKIE_NAMES.userAccess;
  const refreshCookie = scope === 'admin' ? COOKIE_NAMES.adminRefresh : COOKIE_NAMES.userRefresh;

  res.cookie(accessCookie, accessToken, getCookieOptions(req, { httpOnly: true, maxAge: ACCESS_MAX_AGE_MS }));
  res.cookie(refreshCookie, refreshToken, getCookieOptions(req, { httpOnly: true, maxAge: REFRESH_MAX_AGE_MS }));

  const csrfToken = ensureCsrfCookie(req, res);
  return { csrfToken };
};

const clearScopeCookies = (req, res, scope = 'user') => {
  const scopes = scope === 'all' ? ['user', 'admin'] : [scope];
  const clearHttpOnly = getClearCookieOptions(req, { httpOnly: true });
  for (const s of scopes) {
    if (s === 'admin') {
      res.clearCookie(COOKIE_NAMES.adminAccess, clearHttpOnly);
      res.clearCookie(COOKIE_NAMES.adminRefresh, clearHttpOnly);
    } else {
      res.clearCookie(COOKIE_NAMES.userAccess, clearHttpOnly);
      res.clearCookie(COOKIE_NAMES.userRefresh, clearHttpOnly);
    }
  }
};

module.exports = {
  COOKIE_NAMES,
  hashToken,
  isHttpsRequest,
  getCookieOptions,
  signAccessToken,
  signRefreshToken,
  ensureCsrfCookie,
  sanitizeUserPayload,
  issueSessionCookies,
  clearScopeCookies,
};
