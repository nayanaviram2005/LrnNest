const mongoose = require('mongoose');

const answerSchema = new mongoose.Schema({
  questionId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true
  },
  answer: {
    type: String
  },
  isCorrect: {
    type: Boolean,
    default: null
  },
  pointsAwarded: {
    type: Number,
    default: 0
  }
}, { _id: true });

const submissionSchema = new mongoose.Schema({
  assignment: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Assignment',
    required: true
  },
  student: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  section: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Section',
    required: true
  },
  // For quiz submissions
  answers: [answerSchema],
  // For assignment submissions
  attachments: [{
    filename: String,
    fileId: mongoose.Schema.Types.ObjectId,
    contentType: String,
    size: Number
  }],
  textSubmission: {
    type: String
  },
  status: {
    type: String,
    enum: ['draft', 'submitted', 'graded', 'returned'],
    default: 'draft'
  },
  submittedAt: {
    type: Date,
    default: null
  },
  gradedAt: {
    type: Date,
    default: null
  },
  score: {
    type: Number,
    default: 0
  },
  totalMarks: {
    type: Number,
    required: true
  },
  feedback: {
    type: String
  },
  isLate: {
    type: Boolean,
    default: false
  },
  attempt: {
    type: Number,
    default: 1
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

// Compound index to ensure one submission per student per assignment per attempt
submissionSchema.index({ assignment: 1, student: 1, attempt: 1 }, { unique: true });
submissionSchema.index({ student: 1, status: 1 });
submissionSchema.index({ assignment: 1, status: 1 });

// Update timestamp on save
submissionSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  if (this.status === 'submitted' && !this.submittedAt) {
    this.submittedAt = Date.now();
  }
  if (this.status === 'graded' && !this.gradedAt) {
    this.gradedAt = Date.now();
  }
  next();
});

module.exports = mongoose.model('Submission', submissionSchema);
