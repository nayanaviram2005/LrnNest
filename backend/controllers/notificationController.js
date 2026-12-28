const Notification = require('../models/Notification');

// Get notifications for current user
exports.getNotifications = async (req, res) => {
  try {
    const { page = 1, limit = 20, type, unreadOnly } = req.query;

    const filter = {
      recipient: req.user._id,
      $or: [
        { expiresAt: { $gte: new Date() } },
        { expiresAt: null }
      ]
    };

    if (type) filter.type = type;
    if (unreadOnly === 'true') filter.isRead = false;

    const notifications = await Notification.find(filter)
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Notification.countDocuments(filter);
    const unreadCount = await Notification.getUnreadCount(req.user._id);

    res.json({
      success: true,
      notifications,
      unreadCount,
      pagination: {
        total,
        page: parseInt(page),
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching notifications:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch notifications',
      error: error.message
    });
  }
};

// Get unread count
exports.getUnreadCount = async (req, res) => {
  try {
    const count = await Notification.getUnreadCount(req.user._id);
    res.json({
      success: true,
      count
    });
  } catch (error) {
    console.error('Error fetching unread count:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch unread count',
      error: error.message
    });
  }
};

// Mark notification as read
exports.markAsRead = async (req, res) => {
  try {
    const { notificationId } = req.params;
    
    const notification = await Notification.findOne({
      _id: notificationId,
      recipient: req.user._id
    });

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: 'Notification not found'
      });
    }

    await notification.markAsRead();

    res.json({
      success: true,
      message: 'Notification marked as read'
    });
  } catch (error) {
    console.error('Error marking notification as read:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to mark notification as read',
      error: error.message
    });
  }
};

// Mark all as read
exports.markAllAsRead = async (req, res) => {
  try {
    await Notification.updateMany(
      {
        recipient: req.user._id,
        isRead: false
      },
      {
        isRead: true,
        readAt: new Date()
      }
    );

    res.json({
      success: true,
      message: 'All notifications marked as read'
    });
  } catch (error) {
    console.error('Error marking all notifications as read:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to mark all notifications as read',
      error: error.message
    });
  }
};

// Delete notification
exports.deleteNotification = async (req, res) => {
  try {
    const { notificationId } = req.params;
    
    const notification = await Notification.findOneAndDelete({
      _id: notificationId,
      recipient: req.user._id
    });

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: 'Notification not found'
      });
    }

    res.json({
      success: true,
      message: 'Notification deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting notification:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete notification',
      error: error.message
    });
  }
};

// Delete all read notifications
exports.deleteAllRead = async (req, res) => {
  try {
    await Notification.deleteMany({
      recipient: req.user._id,
      isRead: true
    });

    res.json({
      success: true,
      message: 'All read notifications deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting read notifications:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete read notifications',
      error: error.message
    });
  }
};

// ==================== HELPER FUNCTIONS ====================

// Create notification for new announcement
exports.createAnnouncementNotification = async (announcement) => {
  try {
    const { studentIdsInSections } = require('../utils/access');
    let recipients = [];
    
    if (announcement.targetType === 'section' || announcement.targetType === 'multiple') {
      // Get all students in the sections
      const students = await studentIdsInSections(announcement.sections);
      recipients.push(...students);
    }
    
    if (announcement.targetType === 'individual' || announcement.targetType === 'multiple') {
      recipients.push(...announcement.students);
    }

    // Remove duplicates
    recipients = [...new Set(recipients.map(r => r.toString()))];

    if (recipients.length > 0) {
      await Notification.createNotification({
        recipients,
        type: 'announcement',
        title: `New Announcement: ${announcement.title}`,
        message: announcement.content.substring(0, 100) + (announcement.content.length > 100 ? '...' : ''),
        priority: announcement.priority,
        relatedModel: 'Announcement',
        relatedId: announcement._id,
        link: `/announcements/${announcement._id}`,
        metadata: {
          authorName: announcement.author?.name,
          subjectName: announcement.subject?.name
        }
      });
    }
  } catch (error) {
    console.error('Error creating announcement notification:', error);
  }
};

