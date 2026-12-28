// Pure study rules, kept apart from the database so they can be tested.
const Mistake = require('../models/Mistake');

const DAY = 24 * 60 * 60 * 1000;
const GAPS = [1, 3, 7, 14]; // days until a question comes back after each right answer

// Returns the next state of a mistake after answering it again. `done` = learnt.
const review = (mistake, correct, now = Date.now()) => {
  if (!correct) return { box: 0, wrong: mistake.wrong + 1, dueAt: new Date(now), done: false };
  const box = mistake.box + 1;
  if (box > GAPS.length) return { box, wrong: mistake.wrong, dueAt: null, done: true };
  return { box, wrong: mistake.wrong, dueAt: new Date(now + GAPS[box - 1] * DAY), done: false };
};

const recordMistake = async (user, topic, q) => {
  if (!q?.question) return;
  await Mistake.updateOne(
    { user, question: q.question },
    { $set: { topic, options: q.options, answer: q.answer, box: 0, dueAt: new Date() }, $inc: { wrong: 1 } },
    { upsert: true, setDefaultsOnInsert: false }
  );
};

// 0-100 from how much is covered, how accurate quizzes were and how fresh the work is.
const readiness = ({ covered, total, accuracy, daysSince }) => {
  const coverage = total ? covered / total : 0;
  const fresh = daysSince == null ? 0 : Math.max(0, 1 - daysSince / 14);
  return Math.round(100 * (coverage * 0.55 + (accuracy ?? coverage * 0.5) * 0.3 + fresh * 0.15));
};

// Spread the unfinished topics over the days left, weakest first.
const examPlan = (topics, daysLeft) => {
  const days = Math.max(1, Math.min(120, daysLeft));
  const todo = [...topics].sort((a, b) => (a.confidence || 2) - (b.confidence || 2));
  const perDay = Math.max(1, Math.ceil(todo.length / days));
  const plan = [];
  for (let i = 0; i < todo.length; i += perDay) plan.push(todo.slice(i, i + perDay));
  return plan;
};

// Leagues of about `size` people with similar weekly points.
const leagueOf = (ranked, userId, size = 30) => {
  const at = ranked.findIndex((r) => String(r._id) === String(userId));
  const index = at < 0 ? ranked.length : at;
  const league = Math.floor(index / size);
  return { league, rows: ranked.slice(league * size, (league + 1) * size) };
};

// Pairs who answered identically and almost instantly: a hint for a person to check, not a verdict.
const suspiciousPairs = (submissions) => {
  const flags = [];
  for (let i = 0; i < submissions.length; i += 1) {
    for (let j = i + 1; j < submissions.length; j += 1) {
      const a = submissions[i];
      const b = submissions[j];
      if (a.answers.length < 4 || a.answers.join('|') !== b.answers.join('|')) continue;
      const gap = Math.abs(a.at - b.at) / 1000;
      if (gap <= 60) flags.push({ a: a.name, b: b.name, seconds: Math.round(gap), questions: a.answers.length });
    }
  }
  return flags;
};

module.exports = { review, recordMistake, readiness, examPlan, leagueOf, suspiciousPairs, DAY };
