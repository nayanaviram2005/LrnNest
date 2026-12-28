const mongoose = require('mongoose');
const Item = require('../models/Item');
const User = require('../models/User');
const points = require('../services/points');
const { scopeFor } = require('../utils/scope');

const fail = (res, status, message) => res.status(status).json({ success: false, message });
const handle = (fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (error) {
    if (error.code === 11000) return fail(res, 409, 'That already exists');
    console.error('Item error:', error);
    return fail(res, 500, 'Something went wrong');
  }
};

// Rules per kind. scopes: where it may live. post: who may create (default anyone in scope).
// hidden: responses only the author and hosts see. anonymous: names hidden from peers.
// once: one record per key, saving again replaces it.
const KINDS = {
  // study groups
  goal: { scopes: ['group'] },
  session: { scopes: ['group', 'section'] },
  jigsaw: { scopes: ['group'] },
  note: { scopes: ['group', 'college', 'section'] },
  viva: { scopes: ['group'] },
  doubt: { scopes: ['group', 'section', 'college'] },
  teachback: { scopes: ['group'] },
  project: { scopes: ['group'] },
  challenge: { scopes: ['group', 'college', 'all'] },
  // campus
  mentor: { scopes: ['college'] },
  buddy: { scopes: ['college'], once: true },
  notice: { scopes: ['college', 'all'] },
  shared: { scopes: ['college'] }, // notes shared by seniors
  syllabus: { scopes: ['college'] }, // shared syllabus library
  paper: { scopes: ['college'] }, // previous-year questions
  event: { scopes: ['college', 'all'], post: 'host' },
  // live classes
  bookmark: { scopes: ['user'] },
  recap: { scopes: ['group', 'section', 'user'] },
  exit: { scopes: ['group', 'section'], post: 'host', hidden: true },
  // teachers
  bank: { scopes: ['user', 'college'], post: 'staff' },
  taught: { scopes: ['section'], post: 'host', once: true },
  office: { scopes: ['section'], post: 'host' },
  // personal
  confidence: { scopes: ['user'], once: true },
  studylog: { scopes: ['user'] },
  cards: { scopes: ['user', 'group'] },
  formula: { scopes: ['user', 'college'] },
  exam: { scopes: ['user'], once: true },
  last: { scopes: ['user'], once: true },
  portfolio: { scopes: ['user'] },
  report: { scopes: ['all'], private: true }
};

const clip = (value, max) => String(value ?? '').slice(0, max);
const smallData = (data) => {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return {};
  return JSON.stringify(data).length <= 20000 ? data : null;
};

const view = (item, user, where, rule) => {
  const mine = String(item.author) === String(user._id);
  const anonymous = Boolean(item.data?.anonymous) && !mine && !(where.host && user.role !== 'student');
  const people = (item.people || []).map((p) => ({ user: p.user, name: p.name, value: p.value, isMe: String(p.user) === String(user._id) }));
  return {
    _id: item._id,
    kind: item.kind,
    scope: item.scope,
    key: item.key,
    title: item.title,
    body: item.body,
    data: item.data,
    status: item.status,
    at: item.at,
    createdAt: item.createdAt,
    author: anonymous ? null : item.author,
    authorName: anonymous ? 'A classmate' : item.authorName,
    mine,
    canManage: mine || where.host,
    people: rule.hidden && !mine && !where.host ? people.filter((p) => p.isMe) : people,
    count: people.length
  };
};

const load = async (req, res) => {
  const item = mongoose.isValidObjectId(req.params.id) && await Item.findById(req.params.id);
  const rule = item && KINDS[item.kind];
  const where = rule && await scopeFor(req.user, item.scope);
  if (!where || (rule.private && !where.host && String(item.author) !== String(req.user._id))) {
    fail(res, 404, 'Not found');
    return {};
  }
  return { item, rule, where };
};

exports.list = handle(async (req, res) => {
  const rule = KINDS[req.query.kind];
  const where = rule && await scopeFor(req.user, req.query.scope);
  if (!where || !rule.scopes.includes(where.type)) return res.json({ success: true, items: [], available: false });
  const filter = { kind: req.query.kind, scope: where.scope };
  if (rule.private && !where.host) filter.author = req.user._id;
  const items = await Item.find(filter).sort({ createdAt: -1 }).limit(200).lean();
  return res.json({ success: true, available: true, host: where.host, items: items.map((i) => view(i, req.user, where, rule)) });
});

