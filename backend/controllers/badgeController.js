const mongoose = require('mongoose');
const Badge = require('../models/Badge');
const { emitUpdate } = require('../config/socket');
const { escapeRegex, isValidObjectId, asCleanString, sendServerError } = require('../utils/securityHelpers');

// ── Get all badges ──────────────────────────
exports.getBadges = async (req, res) => {
  try {
    const badges = await Badge.find().sort({ name: 1 });
    res.json({ success: true, badges });
  } catch (err) {
    return sendServerError(res, err, 'Badge operation failed');
  }
};

// ── Create badge ─────────────────────────────
exports.createBadge = async (req, res) => {
  try {
    const name = asCleanString(req.body.name, 60);
    const color = asCleanString(req.body.color, 30) || 'blue';
    if (!name) return res.status(400).json({ success: false, message: 'Badge text is required' });
    const exists = await Badge.findOne({ name: mongoose.trusted({ $regex: new RegExp(`^${escapeRegex(name)}$`, 'i') }) });
    if (exists) return res.status(400).json({ success: false, message: 'Badge already exists' });
    const badge = await Badge.create({ name, color });
    emitUpdate('badges_update', { action: 'create', badgeId: badge._id });
    res.status(201).json({ success: true, badge });
  } catch (err) {
    return sendServerError(res, err, 'Badge operation failed');
  }
};

// ── Update badge ─────────────────────────────
exports.updateBadge = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid badge ID' });
    }
    const update = {};
    if (req.body.name !== undefined) {
      const cleanName = asCleanString(req.body.name, 60);
      if (!cleanName) return res.status(400).json({ success: false, message: 'Badge text is required' });
      update.name = cleanName;
    }
    if (req.body.color !== undefined) update.color = asCleanString(req.body.color, 30);

    const badge = await Badge.findByIdAndUpdate(
      req.params.id,
      update,
      { new: true, runValidators: true }
    );
    if (!badge) return res.status(404).json({ success: false, message: 'Badge not found' });
    emitUpdate('badges_update', { action: 'update', badgeId: badge._id });
    res.json({ success: true, badge });
  } catch (err) {
    return sendServerError(res, err, 'Badge operation failed');
  }
};

// ── Delete badge ─────────────────────────────
exports.deleteBadge = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid badge ID' });
    }
    const badge = await Badge.findByIdAndDelete(req.params.id);
    if (!badge) return res.status(404).json({ success: false, message: 'Badge not found' });
    emitUpdate('badges_update', { action: 'delete', badgeId: req.params.id });
    res.json({ success: true, message: 'Badge deleted' });
  } catch (err) {
    return sendServerError(res, err, 'Badge operation failed');
  }
};
