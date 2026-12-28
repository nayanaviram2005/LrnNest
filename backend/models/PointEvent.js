const mongoose = require('mongoose');

// Ledger of every point awarded. Totals and leaderboards are always computed from it.
const pointEventSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  points: { type: Number, required: true },
  reason: {
    type: String,
    enum: ['topic_completed', 'practice_quiz', 'submission', 'live_quiz', 'class_attended', 'daily_streak', 'revision', 'focus', 'help', 'duel'],
    required: true
  },
  label: { type: String, default: '' },
  // One award per (user, dedupeKey): the unique index makes double counting impossible.
  dedupeKey: { type: String, required: true },
  createdAt: { type: Date, default: Date.now }
});

pointEventSchema.index({ user: 1, dedupeKey: 1 }, { unique: true });
pointEventSchema.index({ createdAt: -1 });

module.exports = mongoose.model('PointEvent', pointEventSchema);
