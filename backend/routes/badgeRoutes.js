const express = require('express');
const router = express.Router();
const {
  getBadges,
  createBadge,
  updateBadge,
  deleteBadge,
} = require('../controllers/badgeController');
const { protect } = require('../middleware/authMiddleware');
const { adminOnly } = require('../middleware/adminMiddleware');

// Public
router.get('/', getBadges);

// Admin-only
router.post('/',           protect, adminOnly, createBadge);
router.put('/:id',         protect, adminOnly, updateBadge);
router.delete('/:id',      protect, adminOnly, deleteBadge);

module.exports = router;
