const mongoose = require('mongoose');

const liveClassSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    trim: true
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
  // Scheduling
  scheduledStartTime: {
    type: Date,
    required: true
  },
  scheduledEndTime: {
    type: Date,
    required: true
  },
  // Actual times
  actualStartTime: {
    type: Date,
    default: null
  },
  actualEndTime: {
    type: Date,
    default: null
  },
  // Status
  status: {
    type: String,
    enum: ['scheduled', 'live', 'ended', 'cancelled'],
    default: 'scheduled'
  },
  // Meeting details
  meetingId: {
    type: String,
    unique: true,
    required: true
  },
  meetingPassword: {
    type: String,
    default: null
  },
  // WebRTC room configuration
  roomConfig: {
    maxParticipants: {
      type: Number,
      default: 50
    },
    allowScreenShare: {
      type: Boolean,
      default: true
    },
    allowChat: {
      type: Boolean,
      default: true
    },
    recordSession: {
      type: Boolean,
      default: false
    }
  },
  // Attendance tracking
  attendees: [{
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    joinedAt: {
      type: Date,
      default: Date.now
    },
    leftAt: {
      type: Date,
      default: null
    },
    duration: {
      type: Number, // in minutes
      default: 0
    },
    isPresent: {
      type: Boolean,
      default: false
    }
  }],
  // Resources shared during class
  sharedResources: [{
    type: {
      type: String,
      enum: ['file', 'link', 'note']
    },
    title: String,
    content: String,
    fileId: mongoose.Schema.Types.ObjectId,
    sharedAt: {
      type: Date,
      default: Date.now
    }
  }],
  // Recording
  recordingUrl: {
    type: String,
    default: null
  },
  recordingFileId: {
    type: mongoose.Schema.Types.ObjectId,
    default: null
  },
  // Notes
  classNotes: {
    type: String,
    default: ''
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

// Indexes
liveClassSchema.index({ teacher: 1, scheduledStartTime: -1 });
liveClassSchema.index({ section: 1, scheduledStartTime: -1 });
liveClassSchema.index({ status: 1, scheduledStartTime: 1 });
// Note: meetingId already has unique: true in schema, no need for duplicate index

// Update timestamp on save
liveClassSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

// Method to start the class
liveClassSchema.methods.startClass = function() {
  this.status = 'live';
  this.actualStartTime = new Date();
  return this.save();
};

// Method to end the class
// Minutes are accumulated across rejoins; joinedAt marks the current visit.
const closeVisit = (attendee, now) => {
  if (!attendee.leftAt) {
    attendee.leftAt = now;
    attendee.duration += Math.round((now - attendee.joinedAt) / 60000);
  }
};

liveClassSchema.methods.endClass = function() {
  this.status = 'ended';
  this.actualEndTime = new Date();
  const classMinutes = (this.actualEndTime - this.actualStartTime) / 60000;
  this.attendees.forEach(attendee => {
    closeVisit(attendee, this.actualEndTime);
    attendee.isPresent = attendee.duration >= Math.floor(classMinutes * 0.5);
  });
  return this.save();
};

liveClassSchema.methods.addAttendee = function(studentId) {
  const existing = this.attendees.find(a => a.student.toString() === studentId.toString());
  if (!existing) {
    this.attendees.push({ student: studentId, joinedAt: new Date() });
  } else if (existing.leftAt) {
    existing.joinedAt = new Date();
    existing.leftAt = null;
  }
  return this.save();
};

liveClassSchema.methods.markStudentLeft = function(studentId) {
  const attendee = this.attendees.find(a => a.student.toString() === studentId.toString());
  if (attendee) closeVisit(attendee, new Date());
  return this.save();
};

liveClassSchema.statics.generateMeetingId = function() {
  return `meet-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
};

// Static method to get upcoming classes
liveClassSchema.statics.getUpcoming = async function(teacherId, limit = 10) {
  return await this.find({
    teacher: teacherId,
    scheduledStartTime: { $gte: new Date() },
    status: { $in: ['scheduled', 'live'] }
  })
    .sort({ scheduledStartTime: 1 })
    .limit(limit)
    .populate('subject', 'name')
    .populate('section', 'name');
};

module.exports = mongoose.model('LiveClass', liveClassSchema);
