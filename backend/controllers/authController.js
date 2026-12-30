const jwt = require('jsonwebtoken');
const https = require('https');
const User = require('../models/User');
const {
  COOKIE_NAMES,
  hashToken,
  ensureCsrfCookie,
  sanitizeUserPayload,
  issueSessionCookies,
  clearScopeCookies,
} = require('../utils/tokenManager');
const {
  generateMfaSecret,
  buildOtpAuthUri,
  verifyTotp,
  hashBackupCode,
  generateBackupCodes,
} = require('../utils/mfa');
const { isValidEmail, isSafeMediaUrl, asCleanString, sendServerError } = require('../utils/securityHelpers');
const { extractAuthToken } = require('../middleware/authMiddleware');
const { isAdminPanelRole } = require('../config/adminPermissions');

const fetchGoogleJson = (url, fallbackMsg) => {
  return new Promise((resolve, reject) => {
    const req = https.get(url, { timeout: 5000 }, (res) => {
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      res.on('end', () => {
        try {
          const payload = JSON.parse(data);
          if (payload.error || payload.error_description) {
            reject(new Error(payload.error_description || fallbackMsg));
          } else {
            resolve(payload);
          }
        } catch (err) {
          reject(err);
        }
      });
    });

    req.on('timeout', () => {
      req.destroy(new Error('Google verification timed out'));
    });

    req.on('error', (err) => {
      reject(err);
    });
  });
};

const getGoogleUserInfo = async (accessToken) => {
  const payload = await fetchGoogleJson(
    `https://www.googleapis.com/oauth2/v3/userinfo?access_token=${encodeURIComponent(accessToken)}`,
    'Invalid Google access token'
  );
  if (!payload.email) {
    throw new Error('Google account email is missing');
  }
  if (payload.email_verified !== true && payload.email_verified !== 'true') {
    throw new Error('Google email is not verified');
  }
  return payload;
};

const verifyGoogleIdToken = async (idToken) => {
  const payload = await fetchGoogleJson(
    `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`,
    'Invalid Google credential'
  );
  if (!payload.email) {
    throw new Error('Google account email is missing');
  }
  if (payload.email_verified !== true && payload.email_verified !== 'true') {
    throw new Error('Google email is not verified');
  }
  if (process.env.GOOGLE_CLIENT_ID && payload.aud !== process.env.GOOGLE_CLIENT_ID) {
    throw new Error('Google token audience mismatch');
  }
  return payload;
};

/* ── Issue HttpOnly Cookie Session (no raw JWTs exposed in JSON) ── */
const sendSessionResponse = async (req, res, user, statusCode, scope = 'user', existingFamily = null) => {
  const { csrfToken } = await issueSessionCookies(req, res, user, scope, existingFamily);
  const safeUser = sanitizeUserPayload(user);
  return res.status(statusCode).json({
    success: true,
    user: safeUser,
    csrfToken,
  });
};

const signMfaChallengeToken = (user, scope = 'user') =>
  jwt.sign(
    {
      id: user._id.toString(),
      scope,
      tv: user.tokenVersion || 0,
      purpose: 'mfa_challenge',
    },
    process.env.JWT_SECRET,
    { expiresIn: '5m' }
  );

const verifyMfaCodeOrBackup = async (userWithMfa, rawCode) => {
  const cleanCode = String(rawCode || '').trim();
  if (!cleanCode) return false;

  if (verifyTotp(userWithMfa.mfaSecret, cleanCode)) {
    return true;
  }

  const backupHashes = userWithMfa.mfaBackupCodes || [];
  const candidateHash = hashBackupCode(cleanCode);
  const matchIdx = backupHashes.indexOf(candidateHash);
  if (matchIdx !== -1) {
    backupHashes.splice(matchIdx, 1);
    await User.findByIdAndUpdate(userWithMfa._id, { mfaBackupCodes: backupHashes });
    return true;
  }
  return false;
};

/* ── GET /api/auth/csrf-token ── */
const getCsrfToken = (req, res) => {
  const csrfToken = ensureCsrfCookie(req, res);
  res.status(200).json({ success: true, csrfToken });
};

