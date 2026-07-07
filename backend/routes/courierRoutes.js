const express = require('express');
const router = express.Router();
const { getAllCouriers, createCourier, updateCourier, deleteCourier } = require('../controllers/courierController');
const { protect } = require('../middleware/authMiddleware');
const { adminOnly } = require('../middleware/adminMiddleware');

// Get couriers list (admins get all, public gets active only)
router.get('/', getAllCouriers);

// Admin-only CRUD routes
router.post('/', protect, adminOnly, createCourier);
router.put('/:id', protect, adminOnly, updateCourier);
router.delete('/:id', protect, adminOnly, deleteCourier);

module.exports = router;
