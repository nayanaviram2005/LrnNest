// Preferences, joining a college, group roles, and a person's own data.
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const Item = require('../models/Item');
const Mistake = require('../models/Mistake');
const PointEvent = require('../models/PointEvent');
const StudyGroup = require('../models/StudyGroup');
const TopicProgress = require('../models/TopicProgress');
const User = require('../models/User');
const { scopeFor } = require('../utils/scope');

const fail = (res, status, message) => res.status(status).json({ success: false, message });
const handle = (fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (error) {
    console.error('Account error:', error);
    res.status(500).json({ success: false, message: 'Something went wrong' });
  }
};

const clean = (prefs = {}) => {
  const out = {};
  if (Array.isArray(prefs.muted)) out.muted = prefs.muted.map(String).slice(0, 20);
  if (Array.isArray(prefs.blocked)) out.blocked = prefs.blocked.map(String).slice(0, 200);
  ['quietFrom', 'quietTo'].forEach((k) => {
    if (typeof prefs[k] === 'string' && /^(\d\d:\d\d)?$/.test(prefs[k])) out[k] = prefs[k];
  });
  if (prefs.dailyGoal !== undefined) out.dailyGoal = Math.min(500, Math.max(0, Number(prefs.dailyGoal) || 0));
  ['interCollege', 'digest', 'setupDone'].forEach((k) => {
    if (typeof prefs[k] === 'boolean') out[k] = prefs[k];
  });
  ['branch', 'semester'].forEach((k) => {
    if (typeof prefs[k] === 'string') out[k] = prefs[k].trim().slice(0, 80);
  });
  return out;
};

exports.getPrefs = handle(async (req, res) => res.json({ success: true, prefs: req.user.prefs || {} }));

exports.savePrefs = handle(async (req, res) => {
  const prefs = { ...(req.user.prefs || {}), ...clean(req.body) };
  await User.updateOne({ _id: req.user._id }, { prefs });
  res.json({ success: true, prefs });
});

// An invite link lets students join a college without an admin typing accounts.
exports.invite = handle(async (req, res) => {
  if (req.user.role === 'student') return fail(res, 403, 'Only teachers and admins can invite');
  const college = req.user.role === 'admin' ? String(req.body.college || '').trim() : req.user.college;
  if (!college) return fail(res, 400, 'Choose a college');
  const code = jwt.sign({ invite: college }, process.env.JWT_SECRET, { expiresIn: '30d' });
  return res.json({ success: true, code, college });
});

exports.joinCollege = handle(async (req, res) => {
  let college;
  try {
    college = jwt.verify(String(req.body.code || '').trim(), process.env.JWT_SECRET).invite;
  } catch {
    college = null;
  }
  if (!college) return fail(res, 400, 'That invite link is invalid or has expired');
  if (req.user.role !== 'student' || req.user.accountType !== 'personal') return fail(res, 400, 'Your college is already managed by your admin');
  await User.updateOne({ _id: req.user._id }, { college });
  return res.json({ success: true, college, user: { ...req.user.toAuthJSON(), college } });
});

// What to do on a first visit: groups at your college that you could join.
exports.setup = handle(async (req, res) => {
  const groups = await StudyGroup.find({ visibility: 'public', members: { $ne: req.user._id }, banned: { $ne: req.user._id }, ...(req.user.college && { college: req.user.college }) })
    .sort({ updatedAt: -1 }).limit(5);
  res.json({ success: true, groups: groups.map((g) => ({ _id: g._id, name: g.name, topic: g.topic, members: g.members.length })) });
});

// Moderators, muting and removing, plus blocking a rejoin.
exports.groupRole = handle(async (req, res) => {
  const where = await scopeFor(req.user, `group:${req.params.id}`);
  if (!where?.host) return fail(res, 403, 'Only the owner or a moderator can do that');
  const { group } = where;
  const { userId, action } = req.body;
  const isOwner = group.owner.equals(req.user._id);
  if (!mongoose.isValidObjectId(userId) || group.owner.equals(userId)) return fail(res, 400, 'Choose another member');
  const without = (list) => list.filter((m) => !m.equals(userId));
  if (action === 'moderator' || action === 'member') {
    if (!isOwner) return fail(res, 403, 'Only the owner can change roles');
    group.moderators = without(group.moderators);
    if (action === 'moderator') group.moderators.push(userId);
  } else if (action === 'mute' || action === 'unmute') {
    group.muted = without(group.muted);
    if (action === 'mute') group.muted.push(userId);
  } else if (action === 'remove') {
    group.members = without(group.members);
    group.moderators = without(group.moderators);
    group.banned.push(userId);
  } else {
    return fail(res, 400, 'Unknown action');
  }
  await group.save();
  return res.json({ success: true });
});

exports.groupRoles = handle(async (req, res) => {
  const where = await scopeFor(req.user, `group:${req.params.id}`);
  if (!where) return fail(res, 404, 'Group not found');
  await where.group.populate('members', 'name');
  const has = (list, id) => list.some((m) => m.equals(id));
  return res.json({
    success: true,
    canManage: where.host,
    isOwner: where.group.owner.equals(req.user._id),
    members: where.group.members.map((m) => ({
      _id: m._id,
      name: m.name,
      role: where.group.owner.equals(m._id) ? 'owner' : has(where.group.moderators, m._id) ? 'moderator' : 'member',
      muted: has(where.group.muted, m._id),
      isMe: m._id.equals(req.user._id)
    }))
  });
});

const myData = async (userId) => {
  const [user, pointsEarned, topics, mistakes, items, groups] = await Promise.all([
    User.findById(userId).select('-password -googleId').lean(),
    PointEvent.find({ user: userId }).lean(),
    TopicProgress.find({ student: userId }).lean(),
    Mistake.find({ user: userId }).lean(),
    Item.find({ author: userId, kind: { $ne: 'duel' } }).select('-people').lean(),
    StudyGroup.find({ members: userId }).select('name').lean()
  ]);
  return { exportedAt: new Date(), account: user, points: pointsEarned, topics, mistakes, posts: items, groups };
};

exports.exportData = handle(async (req, res) => res.json({ success: true, data: await myData(req.user._id) }));

// Removes what the person made and closes the account. College records stay with the college.
exports.deleteAccount = handle(async (req, res) => {
  if (req.body.confirm !== req.user.email) return fail(res, 400, 'Type your email address to confirm');
  if (req.user.role !== 'student') return fail(res, 400, 'Ask an admin to remove staff accounts');
  const id = req.user._id;
  await Promise.all([
    PointEvent.deleteMany({ user: id }),
    TopicProgress.deleteMany({ student: id }),
    Mistake.deleteMany({ user: id }),
    Item.deleteMany({ author: id }),
    Item.updateMany({ 'people.user': id }, { $pull: { people: { user: id } } }),
    StudyGroup.updateMany({ members: id }, { $pull: { members: id, moderators: id } })
  ]);
  await User.updateOne({ _id: id }, { name: 'Deleted account', email: `deleted-${id}@invalid`, isActive: false, college: req.user.college || 'none', $unset: { googleId: 1, password: 1 } });
  return res.json({ success: true });
});
