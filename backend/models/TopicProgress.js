const mongoose = require('mongoose');

const topicProgressSchema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  syllabus: { type: mongoose.Schema.Types.ObjectId, ref: 'Syllabus', required: true },
  moduleId: { type: mongoose.Schema.Types.ObjectId, required: true },
  topic: { type: String, required: true },
  completedAt: { type: Date, default: Date.now }
});

topicProgressSchema.index({ student: 1, syllabus: 1, moduleId: 1, topic: 1 }, { unique: true });

module.exports = mongoose.model('TopicProgress', topicProgressSchema);