/* ── POST /api/auth/register ── */
const register = async (req, res) => {
  try {
    const fullName = asCleanString(req.body.fullName, 100);
    const cleanEmail = asCleanString(req.body.email, 254).toLowerCase();
    const mobile = asCleanString(req.body.mobile, 20);
    const cleanPassword = typeof req.body.password === 'string' ? req.body.password : '';

    if (!fullName || !cleanEmail || !cleanPassword) {
      return res.status(400).json({ success: false, message: 'Please provide name, email and password' });
    }

    if (!isValidEmail(cleanEmail)) {
      return res.status(400).json({ success: false, message: 'Please provide a valid email address' });
    }

    if (cleanPassword.length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters long' });
    }

    const existing = await User.findOne({ email: cleanEmail });
    if (existing) {
      return res.status(400).json({ success: false, message: 'Email already registered' });
    }

    const user = await User.create({
      fullName,
      email: cleanEmail,
      mobile,
      password: cleanPassword,
    });
    await sendSessionResponse(req, res, user, 201, 'user');
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ success: false, message: 'This email or mobile number is already registered' });
    }
    return sendServerError(res, error, 'Registration failed');
  }
};

/* ── POST /api/auth/login ── */
const login = async (req, res) => {
  try {
    const cleanEmail = asCleanString(req.body.email, 254).toLowerCase();
    const cleanPassword = typeof req.body.password === 'string' ? req.body.password : '';
    const mfaCode = req.body.mfaCode;

    if (!cleanEmail || !cleanPassword) {
      return res.status(400).json({ success: false, message: 'Please provide email and password' });
    }

    const user = await User.findOne({ email: cleanEmail }).select('+password +mfaSecret +mfaBackupCodes');
    if (!user || !(await user.comparePassword(cleanPassword))) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    if (!user.isActive) {
      return res.status(403).json({ success: false, message: 'Account is deactivated' });
    }

    const scope = isAdminPanelRole(user.role) ? 'admin' : 'user';
    if (user.mfaEnabled) {
      if (!mfaCode) {
        const csrfToken = ensureCsrfCookie(req, res);
        return res.status(200).json({
          success: true,
          mfaRequired: true,
          mfaToken: signMfaChallengeToken(user, scope),
          csrfToken,
          message: 'Please enter the 6-digit verification code from your authenticator app.',
        });
      }
      const mfaValid = await verifyMfaCodeOrBackup(user, mfaCode);
      if (!mfaValid) {
        return res.status(401).json({ success: false, message: 'Invalid MFA verification code' });
      }
    }

    await sendSessionResponse(req, res, user, 200, scope);
  } catch (error) {
    return sendServerError(res, error, 'Authentication request failed');
  }
};

/* ── POST /api/auth/admin/login ── */
const adminLogin = async (req, res) => {
  try {
    const cleanEmail = asCleanString(req.body.email, 254).toLowerCase();
    const cleanPassword = typeof req.body.password === 'string' ? req.body.password : '';
    const mfaCode = req.body.mfaCode;

    if (!cleanEmail || !cleanPassword) {
      return res.status(400).json({ success: false, message: 'Please provide email and password' });
    }

    const user = await User.findOne({ email: cleanEmail, role: mongoose.trusted({ $in: ['admin', 'subadmin'] }) }).select('+password +mfaSecret +mfaBackupCodes');
    if (!user || !(await user.comparePassword(cleanPassword))) {
      return res.status(401).json({ success: false, message: 'Invalid admin credentials' });
    }

    if (!user.isActive) {
      return res.status(403).json({ success: false, message: 'Admin account is deactivated' });
    }

    if (user.mfaEnabled) {
      if (!mfaCode) {
        const csrfToken = ensureCsrfCookie(req, res);
        return res.status(200).json({
          success: true,
          mfaRequired: true,
          mfaToken: signMfaChallengeToken(user, 'admin'),
          csrfToken,
          message: 'Please enter your 6-digit MFA verification code.',
        });
      }
      const mfaValid = await verifyMfaCodeOrBackup(user, mfaCode);
      if (!mfaValid) {
        return res.status(401).json({ success: false, message: 'Invalid MFA verification code' });
      }
    }

    await sendSessionResponse(req, res, user, 200, 'admin');
  } catch (error) {
    return sendServerError(res, error, 'Authentication request failed');
  }
};