// Create notification for new message
exports.createMessageNotification = async (message) => {
  try {
    await Notification.createNotification({
      recipients: message.receiver,
      type: 'message',
      title: `New message from ${message.sender?.name || 'a user'}`,
      message: message.subject || message.content.substring(0, 100),
      priority: 'normal',
      relatedModel: 'Message',
      relatedId: message._id,
      link: `/messages/${message.conversationId}`,
      metadata: {
        senderName: message.sender?.name,
        conversationId: message.conversationId
      }
    });
  } catch (error) {
    console.error('Error creating message notification:', error);
  }
};

// Create notification for new assignment
exports.createAssignmentNotification = async (assignment) => {
  try {
    const { studentIdsInSections } = require('../utils/access');
    const students = await studentIdsInSections(assignment.section._id || assignment.section);

    if (students.length > 0) {
      await Notification.createNotification({
        recipients: students,
        type: assignment.type === 'quiz' ? 'quiz_available' : 'assignment_created',
        title: `New ${assignment.type === 'quiz' ? 'Quiz' : 'Assignment'}: ${assignment.title}`,
        message: `Due: ${new Date(assignment.dueDate).toLocaleDateString()}`,
        priority: 'normal',
        relatedModel: 'Assignment',
        relatedId: assignment._id,
        link: '/assignments',
        actions: [{
          label: 'View',
          link: '/assignments',
          type: 'primary'
        }],
        metadata: {
          subjectName: assignment.subject?.name,
          dueDate: assignment.dueDate,
          totalMarks: assignment.totalMarks
        }
      });
    }
  } catch (error) {
    console.error('Error creating assignment notification:', error);
  }
};

// Create notification for assignment grading
exports.createGradingNotification = async (submission) => {
  try {
    await Notification.createNotification({
      recipients: submission.student,
      type: 'assignment_graded',
      title: `${submission.assignment?.type === 'quiz' ? 'Quiz' : 'Assignment'} Graded`,
      message: `You scored ${submission.score || 0}/${submission.assignment?.totalMarks || 0}`,
      priority: 'normal',
      relatedModel: 'Assignment',
      relatedId: submission.assignment?._id,
      link: '/assignments',
      metadata: {
        score: submission.score,
        totalMarks: submission.assignment?.totalMarks,
        assignmentTitle: submission.assignment?.title
      }
    });
  } catch (error) {
    console.error('Error creating grading notification:', error);
  }
};

// Create notification for resource sharing
exports.createResourceNotification = async (resource, studentIds) => {
  try {
    if (studentIds && studentIds.length > 0) {
      await Notification.createNotification({
        recipients: studentIds,
        type: 'resource_shared',
        title: 'New Resource Shared',
        message: resource.title || resource.name,
        priority: 'low',
        relatedModel: 'Resource',
        relatedId: resource._id,
        link: `/resources/${resource._id}`,
        actions: [{
          label: 'View Resource',
          link: `/resources/${resource._id}`,
          type: 'primary'
        }]
      });
    }
  } catch (error) {
    console.error('Error creating resource notification:', error);
  }
};

// Create notification for assignment deadline
exports.createDeadlineNotification = async (assignment, students) => {
  try {
    await Notification.createNotification({
      recipients: students,
      type: 'assignment_due',
      title: `Reminder: ${assignment.title} due soon`,
      message: `Due: ${new Date(assignment.dueDate).toLocaleString()}`,
      priority: 'high',
      relatedModel: 'Assignment',
      relatedId: assignment._id,
      link: '/assignments',
      expiresAt: assignment.dueDate,
      actions: [{
        label: 'Submit Now',
        link: '/assignments',
        type: 'danger'
      }]
    });
  } catch (error) {
    console.error('Error creating deadline notification:', error);
  }
};

module.exports = exports;
