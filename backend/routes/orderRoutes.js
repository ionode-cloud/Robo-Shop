const express = require('express');
const router = express.Router();
const { createOrder, getMyOrders, getAllOrders, getOrder, updateOrderStatus, updateUserOrderStatus } = require('../controllers/orderController');
const { protect } = require('../middleware/authMiddleware');
const { adminOnly } = require('../middleware/adminMiddleware');

router.post('/', protect, createOrder);
router.get('/mine', protect, getMyOrders);
router.get('/', protect, adminOnly, getAllOrders);
router.get('/:id', protect, getOrder);
router.put('/:id/status', protect, adminOnly, updateOrderStatus);
router.put('/:id/user-status', protect, updateUserOrderStatus);

module.exports = router;
