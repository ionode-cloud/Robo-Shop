const express = require('express');
const router = express.Router();
const {
  getAllUsers, getUser, toggleUser, updateUserRole, getDashboardStats, getRevenueStats,
  getBillsFromFile, getAllAdmins, createAdmin, updateAdmin, deleteAdmin, deleteUser
} = require('../controllers/userController');
const { protect } = require('../middleware/authMiddleware');
const { adminOnly } = require('../middleware/adminMiddleware');

router.use(protect, adminOnly); // All routes below require admin

router.get('/stats', getDashboardStats);
router.get('/revenue', getRevenueStats);
router.get('/bills', getBillsFromFile);
router.get('/users', getAllUsers);
router.get('/users/:id', getUser);
router.patch('/users/:id/toggle', toggleUser);
router.patch('/users/:id/role', updateUserRole);
router.delete('/users/:id', deleteUser);

// Admin Credentials management
router.get('/credentials', getAllAdmins);
router.post('/credentials', createAdmin);
router.put('/credentials/:id', updateAdmin);
router.delete('/credentials/:id', deleteAdmin);

// Notifications management
const { getNotifications, markAsRead } = require('../controllers/notificationController');
router.get('/notifications', getNotifications);
router.put('/notifications/read', markAsRead);

module.exports = router;
