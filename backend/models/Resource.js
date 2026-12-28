const mongoose = require('mongoose');

const resourceSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    trim: true
  },
  type: {
    type: String,
    enum: ['notes', 'video', 'assessment', 'presentation', 'document', 'link', 'other'],
    required: true
  },
  uploadedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  subject: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Subject',
    default: null
  },
  section: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Section',
    default: null
  },
  module: {
    type: mongoose.Schema.Types.ObjectId,
    default: null
  },
  // For uploaded files
  fileId: {
    type: mongoose.Schema.Types.ObjectId,
    default: null
  },
  filename: {
    type: String
  },
  contentType: {
    type: String
  },
  fileSize: {
    type: Number
  },
  // For links/external resources
  url: {
    type: String,
    trim: true
  },
  tags: [{
    type: String,
    trim: true
  }],
  isPublic: {
    type: Boolean,
    default: false
  },
  assignedStudents: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  views: {
    type: Number,
    default: 0
  },
  downloads: {
    type: Number,
    default: 0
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
resourceSchema.index({ uploadedBy: 1, subject: 1 });
resourceSchema.index({ subject: 1, section: 1 });
resourceSchema.index({ tags: 1 });
resourceSchema.index({ type: 1 });

// Update timestamp on save
resourceSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

module.exports = mongoose.model('Resource', resourceSchema);
