const express = require('express');
const router = express.Router();
const { getContentByKey, updateContentByKey } = require('../controllers/siteContentController');
const { protect } = require('../middleware/authMiddleware');
const { adminOnly } = require('../middleware/adminMiddleware');

// Publicly read content configuration
router.get('/:key', getContentByKey);

// Admin-only update configuration
router.put('/:key', protect, adminOnly, updateContentByKey);

module.exports = router;
