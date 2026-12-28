const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
  // Recipient
  recipient: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  // Notification details
  type: {
    type: String,
    enum: [
      'announcement',
      'message',
      'assignment_created',
      'assignment_due',
      'assignment_graded',
      'quiz_available',
      'quiz_graded',
      'resource_shared',
      'live_class_scheduled',
      'live_class_starting',
      'general'
    ],
    required: true
  },
  title: {
    type: String,
    required: true
  },
  message: {
    type: String,
    required: true
  },
  // Links and references
  link: {
    type: String,
    default: null
  },
  relatedModel: {
    type: String,
    enum: ['Assignment', 'Message', 'Announcement', 'Resource', 'LiveClass', null],
    default: null
  },
  relatedId: {
    type: mongoose.Schema.Types.ObjectId,
    default: null
  },
  // Metadata
  metadata: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  // Status
  isRead: {
    type: Boolean,
    default: false,
    index: true
  },
  readAt: {
    type: Date,
    default: null
  },
  // Priority
  priority: {
    type: String,
    enum: ['low', 'normal', 'high', 'urgent'],
    default: 'normal'
  },
  // Actions (optional buttons)
  actions: [{
    label: String,
    link: String,
    type: {
      type: String,
      enum: ['primary', 'secondary', 'danger']
    }
  }],
  // Expiry
  expiresAt: {
    type: Date,
    default: null
  },
  createdAt: {
    type: Date,
    default: Date.now,
    index: true
  }
});

// Indexes for efficient querying
notificationSchema.index({ recipient: 1, isRead: 1, createdAt: -1 });
notificationSchema.index({ recipient: 1, type: 1, createdAt: -1 });
notificationSchema.index({ expiresAt: 1 });

// Method to mark notification as read
notificationSchema.methods.markAsRead = function() {
  if (!this.isRead) {
    this.isRead = true;
    this.readAt = new Date();
    return this.save();
  }
  return Promise.resolve(this);
};

// Static method to get unread count for a user
notificationSchema.statics.getUnreadCount = async function(userId) {
  return await this.countDocuments({
    recipient: userId,
    isRead: false,
    $or: [
      { expiresAt: { $gte: new Date() } },
      { expiresAt: null }
    ]
  });
};

// Static method to create notification for user(s)
notificationSchema.statics.createNotification = async function(data) {
  const { recipients: asked, ...notificationData } = data;
  // People who muted this kind of notification are left out.
  const muted = new Set((await mongoose.model('User')
    .find({ _id: { $in: [].concat(asked) }, 'prefs.muted': notificationData.type }).select('_id'))
    .map((u) => String(u._id)));
  const kept = [].concat(asked).filter((id) => !muted.has(String(id)));
  if (!kept.length) return [];
  const recipients = Array.isArray(asked) ? kept : kept[0];
  
  if (Array.isArray(recipients)) {
    // Create for multiple recipients
    const notifications = recipients.map(recipientId => ({
      ...notificationData,
      recipient: recipientId
    }));
    return await this.insertMany(notifications);
  } else {
    // Create for single recipient
    return await this.create({
      ...notificationData,
      recipient: recipients
    });
  }
};

// Static method to delete expired notifications
notificationSchema.statics.deleteExpired = async function() {
  return await this.deleteMany({
    expiresAt: { $lt: new Date() }
  });
};

module.exports = mongoose.model('Notification', notificationSchema);
