const express = require('express');
const router = express.Router();
const { register, login, adminLogin, getMe, updateProfile, getMyOrders, googleLogin } = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');

router.post('/register', register);
router.post('/login', login);
router.post('/google-login', googleLogin);
router.post('/admin/login', adminLogin);
router.get('/me', protect, getMe);
router.put('/profile', protect, updateProfile);
router.get('/orders', protect, getMyOrders);

module.exports = router;
