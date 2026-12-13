const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const { adminOnly } = require('../middleware/adminMiddleware');
const {
  getPublicExtraFees,
  getAdminExtraFees,
  createExtraFee,
  updateExtraFee,
  deleteExtraFee,
} = require('../controllers/priceDetailController');

router.get('/', getPublicExtraFees);
router.get('/admin', protect, adminOnly, getAdminExtraFees);
router.post('/', protect, adminOnly, createExtraFee);
router.put('/:id', protect, adminOnly, updateExtraFee);
router.delete('/:id', protect, adminOnly, deleteExtraFee);

module.exports = router;
