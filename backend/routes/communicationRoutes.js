const express = require('express');
const router = express.Router();
const communicationController = require('../controllers/communicationController');
const { protect } = require('../middleware/auth');

// ==================== ANNOUNCEMENTS ====================

// Create announcement (teacher only)
router.post('/announcements', protect, communicationController.createAnnouncement);

// Get announcements created by current teacher
router.get('/announcements/my', protect, communicationController.getMyAnnouncements);

// Get announcements for current student
router.get('/announcements/student', protect, communicationController.getAnnouncementsForStudent);

// Mark announcement as read
router.patch('/announcements/:announcementId/read', protect, communicationController.markAnnouncementAsRead);

// Update announcement (teacher only)
router.put('/announcements/:announcementId', protect, communicationController.updateAnnouncement);

// Delete announcement (teacher only)
router.delete('/announcements/:announcementId', protect, communicationController.deleteAnnouncement);

// ==================== MESSAGING ====================

// Send new message
router.post('/messages', protect, communicationController.sendMessage);

// Get all conversations for current user
router.get('/messages/conversations', protect, communicationController.getConversations);

// Get messages in a specific conversation
router.get('/messages/conversations/:conversationId', protect, communicationController.getConversationMessages);

// Get thread messages
router.get('/messages/thread/:threadRootId', protect, communicationController.getThreadMessages);

// Mark message as read
router.patch('/messages/:messageId/read', protect, communicationController.markMessageAsRead);

// Delete message
router.delete('/messages/:messageId', protect, communicationController.deleteMessage);

// Get unread counts
router.get('/unread-counts', protect, communicationController.getUnreadCounts);

// Search users for messaging
router.get('/users/search', protect, communicationController.searchUsers);

module.exports = router;
