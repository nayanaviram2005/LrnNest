const mongoose = require('mongoose');

const studentNoteSchema = new mongoose.Schema({
  student: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  subject: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Subject',
    required: true,
    index: true
  },
  title: {
    type: String,
    required: true,
    trim: true
  },
  content: {
    type: String,
    required: true
  },
  source: {
    type: {
      type: String,
      enum: ['youtube_transcript', 'manual', 'uploaded'],
      default: 'manual'
    },
    videoId: String,
    videoTitle: String,
    videoUrl: String
  },
  module: {
    type: String,
    trim: true
  },
  topic: {
    type: String,
    trim: true
  },
  tags: [{
    type: String,
    trim: true
  }],
  isOfflineAvailable: {
    type: Boolean,
    default: false
  },
  lastSyncedAt: {
    type: Date
  }
}, {
  timestamps: true
});

// Index for faster queries
studentNoteSchema.index({ student: 1, subject: 1, createdAt: -1 });
studentNoteSchema.index({ student: 1, 'source.videoId': 1 });

const StudentNote = mongoose.model('StudentNote', studentNoteSchema);

module.exports = StudentNote;