exports.create = handle(async (req, res) => {
  const { kind, scope, key } = req.body;
  const rule = KINDS[kind];
  const where = rule && await scopeFor(req.user, scope);
  if (!where || !rule.scopes.includes(where.type)) return fail(res, 403, 'You cannot post there');
  if (rule.post === 'host' && !where.host) return fail(res, 403, 'Only the host can post this');
  if (rule.post === 'staff' && req.user.role === 'student') return fail(res, 403, 'Only teachers can post this');
  const data = smallData(req.body.data);
  if (data === null) return fail(res, 400, 'That is too large to save');

  const fields = {
    title: clip(req.body.title, 200),
    body: clip(req.body.body, 5000),
    data,
    at: req.body.at && !Number.isNaN(Date.parse(req.body.at)) ? new Date(req.body.at) : undefined,
    authorName: req.user.name
  };

  let item;
  if (rule.once) {
    if (!key) return fail(res, 400, 'Missing key');
    const filter = { kind, scope: where.scope, key: clip(key, 300) };
    const existing = await Item.findOne(filter);
    if (existing && String(existing.author) !== String(req.user._id) && !where.host) return fail(res, 403, 'Already set by someone else');
    item = await Item.findOneAndUpdate(filter, { $set: fields, $setOnInsert: { author: req.user._id } }, { upsert: true, new: true });
  } else {
    if (await Item.countDocuments({ author: req.user._id, createdAt: { $gte: new Date(Date.now() - 60000) } }) >= 30) {
      return fail(res, 429, 'Slow down a little');
    }
    item = await Item.create({ kind, scope: where.scope, author: req.user._id, ...fields });
  }
  return res.status(201).json({ success: true, item: view(item, req.user, where, rule) });
});

exports.update = handle(async (req, res) => {
  const { item, rule, where } = await load(req, res);
  if (!item) return null;
  const mine = String(item.author) === String(req.user._id);
  // A doubt or project task can also be moved on by whoever took it.
  const taker = item.people.some((p) => String(p.user) === String(req.user._id) && p.value === 'taking');
  if (!mine && !where.host && !(taker && Object.keys(req.body).every((k) => k === 'status'))) return fail(res, 403, 'Not yours to change');
  if (req.body.title !== undefined) item.title = clip(req.body.title, 200);
  if (req.body.body !== undefined) item.body = clip(req.body.body, 5000);
  if (req.body.status !== undefined) item.status = clip(req.body.status, 30);
  if (req.body.data !== undefined) {
    const data = smallData(req.body.data);
    if (data === null) return fail(res, 400, 'That is too large to save');
    item.data = { ...item.data, ...data };
  }
  await item.save();
  return res.json({ success: true, item: view(item, req.user, where, rule) });
});

// Set or clear my own entry on an item (RSVP, claim, vote, answer, booking).
exports.respond = handle(async (req, res) => {
  const { item, rule, where } = await load(req, res);
  if (!item) return null;
  const value = req.body.value;
  if (value != null && JSON.stringify(value).length > 2000) return fail(res, 400, 'Too long');
  const uid = String(req.user._id);
  const had = item.people.find((p) => String(p.user) === uid);

  if (item.kind === 'office' && value && !had && item.people.length >= 1) return fail(res, 409, 'That slot is taken');
  item.people = item.people.filter((p) => String(p.user) !== uid);
  if (value !== null && value !== undefined && value !== false) item.people.push({ user: req.user._id, name: req.user.name, value });

  // Helping earns points once per item: a solved doubt, or teaching a group.
  let earned = 0;
  if (item.kind === 'doubt' && item.status === 'solved' && value === 'thanks' && String(item.author) === uid) {
    const helper = item.people.find((p) => p.value === 'taking');
    if (helper && String(helper.user) !== uid) await points.award(helper.user, 'help', 15, `doubt:${item._id}`, item.title);
    earned = await points.award(req.user._id, 'help', 5, `doubt-asked:${item._id}`, item.title);
  }
  if (item.kind === 'teachback' && value === 'clear' && String(item.author) !== uid) {
    await points.award(item.author, 'help', 5, `teach:${item._id}:${uid}`, item.title);
  }
  await item.save();
  return res.json({ success: true, earned, item: view(item, req.user, where, rule) });
});

exports.remove = handle(async (req, res) => {
  const { item, where } = await load(req, res);
  if (!item) return null;
  if (String(item.author) !== String(req.user._id) && !where.host) return fail(res, 403, 'Not yours to remove');
  await item.deleteOne();
  return res.json({ success: true });
});

exports.KINDS = KINDS;
exports.userName = async (id) => (await User.findById(id).select('name'))?.name;