/* ── POST /api/auth/mfa/verify-login ── */
const verifyMfaLogin = async (req, res) => {
  try {
    const { mfaToken, code } = req.body;
    if (!mfaToken || !code) {
      return res.status(400).json({ success: false, message: 'MFA challenge token and verification code are required' });
    }

    let decoded;
    try {
      decoded = jwt.verify(String(mfaToken), process.env.JWT_SECRET);
    } catch {
      return res.status(401).json({ success: false, message: 'MFA challenge expired or invalid' });
    }

    if (decoded.purpose !== 'mfa_challenge') {
      return res.status(401).json({ success: false, message: 'Invalid MFA challenge token' });
    }

    const user = await User.findById(decoded.id).select('+mfaSecret +mfaBackupCodes');
    if (!user || !user.isActive || !user.mfaEnabled) {
      return res.status(401).json({ success: false, message: 'MFA account verification failed' });
    }

    if ((decoded.tv || 0) !== (user.tokenVersion || 0)) {
      return res.status(401).json({ success: false, message: 'MFA session invalidated' });
    }

    const mfaValid = await verifyMfaCodeOrBackup(user, code);
    if (!mfaValid) {
      return res.status(401).json({ success: false, message: 'Invalid verification code' });
    }

    const scope = decoded.scope === 'admin' && isAdminPanelRole(user.role) ? 'admin' : (isAdminPanelRole(user.role) ? 'admin' : 'user');
    await sendSessionResponse(req, res, user, 200, scope);
  } catch (error) {
    return sendServerError(res, error, 'Authentication request failed');
  }
};

/* ── POST /api/auth/mfa/setup (Authenticated) ── */
const setupMfa = async (req, res) => {
  try {
    const secret = generateMfaSecret();
    await User.findByIdAndUpdate(req.user._id, { mfaPendingSecret: secret });
    const otpauthUrl = buildOtpAuthUri({ secret, email: req.user.email });
    res.status(200).json({
      success: true,
      secret,
      otpauthUrl,
      message: 'Scan the QR/URI with an authenticator app and verify with a 6-digit code.',
    });
  } catch (error) {
    return sendServerError(res, error, 'Authentication request failed');
  }
};

/* ── POST /api/auth/mfa/verify-setup (Authenticated) ── */
const verifyMfaSetup = async (req, res) => {
  try {
    const code = asCleanString(req.body.code, 12);
    const user = await User.findById(req.user._id).select('+mfaPendingSecret');
    if (!user || !user.mfaPendingSecret) {
      return res.status(400).json({ success: false, message: 'No pending MFA setup found' });
    }

    if (!verifyTotp(user.mfaPendingSecret, code)) {
      return res.status(400).json({ success: false, message: 'Invalid verification code' });
    }

    const { plainCodes, hashedCodes } = generateBackupCodes(8);
    user.mfaEnabled = true;
    user.mfaSecret = user.mfaPendingSecret;
    user.mfaPendingSecret = '';
    user.mfaBackupCodes = hashedCodes;
    await user.save();

    res.status(200).json({
      success: true,
      mfaEnabled: true,
      backupCodes: plainCodes,
      message: 'Two-factor authentication enabled successfully.',
    });
  } catch (error) {
    return sendServerError(res, error, 'Authentication request failed');
  }
};

/* ── POST /api/auth/mfa/disable (Authenticated) ── */
const disableMfa = async (req, res) => {
  try {
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const code = asCleanString(req.body.code, 20);
    const user = await User.findById(req.user._id).select('+password +mfaSecret +mfaBackupCodes');
    if (!user || !user.mfaEnabled) {
      return res.status(400).json({ success: false, message: 'MFA is not enabled on this account' });
    }

    if (user.authProvider === 'local') {
      if (!password || !(await user.comparePassword(password))) {
        return res.status(401).json({ success: false, message: 'Current password is required to disable MFA' });
      }
    }

    const mfaValid = await verifyMfaCodeOrBackup(user, code);
    if (!mfaValid) {
      return res.status(401).json({ success: false, message: 'Valid MFA code or backup code is required' });
    }

    user.mfaEnabled = false;
    user.mfaSecret = '';
    user.mfaPendingSecret = '';
    user.mfaBackupCodes = [];
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await user.save();

    await sendSessionResponse(req, res, user, 200, req.authScope || 'user');
  } catch (error) {
    return sendServerError(res, error, 'Authentication request failed');
  }
};

