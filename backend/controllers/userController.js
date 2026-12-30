const mongoose = require('mongoose');
const User = require('../models/User');
const Order = require('../models/Order');
const Product = require('../models/Product');
const { emitUpdate } = require('../config/socket');
const { escapeRegex, isValidObjectId, isValidEmail, asCleanString, sendServerError } = require('../utils/securityHelpers');
const { sanitizeUserPayload } = require('../utils/tokenManager');

/* ── GET /api/users (Admin) ── */
const getAllUsers = async (req, res) => {
  try {
    const { page = 1, limit = 20, search } = req.query;
    const filter = {};
    if (search && typeof search === 'string' && search.trim()) {
      const escaped = escapeRegex(asCleanString(search, 100));
      filter.$or = [
        { fullName: mongoose.trusted({ $regex: escaped, $options: 'i' }) },
        { email: mongoose.trusted({ $regex: escaped, $options: 'i' }) },
      ];
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(Math.max(1, parseInt(limit, 10) || 20), 500);
    const skip = (pageNum - 1) * limitNum;
    const [total, users] = await Promise.all([
      User.countDocuments(filter),
      User.find(filter)
        .select('-password -plainPassword -refreshTokens -mfaSecret -mfaPendingSecret -mfaBackupCodes')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .lean(),
    ]);

    res.status(200).json({ success: true, total, users });
  } catch (error) {
    return sendServerError(res, error, 'Failed to process request');
  }
};

/* ── GET /api/users/:id (Admin) ── */
const getUser = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid user ID' });
    }
    const user = await User.findById(req.params.id).select('-password -plainPassword -refreshTokens -mfaSecret -mfaPendingSecret -mfaBackupCodes');
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    res.status(200).json({ success: true, user });
  } catch (error) {
    return sendServerError(res, error, 'Failed to process request');
  }
};

/* ── PATCH /api/users/:id/toggle (Admin — activate/deactivate) ── */
const toggleUser = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid user ID' });
    }
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    if (user._id.toString() === req.user._id.toString()) {
      return res.status(400).json({ success: false, message: 'You cannot deactivate your own account' });
    }
    user.isActive = !user.isActive;
    if (!user.isActive) {
      user.tokenVersion = (user.tokenVersion || 0) + 1;
      user.refreshTokens = [];
    }
    await user.save();
    emitUpdate('users_update', { action: 'toggle', userId: user._id, isActive: user.isActive });
    res.status(200).json({ success: true, message: `User ${user.isActive ? 'activated' : 'deactivated'}`, user: sanitizeUserPayload(user) });
  } catch (error) {
    return sendServerError(res, error, 'Failed to process request');
  }
};

