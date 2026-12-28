const mongoose = require('mongoose');

const chapterProgressSchema = new mongoose.Schema({
  chapterId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true
  },
  chapterName: {
    type: String,
    required: true,
    trim: true
  },
  totalQuestions: {
    type: Number,
    default: 0
  },
  correctAnswers: {
    type: Number,
    default: 0
  },
  incorrectAnswers: {
    type: Number,
    default: 0
  },
  completionPercentage: {
    type: Number,
    default: 0,
    min: 0,
    max: 100
  },
  lastActivityDate: {
    type: Date,
    default: Date.now
  }
}, { _id: false });

const studentProgressSchema = new mongoose.Schema({
  student: {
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
  totalQuestions: {
    type: Number,
    default: 0
  },
  correctAnswers: {
    type: Number,
    default: 0
  },
  incorrectAnswers: {
    type: Number,
    default: 0
  },
  overallCompletionPercentage: {
    type: Number,
    default: 0,
    min: 0,
    max: 100
  },
  chapterProgress: [chapterProgressSchema],
  lastActivityDate: {
    type: Date,
    default: Date.now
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

// Compound index to ensure unique progress record per student per subject per section
studentProgressSchema.index({ student: 1, subject: 1, section: 1 }, { unique: true });

// Index for efficient querying
studentProgressSchema.index({ student: 1 });
studentProgressSchema.index({ subject: 1 });
studentProgressSchema.index({ section: 1 });

// Update timestamp on save
studentProgressSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  this.lastActivityDate = Date.now();
  next();
});

// Method to update chapter progress
studentProgressSchema.methods.updateChapterProgress = function(chapterId, chapterName, correct, incorrect) {
  const chapterIndex = this.chapterProgress.findIndex(cp => cp.chapterId.toString() === chapterId.toString());
  
  if (chapterIndex === -1) {
    // Add new chapter progress
    this.chapterProgress.push({
      chapterId,
      chapterName,
      totalQuestions: correct + incorrect,
      correctAnswers: correct,
      incorrectAnswers: incorrect,
      completionPercentage: 0,
      lastActivityDate: Date.now()
    });
  } else {
    // Update existing chapter progress
    this.chapterProgress[chapterIndex].totalQuestions += (correct + incorrect);
    this.chapterProgress[chapterIndex].correctAnswers += correct;
    this.chapterProgress[chapterIndex].incorrectAnswers += incorrect;
    this.chapterProgress[chapterIndex].lastActivityDate = Date.now();
  }
  
  // Update overall progress
  this.totalQuestions += (correct + incorrect);
  this.correctAnswers += correct;
  this.incorrectAnswers += incorrect;
};

module.exports = mongoose.model('StudentProgress', studentProgressSchema);
