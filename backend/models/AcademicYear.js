const mongoose = require('mongoose');

const academicYearSchema = new mongoose.Schema({
  year: {
    type: Number,
    required: true,
    min: 1,
    max: 6 // Support up to 6 years for different programs
  },
  branch: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Branch',
    required: true
  },
  numberOfSections: {
    type: Number,
    required: true,
    min: 1,
    default: 1
  },
  isActive: {
    type: Boolean,
    default: true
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

// Compound index to ensure unique year within a branch
academicYearSchema.index({ branch: 1, year: 1 }, { unique: true });

// Update timestamp on save
academicYearSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

module.exports = mongoose.model('AcademicYear', academicYearSchema);
