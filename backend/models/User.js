const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Name is required'],
    trim: true
  },
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    trim: true
  },
  password: {
    type: String,
    required: function() {
      return !this.googleId;
    },
    minlength: 6,
    select: false
  },
  role: {
    type: String,
    enum: ['student', 'teacher', 'admin'],
    default: 'student'
  },
  accountType: {
    type: String,
    enum: ['personal', 'academic'],
    default: 'personal',
    required: function() {
      return this.role === 'student';
    }
  },
  googleId: {
    type: String,
    sparse: true,
    unique: true
  },
  isActive: {
    type: Boolean,
    default: true
  },
  academicAccountCreatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: function() {
      return this.role === 'student' && this.accountType === 'academic';
    }
  },
  linkedAcademicAccount: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  college: {
    type: String,
    required: function() {
      return this.role === 'teacher' || (this.role === 'student' && this.accountType === 'academic');
    },
    trim: true
  },
  leaderboardAnonymous: {
    type: Boolean,
    default: false
  },
  // Small per-person choices: notification mutes, quiet hours, goals, blocks.
  prefs: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

// Hash password before saving
userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) {
    return next();
  }
  
  if (this.password) {
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
  }
  next();
});

// Method to compare password
userSchema.methods.comparePassword = async function(candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password);
};

// Method to generate user response (without sensitive data)
userSchema.methods.toAuthJSON = function() {
  return {
    id: this._id,
    name: this.name,
    email: this.email,
    role: this.role,
    accountType: this.accountType,
    isActive: this.isActive,
    college: this.college || '',
    leaderboardAnonymous: this.leaderboardAnonymous
  };
};

module.exports = mongoose.model('User', userSchema);
