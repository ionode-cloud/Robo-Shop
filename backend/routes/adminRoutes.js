const express = require('express');
const router = express.Router();
const {
  getAllUsers, getUser, toggleUser, updateUserRole, getDashboardStats, getRevenueStats,
  getBillsFromFile, getAllAdmins, createAdmin, updateAdmin, deleteAdmin, deleteUser
} = require('../controllers/userController');
const { protect } = require('../middleware/authMiddleware');
const { adminOnly, fullAdminOnly } = require('../middleware/adminMiddleware');
const {
  getSubAdminRequests,
  approveSubAdminRequest,
  rejectSubAdminRequest,
} = require('../controllers/subAdminController');

router.use(protect, adminOnly); // All routes below require admin or permitted subadmin

router.get('/stats', getDashboardStats);
router.get('/revenue', getRevenueStats);
router.get('/bills', getBillsFromFile);
router.get('/users', getAllUsers);
router.get('/users/:id', getUser);
router.patch('/users/:id/toggle', toggleUser);
router.patch('/users/:id/role', fullAdminOnly, updateUserRole);
router.delete('/users/:id', deleteUser);

// Admin & SubAdmin Credentials management (Full Admin only)
router.get('/credentials', fullAdminOnly, getAllAdmins);
router.post('/credentials', fullAdminOnly, createAdmin);
router.put('/credentials/:id', fullAdminOnly, updateAdmin);
router.delete('/credentials/:id', fullAdminOnly, deleteAdmin);

// SubAdmin Approval Queue & History (Full Admin only)
router.get('/subadmin-requests', fullAdminOnly, getSubAdminRequests);
router.post('/subadmin-requests/:id/approve', fullAdminOnly, approveSubAdminRequest);
router.post('/subadmin-requests/:id/reject', fullAdminOnly, rejectSubAdminRequest);

// Notifications management
const { getNotifications, markAsRead } = require('../controllers/notificationController');
router.get('/notifications', getNotifications);
router.put('/notifications/read', markAsRead);

module.exports = router;
