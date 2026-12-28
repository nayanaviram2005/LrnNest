const mongoose = require('mongoose');

const contentActivitySchema = new mongoose.Schema({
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
  syllabus: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Syllabus'
  },
  moduleNumber: {
    type: Number,
    required: true
  },
  moduleName: {
    type: String,
    required: true
  },
  topic: {
    type: String,
    required: true
  },
  activityType: {
    type: String,
    enum: ['video_watched', 'notes_accessed', 'quiz_attempted', 'ai_notes_generated'],
    required: true
  },
  videoId: String, // For YouTube videos
  duration: Number, // Time spent in seconds
  completed: {
    type: Boolean,
    default: false
  },
  // For quiz activities
  quizData: {
    quizId: String,
    score: Number,
    totalQuestions: Number,
    correctAnswers: Number,
    incorrectAnswers: Number,
    questionType: {
      type: String,
      enum: ['mcq', 'subjective', 'mixed']
    }
  }
}, {
  timestamps: true
});

// Compound index for efficient queries
contentActivitySchema.index({ student: 1, subject: 1, moduleNumber: 1 });
contentActivitySchema.index({ student: 1, subject: 1, activityType: 1 });

const ContentActivity = mongoose.model('ContentActivity', contentActivitySchema);

module.exports = ContentActivity;
