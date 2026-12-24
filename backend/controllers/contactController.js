const Contact = require('../models/Contact');
const { emitUpdate } = require('../config/socket');
const { isValidObjectId, isValidEmail, asCleanString, sendServerError } = require('../utils/securityHelpers');

// Save a contact submission (Public)
exports.saveContact = async (req, res) => {
  try {
    const name = asCleanString(req.body.name, 100);
    const email = asCleanString(req.body.email, 254).toLowerCase();
    const phone = asCleanString(req.body.phone, 20);
    const subject = asCleanString(req.body.subject, 150);
    const message = asCleanString(req.body.message, 3000);

    if (!name || !email || !subject || !message) {
      return res.status(400).json({ success: false, message: 'All fields are required' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ success: false, message: 'Please provide a valid email address' });
    }

    const contact = await Contact.create({
      name,
      email,
      phone,
      subject,
      message,
    });

    // Emit live update event
    emitUpdate('contacts_update', { action: 'create', contactId: contact._id });

    res.status(201).json({ success: true, message: 'Message sent successfully!', contact });
  } catch (err) {
    return sendServerError(res, err, 'Contact operation failed');
  }
};

// Fetch all contact submissions (Admin Only)
exports.getContacts = async (req, res) => {
  try {
    const contacts = await Contact.find({}).sort({ createdAt: -1 });
    res.json({ success: true, contacts });
  } catch (err) {
    return sendServerError(res, err, 'Contact operation failed');
  }
};

// Delete a contact submission (Admin Only)
exports.deleteContact = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid contact ID' });
    }
    const deleted = await Contact.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Contact message not found' });
    }

    // Emit live update event
    emitUpdate('contacts_update', { action: 'delete', contactId: id });

    res.json({ success: true, message: 'Message deleted successfully' });
  } catch (err) {
    return sendServerError(res, err, 'Contact operation failed');
  }
};