/* ── POST /api/auth/refresh ── */
const refreshSession = async (req, res) => {
  try {
    const scopeHint = String(req.body?.scope || req.headers['x-auth-scope'] || '').toLowerCase();
    const cookies = req.cookies || {};
    const useAdmin = scopeHint === 'admin' || (!cookies[COOKIE_NAMES.userRefresh] && Boolean(cookies[COOKIE_NAMES.adminRefresh]));
    const scope = useAdmin ? 'admin' : 'user';
    const rawRefresh = useAdmin
      ? (cookies[COOKIE_NAMES.adminRefresh] || cookies[COOKIE_NAMES.userRefresh])
      : cookies[COOKIE_NAMES.userRefresh];

    if (!rawRefresh) {
      return res.status(401).json({ success: false, message: 'No refresh token provided' });
    }

    let decoded;
    try {
      decoded = jwt.verify(rawRefresh, process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET);
    } catch {
      clearScopeCookies(req, res, scope);
      return res.status(401).json({ success: false, message: 'Refresh token expired or invalid' });
    }

    if (decoded.type !== 'refresh') {
      clearScopeCookies(req, res, scope);
      return res.status(401).json({ success: false, message: 'Invalid refresh token type' });
    }

    const user = await User.findById(decoded.id).select('+refreshTokens');
    if (!user || !user.isActive) {
      clearScopeCookies(req, res, scope);
      return res.status(401).json({ success: false, message: 'Account not found or inactive' });
    }

    if ((decoded.tv || 0) !== (user.tokenVersion || 0)) {
      clearScopeCookies(req, res, scope);
      return res.status(401).json({ success: false, message: 'Session invalidated — please sign in again' });
    }

    const tokenHash = hashToken(rawRefresh);
    const matchingEntry = (user.refreshTokens || []).find(
      (entry) => entry.tokenHash === tokenHash && entry.expiresAt > new Date()
    );

    // Refresh token reuse / replay detection -> revoke all sessions immediately
    if (!matchingEntry) {
      await User.findByIdAndUpdate(user._id, {
        $set: { refreshTokens: [] },
        $inc: { tokenVersion: 1 },
      });
      clearScopeCookies(req, res, 'all');
      return res.status(401).json({ success: false, message: 'Refresh token reuse detected — all sessions revoked' });
    }

    if (scope === 'admin' && !isAdminPanelRole(user.role)) {
      clearScopeCookies(req, res, 'admin');
      return res.status(403).json({ success: false, message: 'Admin privileges required' });
    }

    await sendSessionResponse(req, res, user, 200, scope, matchingEntry.family);
  } catch (error) {
    return sendServerError(res, error, 'Authentication request failed');
  }
};

/* ── POST /api/auth/logout ── */
const logout = async (req, res) => {
  try {
    const scope = String(req.body?.scope || req.headers['x-auth-scope'] || 'user').toLowerCase();
    const cookies = req.cookies || {};
    const targetScopes = scope === 'all' ? ['user', 'admin'] : [scope === 'admin' ? 'admin' : 'user'];

    for (const s of targetScopes) {
      const accessCookie = s === 'admin' ? cookies[COOKIE_NAMES.adminAccess] : cookies[COOKIE_NAMES.userAccess];
      const refreshCookie = s === 'admin' ? cookies[COOKIE_NAMES.adminRefresh] : cookies[COOKIE_NAMES.userRefresh];
      let verifiedUserId = null;

      if (refreshCookie) {
        try {
          const decodedRefresh = jwt.verify(
            refreshCookie,
            process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET
          );
          if (decodedRefresh?.id) verifiedUserId = decodedRefresh.id;
        } catch {
          // Ignore invalid/expired refresh token
        }
      }

      if (!verifiedUserId && accessCookie) {
        try {
          const decodedAccess = jwt.verify(accessCookie, process.env.JWT_SECRET);
          if (decodedAccess?.id) verifiedUserId = decodedAccess.id;
        } catch {
          // Ignore invalid/expired access token
        }
      }

      if (verifiedUserId) {
        await User.findByIdAndUpdate(verifiedUserId, {
          $inc: { tokenVersion: 1 },
          $pull: { refreshTokens: { scope: s } },
        });
      }
    }

    clearScopeCookies(req, res, scope === 'all' ? 'all' : (scope === 'admin' ? 'admin' : 'user'));
    res.status(200).json({ success: true, message: 'Logged out successfully' });
  } catch (error) {
    return sendServerError(res, error, 'Logout failed');
  }
};

