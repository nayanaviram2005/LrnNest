const mongoose = require('mongoose');

// A question someone got wrong, re-asked on a spaced schedule until they know it.
const mistakeSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  topic: { type: String, default: '' },
  question: { type: String, required: true },
  options: [String],
  answer: { type: Number, required: true },
  wrong: { type: Number, default: 1 },
  box: { type: Number, default: 0 }, // right answers in a row
  dueAt: { type: Date, default: Date.now }
}, { timestamps: true });

mistakeSchema.index({ user: 1, question: 1 }, { unique: true });
mistakeSchema.index({ user: 1, dueAt: 1 });

module.exports = mongoose.model('Mistake', mistakeSchema);
