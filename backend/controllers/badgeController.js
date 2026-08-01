const Badge = require('../models/Badge');
const { emitUpdate } = require('../config/socket');

// ── Get all badges ──────────────────────────
exports.getBadges = async (req, res) => {
  try {
    const badges = await Badge.find().sort({ name: 1 });
    res.json({ success: true, badges });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ── Create badge ─────────────────────────────
exports.createBadge = async (req, res) => {
  try {
    const { name, color } = req.body;
    if (!name) return res.status(400).json({ success: false, message: 'Badge text is required' });
    const exists = await Badge.findOne({ name: { $regex: new RegExp(`^${name}$`, 'i') } });
    if (exists) return res.status(400).json({ success: false, message: 'Badge already exists' });
    const badge = await Badge.create({ name, color });
    emitUpdate('badges_update', { action: 'create', badgeId: badge._id });
    res.status(201).json({ success: true, badge });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ── Update badge ─────────────────────────────
exports.updateBadge = async (req, res) => {
  try {
    const { name, color } = req.body;
    const badge = await Badge.findByIdAndUpdate(
      req.params.id,
      { name, color },
      { new: true, runValidators: true }
    );
    if (!badge) return res.status(404).json({ success: false, message: 'Badge not found' });
    emitUpdate('badges_update', { action: 'update', badgeId: badge._id });
    res.json({ success: true, badge });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ── Delete badge ─────────────────────────────
exports.deleteBadge = async (req, res) => {
  try {
    const badge = await Badge.findByIdAndDelete(req.params.id);
    if (!badge) return res.status(404).json({ success: false, message: 'Badge not found' });
    emitUpdate('badges_update', { action: 'delete', badgeId: req.params.id });
    res.json({ success: true, message: 'Badge deleted' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
