const express = require('express');
const router = express.Router();
const { createRazorpayOrder, verifyRazorpayPayment } = require('../controllers/paymentController');

router.post('/razorpay-order', createRazorpayOrder);
router.post('/verify-payment', verifyRazorpayPayment);

module.exports = router;
