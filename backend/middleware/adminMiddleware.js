const { resolveTabForRequest } = require('../config/adminPermissions');
const { captureSubAdminRequest } = require('../utils/subAdminCapture');

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

const fullAdminOnly = (req, res, next) => {
  if (req.user && req.user.role === 'admin') {
    return next();
  }
  return res.status(403).json({
    success: false,
    message: 'Access denied — Full Admins only',
  });
};

const adminOnly = async (req, res, next) => {
  if (!req.user) {
    return res.status(403).json({ success: false, message: 'Access denied — Admins only' });
  }

  // Full Admin bypasses tab checks and approval queue
  if (req.user.role === 'admin') {
    return next();
  }

  if (req.user.role !== 'subadmin') {
    return res.status(403).json({ success: false, message: 'Access denied — Admins only' });
  }

  const routeMeta = resolveTabForRequest(req.method, req.originalUrl);

  if (routeMeta.fullAdminOnly) {
    return res.status(403).json({
      success: false,
      message: 'Access denied — Only Full Admin can perform this operation',
    });
  }

  if (!routeMeta.sharedUtility) {
    const userTabs = Array.isArray(req.user.allowedTabs) ? req.user.allowedTabs : [];
    const hasTabAccess = routeMeta.allowedTabKeys.some((k) => userTabs.includes(k));
    if (!hasTabAccess) {
      return res.status(403).json({
        success: false,
        message: `Access denied — you do not have permission for ${routeMeta.moduleName}`,
      });
    }
  }

  const method = String(req.method || 'GET').toUpperCase();
  if (!MUTATING_METHODS.has(method) || routeMeta.sharedUtility) {
    return next();
  }

  // Queue every Sub Admin modification for Full Admin approval instead of mutating live data
  return captureSubAdminRequest(req, res, {
    tabKey: routeMeta.primaryTabKey,
    moduleName: routeMeta.moduleName,
  });
};

module.exports = { adminOnly, fullAdminOnly };
