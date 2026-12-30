const mongoose = require('mongoose');
const SubAdminRequest = require('../models/SubAdminRequest');
const { executeApprovedSubAdminRequest } = require('../utils/subAdminCapture');
const { emitUpdate } = require('../config/socket');
const { isValidObjectId, asCleanString, sendServerError } = require('../utils/securityHelpers');

/* ── GET /api/admin/subadmin-requests (Full Admin only) ── */
const getSubAdminRequests = async (req, res) => {
  try {
    const status = String(req.query.status || 'all').toLowerCase();
    const filter = {};
    if (status === 'pending' || status === 'approved' || status === 'rejected') {
      filter.status = status;
    } else if (status === 'history') {
      filter.status = mongoose.trusted({ $in: ['approved', 'rejected'] });
    }

    const sortOrder =
      status === 'history' || status === 'approved' || status === 'rejected'
        ? { reviewedAt: -1, createdAt: -1 }
        : { createdAt: -1 };

    const [requests, pendingCount, approvedCount, rejectedCount] = await Promise.all([
      SubAdminRequest.find(filter)
        .populate('subAdmin', 'fullName email role allowedTabs')
        .populate('reviewedBy', 'fullName email')
        .sort(sortOrder)
        .limit(500)
        .lean(),
      SubAdminRequest.countDocuments({ status: 'pending' }),
      SubAdminRequest.countDocuments({ status: 'approved' }),
      SubAdminRequest.countDocuments({ status: 'rejected' }),
    ]);

    res.status(200).json({
      success: true,
      requests,
      counts: {
        pending: pendingCount,
        approved: approvedCount,
        rejected: rejectedCount,
        total: pendingCount + approvedCount + rejectedCount,
      },
    });
  } catch (error) {
    return sendServerError(res, error, 'Failed to load SubAdmin requests');
  }
};

/* ── POST /api/admin/subadmin-requests/:id/approve (Full Admin only) ── */
const approveSubAdminRequest = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid request ID' });
    }

    const reqDoc = await SubAdminRequest.findById(req.params.id);
    if (!reqDoc) {
      return res.status(404).json({ success: false, message: 'SubAdmin request not found' });
    }

    if (reqDoc.status !== 'pending') {
      return res.status(400).json({
        success: false,
        message: `This request was already ${reqDoc.status}.`,
      });
    }

    // Execute the queued modification using the approving Full Admin context
    const execResult = await executeApprovedSubAdminRequest(reqDoc, req.user);

    reqDoc.status = 'approved';
    reqDoc.reviewedBy = req.user._id;
    reqDoc.reviewedByName = req.user.fullName || 'Admin';
    reqDoc.reviewNote = asCleanString(req.body?.reviewNote || '', 300);
    reqDoc.reviewedAt = new Date();
    await reqDoc.save();

    emitUpdate('subadmin_requests_update', {
      action: 'approved',
      requestId: reqDoc._id,
    });

    res.status(200).json({
      success: true,
      message: `Approved & applied: ${reqDoc.action} (${reqDoc.targetLabel || reqDoc.module})`,
      request: reqDoc,
      result: execResult?.data || null,
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: error.message || 'Failed to approve and apply SubAdmin modification',
    });
  }
};

/* ── POST /api/admin/subadmin-requests/:id/reject (Full Admin only) ── */
const rejectSubAdminRequest = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid request ID' });
    }

    const reqDoc = await SubAdminRequest.findById(req.params.id);
    if (!reqDoc) {
      return res.status(404).json({ success: false, message: 'SubAdmin request not found' });
    }

    if (reqDoc.status !== 'pending') {
      return res.status(400).json({
        success: false,
        message: `This request was already ${reqDoc.status}.`,
      });
    }

    reqDoc.status = 'rejected';
    reqDoc.reviewedBy = req.user._id;
    reqDoc.reviewedByName = req.user.fullName || 'Admin';
    reqDoc.reviewNote = asCleanString(req.body?.reviewNote || '', 300) || 'Rejected by Admin';
    reqDoc.reviewedAt = new Date();
    await reqDoc.save();

    emitUpdate('subadmin_requests_update', {
      action: 'rejected',
      requestId: reqDoc._id,
    });

    res.status(200).json({
      success: true,
      message: `Rejected request: ${reqDoc.action}`,
      request: reqDoc,
    });
  } catch (error) {
    return sendServerError(res, error, 'Failed to reject SubAdmin request');
  }
};

module.exports = {
  getSubAdminRequests,
  approveSubAdminRequest,
  rejectSubAdminRequest,
};
