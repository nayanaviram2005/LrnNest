const PointEvent = require('../models/PointEvent');

// Most points one person can earn per day from each source, to stop farming.
const DAILY_CAPS = {
  topic_completed: 100,
  practice_quiz: 75,
  submission: 200,
  live_quiz: 300,
  class_attended: 60,
  daily_streak: 5,
  revision: 60,
  focus: 40,
  help: 100,
  duel: 60
};

const startOfDay = (d = new Date()) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
};

// Monday 00:00 of the current week, so weekly boards reset for everyone together.
const startOfWeek = (d = new Date()) => {
  const x = startOfDay(d);
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x;
};

const periodStart = (period) => {
  if (period === 'week') return startOfWeek();
  if (period === 'month') {
    const x = startOfDay();
    x.setDate(1);
    return x;
  }
  return null;
};

const dayKey = (d) => {
  const x = new Date(d);
  return `${x.getFullYear()}-${x.getMonth() + 1}-${x.getDate()}`;
};

// Consecutive active days ending today or yesterday.
const streakFromDates = (dates, now = new Date(), freeze = false) => {
  const days = new Set(dates.map(dayKey));
  const cursor = startOfDay(now);
  if (!days.has(dayKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  let sinceFreeze = 7;
  for (;;) {
    if (days.has(dayKey(cursor))) {
      streak += 1;
      sinceFreeze += 1;
    } else {
      // A freeze only bridges a single missed day between two studied ones.
      const before = new Date(cursor);
      before.setDate(before.getDate() - 1);
      if (!freeze || streak === 0 || sinceFreeze < 6 || !days.has(dayKey(before))) break;
      sinceFreeze = 0;
    }
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
};

const insertOnce = async (doc) => {
  try {
    await PointEvent.create(doc);
    return true;
  } catch (error) {
    if (error.code === 11000) return false;
    throw error;
  }
};

// Returns the points actually granted (0 if already awarded or capped).
const award = async (userId, reason, points, dedupeKey, label = '') => {
  if (!points || points <= 0) return 0;

  const today = await PointEvent.find({ user: userId, reason, createdAt: { $gte: startOfDay() } }).select('points');
  const used = today.reduce((sum, e) => sum + e.points, 0);
  const granted = Math.min(points, Math.max(0, (DAILY_CAPS[reason] ?? points) - used));
  if (granted === 0) return 0;

  const inserted = await insertOnce({ user: userId, reason, points: granted, dedupeKey, label });
  if (!inserted) return 0;

  if (reason !== 'daily_streak') {
    await insertOnce({
      user: userId,
      reason: 'daily_streak',
      points: DAILY_CAPS.daily_streak,
      dedupeKey: `streak:${dayKey(new Date())}`,
      label: 'Studied today'
    });
  }
  return granted;
};

const badgesFor = ({ total, streak, counts }) => [
  { id: 'first_step', name: 'First step', hint: 'Earn your first points', earned: total > 0 },
  { id: 'streak_3', name: '3-day streak', hint: 'Study 3 days in a row', earned: streak >= 3 },
  { id: 'streak_7', name: 'Week warrior', hint: 'Study 7 days in a row', earned: streak >= 7 },
  { id: 'topics_10', name: 'Topic explorer', hint: 'Finish 10 topics', earned: (counts.topic_completed || 0) >= 10 },
  { id: 'quiz_5', name: 'Quiz regular', hint: 'Play 5 live quizzes', earned: (counts.live_quiz || 0) >= 5 },
  { id: 'class_5', name: 'Shows up', hint: 'Attend 5 live classes', earned: (counts.class_attended || 0) >= 5 },
  { id: 'points_500', name: '500 club', hint: 'Reach 500 points', earned: total >= 500 }
];

const summaryFor = async (userId) => {
  const events = await PointEvent.find({ user: userId }).sort({ createdAt: -1 }).lean();
  const weekStart = startOfWeek();
  const counts = {};
  let total = 0;
  let week = 0;
  events.forEach((e) => {
    total += e.points;
    if (e.createdAt >= weekStart) week += e.points;
    counts[e.reason] = (counts[e.reason] || 0) + 1;
  });
  const streak = streakFromDates(events.map((e) => e.createdAt), new Date(), true);
  return { total, week, streak, badges: badgesFor({ total, streak, counts }), recent: events.slice(0, 8) };
};

module.exports = { award, summaryFor, startOfWeek, periodStart, streakFromDates, badgesFor, DAILY_CAPS };