/* ── GET /api/admin/stats (Admin Dashboard) ── */
const getDashboardStats = async (req, res) => {
  try {
    const monthsLimit = Math.min(Math.max(1, parseInt(req.query.months, 10) || 6), 36); // Bounded monthly range
    const section = String(req.query.section || '').toLowerCase();
    const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

    const now = new Date();
    const startCutoff = new Date(now.getFullYear(), now.getMonth() - (monthsLimit - 1), 1);
    const chartMonths = [];
    for (let i = monthsLimit - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      chartMonths.push({
        year: d.getFullYear(),
        month: d.getMonth() + 1,
        label: `${MONTHS[d.getMonth()]} ${d.getFullYear()}`
      });
    }

    if (section === 'revenue') {
      const monthlyRevenueRaw = await Order.aggregate([
        { $match: { createdAt: { $gte: startCutoff } } },
        {
          $group: {
            _id: { year: { $year: '$createdAt' }, month: { $month: '$createdAt' } },
            revenue: { $sum: '$totalAmount' }
          }
        },
        { $sort: { '_id.year': 1, '_id.month': 1 } }
      ]);
      const monthlyRevenue = chartMonths.map(cm => {
        const match = monthlyRevenueRaw.find(r => r._id.year === cm.year && r._id.month === cm.month);
        return { month: cm.label, revenue: match ? match.revenue : 0 };
      });
      return res.status(200).json({ success: true, monthlyRevenue });
    }

    if (section === 'sold') {
      const monthlySoldRaw = await Order.aggregate([
        { $match: { createdAt: { $gte: startCutoff } } },
        { $unwind: '$items' },
        {
          $group: {
            _id: { year: { $year: '$createdAt' }, month: { $month: '$createdAt' } },
            sold: { $sum: '$items.quantity' }
          }
        },
        { $sort: { '_id.year': 1, '_id.month': 1 } }
      ]);
      const monthlyProductsSold = chartMonths.map(cm => {
        const match = monthlySoldRaw.find(r => r._id.year === cm.year && r._id.month === cm.month);
        return { month: cm.label, sold: match ? match.sold : 0 };
      });
      return res.status(200).json({ success: true, monthlyProductsSold });
    }

    const [
      totalUsers,
      totalProducts,
      orderTotalsResult,
      recentOrders,
      ordersByStatus,
      monthlyRevenueRaw,
      monthlySoldRaw,
    ] = await Promise.all([
      User.countDocuments({ role: 'user' }),
      Product.countDocuments({ isActive: true }),
      Order.aggregate([{ $group: { _id: null, totalOrders: { $sum: 1 }, totalRevenue: { $sum: '$totalAmount' } } }]),
      Order.find()
        .select('orderNumber user totalAmount orderStatus createdAt')
        .populate('user', 'fullName email')
        .sort({ createdAt: -1 })
        .limit(50)
        .lean(),
      Order.aggregate([{ $group: { _id: '$orderStatus', count: { $sum: 1 } } }]),
      Order.aggregate([
        { $match: { createdAt: { $gte: startCutoff } } },
        {
          $group: {
            _id: {
              year: { $year: '$createdAt' },
              month: { $month: '$createdAt' }
            },
            revenue: { $sum: '$totalAmount' }
          }
        },
        { $sort: { '_id.year': 1, '_id.month': 1 } }
      ]),
      Order.aggregate([
        { $match: { createdAt: { $gte: startCutoff } } },
        { $unwind: '$items' },
        {
          $group: {
            _id: {
              year: { $year: '$createdAt' },
              month: { $month: '$createdAt' }
            },
            sold: { $sum: '$items.quantity' }
          }
        },
        { $sort: { '_id.year': 1, '_id.month': 1 } }
      ]),
    ]);

    const totalOrders = orderTotalsResult[0]?.totalOrders || 0;
    const totalRevenue = orderTotalsResult[0]?.totalRevenue || 0;

    const monthlyRevenue = chartMonths.map(cm => {
      const match = monthlyRevenueRaw.find(r => r._id.year === cm.year && r._id.month === cm.month);
      return {
        month: cm.label,
        revenue: match ? match.revenue : 0
      };
    });

    const monthlyProductsSold = chartMonths.map(cm => {
      const match = monthlySoldRaw.find(r => r._id.year === cm.year && r._id.month === cm.month);
      return {
        month: cm.label,
        sold: match ? match.sold : 0
      };
    });

    res.status(200).json({
      success: true,
      stats: {
        totalUsers,
        totalProducts,
        totalOrders,
        totalRevenue,
      },
      recentOrders,
      ordersByStatus,
      monthlyRevenue,
      monthlyProductsSold
    });
  } catch (error) {
    return sendServerError(res, error, 'Failed to process request');
  }
};

const { isAdminPanelRole, sanitizeAllowedTabs } = require('../config/adminPermissions');

/* ── GET /api/admin/credentials (Admin & SubAdmin list — never expose plaintext passwords) ── */
const getAllAdmins = async (req, res) => {
  try {
    const admins = await User.find({ role: mongoose.trusted({ $in: ['admin', 'subadmin'] }) })
      .select('-password -plainPassword -refreshTokens -mfaSecret -mfaPendingSecret -mfaBackupCodes')
      .sort({ createdAt: -1 })
      .lean();
    res.status(200).json({ success: true, admins });
  } catch (error) {
    return sendServerError(res, error, 'Failed to process request');
  }
};

/* ── POST /api/admin/credentials (Create Admin or Sub Admin) ── */
const createAdmin = async (req, res) => {
  try {
    const fullName = asCleanString(req.body.fullName, 100);
    const cleanEmail = asCleanString(req.body.email, 254).toLowerCase();
    const mobile = asCleanString(req.body.mobile, 20);
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const requestedRole = req.body.role === 'subadmin' ? 'subadmin' : 'admin';
    const allowedTabs = requestedRole === 'subadmin' ? sanitizeAllowedTabs(req.body.allowedTabs) : [];

    if (!fullName || !cleanEmail || !password) {
      return res.status(400).json({ success: false, message: 'Provide name, email, and password' });
    }
    if (!isValidEmail(cleanEmail)) {
      return res.status(400).json({ success: false, message: 'Please provide a valid email address' });
    }
    if (password.length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters long' });
    }
    if (requestedRole === 'subadmin' && allowedTabs.length === 0) {
      return res.status(400).json({ success: false, message: 'Select at least one Admin tab for Sub Admin' });
    }

    const existing = await User.findOne({ email: cleanEmail });
    if (existing) {
      return res.status(400).json({
        success: false,
        message:
          isAdminPanelRole(existing.role)
            ? 'An admin/sub-admin account with this email already exists'
            : 'Email already registered as a user. Promote them from the Users tab.',
      });
    }

    const admin = await User.create({
      fullName,
      email: cleanEmail,
      password,
      mobile,
      role: requestedRole,
      allowedTabs,
      isActive: true,
    });

    emitUpdate('admins_update', { action: 'create', adminId: admin._id });
    res.status(201).json({ success: true, admin: sanitizeUserPayload(admin) });
  } catch (error) {
    return sendServerError(res, error, 'Failed to process request');
  }
};

