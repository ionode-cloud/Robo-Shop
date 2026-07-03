const express = require('express');
const router = express.Router();
const { getCoupons, validateCoupon, saveCoupon, deleteCoupon } = require('../controllers/couponController');
const { protect } = require('../middleware/authMiddleware');
const { adminOnly } = require('../middleware/adminMiddleware');

// Public/User validation route
router.get('/validate', validateCoupon);

// Admin-only management routes
router.get('/', protect, adminOnly, getCoupons);
router.post('/', protect, adminOnly, saveCoupon);
router.delete('/:id', protect, adminOnly, deleteCoupon);

module.exports = router;
