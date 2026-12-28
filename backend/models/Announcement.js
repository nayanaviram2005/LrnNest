const mongoose = require('mongoose');

const announcementSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true
  },
  content: {
    type: String,
    required: true
  },
  author: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  // Target audience
  targetType: {
    type: String,
    enum: ['section', 'individual', 'multiple'],
    required: true
  },
  sections: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Section'
  }],
  students: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  subject: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Subject',
    default: null
  },
  // Priority level
  priority: {
    type: String,
    enum: ['low', 'medium', 'high', 'urgent'],
    default: 'medium'
  },
  // File attachments
  attachments: [{
    filename: String,
    fileId: mongoose.Schema.Types.ObjectId,
    contentType: String,
    size: Number,
    uploadedAt: {
      type: Date,
      default: Date.now
    }
  }],
  // For scheduled announcements
  scheduledFor: {
    type: Date,
    default: null
  },
  isPublished: {
    type: Boolean,
    default: true
  },
  // Track who has read the announcement
  readBy: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    readAt: {
      type: Date,
      default: Date.now
    }
  }],
  // Expiry date (optional)
  expiresAt: {
    type: Date,
    default: null
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// Indexes for efficient querying
announcementSchema.index({ author: 1, createdAt: -1 });
announcementSchema.index({ sections: 1, isPublished: 1, createdAt: -1 });
announcementSchema.index({ students: 1, isPublished: 1, createdAt: -1 });
announcementSchema.index({ scheduledFor: 1, isPublished: 1 });

// Update timestamp on save
announcementSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

// Method to mark as read by a user
announcementSchema.methods.markAsRead = function(userId) {
  const alreadyRead = this.readBy.some(
    read => read.user.toString() === userId.toString()
  );
  
  if (!alreadyRead) {
    this.readBy.push({ user: userId, readAt: new Date() });
  }
  return this.save();
};

// Static method to get unread count for a user
announcementSchema.statics.getUnreadCount = async function(userId) {
  const count = await this.countDocuments({
    $or: [
      { sections: { $exists: true } }, // Needs additional logic to check user's sections
      { students: userId }
    ],
    isPublished: true,
    'readBy.user': { $ne: userId }
  });
  return count;
};

module.exports = mongoose.model('Announcement', announcementSchema);