/* ── PUT /api/admin/credentials/:id (Update Admin or Sub Admin) ── */
const updateAdmin = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid admin ID' });
    }
    const admin = await User.findById(req.params.id);
    if (!admin || !isAdminPanelRole(admin.role)) {
      return res.status(404).json({ success: false, message: 'Admin account not found' });
    }

    let sessionShouldRefresh = false;

    if (req.body.fullName !== undefined) {
      const cleanName = asCleanString(req.body.fullName, 100);
      if (!cleanName) return res.status(400).json({ success: false, message: 'Name cannot be empty' });
      admin.fullName = cleanName;
    }
    if (req.body.email !== undefined) {
      const cleanEmail = asCleanString(req.body.email, 254).toLowerCase();
      if (!isValidEmail(cleanEmail)) {
        return res.status(400).json({ success: false, message: 'Please provide a valid email address' });
      }
      const existing = await User.findOne({ email: cleanEmail });
      if (existing && existing._id.toString() !== admin._id.toString()) {
        return res.status(400).json({ success: false, message: 'Email already in use' });
      }
      admin.email = cleanEmail;
    }
    if (req.body.mobile !== undefined) admin.mobile = asCleanString(req.body.mobile, 20);

    if (req.body.role !== undefined && (req.body.role === 'admin' || req.body.role === 'subadmin')) {
      if (admin._id.toString() === req.user._id.toString() && req.body.role !== 'admin') {
        return res.status(400).json({ success: false, message: 'You cannot downgrade your own Full Admin account' });
      }
      if (admin.role !== req.body.role) {
        admin.role = req.body.role;
        sessionShouldRefresh = true;
      }
    }

    if (admin.role === 'subadmin') {
      if (req.body.allowedTabs !== undefined) {
        const cleanTabs = sanitizeAllowedTabs(req.body.allowedTabs);
        if (cleanTabs.length === 0) {
          return res.status(400).json({ success: false, message: 'Select at least one Admin tab for Sub Admin' });
        }
        admin.allowedTabs = cleanTabs;
        sessionShouldRefresh = true;
      } else if (!Array.isArray(admin.allowedTabs) || admin.allowedTabs.length === 0) {
        return res.status(400).json({ success: false, message: 'Select at least one Admin tab for Sub Admin' });
      }
    } else {
      admin.allowedTabs = [];
    }

    if (typeof req.body.password === 'string' && req.body.password.length > 0) {
      if (req.body.password.length < 6) {
        return res.status(400).json({ success: false, message: 'Password must be at least 6 characters long' });
      }
      admin.password = req.body.password; // Pre-save middleware hashes with bcrypt
      admin.plainPassword = '';
      sessionShouldRefresh = true;
    }

    if (sessionShouldRefresh) {
      admin.tokenVersion = (admin.tokenVersion || 0) + 1;
      admin.refreshTokens = [];
    }

    await admin.save();
    emitUpdate('admins_update', { action: 'update', adminId: admin._id });
    res.status(200).json({ success: true, admin: sanitizeUserPayload(admin) });
  } catch (error) {
    return sendServerError(res, error, 'Failed to process request');
  }
};

/* ── DELETE /api/admin/credentials/:id (Delete Admin or Sub Admin) ── */
const deleteAdmin = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid admin ID' });
    }
    const admin = await User.findById(req.params.id);
    if (!admin || !isAdminPanelRole(admin.role)) {
      return res.status(404).json({ success: false, message: 'Admin account not found' });
    }

    // Prevent deleting oneself
    if (admin._id.toString() === req.user._id.toString()) {
      return res.status(400).json({ success: false, message: 'You cannot delete yourself' });
    }

    await User.findByIdAndDelete(req.params.id);
    emitUpdate('admins_update', { action: 'delete', adminId: req.params.id });
    res.status(200).json({ success: true, message: 'Admin deleted successfully' });
  } catch (error) {
    return sendServerError(res, error, 'Failed to process request');
  }
};