/* ── GET /api/auth/session (Silent startup session check — returns 200 without 401 noise) ── */
const getSessionStatus = async (req, res) => {
  try {
    const scopeHint = String(req.headers['x-auth-scope'] || req.query?.scope || '').toLowerCase();
    const scope = scopeHint === 'admin' ? 'admin' : 'user';
    const { token } = extractAuthToken(req);

    if (token) {
      try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        if (!decoded.type || decoded.type === 'access') {
          const user = await User.findById(decoded.id).select(
            '-password -plainPassword -refreshTokens -mfaSecret -mfaPendingSecret -mfaBackupCodes'
          );
          if (
            user &&
            user.isActive &&
            (decoded.tv || 0) === (user.tokenVersion || 0) &&
            (scope !== 'admin' || isAdminPanelRole(user.role))
          ) {
            const csrfToken = ensureCsrfCookie(req, res);
            return res.status(200).json({
              success: true,
              authenticated: true,
              canRefresh: true,
              user: sanitizeUserPayload(user),
              csrfToken,
            });
          }
        }
      } catch {
        // Access token expired/invalid — fall through to refresh token check
      }
    }

    const cookies = req.cookies || {};
    const rawRefresh =
      scope === 'admin'
        ? (cookies[COOKIE_NAMES.adminRefresh] || cookies[COOKIE_NAMES.userRefresh])
        : cookies[COOKIE_NAMES.userRefresh];
    if (rawRefresh) {
      try {
        const decoded = jwt.verify(rawRefresh, process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET);
        if (decoded.type === 'refresh') {
          const user = await User.findById(decoded.id).select('+refreshTokens');
          if (
            user &&
            user.isActive &&
            (decoded.tv || 0) === (user.tokenVersion || 0) &&
            (scope !== 'admin' || isAdminPanelRole(user.role))
          ) {
            const tokenHash = hashToken(rawRefresh);
            const hasValidRefresh = (user.refreshTokens || []).some(
              (entry) => entry.tokenHash === tokenHash && entry.expiresAt > new Date()
            );
            if (hasValidRefresh) {
              const csrfToken = ensureCsrfCookie(req, res);
              return res.status(200).json({
                success: true,
                authenticated: false,
                canRefresh: true,
                user: null,
                csrfToken,
              });
            }
          }
        }
      } catch {
        // Refresh token expired/invalid
      }
    }

    return res.status(200).json({
      success: true,
      authenticated: false,
      canRefresh: false,
      user: null,
    });
  } catch {
    return res.status(200).json({
      success: true,
      authenticated: false,
      canRefresh: false,
      user: null,
    });
  }
};

/* ── GET /api/auth/me ── */
const getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    const csrfToken = ensureCsrfCookie(req, res);
    res.status(200).json({ success: true, user: sanitizeUserPayload(user), csrfToken });
  } catch (error) {
    return sendServerError(res, error, 'Authentication request failed');
  }
};

/* ── GET /api/auth/admin/me ── */
const getAdminMe = async (req, res) => {
  try {
    if (!req.user || !isAdminPanelRole(req.user.role)) {
      return res.status(403).json({ success: false, message: 'Access denied — Admins only' });
    }
    const csrfToken = ensureCsrfCookie(req, res);
    res.status(200).json({ success: true, user: sanitizeUserPayload(req.user), csrfToken });
  } catch (error) {
    return sendServerError(res, error, 'Authentication request failed');
  }
};

