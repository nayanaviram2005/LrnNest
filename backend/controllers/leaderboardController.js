const mongoose = require('mongoose');
const PointEvent = require('../models/PointEvent');
const StudyGroup = require('../models/StudyGroup');
const User = require('../models/User');
const StudentAssignment = require('../models/StudentAssignment');
require('../models/College');
const points = require('../services/points');
const { sectionOfStudent, studentIdsInSections } = require('../utils/access');

const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const totals = async (match) => PointEvent.aggregate([
  { $match: match },
  { $group: { _id: '$user', points: { $sum: '$points' } } },
  { $sort: { points: -1, _id: 1 } }
]);

// Returns { ids } to restrict the board (null = everyone), or { message } if the scope is unavailable.
const usersInScope = async (req) => {
  const { scope = 'global', groupId } = req.query;
  if (scope === 'global') return { ids: null };
  if (scope === 'group') {
    const group = mongoose.isValidObjectId(groupId) && await StudyGroup.findOne({ _id: groupId, members: req.user._id });
    return group ? { ids: group.members } : { message: 'Join a study group to see its board.' };
  }
  if (scope === 'section') {
    const section = await sectionOfStudent(req.user._id);
    return section ? { ids: await studentIdsInSections(section) } : { message: 'You are not in a class section yet.' };
  }
  if (scope === 'college') {
    if (!req.user.college) return { message: 'Add your college in Settings to see its board.' };
    const users = await User.find({ college: new RegExp(`^${escapeRegex(req.user.college)}$`, 'i'), role: 'student' }).select('_id');
    return { ids: users.map((u) => u._id) };
  }
  return { message: 'Unknown board' };
};

const fillCollege = async (user) => {
  if (user.college || user.role !== 'student') return;
  const placed = await StudentAssignment.findOne({ student: user._id, isActive: true }).populate('college', 'name');
  if (!placed?.college?.name) return;
  user.college = placed.college.name;
  await User.updateOne({ _id: user._id }, { college: user.college });
};

exports.leaderboard = async (req, res) => {
  try {
    await fillCollege(req.user);
    const period = ['week', 'month', 'all'].includes(req.query.period) ? req.query.period : 'week';
    const { ids, message } = await usersInScope(req);
    if (message) return res.json({ success: true, rows: [], me: null, mostImproved: [], message });

    const userMatch = ids ? { user: { $in: ids } } : {};
    const since = points.periodStart(period);
    const ranked = await totals({ ...userMatch, ...(since ? { createdAt: { $gte: since } } : {}) });

    // Most improved: this week against last week, so it is not the same names as the top.
    const weekStart = points.startOfWeek();
    const lastStart = new Date(weekStart);
    lastStart.setDate(lastStart.getDate() - 7);
    const [now, before] = await Promise.all([
      totals({ ...userMatch, createdAt: { $gte: weekStart } }),
      totals({ ...userMatch, createdAt: { $gte: lastStart, $lt: weekStart } })
    ]);
    const previous = new Map(before.map((r) => [String(r._id), r.points]));
    const gains = now
      .filter((r) => previous.has(String(r._id)))
      .map((r) => ({ _id: r._id, gain: r.points - previous.get(String(r._id)) }))
      .filter((r) => r.gain > 0)
      .sort((a, b) => b.gain - a.gain)
      .slice(0, 3);

    const myIndex = ranked.findIndex((r) => String(r._id) === String(req.user._id));
    const wanted = new Set();
    ranked.slice(0, 20).forEach((_, i) => wanted.add(i));
    if (myIndex >= 0) [myIndex - 1, myIndex, myIndex + 1].forEach((i) => i >= 0 && i < ranked.length && wanted.add(i));

    const shownIds = [...wanted].map((i) => ranked[i]._id).concat(gains.map((g) => g._id));
    const users = await User.find({ _id: { $in: shownIds } }).select('name leaderboardAnonymous');
    const names = new Map(users.map((u) => [String(u._id), u.leaderboardAnonymous ? 'Anonymous learner' : u.name]));
    const label = (id) => (String(id) === String(req.user._id) ? `${req.user.name} (you)` : names.get(String(id)) || 'Former student');

    const rows = [...wanted].sort((a, b) => a - b).map((i) => ({
      rank: i + 1,
      userId: ranked[i]._id,
      name: label(ranked[i]._id),
      points: ranked[i].points,
      isMe: i === myIndex
    }));

    return res.json({
      success: true,
      rows,
      totalPlayers: ranked.length,
      me: myIndex >= 0 ? { rank: myIndex + 1, points: ranked[myIndex].points, toNext: myIndex > 0 ? ranked[myIndex - 1].points - ranked[myIndex].points + 1 : 0 } : null,
      mostImproved: gains.map((g) => ({ name: label(g._id), gain: g.gain }))
    });
  } catch (error) {
    console.error('Leaderboard error:', error);
    return res.status(500).json({ success: false, message: 'Could not load the leaderboard' });
  }
};

exports.me = async (req, res) => {
  try {
    res.json({ success: true, ...(await points.summaryFor(req.user._id)) });
  } catch (error) {
    console.error('Points summary error:', error);
    res.status(500).json({ success: false, message: 'Could not load your points' });
  }
};
