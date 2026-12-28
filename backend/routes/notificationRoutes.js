const express = require('express');
const router = express.Router();
const notificationController = require('../controllers/notificationController');
const { protect } = require('../middleware/auth');

// Get notifications
router.get('/', protect, notificationController.getNotifications);

// Get unread count
router.get('/unread-count', protect, notificationController.getUnreadCount);

// Mark notification as read
router.patch('/:notificationId/read', protect, notificationController.markAsRead);

// Mark all as read
router.patch('/read-all', protect, notificationController.markAllAsRead);

// Delete notification
router.delete('/:notificationId', protect, notificationController.deleteNotification);

// Delete all read notifications
router.delete('/read/all', protect, notificationController.deleteAllRead);

module.exports = router;
