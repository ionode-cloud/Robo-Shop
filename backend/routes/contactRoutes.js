const express = require('express');
const router = express.Router();
const { saveContact, getContacts, deleteContact } = require('../controllers/contactController');
const { protect } = require('../middleware/authMiddleware');
const { adminOnly } = require('../middleware/adminMiddleware');

// Public route to submit contact form
router.post('/', saveContact);

// Admin-only management routes
router.get('/', protect, adminOnly, getContacts);
router.delete('/:id', protect, adminOnly, deleteContact);

module.exports = router;
