const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
  // Conversation/Thread identification
  conversationId: {
    type: String,
    required: true,
    index: true
  },
  // Sender and receiver
  sender: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  receiver: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  // Message content
  subject: {
    type: String,
    trim: true,
    default: null // Only for first message in thread
  },
  content: {
    type: String,
    required: true
  },
  // Threading
  parentMessage: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Message',
    default: null
  },
  threadRoot: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Message',
    default: null // Points to the first message in the thread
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
  // Message status
  isRead: {
    type: Boolean,
    default: false
  },
  readAt: {
    type: Date,
    default: null
  },
  isDeleted: {
    type: Boolean,
    default: false
  },
  deletedBy: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  // For important messages
  isPinned: {
    type: Boolean,
    default: false
  },
  // Related to academic context
  relatedAssignment: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Assignment',
    default: null
  },
  relatedSubject: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Subject',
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
messageSchema.index({ conversationId: 1, createdAt: -1 });
messageSchema.index({ sender: 1, receiver: 1, createdAt: -1 });
messageSchema.index({ receiver: 1, isRead: 1, createdAt: -1 });
messageSchema.index({ threadRoot: 1, createdAt: 1 });

// Update timestamp on save
messageSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  
  // Set threadRoot to self if this is the first message
  if (!this.parentMessage && !this.threadRoot) {
    this.threadRoot = this._id;
  }
  
  next();
});

// Static method to generate conversation ID between two users
messageSchema.statics.generateConversationId = function(userId1, userId2) {
  const ids = [userId1.toString(), userId2.toString()].sort();
  return `${ids[0]}_${ids[1]}`;
};

// Method to mark message as read
messageSchema.methods.markAsRead = function() {
  if (!this.isRead) {
    this.isRead = true;
    this.readAt = new Date();
    return this.save();
  }
  return Promise.resolve(this);
};

// Static method to get unread count for a user
messageSchema.statics.getUnreadCount = async function(userId) {
  return await this.countDocuments({
    receiver: userId,
    isRead: false,
    isDeleted: false,
    deletedBy: { $ne: userId }
  });
};

// Static method to get all conversations for a user
messageSchema.statics.getConversations = async function(userId) {
  const conversations = await this.aggregate([
    {
      $match: {
        $or: [{ sender: new mongoose.Types.ObjectId(userId) }, { receiver: new mongoose.Types.ObjectId(userId) }],
        isDeleted: false,
        deletedBy: { $ne: new mongoose.Types.ObjectId(userId) }
      }
    },
    {
      $sort: { createdAt: -1 }
    },
    {
      $group: {
        _id: '$conversationId',
        lastMessage: { $first: '$$ROOT' },
        unreadCount: {
          $sum: {
            $cond: [
              { $and: [
                { $eq: ['$receiver', new mongoose.Types.ObjectId(userId)] },
                { $eq: ['$isRead', false] }
              ]},
              1,
              0
            ]
          }
        }
      }
    },
    {
      $sort: { 'lastMessage.createdAt': -1 }
    }
  ]);
  
  return conversations;
};

module.exports = mongoose.model('Message', messageSchema);
