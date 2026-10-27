const User = require('../models/User');
const Order = require('../models/Order');
const Product = require('../models/Product');
const { emitUpdate } = require('../config/socket');

/* ── GET /api/users (Admin) ── */
const getAllUsers = async (req, res) => {
  try {
    const { page = 1, limit = 20, search } = req.query;
    const filter = {};
    if (search && typeof search === 'string' && search.trim()) {
      const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [
        { fullName: { $regex: escaped, $options: 'i' } },
        { email: { $regex: escaped, $options: 'i' } },
      ];
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(Math.max(1, parseInt(limit, 10) || 20), 100);
    const skip = (pageNum - 1) * limitNum;
    const total = await User.countDocuments(filter);
    const users = await User.find(filter)
      .select('-password')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum);

    res.status(200).json({ success: true, total, users });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/* ── GET /api/users/:id (Admin) ── */
const getUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select('-password');
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    res.status(200).json({ success: true, user });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/* ── PATCH /api/users/:id/toggle (Admin — activate/deactivate) ── */
const toggleUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    user.isActive = !user.isActive;
    await user.save();
    emitUpdate('users_update', { action: 'toggle', userId: user._id, isActive: user.isActive });
    res.status(200).json({ success: true, message: `User ${user.isActive ? 'activated' : 'deactivated'}`, user });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/* ── GET /api/admin/stats (Admin Dashboard) ── */
const getDashboardStats = async (req, res) => {
  try {
    const monthsLimit = Number(req.query.months) || 6; // Dynamically fetch monthly range

    const [
      totalUsers,
      totalProducts,
      totalOrders,
      revenueResult,
      recentOrders,
      ordersByStatus,
      monthlyRevenueRaw,
      monthlySoldRaw,
    ] = await Promise.all([
      User.countDocuments({ role: 'user' }),
      Product.countDocuments({ isActive: true }),
      Order.countDocuments(),
      Order.aggregate([{ $group: { _id: null, total: { $sum: '$totalAmount' } } }]),
      Order.find()
        .populate('user', 'fullName email')
        .sort({ createdAt: -1 })
        .limit(5),
      Order.aggregate([{ $group: { _id: '$orderStatus', count: { $sum: 1 } } }]),
      Order.aggregate([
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

    const totalRevenue = revenueResult[0]?.total || 0;
    const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    
    // Generate sliding window data based on selected query range
    const chartMonths = [];
    const now = new Date();
    for (let i = monthsLimit - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      chartMonths.push({
        year: d.getFullYear(),
        month: d.getMonth() + 1,
        label: `${MONTHS[d.getMonth()]} ${d.getFullYear()}`
      });
    }

    const monthlyRevenue = chartMonths.map(cm => {
      const match = monthlyRevenueRaw.find(r => r._id.year === cm.year && r._id.month === cm.month);
      return {
        month: cm.label,
        revenue: match ? match.revenue : 0 // Real database values or 0
      };
    });

    const monthlyProductsSold = chartMonths.map(cm => {
      const match = monthlySoldRaw.find(r => r._id.year === cm.year && r._id.month === cm.month);
      return {
        month: cm.label,
        sold: match ? match.sold : 0 // Real database values or 0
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
    res.status(500).json({ success: false, message: error.message });
  }
};

/* ── GET /api/admin/credentials (Admin list) ── */
const getAllAdmins = async (req, res) => {
  try {
    const admins = await User.find({ role: 'admin' }).select('+plainPassword').sort({ createdAt: -1 });
    res.status(200).json({ success: true, admins });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/* ── POST /api/admin/credentials (Create Admin) ── */
const createAdmin = async (req, res) => {
  try {
    const { fullName, email, password, mobile } = req.body;
    if (!fullName || !email || !password) {
      return res.status(400).json({ success: false, message: 'Provide name, email, and password' });
    }

    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(400).json({ success: false, message: 'Email already in use' });
    }

    const admin = await User.create({
      fullName,
      email,
      password,
      mobile: mobile || '',
      role: 'admin',
      isActive: true,
      plainPassword: password
    });

    admin.password = undefined;
    emitUpdate('admins_update', { action: 'create', adminId: admin._id });
    res.status(201).json({ success: true, admin });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/* ── PUT /api/admin/credentials/:id (Update Admin) ── */
const updateAdmin = async (req, res) => {
  try {
    const { fullName, email, password, mobile } = req.body;
    const admin = await User.findById(req.params.id);
    if (!admin || admin.role !== 'admin') {
      return res.status(404).json({ success: false, message: 'Admin not found' });
    }

    if (fullName) admin.fullName = fullName;
    if (email) admin.email = email;
    if (mobile !== undefined) admin.mobile = mobile;
    if (password) {
      admin.password = password; // Pre-save middleware will hash it
      admin.plainPassword = password;
    }

    await admin.save();
    admin.password = undefined;
    emitUpdate('admins_update', { action: 'update', adminId: admin._id });
    res.status(200).json({ success: true, admin });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/* ── DELETE /api/admin/credentials/:id (Delete Admin) ── */
const deleteAdmin = async (req, res) => {
  try {
    const admin = await User.findById(req.params.id);
    if (!admin || admin.role !== 'admin') {
      return res.status(404).json({ success: false, message: 'Admin not found' });
    }

    // Prevent deleting oneself
    if (admin._id.toString() === req.user._id.toString()) {
      return res.status(400).json({ success: false, message: 'You cannot delete yourself' });
    }

    await User.findByIdAndDelete(req.params.id);
    emitUpdate('admins_update', { action: 'delete', adminId: req.params.id });
    res.status(200).json({ success: true, message: 'Admin deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/* ── DELETE /api/admin/users/:id (Admin — Delete User) ── */
const deleteUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    
    if (user.role === 'admin') {
      return res.status(400).json({ success: false, message: 'Admins cannot be deleted from this section' });
    }

    await User.findByIdAndDelete(req.params.id);
    emitUpdate('users_update', { action: 'delete', userId: req.params.id });
    res.status(200).json({ success: true, message: 'User deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/* ── GET /api/admin/revenue (Admin — Revenue, Payment Bills & Returns) ── */
const getRevenueStats = async (req, res) => {
  try {
    const orders = await Order.find()
      .populate('user', 'fullName email mobile')
      .sort({ createdAt: -1 });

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
    res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = {
  getAllUsers,
  getUser,
  toggleUser,
  getDashboardStats,
  getRevenueStats,
  getAllAdmins,
  createAdmin,
  updateAdmin,
  deleteAdmin,
  deleteUser
};
