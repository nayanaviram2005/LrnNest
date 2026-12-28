const mongoose = require('mongoose');

// One record shape for everything that is "someone posts, others respond":
// goals, sessions, doubts, notes, noticeboard posts, quiz bank entries and so on.
// Who may see or change it is decided by `scope` (see utils/scope.js).
const itemSchema = new mongoose.Schema({
  kind: { type: String, required: true },
  scope: { type: String, required: true }, // user:<id> | group:<id> | section:<id> | college:<name> | all
  key: { type: String }, // set for "one per thing" records, unique within kind + scope
  author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  authorName: { type: String, default: '' },
  title: { type: String, default: '', maxlength: 200 },
  body: { type: String, default: '', maxlength: 5000 },
  data: { type: mongoose.Schema.Types.Mixed, default: {} },
  // One entry per person: their RSVP, answer, booking, rating and so on.
  people: [{
    _id: false,
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    name: String,
    value: mongoose.Schema.Types.Mixed
  }],
  status: { type: String, default: 'open' },
  at: { type: Date } // when it happens or is due
}, { timestamps: true, minimize: false });

itemSchema.index({ kind: 1, scope: 1, createdAt: -1 });
itemSchema.index({ kind: 1, scope: 1, key: 1 }, { unique: true, partialFilterExpression: { key: { $type: 'string' } } });
itemSchema.index({ author: 1, kind: 1 });

module.exports = mongoose.model('Item', itemSchema);
