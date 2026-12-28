const Announcement = require('../models/Announcement');
const Message = require('../models/Message');
const User = require('../models/User');
const Section = require('../models/Section');
const { uploadToGridFS, downloadFromGridFS, deleteFromGridFS } = require('../config/gridfs');
const { createAnnouncementNotification, createMessageNotification } = require('./notificationController');

// ==================== ANNOUNCEMENTS ====================

// Create new announcement
exports.createAnnouncement = async (req, res) => {
  try {
    const {
      title,
      content,
      targetType,
      sections,
      students,
      subject,
      priority,
      scheduledFor,
      expiresAt
    } = req.body;

    // Validate target type and corresponding fields
    if (targetType === 'section' && (!sections || sections.length === 0)) {
      return res.status(400).json({
        success: false,
        message: 'Sections are required for section-targeted announcements'
      });
    }

    if (targetType === 'individual' && (!students || students.length === 0)) {
      return res.status(400).json({
        success: false,
        message: 'Students are required for individual-targeted announcements'
      });
    }

    const announcement = await Announcement.create({
      title,
      content,
      author: req.user._id,
      targetType,
      sections: targetType === 'section' || targetType === 'multiple' ? sections : [],
      students: targetType === 'individual' || targetType === 'multiple' ? students : [],
      subject,
      priority: priority || 'medium',
      scheduledFor: scheduledFor || null,
      expiresAt: expiresAt || null,
      isPublished: !scheduledFor // Auto-publish if not scheduled
    });

    await announcement.populate([
      { path: 'author', select: 'name email role' },
      { path: 'sections', select: 'name academicYear branch' },
      { path: 'students', select: 'name email' },
      { path: 'subject', select: 'name code' }
    ]);

    // Create notifications for recipients
    await createAnnouncementNotification(announcement);

    res.status(201).json({
      success: true,
      message: 'Announcement created successfully',
      announcement
    });
  } catch (error) {
    console.error('Error creating announcement:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create announcement',
      error: error.message
    });
  }
};

