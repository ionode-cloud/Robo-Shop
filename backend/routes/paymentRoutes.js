const express = require('express');
const router = express.Router();
const {
  createRazorpayOrder,
  verifyRazorpayPayment,
  getPaymentStatus,
  cancelQrPayment,
} = require('../controllers/paymentController');
const { protect } = require('../middleware/authMiddleware');

// Canonical UPI + Standard Checkout endpoints
router.post('/create-order', protect, createRazorpayOrder);
router.post('/verify', protect, verifyRazorpayPayment);
router.get('/status/:orderId', protect, getPaymentStatus);
router.post('/qr/:orderId/cancel', protect, cancelQrPayment);

// Existing aliases preserved for full backward compatibility
router.post('/razorpay-order', protect, createRazorpayOrder);
router.post('/verify-payment', protect, verifyRazorpayPayment);

module.exports = router;
