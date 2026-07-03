const express = require('express');
const router = express.Router();
const { getDeliveryFees, calculateFee, saveDeliveryFee, deleteDeliveryFee } = require('../controllers/deliveryFeeController');
const { protect } = require('../middleware/authMiddleware');
const { adminOnly } = require('../middleware/adminMiddleware');

// Public/User routes
router.get('/', getDeliveryFees);
router.get('/calculate', calculateFee);

// Admin routes
router.post('/', protect, adminOnly, saveDeliveryFee);
router.delete('/:id', protect, adminOnly, deleteDeliveryFee);

module.exports = router;