// Get announcements created by teacher
exports.getMyAnnouncements = async (req, res) => {
  try {
    const { page = 1, limit = 20, targetType, priority } = req.query;

    const filter = { author: req.user._id };
    if (targetType) filter.targetType = targetType;
    if (priority) filter.priority = priority;

    const announcements = await Announcement.find(filter)
      .populate('author', 'name email role')
      .populate('sections', 'name academicYear branch')
      .populate('students', 'name email')
      .populate('subject', 'name code')
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Announcement.countDocuments(filter);

    res.json({
      success: true,
      announcements,
      pagination: {
        total,
        page: parseInt(page),
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching announcements:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch announcements',
      error: error.message
    });
  }
};

// Get announcements for student (by section or direct target)
exports.getAnnouncementsForStudent = async (req, res) => {
  try {
    const { page = 1, limit = 20, priority, unreadOnly } = req.query;
    const studentId = req.user._id;

    // Get student's sections
    const TeacherAssignment = require('../models/TeacherAssignment');
    const StudentAssignment = require('../models/StudentAssignment');

    const studentSections = await StudentAssignment.distinct('section', {
      student: studentId,
      isActive: true
    });

    const filter = {
      isPublished: true,
      $or: [
        { sections: { $in: studentSections } },
        { students: studentId }
      ]
    };

    if (priority) filter.priority = priority;
    if (unreadOnly === 'true') {
      filter['readBy.user'] = { $ne: studentId };
    }

    // Filter out expired announcements
    filter.$or.push({
      expiresAt: { $gte: new Date() }
    }, {
      expiresAt: null
    });

    const announcements = await Announcement.find(filter)
      .populate('author', 'name email role')
      .populate('sections', 'name academicYear branch')
      .populate('subject', 'name code')
      .sort({ priority: -1, createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Announcement.countDocuments(filter);

    res.json({
      success: true,
      announcements,
      pagination: {
        total,
        page: parseInt(page),
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching announcements:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch announcements',
      error: error.message
    });
  }
};

// Mark announcement as read
exports.markAnnouncementAsRead = async (req, res) => {
  try {
    const { announcementId } = req.params;
    const announcement = await Announcement.findById(announcementId);

    if (!announcement) {
      return res.status(404).json({
        success: false,
        message: 'Announcement not found'
      });
    }

    await announcement.markAsRead(req.user._id);

    res.json({
      success: true,
      message: 'Announcement marked as read'
    });
  } catch (error) {
    console.error('Error marking announcement as read:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to mark announcement as read',
      error: error.message
    });
  }
};

// Update announcement
exports.updateAnnouncement = async (req, res) => {
  try {
    const { announcementId } = req.params;
    const announcement = await Announcement.findOne({
      _id: announcementId,
      author: req.user._id
    });

    if (!announcement) {
      return res.status(404).json({
        success: false,
        message: 'Announcement not found or unauthorized'
      });
    }

    const allowedUpdates = [
      'title', 'content', 'targetType', 'sections', 'students',
      'subject', 'priority', 'scheduledFor', 'expiresAt', 'isPublished'
    ];

    allowedUpdates.forEach(field => {
      if (req.body[field] !== undefined) {
        announcement[field] = req.body[field];
      }
    });

    await announcement.save();
    await announcement.populate([
      { path: 'author', select: 'name email role' },
      { path: 'sections', select: 'name academicYear branch' },
      { path: 'students', select: 'name email' },
      { path: 'subject', select: 'name code' }
    ]);

    res.json({
      success: true,
      message: 'Announcement updated successfully',
      announcement
    });
  } catch (error) {
    console.error('Error updating announcement:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update announcement',
      error: error.message
    });
  }
};

// Delete announcement
exports.deleteAnnouncement = async (req, res) => {
  try {
    const { announcementId } = req.params;
    const announcement = await Announcement.findOneAndDelete({
      _id: announcementId,
      author: req.user._id
    });

    if (!announcement) {
      return res.status(404).json({
        success: false,
        message: 'Announcement not found or unauthorized'
      });
    }

    // Delete associated attachments from GridFS
    if (announcement.attachments && announcement.attachments.length > 0) {
      for (const attachment of announcement.attachments) {
        try {
          await deleteFromGridFS(attachment.fileId);
        } catch (err) {
          console.error('Error deleting attachment:', err);
        }
      }
    }

    res.json({
      success: true,
      message: 'Announcement deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting announcement:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete announcement',
      error: error.message
    });
  }
};

// ==================== MESSAGING ====================

// Send new message
exports.sendMessage = async (req, res) => {
  try {
    const {
      receiverId,
      subject,
      content,
      parentMessageId,
      relatedAssignment,
      relatedSubject
    } = req.body;

    if (!receiverId || !content) {
      return res.status(400).json({
        success: false,
        message: 'Receiver and content are required'
      });
    }

    const receiver = await User.findById(receiverId);
    if (!receiver) {
      return res.status(404).json({
        success: false,
        message: 'Receiver not found'
      });
    }

    const conversationId = Message.generateConversationId(req.user._id, receiverId);

    let threadRoot = null;
    if (parentMessageId) {
      const parentMessage = await Message.findById(parentMessageId);
      threadRoot = parentMessage ? (parentMessage.threadRoot || parentMessage._id) : null;
    }

    const message = await Message.create({
      conversationId,
      sender: req.user._id,
      receiver: receiverId,
      subject: !parentMessageId ? subject : null,
      content,
      parentMessage: parentMessageId || null,
      threadRoot,
      relatedAssignment,
      relatedSubject
    });

    await message.populate([
      { path: 'sender', select: 'name email role' },
      { path: 'receiver', select: 'name email role' },
      { path: 'parentMessage', select: 'content sender createdAt' }
    ]);

    // Create notification for receiver
    await createMessageNotification(message);

    res.status(201).json({
      success: true,
      message: 'Message sent successfully',
      data: message
    });
  } catch (error) {
    console.error('Error sending message:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to send message',
      error: error.message
    });
  }
};

// Get all conversations for current user
exports.getConversations = async (req, res) => {
  try {
    const conversations = await Message.getConversations(req.user._id);

    // Populate user details
    const populatedConversations = await Promise.all(
      conversations.map(async (conv) => {
        const otherUserId = conv.lastMessage.sender.toString() === req.user._id.toString()
          ? conv.lastMessage.receiver
          : conv.lastMessage.sender;

        const otherUser = await User.findById(otherUserId).select('name email role');

        return {
          conversationId: conv._id,
          otherUser,
          lastMessage: conv.lastMessage,
          unreadCount: conv.unreadCount
        };
      })
    );

    res.json({
      success: true,
      conversations: populatedConversations
    });
  } catch (error) {
    console.error('Error fetching conversations:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch conversations',
      error: error.message
    });
  }
};

