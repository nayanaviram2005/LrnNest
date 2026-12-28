// Healthy competition: yourself first, then people at your level, then teams.
const mongoose = require('mongoose');
const Item = require('../models/Item');
const PointEvent = require('../models/PointEvent');
const StudentAssignment = require('../models/StudentAssignment');
const StudyGroup = require('../models/StudyGroup');
const TopicProgress = require('../models/TopicProgress');
const User = require('../models/User');
const points = require('../services/points');
const { leagueOf, DAY } = require('../services/study');
const { scopeFor, collegeKey } = require('../utils/scope');
const { generateJSON } = require('../services/gemini');
const { sanitizeQuestions } = require('../services/quizEngine');
const { sectionOfStudent, studentIdsInSections } = require('../utils/access');
const rooms = require('../realtime/rooms');

const fail = (res, status, message) => res.status(status).json({ success: false, message });
const handle = (fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (error) {
    console.error('Competition error:', error);
    res.status(500).json({ success: false, message: 'Something went wrong' });
  }
};
const totals = (match) => PointEvent.aggregate([
  { $match: match },
  { $group: { _id: '$user', points: { $sum: '$points' } } },
  { $sort: { points: -1, _id: 1 } }
]);
const namesOf = async (ids) => {
  const users = await User.find({ _id: { $in: ids } }).select('name leaderboardAnonymous');
  return new Map(users.map((u) => [String(u._id), u.leaderboardAnonymous ? 'Anonymous learner' : u.name]));
};

const LEAGUES = ['Gold', 'Silver', 'Bronze', 'Rising'];

// This week against last week, plus a league of people at a similar pace.
exports.me = handle(async (req, res) => {
  const weekStart = points.startOfWeek();
  const lastStart = new Date(weekStart - 7 * DAY);
  const [events, ranked] = await Promise.all([
    PointEvent.find({ user: req.user._id, createdAt: { $gte: lastStart } }).lean(),
    totals({ createdAt: { $gte: weekStart } })
  ]);
  const days = Array.from({ length: 7 }, () => ({ last: 0, now: 0 }));
  events.forEach((e) => {
    const slot = Math.floor((e.createdAt - lastStart) / DAY);
    if (slot >= 0 && slot < 14) days[slot % 7][slot < 7 ? 'last' : 'now'] += e.points;
  });

  const students = new Set((await User.find({ role: 'student', _id: { $in: ranked.map((r) => r._id) } }).select('_id')).map((u) => String(u._id)));
  const { league, rows } = leagueOf(ranked.filter((r) => students.has(String(r._id))), req.user._id);
  const names = await namesOf(rows.map((r) => r._id));
  res.json({
    success: true,
    days,
    lastWeek: days.reduce((n, d) => n + d.last, 0),
    thisWeek: days.reduce((n, d) => n + d.now, 0),
    league: {
      name: LEAGUES[Math.min(league, LEAGUES.length - 1)],
      rows: rows.map((r) => ({
        name: String(r._id) === String(req.user._id) ? `${req.user.name} (you)` : names.get(String(r._id)),
        points: r.points,
        isMe: String(r._id) === String(req.user._id)
      }))
    }
  });
});

// Who is helping others most this month.
exports.helpers = handle(async (req, res) => {
  const ranked = (await totals({ reason: 'help', createdAt: { $gte: new Date(Date.now() - 30 * DAY) } })).slice(0, 20);
  const names = await namesOf(ranked.map((r) => r._id));
  res.json({ success: true, rows: ranked.map((r) => ({ name: names.get(String(r._id)), points: r.points, isMe: String(r._id) === String(req.user._id) })) });
});

