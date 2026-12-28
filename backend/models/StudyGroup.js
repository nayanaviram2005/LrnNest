const mongoose = require('mongoose');

const studyGroupSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  description: { type: String, trim: true, maxlength: 500, default: '' },
  topic: { type: String, trim: true, maxlength: 80, default: '' },
  college: { type: String, trim: true, default: '' },
  visibility: { type: String, enum: ['public', 'private'], default: 'public' },
  inviteCode: { type: String, required: true, unique: true },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  members: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  moderators: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  muted: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  banned: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  maxMembers: { type: Number, default: 30, min: 2, max: 100 }
}, { timestamps: true });

studyGroupSchema.index({ members: 1 });
studyGroupSchema.index({ visibility: 1, college: 1 });

module.exports = mongoose.model('StudyGroup', studyGroupSchema);
