const express = require('express');
const router = express.Router();
const { getAllZones, createZone, updateZone, deleteZone, matchPincode } = require('../controllers/deliveryZoneController');
const { protect } = require('../middleware/authMiddleware');
const { adminOnly } = require('../middleware/adminMiddleware');

// Public route to calculate delivery for a PIN code
router.get('/match/:pincode', matchPincode);

// Admin-only CRUD routes
router.get('/', protect, adminOnly, getAllZones);
router.post('/', protect, adminOnly, createZone);
router.put('/:id', protect, adminOnly, updateZone);
router.delete('/:id', protect, adminOnly, deleteZone);

module.exports = router;
