const crypto = require('crypto');
const mongoose = require('mongoose');
const StudyGroup = require('../models/StudyGroup');

const newCode = () => crypto.randomBytes(4).toString('hex').toUpperCase();
const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const handle = (fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (error) {
    console.error('Group error:', error);
    res.status(500).json({ success: false, message: 'Something went wrong' });
  }
};

const fail = (res, status, message) => res.status(status).json({ success: false, message });

const isMember = (group, userId) => group.members.some((m) => String(m._id || m) === String(userId));

const summary = (group, userId) => ({
  _id: group._id,
  name: group.name,
  description: group.description,
  topic: group.topic,
  college: group.college,
  visibility: group.visibility,
  memberCount: group.members.length,
  maxMembers: group.maxMembers,
  isMember: isMember(group, userId),
  isOwner: String(group.owner._id || group.owner) === String(userId)
});

const load = async (id) => (mongoose.isValidObjectId(id) ? StudyGroup.findById(id) : null);

const addMember = async (req, res, group) => {
  if (isMember(group, req.user._id)) return res.json({ success: true, group: summary(group, req.user._id) });
  if ((group.banned || []).some((m) => m.equals(req.user._id))) return fail(res, 403, 'You were removed from this group');
  if (group.members.length >= group.maxMembers) return fail(res, 400, 'This group is full');
  group.members.push(req.user._id);
  await group.save();
  return res.json({ success: true, group: summary(group, req.user._id) });
};

exports.mine = handle(async (req, res) => {
  const groups = await StudyGroup.find({ members: req.user._id }).sort({ updatedAt: -1 });
  res.json({ success: true, groups: groups.map((g) => summary(g, req.user._id)) });
});

exports.discover = handle(async (req, res) => {
  const { q = '', mineCollege } = req.query;
  const filter = { visibility: 'public', members: { $ne: req.user._id } };
  if (q) {
    const rx = new RegExp(escapeRegex(q).slice(0, 80), 'i');
    filter.$or = [{ name: rx }, { topic: rx }, { description: rx }];
  }
  if (mineCollege === 'true' && req.user.college) {
    filter.college = new RegExp(`^${escapeRegex(req.user.college)}$`, 'i');
  }
  const groups = await StudyGroup.find(filter).sort({ updatedAt: -1 }).limit(60);
  res.json({ success: true, groups: groups.map((g) => summary(g, req.user._id)) });
});

exports.create = handle(async (req, res) => {
  const name = String(req.body.name || '').trim();
  if (name.length < 3) return fail(res, 400, 'Give the group a name of at least 3 characters');
  const group = await StudyGroup.create({
    name: name.slice(0, 80),
    description: String(req.body.description || '').slice(0, 500),
    topic: String(req.body.topic || '').slice(0, 80),
    visibility: req.body.visibility === 'private' ? 'private' : 'public',
    college: req.user.college || '',
    inviteCode: newCode(),
    owner: req.user._id,
    members: [req.user._id]
  });
  return res.status(201).json({ success: true, group: summary(group, req.user._id) });
});

exports.joinByCode = handle(async (req, res) => {
  const group = await StudyGroup.findOne({ inviteCode: String(req.body.code || '').trim().toUpperCase() });
  if (!group) return fail(res, 404, 'No group has that invite code');
  return addMember(req, res, group);
});

exports.join = handle(async (req, res) => {
  const group = await load(req.params.id);
  if (!group || group.visibility !== 'public') return fail(res, 404, 'Group not found. Private groups need an invite code.');
  return addMember(req, res, group);
});

exports.details = handle(async (req, res) => {
  const group = await load(req.params.id);
  if (!group || !isMember(group, req.user._id)) return fail(res, 404, 'Group not found, or you are not a member');
  await group.populate('members', 'name');
  return res.json({
    success: true,
    group: {
      ...summary(group, req.user._id),
      inviteCode: group.inviteCode,
      members: group.members.map((m) => ({ _id: m._id, name: m.name, isOwner: String(m._id) === String(group.owner) }))
    }
  });
});

exports.leave = handle(async (req, res) => {
  const group = await load(req.params.id);
  if (!group || !isMember(group, req.user._id)) return fail(res, 404, 'Group not found');
  group.members = group.members.filter((m) => String(m) !== String(req.user._id));
  if (group.members.length === 0) {
    await group.deleteOne();
  } else {
    if (String(group.owner) === String(req.user._id)) group.owner = group.members[0];
    await group.save();
  }
  return res.json({ success: true });
});