// Study groups ranked by effort per member, so small groups can win.
exports.groupLeagues = handle(async (req, res) => {
  const [groups, ranked] = await Promise.all([
    StudyGroup.find().select('name members visibility').lean(),
    totals({ createdAt: { $gte: points.startOfWeek() } })
  ]);
  const by = new Map(ranked.map((r) => [String(r._id), r.points]));
  const rows = groups
    .filter((g) => g.members.length >= 2)
    .map((g) => {
      const mine = g.members.some((m) => String(m) === String(req.user._id));
      const average = Math.round(g.members.reduce((n, m) => n + (by.get(String(m)) || 0), 0) / g.members.length);
      return { name: g.visibility === 'private' && !mine ? 'A private group' : g.name, average, members: g.members.length, mine, tier: average >= 150 ? 'Gold' : average >= 60 ? 'Silver' : 'Bronze' };
    })
    .sort((a, b) => b.average - a.average)
    .slice(0, 30);
  res.json({ success: true, rows });
});

// Opt-in: only people who switched it on count towards their college.
exports.colleges = handle(async (req, res) => {
  const users = await User.find({ 'prefs.interCollege': true, role: 'student', college: { $ne: '' } }).select('college');
  const collegeOf = new Map(users.map((u) => [String(u._id), u.college]));
  const ranked = await totals({ user: { $in: users.map((u) => u._id) }, createdAt: { $gte: points.startOfWeek() } });
  const sums = new Map();
  ranked.forEach((r) => {
    const name = collegeOf.get(String(r._id));
    const key = collegeKey(name);
    const row = sums.get(key) || { name, points: 0, players: 0 };
    row.points += r.points;
    row.players += 1;
    sums.set(key, row);
  });
  res.json({ success: true, joined: Boolean(req.user.prefs?.interCollege), rows: [...sums.values()].sort((a, b) => b.points - a.points) });
});

