const express = require('express');
const router = express.Router();
const {
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  addSubcategory,
  updateSubcategory,
  deleteSubcategory,
  reorderCategories,
  reorderSubcategories,
} = require('../controllers/categoryController');
const { protect } = require('../middleware/authMiddleware');
const { adminOnly } = require('../middleware/adminMiddleware');

// Public — used by the storefront to filter products
router.get('/', getCategories);

// Admin-only
router.post('/reorder',                        protect, adminOnly, reorderCategories);
router.post('/',                               protect, adminOnly, createCategory);
router.put('/:id',                             protect, adminOnly, updateCategory);
router.delete('/:id',                          protect, adminOnly, deleteCategory);
router.post('/:id/subcategories/reorder',      protect, adminOnly, reorderSubcategories);
router.post('/:id/subcategories',              protect, adminOnly, addSubcategory);
router.put('/:id/subcategories/:subId',        protect, adminOnly, updateSubcategory);
router.delete('/:id/subcategories/:subId',     protect, adminOnly, deleteSubcategory);

module.exports = router;
