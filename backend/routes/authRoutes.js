const express = require('express');
const router = express.Router();
const {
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
} = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');
const { adminOnly } = require('../middleware/adminMiddleware');

router.get('/csrf-token', getCsrfToken);
router.get('/session', getSessionStatus);
router.post('/register', register);
router.post('/login', login);
router.post('/google-login', googleLogin);
router.post('/admin/login', adminLogin);
router.post('/refresh', refreshSession);
router.post('/logout', logout);
router.post('/mfa/verify-login', verifyMfaLogin);
router.post('/mfa/setup', protect, setupMfa);
router.post('/mfa/verify-setup', protect, verifyMfaSetup);
router.post('/mfa/disable', protect, disableMfa);
router.get('/me', protect, getMe);
router.get('/admin/me', protect, adminOnly, getAdminMe);
router.put('/profile', protect, updateProfile);
router.get('/orders', protect, getMyOrders);

module.exports = router;
