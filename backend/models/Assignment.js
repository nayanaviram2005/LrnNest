const mongoose = require('mongoose');

const questionSchema = new mongoose.Schema({
  type: {
    type: String,
    enum: ['multiple-choice', 'true-false', 'short-answer', 'essay', 'coding'],
    required: true
  },
  question: {
    type: String,
    required: true
  },
  options: [{
    type: String
  }],
  correctAnswer: {
    type: String // For MCQ, true-false, short-answer
  },
  points: {
    type: Number,
    default: 1
  },
  order: {
    type: Number,
    required: true
  }
}, { _id: true });

const assignmentSchema = new mongoose.Schema({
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
    enum: ['assignment', 'quiz'],
    required: true
  },
  teacher: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  subject: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Subject',
    required: true
  },
  section: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Section',
    required: true
  },
  // For linking to syllabus module
  module: {
    type: mongoose.Schema.Types.ObjectId,
    default: null
  },
  // For quiz-specific fields
  questions: [questionSchema],
  // For assignment-specific fields
  attachments: [{
    filename: String,
    fileId: mongoose.Schema.Types.ObjectId,
    contentType: String,
    size: Number
  }],
  totalMarks: {
    type: Number,
    required: true
  },
  dueDate: {
    type: Date,
    required: true
  },
  allowLateSubmission: {
    type: Boolean,
    default: false
  },
  isAdaptive: {
    type: Boolean,
    default: false
  },
  difficultyLevel: {
    type: String,
    enum: ['easy', 'medium', 'hard'],
    default: 'medium'
  },
  isPublished: {
    type: Boolean,
    default: false
  },
  publishedAt: {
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

// Index for efficient querying
assignmentSchema.index({ teacher: 1, subject: 1, section: 1 });
assignmentSchema.index({ section: 1, isPublished: 1 });
assignmentSchema.index({ dueDate: 1 });

// Update timestamp on save
assignmentSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  if (this.isPublished && !this.publishedAt) {
    this.publishedAt = Date.now();
  }
  next();
});

module.exports = mongoose.model('Assignment', assignmentSchema);