/* ── PUT /api/auth/profile (User) ── */
const updateProfile = async (req, res) => {
  try {
    const fullName = req.body.fullName !== undefined ? asCleanString(req.body.fullName, 100) : undefined;
    const rawEmail = req.body.email !== undefined ? asCleanString(req.body.email, 254).toLowerCase() : undefined;
    const mobile = req.body.mobile !== undefined ? asCleanString(req.body.mobile, 20) : undefined;
    const address = req.body.address !== undefined ? asCleanString(req.body.address, 500) : undefined;
    const avatar = req.body.avatar !== undefined ? asCleanString(req.body.avatar, 500) : undefined;
    const password = typeof req.body.password === 'string' && req.body.password.length > 0 ? req.body.password : undefined;

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (fullName !== undefined) {
      if (!fullName) return res.status(400).json({ success: false, message: 'Full name cannot be empty' });
      user.fullName = fullName;
    }

    if (rawEmail !== undefined) {
      if (!isValidEmail(rawEmail)) {
        return res.status(400).json({ success: false, message: 'Please provide a valid email address' });
      }
      const existing = await User.findOne({ email: rawEmail });
      if (existing && existing._id.toString() !== user._id.toString()) {
        return res.status(400).json({ success: false, message: 'Email already registered' });
      }
      user.email = rawEmail;
    }

    if (mobile !== undefined) user.mobile = mobile;
    if (address !== undefined) user.address = address;
    if (avatar !== undefined) {
      if (avatar && !isSafeMediaUrl(avatar)) {
        return res.status(400).json({ success: false, message: 'Invalid avatar URL' });
      }
      user.avatar = avatar;
    }

    let passwordUpdated = false;
    if (password !== undefined) {
      if (password.length < 6) {
        return res.status(400).json({ success: false, message: 'Password must be at least 6 characters long' });
      }
      user.password = password;
      user.tokenVersion = (user.tokenVersion || 0) + 1;
      user.refreshTokens = [];
      passwordUpdated = true;
    }

    await user.save();

    if (passwordUpdated) {
      const scope = isAdminPanelRole(user.role) ? 'admin' : 'user';
      return sendSessionResponse(req, res, user, 200, scope);
    }

    res.status(200).json({ success: true, user: sanitizeUserPayload(user) });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ success: false, message: 'This email or mobile number is already registered to another account' });
    }
    return sendServerError(res, error, 'Profile update failed');
  }
};

/* ── GET /api/auth/orders (User) ── */
const getMyOrders = async (req, res) => {
  try {
    const Order = require('../models/Order');
    const orders = await Order.find({ user: req.user._id })
      .populate('items.product', 'name image')
      .populate('courierId')
      .sort({ createdAt: -1 });
    res.status(200).json({ success: true, orders });
  } catch (error) {
    return sendServerError(res, error, 'Authentication request failed');
  }
};

/* ── POST /api/auth/google-login ── */
const googleLogin = async (req, res) => {
  try {
    const { accessToken, credential, mfaCode } = req.body;

    if (!accessToken && !credential) {
      return res.status(400).json({ success: false, message: 'Please provide Google credentials' });
    }

    const decoded = credential
      ? await verifyGoogleIdToken(credential)
      : await getGoogleUserInfo(accessToken);
    const { sub: googleId, email, name: fullName, picture: avatar } = decoded;

    const cleanEmail = String(email).trim().toLowerCase();
    const resolvedName = asCleanString(fullName, 100) || cleanEmail.split('@')[0];
    const safeAvatar = avatar && isSafeMediaUrl(avatar) ? avatar : '';

    let user = await User.findOne({ email: cleanEmail }).select('+mfaSecret +mfaBackupCodes');

    if (user) {
      let updated = false;
      if (!user.googleId) {
        user.googleId = googleId;
        updated = true;
      }
      if (user.authProvider !== 'google') {
        user.authProvider = 'google';
        updated = true;
      }
      if (!user.avatar && safeAvatar) {
        user.avatar = safeAvatar;
        updated = true;
      }
      if (updated) {
        await user.save();
      }
    } else {
      user = await User.create({
        fullName: resolvedName,
        email: cleanEmail,
        googleId,
        avatar: safeAvatar,
        authProvider: 'google',
      });
    }

    if (!user.isActive) {
      return res.status(403).json({ success: false, message: 'Account is deactivated' });
    }

    const scope = isAdminPanelRole(user.role) ? 'admin' : 'user';
    if (user.mfaEnabled) {
      if (!mfaCode) {
        const csrfToken = ensureCsrfCookie(req, res);
        return res.status(200).json({
          success: true,
          mfaRequired: true,
          mfaToken: signMfaChallengeToken(user, scope),
          csrfToken,
          message: 'Please enter the 6-digit verification code from your authenticator app.',
        });
      }
      const mfaValid = await verifyMfaCodeOrBackup(user, mfaCode);
      if (!mfaValid) {
        return res.status(401).json({ success: false, message: 'Invalid MFA verification code' });
      }
    }

    await sendSessionResponse(req, res, user, 200, scope);
  } catch (error) {
    res.status(401).json({ success: false, message: error.message || 'Google authentication failed' });
  }
};

module.exports = {
  getCsrfToken,
  register,
  login,
  adminLogin,
  refreshSession,
  logout,
  getSessionStatus,
  getMe,
  getAdminMe,
  updateProfile,
  getMyOrders,
  googleLogin,
  verifyMfaLogin,
  setupMfa,
  verifyMfaSetup,
  disableMfa,
};
