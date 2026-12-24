const express = require('express');
const router = express.Router();
const {
  subscribeRestockAlert,
  getMyRestockAlerts,
  acknowledgeRestockAlerts,
} = require('../controllers/stockNotificationController');
const { optionalProtect } = require('../middleware/authMiddleware');

router.post('/subscribe', optionalProtect, subscribeRestockAlert);
router.get('/my', optionalProtect, getMyRestockAlerts);
router.post('/acknowledge', optionalProtect, acknowledgeRestockAlerts);

module.exports = router;
