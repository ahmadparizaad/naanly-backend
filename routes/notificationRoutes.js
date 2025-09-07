const express = require('express');
const router = express.Router();
const { protect, protectAdmin } = require('../middlewares/authMiddleware');
const {
  updateFcmToken,
  sendNotification,
  getMyNotifications,
  getNotificationsPaginated,
  markNotificationRead,
  markAllNotificationsRead,
  deleteNotification,
  deleteAllNotifications,
  getNotificationCount,
  subscribeToTopic,
  unsubscribeFromTopic,
  sendTopicNotification
} = require('../controllers/notificationController');

// FCM token management
router.post('/fcm-token', protect, updateFcmToken);

// User notifications
router.get('/', protect, getMyNotifications); // legacy simple fetch
router.get('/paginated', protect, getNotificationsPaginated); // paginated, unread/read filtering
router.put('/:notificationId/read', protect, markNotificationRead);
router.put('/read-all', protect, markAllNotificationsRead);
router.delete('/:notificationId', protect, deleteNotification);
router.delete('/all', protect, deleteAllNotifications);
router.get('/count', protect, getNotificationCount);

// Topic management
router.post('/topics/subscribe', protect, subscribeToTopic);
router.post('/topics/unsubscribe', protect, unsubscribeFromTopic);

// Admin routes
router.post('/send', protectAdmin, sendNotification);
router.post('/topics/send', protectAdmin, sendTopicNotification);

module.exports = router;