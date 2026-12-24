const Notification = require('../models/Notification');
const { emitUpdate } = require('../config/socket');
const { sendServerError } = require('../utils/securityHelpers');

// Helper to trigger notifications safely
exports.createLowStockNotification = async (product, newStock) => {
  try {
    let title = '';
    let message = '';
    let type = '';

    if (newStock === 0) {
      title = 'Out of Stock Alert';
      message = `Out of Stock: Product '${product.name}' is now out of stock.`;
      type = 'out_of_stock';
    } else if (newStock <= 5) {
      title = 'Low Stock Alert';
      message = `Low Stock Alert: Product '${product.name}' has only ${newStock} items remaining.`;
      type = 'low_stock';
    } else {
      return null;
    }

    const notification = await Notification.create({
      title,
      message,
      type,
      productId: product._id
    });

    emitUpdate('notifications_update', notification);
    return notification;
  } catch (err) {
    console.error('Failed to create low stock notification:', err);
    return null;
  }
};

// GET all admin notifications
exports.getNotifications = async (req, res) => {
  try {
    const [notifications, unreadCount] = await Promise.all([
      Notification.find().sort({ createdAt: -1 }).limit(50).lean(),
      Notification.countDocuments({ isRead: false }),
    ]);
    res.json({ success: true, notifications, unreadCount });
  } catch (err) {
    return sendServerError(res, err, 'Notification operation failed');
  }
};

// Mark notifications as read
exports.markAsRead = async (req, res) => {
  try {
    await Notification.updateMany({ isRead: false }, { isRead: true });
    emitUpdate('notifications_update', { action: 'read' });
    res.json({ success: true, message: 'All notifications marked as read' });
  } catch (err) {
    return sendServerError(res, err, 'Notification operation failed');
  }
};