// Get messages in a conversation
exports.getConversationMessages = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { page = 1, limit = 50 } = req.query;

    if (!conversationId.split('_').includes(String(req.user._id))) {
      return res.status(403).json({ success: false, message: 'Not your conversation' });
    }

    const messages = await Message.find({
      conversationId,
      deletedBy: { $ne: req.user._id }
    })
      .populate('sender', 'name email role')
      .populate('receiver', 'name email role')
      .populate('parentMessage', 'content sender')
      .sort({ createdAt: 1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Message.countDocuments({
      conversationId,
      deletedBy: { $ne: req.user._id }
    });

    // Mark unread messages as read
    await Message.updateMany(
      {
        conversationId,
        receiver: req.user._id,
        isRead: false
      },
      {
        isRead: true,
        readAt: new Date()
      }
    );

    res.json({
      success: true,
      messages,
      pagination: {
        total,
        page: parseInt(page),
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching conversation messages:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch messages',
      error: error.message
    });
  }
};

// Get thread messages
exports.getThreadMessages = async (req, res) => {
  try {
    const { threadRootId } = req.params;

    const messages = await Message.find({
      $and: [
        { $or: [{ _id: threadRootId }, { threadRoot: threadRootId }] },
        { $or: [{ sender: req.user._id }, { receiver: req.user._id }] }
      ],
      deletedBy: { $ne: req.user._id }
    })
      .populate('sender', 'name email role')
      .populate('receiver', 'name email role')
      .populate('parentMessage', 'content sender')
      .sort({ createdAt: 1 });

    res.json({
      success: true,
      messages
    });
  } catch (error) {
    console.error('Error fetching thread messages:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch thread messages',
      error: error.message
    });
  }
};

// Mark message as read
exports.markMessageAsRead = async (req, res) => {
  try {
    const { messageId } = req.params;
    const message = await Message.findOne({
      _id: messageId,
      receiver: req.user._id
    });

    if (!message) {
      return res.status(404).json({
        success: false,
        message: 'Message not found'
      });
    }

    await message.markAsRead();

    res.json({
      success: true,
      message: 'Message marked as read'
    });
  } catch (error) {
    console.error('Error marking message as read:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to mark message as read',
      error: error.message
    });
  }
};

// Delete message (soft delete)
exports.deleteMessage = async (req, res) => {
  try {
    const { messageId } = req.params;
    const message = await Message.findOne({
      _id: messageId,
      $or: [
        { sender: req.user._id },
        { receiver: req.user._id }
      ]
    });

    if (!message) {
      return res.status(404).json({
        success: false,
        message: 'Message not found'
      });
    }

    // Soft delete: add user to deletedBy array
    if (!message.deletedBy.includes(req.user._id)) {
      message.deletedBy.push(req.user._id);
    }

    // If both users deleted, mark as fully deleted
    if (message.deletedBy.length >= 2) {
      message.isDeleted = true;
    }

    await message.save();

    res.json({
      success: true,
      message: 'Message deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting message:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete message',
      error: error.message
    });
  }
};

// Get unread counts
exports.getUnreadCounts = async (req, res) => {
  try {
    const messageCount = await Message.getUnreadCount(req.user._id);
    // Announcement count would need proper section check
    const announcementCount = 0; // Simplified for now

    res.json({
      success: true,
      unreadCounts: {
        messages: messageCount,
        announcements: announcementCount,
        total: messageCount + announcementCount
      }
    });
  } catch (error) {
    console.error('Error fetching unread counts:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch unread counts',
      error: error.message
    });
  }
};

// Search users for messaging
exports.searchUsers = async (req, res) => {
  try {
    const { query, role } = req.query;

    if (!query || query.length < 2) {
      return res.status(400).json({
        success: false,
        message: 'Search query must be at least 2 characters'
      });
    }

    const safe = String(query).slice(0, 80).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const filter = {
      _id: { $ne: req.user._id },
      isActive: true,
      $or: [
        { name: { $regex: safe, $options: 'i' } },
        { email: { $regex: safe, $options: 'i' } }
      ]
    };

    if (role) {
      filter.role = role;
    }

    const users = await User.find(filter)
      .select(req.user.role === 'student' ? 'name role' : 'name email role')
      .limit(20);

    res.json({
      success: true,
      users
    });
  } catch (error) {
    console.error('Error searching users:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to search users',
      error: error.message
    });
  }
};
