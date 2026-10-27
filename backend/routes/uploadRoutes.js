const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { protect } = require('../middleware/authMiddleware');
const { adminOnly } = require('../middleware/adminMiddleware');

// Ensure upload directory exists
const uploadDir = path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Allowed mime types & extensions
const ALLOWED_IMAGE_MIMES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const ALLOWED_IMAGE_EXTS = ['.jpg', '.jpeg', '.png', '.webp', '.gif'];
const ALLOWED_VIDEO_MIMES = ['video/mp4', 'video/webm'];
const ALLOWED_VIDEO_EXTS = ['.mp4', '.webm'];

// Storage configuration with sanitized names and lowercase extensions
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const cleanField = file.fieldname.replace(/[^a-zA-Z0-9_-]/g, '');
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, `${cleanField}-${uniqueSuffix}${ext}`);
  },
});

// File filter based on type and role permissions
const upload = multer({
  storage: storage,
  limits: {
    fileSize: 20 * 1024 * 1024, // 20MB upper boundary
  },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const isImage = ALLOWED_IMAGE_EXTS.includes(ext) && ALLOWED_IMAGE_MIMES.includes(file.mimetype);
    const isVideo = ALLOWED_VIDEO_EXTS.includes(ext) && ALLOWED_VIDEO_MIMES.includes(file.mimetype);

    // Only admins can upload videos; regular users can only upload profile avatar images
    const isAdmin = req.user && req.user.role === 'admin';

    if (isImage) {
      return cb(null, true);
    }

    if (isVideo) {
      if (!isAdmin) {
        return cb(new Error('Only administrators can upload product demo videos.'));
      }
      return cb(null, true);
    }

    return cb(new Error('Invalid file type! Only JPG, PNG, WEBP images and MP4/WEBM videos are allowed.'));
  },
});

router.post('/', protect, (req, res, next) => {
  upload.single('file')(req, res, (err) => {
    if (err) {
      return res.status(400).json({ success: false, message: err.message || 'File upload error' });
    }
    next();
  });
}, (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No file uploaded' });
    }

    const isVideo = req.file.mimetype.startsWith('video/');
    const sizeLimit = isVideo ? 20 * 1024 * 1024 : 2 * 1024 * 1024; // 20MB for video, 2MB for image

    if (req.file.size > sizeLimit) {
      // Delete the file if it exceeds size limit
      if (fs.existsSync(req.file.path)) {
        try { fs.unlinkSync(req.file.path); } catch { /* ignore */ }
      }
      return res.status(400).json({
        success: false,
        message: `File too large! Max limit is ${isVideo ? '20MB' : '2MB'}.`,
      });
    }

    // Generate URL
    const fileUrl = `${req.protocol}://${req.get('host')}/uploads/${req.file.filename}`;
    res.json({
      success: true,
      url: fileUrl,
      name: req.file.originalname,
      size: req.file.size,
      mimetype: req.file.mimetype
    });
  } catch (err) {
    if (req.file && fs.existsSync(req.file.path)) {
      try { fs.unlinkSync(req.file.path); } catch { /* ignore */ }
    }
    res.status(500).json({ success: false, message: 'Upload processing failed' });
  }
});

module.exports = router;
