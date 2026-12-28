const test = require('node:test');
const assert = require('node:assert/strict');
const { parseSyllabusText, splitTopics } = require('../services/syllabusParser');
const { rankVideos, parseDuration } = require('../services/videoRanker');
const engine = require('../services/quizEngine');
const { streakFromDates, startOfWeek } = require('../services/points');

const SYLLABUS = `
CSPC3001 Data Structures (3-0-0)
Course Objectives
To learn data structures.

Module I: Introduction (8 Hours)
Algorithm analysis, asymptotic notations (Big-O, Omega), arrays and sparse
matrices; polynomial representation.

UNIT - 2
Stacks and Queues [10 Hrs]
Stack operations – infix to postfix conversion, circular queue, priority queue.

Module-III Trees and Graphs
• Binary trees
• AVL trees
• Graph traversal: BFS, DFS
12

Course Outcomes
CO1: Analyse algorithms
Text Books
1. Data Structures using C, Reema Thareja
`;

test('splits modules, titles and topics', () => {
  const { modules, textbooks, outcomes } = parseSyllabusText(SYLLABUS);
  assert.deepEqual(modules.map((m) => m.moduleNumber), [1, 2, 3]);
  assert.deepEqual(modules.map((m) => m.title), ['Introduction', 'Stacks and Queues', 'Trees and Graphs']);
  assert.ok(modules[0].topics.includes('asymptotic notations (Big-O, Omega)'), modules[0].topics.join('|'));
  assert.ok(modules[0].topics.includes('arrays and sparse matrices'));
  assert.ok(modules[1].topics.includes('infix to postfix conversion'));
  assert.ok(modules[2].topics.includes('AVL trees'));
  assert.ok(!modules.some((m) => m.topics.some((t) => /hours|hrs|CO1|Thareja/i.test(t))));
  assert.equal(textbooks[0], 'Data Structures using C, Reema Thareja');
  assert.equal(outcomes[0], 'Analyse algorithms');
});

test('keeps numbers, hyphenated words and brackets together', () => {
  assert.deepEqual(
    splitTopics('2-3 trees, B-trees; IPv4 (32-bit, classful). Paging e.g. TLB, 1,000 entries'),
    ['2-3 trees', 'B-trees', 'IPv4 (32-bit, classful)', 'Paging e.g. TLB', '1,000 entries']
  );
});

test('parses ISO durations', () => {
  assert.equal(parseDuration('PT1H2M3S'), 3723);
  assert.equal(parseDuration('PT45S'), 45);
});

test('ranks relevant teaching videos over shorts and clickbait', () => {
  const base = { description: '', publishedAt: '2025-01-01', viewCount: 50000, likeCount: 1500 };
  const videos = [
    { ...base, videoId: 'meme', title: 'FUNNY AVL tree meme #shorts', channelTitle: 'x', durationSeconds: 40 },
    { ...base, videoId: 'off', title: 'My travel vlog', channelTitle: 'y', durationSeconds: 900, viewCount: 9000000 },
    { ...base, videoId: 'a', title: 'AVL Tree Rotations explained | Data Structures lecture', channelTitle: 'CS', durationSeconds: 1100 },
    { ...base, videoId: 'b', title: 'AVL trees tutorial', channelTitle: 'CS', durationSeconds: 800 },
    { ...base, videoId: 'c', title: 'AVL tree insertion', channelTitle: 'CS', durationSeconds: 800 },
    { ...base, videoId: 'd', title: 'Balanced AVL tree', channelTitle: 'Other', durationSeconds: 600 }
  ];
  const ids = rankVideos(videos, { topic: 'AVL trees', subject: 'Data Structures' }).map((v) => v.videoId);
  assert.equal(ids[0], 'a');
  assert.ok(!ids.includes('meme'));
  assert.ok(!ids.includes('off'));
  assert.equal(ids.filter((i) => ['a', 'b', 'c'].includes(i)).length, 2, 'at most two per channel');
});

test('quiz: rejects bad questions and scores speed', () => {
  const list = engine.sanitizeQuestions([
    { question: 'ok', options: ['a', 'b'], answer: 1 },
    { question: 'no answer', options: ['a', 'b'] },
    { question: 'bad index', options: ['a', 'b'], answer: 5 },
    { question: 'one option', options: ['a'], answer: 0 }
  ]);
  assert.equal(list.length, 1);
  assert.equal(engine.answerScore(true, 0, 20), 150);
  assert.equal(engine.answerScore(true, 20000, 20), 100);
  assert.equal(engine.answerScore(false, 0, 20), 0);
});

test('quiz: podium bonus needs real competition', () => {
  const solo = engine.scoreboard(new Map([['u1', { name: 'A', score: 150, correct: 1 }]]));
  assert.equal(engine.leaderboardPoints(solo)[0].points, 10);
  const two = engine.scoreboard(new Map([
    ['u1', { name: 'A', score: 100, correct: 1 }],
    ['u2', { name: 'B', score: 140, correct: 1 }]
  ]));
  assert.deepEqual(engine.leaderboardPoints(two), [{ userId: 'u2', points: 40 }, { userId: 'u1', points: 30 }]);
});

test('a streak freeze bridges one missed day a week', () => {
  const now = new Date(2026, 5, 20, 12);
  const day = (ago) => new Date(2026, 5, 20 - ago, 9);
  assert.equal(streakFromDates([day(0), day(1), day(3), day(4)], now, true), 4);
  assert.equal(streakFromDates([day(0), day(2), day(4)], now, true), 2);
  assert.equal(streakFromDates([day(3)], now, true), 0);
});

test('mistakes come back on a spaced schedule, readiness and leagues', () => {
  const study = require('../services/study');
  const first = study.review({ box: 0, wrong: 1 }, true, 0);
  assert.equal(first.dueAt.getTime(), study.DAY);
  assert.equal(study.review({ box: 4, wrong: 1 }, true).done, true);
  assert.equal(study.review({ box: 3, wrong: 1 }, false).box, 0);
  assert.equal(study.readiness({ covered: 0, total: 10, accuracy: null, daysSince: null }), 0);
  assert.equal(study.readiness({ covered: 10, total: 10, accuracy: 1, daysSince: 0 }), 100);
  assert.equal(study.examPlan([{ topic: 'a', confidence: 3 }, { topic: 'b', confidence: 1 }], 2)[0][0].topic, 'b');
  const ranked = Array.from({ length: 65 }, (_, i) => ({ _id: `u${i}`, points: 100 - i }));
  assert.equal(study.leagueOf(ranked, 'u40').league, 1);
  assert.equal(study.suspiciousPairs([{ name: 'a', at: 0, answers: [1, 2, 3, 4] }, { name: 'b', at: 5000, answers: [1, 2, 3, 4] }]).length, 1);
});

test('streaks count consecutive days ending today or yesterday', () => {
  const now = new Date(2026, 11, 25, 12);
  const day = (n) => new Date(2026, 11, 25 - n, 9);
  assert.equal(streakFromDates([day(0), day(1), day(2), day(4)], now), 3);
  assert.equal(streakFromDates([day(1), day(2)], now), 2);
  assert.equal(streakFromDates([day(3)], now), 0);
  assert.equal(startOfWeek(now).getDay(), 1);
});
