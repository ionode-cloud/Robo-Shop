const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { protect } = require('../middleware/authMiddleware');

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

const removeUploadedFile = (filePath) => {
  if (filePath && fs.existsSync(filePath)) {
    try {
      fs.unlinkSync(filePath);
    } catch {
      // Ignore cleanup failures
    }
  }
};

/**
 * Verifies file binary magic bytes against claimed extension/MIME type
 * to block disguised scripts, HTML/SVG files, or polyglot uploads.
 */
const verifyMagicBytes = (filePath, ext, mimetype) => {
  const fd = fs.openSync(filePath, 'r');
  try {
    const buf = Buffer.alloc(16);
    const bytesRead = fs.readSync(fd, buf, 0, 16, 0);
    if (bytesRead < 4) return false;

    if (['.jpg', '.jpeg'].includes(ext) && mimetype === 'image/jpeg') {
      return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    }
    if (ext === '.png' && mimetype === 'image/png') {
      return (
        bytesRead >= 8 &&
        buf[0] === 0x89 &&
        buf[1] === 0x50 &&
        buf[2] === 0x4e &&
        buf[3] === 0x47 &&
        buf[4] === 0x0d &&
        buf[5] === 0x0a &&
        buf[6] === 0x1a &&
        buf[7] === 0x0a
      );
    }
    if (ext === '.gif' && mimetype === 'image/gif') {
      const header = buf.toString('ascii', 0, 6);
      return header === 'GIF87a' || header === 'GIF89a';
    }
    if (ext === '.webp' && mimetype === 'image/webp') {
      return (
        bytesRead >= 12 &&
        buf.toString('ascii', 0, 4) === 'RIFF' &&
        buf.toString('ascii', 8, 12) === 'WEBP'
      );
    }
    if (ext === '.mp4' && mimetype === 'video/mp4') {
      return bytesRead >= 8 && buf.toString('ascii', 4, 8) === 'ftyp';
    }
    if (ext === '.webm' && mimetype === 'video/webm') {
      return buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3;
    }

    return false;
  } finally {
    fs.closeSync(fd);
  }
};

// Storage configuration with sanitized names and cryptographic random suffixes
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const cleanField = (file.fieldname || 'file').replace(/[^a-zA-Z0-9_-]/g, '') || 'file';
    const uniqueSuffix = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}`;
    cb(null, `${cleanField}-${uniqueSuffix}${ext}`);
  },
});

// File filter based on type and role permissions
const upload = multer({
  storage,
  limits: {
    fileSize: 20 * 1024 * 1024, // 20MB upper boundary (further capped to 2MB for images)
    files: 1,
  },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const isImage = ALLOWED_IMAGE_EXTS.includes(ext) && ALLOWED_IMAGE_MIMES.includes(file.mimetype);
    const isVideo = ALLOWED_VIDEO_EXTS.includes(ext) && ALLOWED_VIDEO_MIMES.includes(file.mimetype);

    // Only admins/subadmins can upload videos; regular users can only upload images (avatars / return photos)
    const isAdmin = req.user && (req.user.role === 'admin' || req.user.role === 'subadmin');

    if (isImage) {
      return cb(null, true);
    }

    if (isVideo) {
      if (!isAdmin) {
        return cb(new Error('Only administrators can upload product demo videos.'));
      }
      return cb(null, true);
    }

    return cb(new Error('Invalid file type! Only JPG, PNG, WEBP, GIF images and MP4/WEBM videos are allowed.'));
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

    const ext = path.extname(req.file.filename).toLowerCase();
    const isVideo = req.file.mimetype.startsWith('video/');
    const sizeLimit = isVideo ? 20 * 1024 * 1024 : 2 * 1024 * 1024; // 20MB for video, 2MB for image

    if (req.file.size > sizeLimit) {
      removeUploadedFile(req.file.path);
      return res.status(400).json({
        success: false,
        message: `File too large! Max limit is ${isVideo ? '20MB' : '2MB'}.`,
      });
    }

    if (!verifyMagicBytes(req.file.path, ext, req.file.mimetype)) {
      removeUploadedFile(req.file.path);
      return res.status(400).json({
        success: false,
        message: 'Invalid file signature. Uploaded file contents do not match its declared type.',
      });
    }

    // Avoid blind Host-header reflection; prefer BACKEND_URL in non-local environments,
    // and return a root-relative /uploads path for local dev so locally uploaded files resolve locally.
    let configuredBase = (process.env.BACKEND_URL || '').trim().replace(/\/+$/, '');
    if (
      process.env.NODE_ENV === 'production' &&
      configuredBase.startsWith('http://') &&
      !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(configuredBase)
    ) {
      configuredBase = configuredBase.replace(/^http:\/\//, 'https://');
    }
    const reqHost = String(req.get('host') || '').toLowerCase();
    const isLocalRequest = reqHost.startsWith('localhost') || reqHost.startsWith('127.0.0.1');
    const relativePath = `/uploads/${req.file.filename}`;
    const fileUrl = !isLocalRequest && configuredBase ? `${configuredBase}${relativePath}` : relativePath;

    res.json({
      success: true,
      url: fileUrl,
      name: path.basename(req.file.originalname),
      size: req.file.size,
      mimetype: req.file.mimetype,
    });
  } catch (err) {
    removeUploadedFile(req.file?.path);
    res.status(500).json({ success: false, message: 'Upload processing failed' });
  }
});

module.exports = router;
