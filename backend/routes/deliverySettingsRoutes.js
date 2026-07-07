const express = require('express');
const router = express.Router();
const { getSettings, updateSettings } = require('../controllers/deliverySettingsController');
const { protect } = require('../middleware/authMiddleware');
const { adminOnly } = require('../middleware/adminMiddleware');

// Public route to retrieve shipping fee details
router.get('/', getSettings);

// Admin-only updates route
router.put('/', protect, adminOnly, updateSettings);

module.exports = router;