// Standings for a seasonal event posted on the college board.
exports.season = handle(async (req, res) => {
  const event = mongoose.isValidObjectId(req.params.id) && await Item.findOne({ _id: req.params.id, kind: 'event' });
  if (!event || !(await scopeFor(req.user, event.scope))) return fail(res, 404, 'Event not found');
  const from = event.createdAt;
  const to = event.at || new Date(Date.now() + DAY);
  const filter = { createdAt: { $gte: from, $lte: to } };
  if (event.scope.startsWith('college:')) {
    const users = await User.find({ college: new RegExp(`^${event.scope.slice(8).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'), role: 'student' }).select('_id');
    filter.user = { $in: users.map((u) => u._id) };
  }
  const ranked = (await totals(filter)).slice(0, 20);
  const names = await namesOf(ranked.map((r) => r._id));
  res.json({ success: true, rows: ranked.map((r) => ({ name: names.get(String(r._id)), points: r.points, isMe: String(r._id) === String(req.user._id) })) });
});

// A badge for every finished sprint you earned points in, saved the first time it is seen.
exports.badges = handle(async (req, res) => {
  const me = String(req.user._id);
  const college = collegeKey(req.user.college);
  const ended = college ? await Item.find({ kind: 'event', scope: `college:${college}`, at: { $lt: new Date() } }).sort({ at: -1 }).limit(20) : [];
  const have = new Set((await Item.find({ kind: 'badge', scope: `user:${me}` }).select('key')).map((b) => b.key));
  for (const event of ended.filter((e) => !have.has(String(e._id)))) {
    const users = await User.find({ college: new RegExp(`^${college.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'), role: 'student' }).select('_id');
    const ranked = await totals({ user: { $in: users.map((u) => u._id) }, createdAt: { $gte: event.createdAt, $lte: event.at } });
    const at = ranked.findIndex((r) => String(r._id) === me);
    if (at < 0) continue;
    await Item.updateOne(
      { kind: 'badge', scope: `user:${me}`, key: String(event._id) },
      { $setOnInsert: { title: event.title, author: req.user._id, authorName: req.user.name, at: event.at, data: { rank: at + 1, points: ranked[at].points } } },
      { upsert: true }
    );
  }
  const badges = await Item.find({ kind: 'badge', scope: `user:${me}` }).sort({ at: -1 });
  res.json({ success: true, badges: badges.map((b) => ({ _id: b._id, title: b.title, at: b.at, rank: b.data.rank, points: b.data.points })) });
});

// Progress towards a group's shared weekly goal.
exports.goals = handle(async (req, res) => {
  const where = await scopeFor(req.user, `group:${req.params.groupId}`);
  if (!where) return fail(res, 404, 'Group not found');
  const weekStart = points.startOfWeek();
  const members = where.group.members;
  const [events, topics] = await Promise.all([
    totals({ user: { $in: members }, createdAt: { $gte: weekStart } }),
    TopicProgress.countDocuments({ student: { $in: members }, completedAt: { $gte: weekStart } })
  ]);
  res.json({ success: true, points: events.reduce((n, r) => n + r.points, 0), topics });
});

// The whole section against this week's boss: every point earned is damage.
exports.boss = handle(async (req, res) => {
  const sectionId = req.query.sectionId || await sectionOfStudent(req.user._id);
  const where = sectionId && await scopeFor(req.user, `section:${sectionId}`);
  if (!where) return res.json({ success: true, boss: null });
  const members = await studentIdsInSections(where.id);
  const ranked = await totals({ user: { $in: members }, createdAt: { $gte: points.startOfWeek() } });
  const hp = Math.max(1, members.length) * 80;
  const damage = ranked.reduce((n, r) => n + r.points, 0);
  res.json({ success: true, boss: { hp, damage, players: ranked.length, members: members.length, mine: ranked.find((r) => String(r._id) === String(req.user._id))?.points || 0 } });
});

// Study buddies: people whose strong topics are your weak ones.
exports.buddies = handle(async (req, res) => {
  const college = collegeKey(req.user.college);
  if (!college) return res.json({ success: true, matches: [], message: 'Add your college in Settings first.' });
  const listed = await Item.find({ kind: 'buddy', scope: `college:${college}` });
  if (!listed.some((i) => String(i.author) === String(req.user._id))) {
    return res.json({ success: true, matches: [], listed: false });
  }
  const ratings = await Item.find({ kind: 'confidence', author: { $in: listed.map((i) => i.author) } }).lean();
  const byUser = new Map();
  ratings.forEach((r) => {
    const entry = byUser.get(String(r.author)) || { weak: new Set(), strong: new Set() };
    if (r.data?.level === 1) entry.weak.add(r.title);
    if (r.data?.level === 3) entry.strong.add(r.title);
    byUser.set(String(r.author), entry);
  });
  const mine = byUser.get(String(req.user._id)) || { weak: new Set(), strong: new Set() };
  const matches = listed.filter((i) => String(i.author) !== String(req.user._id)).map((i) => {
    const theirs = byUser.get(String(i.author)) || { weak: new Set(), strong: new Set() };
    return {
      name: i.authorName,
      about: i.body,
      canHelpYou: [...mine.weak].filter((t) => theirs.strong.has(t)).slice(0, 4),
      youCanHelp: [...mine.strong].filter((t) => theirs.weak.has(t)).slice(0, 4)
    };
  }).sort((a, b) => b.canHelpYou.length + b.youCanHelp.length - a.canHelpYou.length - a.youCanHelp.length);
  return res.json({ success: true, listed: true, matches: matches.slice(0, 15) });
});

// Which of my groups have people on a call right now.
exports.studying = handle(async (req, res) => {
  const groups = await StudyGroup.find({ members: req.user._id }).select('name');
  res.json({
    success: true,
    rooms: groups.map((g) => ({ _id: g._id, name: g.name, people: rooms.presence(`group:${g._id}`) })).filter((r) => r.people.length)
  });
});

// ---- Topic duels: five questions, both answer once, answers stay on the server. ----
const duelView = (duel, userId) => {
  const me = String(userId);
  const players = duel.data.players.map((id, i) => ({ id, name: duel.data.names[i], score: duel.data.scores?.[id] ?? null }));
  const played = duel.data.scores?.[me] != null;
  const finished = players.every((p) => p.score != null);
  return {
    _id: duel._id,
    topic: duel.title,
    createdAt: duel.createdAt,
    players: players.map((p) => ({ name: p.name, isMe: p.id === me, score: played || finished ? p.score : null, played: p.score != null })),
    played,
    finished,
    questions: played ? undefined : duel.data.questions.map(({ question, options }) => ({ question, options }))
  };
};

// Classmates and group mates: the people you can challenge.
const peersOf = async (user) => {
  const ids = new Set();
  (await StudyGroup.find({ members: user._id }).select('members')).forEach((g) => g.members.forEach((m) => ids.add(String(m))));
  const section = await sectionOfStudent(user._id);
  if (section) (await studentIdsInSections(section)).forEach((id) => ids.add(String(id)));
  ids.delete(String(user._id));
  return [...ids];
};

exports.peers = handle(async (req, res) => {
  const users = await User.find({ _id: { $in: await peersOf(req.user) }, isActive: true }).select('name').limit(200);
  res.json({ success: true, peers: users.map((u) => ({ _id: u._id, name: u.name })) });
});

exports.duels = handle(async (req, res) => {
  const duels = await Item.find({ kind: 'duel', 'data.players': String(req.user._id) }).sort({ createdAt: -1 }).limit(30);
  res.json({ success: true, duels: duels.map((d) => duelView(d, req.user._id)) });
});

exports.createDuel = handle(async (req, res) => {
  const topic = String(req.body.topic || '').trim().slice(0, 120);
  const opponent = String(req.body.opponentId || '');
  if (!topic || !(await peersOf(req.user)).includes(opponent)) return fail(res, 400, 'Choose a classmate or group mate and a topic');

  // AI writes the questions; if it is busy, use the college question bank.
  let questions = [];
  try {
    questions = sanitizeQuestions(await generateJSON(`Write 5 multiple-choice questions on "${topic}". Return only a JSON array of {"question": string, "options": [4 strings], "answer": 0-3}.`));
  } catch (error) {
    console.error('Duel questions failed:', error.message);
  }
  if (!questions.length) {
    const rx = new RegExp(topic.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const bank = await Item.find({ kind: 'bank', scope: `college:${collegeKey(req.user.college) || '-'}`, title: rx }).limit(20);
    questions = sanitizeQuestions(bank.map((b) => b.data).sort(() => Math.random() - 0.5).slice(0, 5));
  }
  if (!questions.length) return fail(res, 503, 'No questions for that topic yet: the AI is busy and the question bank has none.');

  const names = [req.user.name, (await User.findById(opponent).select('name')).name];
  const duel = await Item.create({
    kind: 'duel', scope: 'all', author: req.user._id, authorName: req.user.name, title: topic,
    data: { players: [String(req.user._id), opponent], names, questions, scores: {} }
  });
  return res.status(201).json({ success: true, duel: duelView(duel, req.user._id) });
});

exports.answerDuel = handle(async (req, res) => {
  const me = String(req.user._id);
  const duel = mongoose.isValidObjectId(req.params.id) && await Item.findOne({ _id: req.params.id, kind: 'duel', 'data.players': me });
  if (!duel) return fail(res, 404, 'Duel not found');
  if (duel.data.scores?.[me] != null) return fail(res, 400, 'You have already played this');
  const choices = Array.isArray(req.body.choices) ? req.body.choices : [];
  const score = duel.data.questions.filter((q, i) => q.answer === choices[i]).length;
  duel.data.scores = { ...duel.data.scores, [me]: score };
  duel.markModified('data');
  await duel.save();

  let earned = await points.award(req.user._id, 'duel', score * 3, `duel:${duel._id}`, duel.title);
  const [a, b] = duel.data.players;
  const { scores } = duel.data;
  if (scores[a] != null && scores[b] != null && scores[a] !== scores[b]) {
    const winner = scores[a] > scores[b] ? a : b;
    const bonus = await points.award(winner, 'duel', 10, `duel-win:${duel._id}`, duel.title);
    if (winner === me) earned += bonus;
  }
  return res.json({ success: true, score, total: duel.data.questions.length, earned, duel: duelView(duel, req.user._id) });
});

exports.isPlaced = async (userId) => Boolean(await StudentAssignment.exists({ student: userId, isActive: true }));