/* ── PATCH /api/admin/users/:id/role (Admin — Promote or Demote Registered User) ── */
const updateUserRole = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid user ID' });
    }
    const nextRole = req.body?.role === 'admin' ? 'admin' : req.body?.role === 'user' ? 'user' : null;
    if (!nextRole) {
      return res.status(400).json({ success: false, message: 'Role must be either "admin" or "user"' });
    }

    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (user._id.toString() === req.user._id.toString()) {
      return res.status(400).json({ success: false, message: 'You cannot change your own role' });
    }

    user.role = nextRole;
    if (nextRole === 'admin') {
      user.isActive = true;
    } else {
      // Immediately revoke existing admin sessions when demoting back to normal user
      user.tokenVersion = (user.tokenVersion || 0) + 1;
      user.refreshTokens = [];
    }

    await user.save();
    emitUpdate('users_update', { action: 'role_change', userId: user._id, role: user.role });
    emitUpdate('admins_update', { action: 'role_change', userId: user._id, role: user.role });

    res.status(200).json({
      success: true,
      user: sanitizeUserPayload(user),
      message: nextRole === 'admin' ? `${user.fullName} is now an Admin with full panel access.` : `${user.fullName} changed back to User.`,
    });
  } catch (error) {
    return sendServerError(res, error, 'Failed to process request');
  }
};

/* ── DELETE /api/admin/users/:id (Admin — Delete User) ── */
const deleteUser = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid user ID' });
    }
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    
    if (isAdminPanelRole(user.role)) {
      return res.status(400).json({ success: false, message: 'Admins/Sub-Admins cannot be deleted from this section' });
    }

    await User.findByIdAndDelete(req.params.id);
    emitUpdate('users_update', { action: 'delete', userId: req.params.id });
    res.status(200).json({ success: true, message: 'User deleted successfully' });
  } catch (error) {
    return sendServerError(res, error, 'Failed to process request');
  }
};

/* ── GET /api/admin/revenue (Admin — Revenue, Payment Bills & Returns) ── */
const getRevenueStats = async (req, res) => {
  try {
    const orders = await Order.find()
      .populate('user', 'fullName email mobile')
      .sort({ createdAt: -1 })
      .lean();

    let grossRevenue = 0;
    let refundedAmount = 0;
    let pendingAmount = 0;
    let paidCount = 0;
    let pendingCount = 0;
    let refundedCount = 0;

    const payments = [];
    const returns = [];

    orders.forEach(o => {
      const isReturned = o.orderStatus === 'Returned';
      const isCancelled = o.orderStatus === 'Cancelled';
      const amount = Number(o.totalAmount) || 0;

      if (!isCancelled) {
        grossRevenue += amount;
      }

      if (isReturned || o.paymentStatus === 'Refunded') {
        refundedAmount += amount;
        refundedCount++;
        returns.push(o);
      }

      if (o.paymentStatus === 'Paid') {
        paidCount++;
      } else if (o.paymentStatus === 'Pending') {
        pendingAmount += amount;
        pendingCount++;
      }

      payments.push(o);
    });

    const netRevenue = Math.max(0, grossRevenue - refundedAmount);

    res.status(200).json({
      success: true,
      stats: {
        grossRevenue,
        netRevenue,
        refundedAmount,
        pendingAmount,
        paidCount,
        pendingCount,
        refundedCount,
        totalOrders: orders.length
      },
      payments,
      returns
    });
  } catch (error) {
    return sendServerError(res, error, 'Failed to process request');
  }
};

/* ── GET /api/admin/bills (Admin — Read bills from backend/bill.json) ── */
const getBillsFromFile = async (req, res) => {
  try {
    const { readBillsStore } = require('../utils/billStore');
    const store = await readBillsStore();
    res.status(200).json({
      success: true,
      updatedAt: store.updatedAt,
      totalBills: store.totalBills,
      bills: store.bills,
    });
  } catch {
    res.status(500).json({ success: false, message: 'Failed to read bills store.' });
  }
};

module.exports = {
  getAllUsers,
  getUser,
  toggleUser,
  updateUserRole,
  getDashboardStats,
  getRevenueStats,
  getBillsFromFile,
  getAllAdmins,
  createAdmin,
  updateAdmin,
  deleteAdmin,
  deleteUser
};
