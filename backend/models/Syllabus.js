const mongoose = require('mongoose');

const moduleSchema = new mongoose.Schema({
  moduleNumber: {
    type: Number,
    required: true
  },
  title: {
    type: String,
    required: true
  },
  content: {
    type: String,
    default: ''
  },
  topics: [{
    type: String
  }],
  assignedTeacher: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  }
}, { _id: true });

const syllabusSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true
  },
  uploadedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  accountType: {
    type: String,
    enum: ['personal', 'academic'],
    required: true
  },
  // For academic syllabi
  subject: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Subject',
    default: null
  },
  branch: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Branch',
    default: null
  },
  year: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Year',
    default: null
  },
  section: {
    type: String,
    default: null
  },
  // GridFS file reference
  fileId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true
  },
  filename: {
    type: String,
    required: true
  },
  contentType: {
    type: String,
    default: 'application/pdf'
  },
  fileSize: {
    type: Number,
    required: true
  },
  // Parsed modules
  modules: [moduleSchema],
  textbooks: [String],
  outcomes: [String],
  // Parsing status
  parseStatus: {
    type: String,
    enum: ['pending', 'parsing', 'completed', 'failed'],
    default: 'pending'
  },
  parseError: {
    type: String,
    default: null
  }
}, {
  timestamps: true
});

// Index for faster queries
syllabusSchema.index({ uploadedBy: 1, accountType: 1 });
syllabusSchema.index({ subject: 1 });
syllabusSchema.index({ branch: 1, year: 1, section: 1 });

module.exports = mongoose.model('Syllabus', syllabusSchema);
