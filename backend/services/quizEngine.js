// Rules of the live quiz. Pure functions; the socket layer owns timers and state.

const MAX_QUESTIONS = 20;

// Accepts host-written or AI-written questions and drops anything malformed.
const sanitizeQuestions = (input) => {
  if (!Array.isArray(input)) return [];
  return input.slice(0, MAX_QUESTIONS).map((q) => {
    const question = String(q?.question || '').trim().slice(0, 400);
    const options = Array.isArray(q?.options)
      ? q.options.map((o) => String(o ?? '').trim().slice(0, 200)).filter(Boolean)
      : [];
    const answer = Number(q?.answer);
    if (!question || options.length < 2 || options.length > 4) return null;
    if (!Number.isInteger(answer) || answer < 0 || answer >= options.length) return null;
    return { question, options, answer };
  }).filter(Boolean);
};

const clampSeconds = (s) => Math.min(90, Math.max(10, Number(s) || 20));

// 100 for a right answer plus up to 50 for speed. Wrong answers lose nothing.
const answerScore = (correct, elapsedMs, seconds) => {
  if (!correct) return 0;
  const left = Math.max(0, 1 - elapsedMs / (seconds * 1000));
  return 100 + Math.round(50 * left);
};

const scoreboard = (players) => [...players.entries()]
  .map(([userId, p]) => ({ userId, name: p.name, score: p.score, correct: p.correct }))
  .sort((a, b) => b.score - a.score || b.correct - a.correct)
  .map((row, i) => ({ ...row, rank: i + 1 }));

// Leaderboard points: 10 per right answer, plus a podium bonus when there was real competition.
const leaderboardPoints = (board) => board.map((row) => {
  const bonus = board.length >= 2 && row.correct > 0 ? ([30, 20, 10][row.rank - 1] || 0) : 0;
  return { userId: row.userId, points: row.correct * 10 + bonus };
});

module.exports = { sanitizeQuestions, clampSeconds, answerScore, scoreboard, leaderboardPoints, MAX_QUESTIONS };
