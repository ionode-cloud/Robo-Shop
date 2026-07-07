const express = require('express');
const router = express.Router();
const {
  getAllUsers, getUser, toggleUser, getDashboardStats,
  getAllAdmins, createAdmin, updateAdmin, deleteAdmin, deleteUser
} = require('../controllers/userController');
const { protect } = require('../middleware/authMiddleware');
const { adminOnly } = require('../middleware/adminMiddleware');

router.use(protect, adminOnly); // All routes below require admin

router.get('/stats', getDashboardStats);
router.get('/users', getAllUsers);
router.get('/users/:id', getUser);
router.patch('/users/:id/toggle', toggleUser);
router.delete('/users/:id', deleteUser);

// Admin Credentials management
router.get('/credentials', getAllAdmins);
router.post('/credentials', createAdmin);
router.put('/credentials/:id', updateAdmin);
router.delete('/credentials/:id', deleteAdmin);

module.exports = router;
