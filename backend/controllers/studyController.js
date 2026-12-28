// Personal progress, revision and study material.
const mongoose = require('mongoose');
const Assignment = require('../models/Assignment');
const Item = require('../models/Item');
const Mistake = require('../models/Mistake');
const PointEvent = require('../models/PointEvent');
const Resource = require('../models/Resource');
const StudentAssignment = require('../models/StudentAssignment');
const StudyGroup = require('../models/StudyGroup');
const Subject = require('../models/Subject');
const Syllabus = require('../models/Syllabus');
const TeacherAssignment = require('../models/TeacherAssignment');
const TopicProgress = require('../models/TopicProgress');
const points = require('../services/points');
const study = require('../services/study');
const { generateJSON } = require('../services/gemini');
const { sanitizeQuestions } = require('../services/quizEngine');
const { collegeKey } = require('../utils/scope');

const fail = (res, status, message) => res.status(status).json({ success: false, message });
const handle = (fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (error) {
    console.error('Study error:', error);
    res.status(500).json({ success: false, message: 'Something went wrong' });
  }
};
const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// A syllabus shared to the college library, and copying one into your own courses.
exports.shareSyllabus = async (req, res) => {
  try {
    const mine = (await mySyllabi(req.user)).find((s) => String(s._id) === req.body.syllabusId);
    const college = collegeKey(req.user.college);
    if (!mine || !college) return fail(res, 400, 'Choose one of your syllabi, and set your college in Settings');
    await Item.updateOne(
      { kind: 'syllabus', scope: `college:${college}`, key: String(mine._id) },
      { $set: { title: mine.name, body: mine.modules.map((m) => `${m.title}: ${m.topics.join(', ')}`).join('\n').slice(0, 5000), data: { syllabusId: String(mine._id) }, authorName: req.user.name }, $setOnInsert: { author: req.user._id } },
      { upsert: true }
    );
    return res.json({ success: true });
  } catch (error) {
    console.error('Share syllabus error:', error);
    return fail(res, 500, 'Something went wrong');
  }
};

exports.copySyllabus = async (req, res) => {
  try {
    const item = mongoose.isValidObjectId(req.params.id) && await Item.findOne({ _id: req.params.id, kind: 'syllabus', scope: `college:${collegeKey(req.user.college)}` });
    const source = item && await Syllabus.findById(item.data.syllabusId).lean();
    if (!source) return fail(res, 404, 'That syllabus is no longer available');
    let copy = await Syllabus.findOne({ uploadedBy: req.user._id, fileId: source.fileId });
    if (!copy) {
      const { _id, createdAt, updatedAt, ...rest } = source;
      copy = await Syllabus.create({ ...rest, uploadedBy: req.user._id, accountType: 'personal', subject: null, branch: null, year: null, section: null });
    }
    return res.json({ success: true, syllabusId: copy._id });
  } catch (error) {
    console.error('Copy syllabus error:', error);
    return fail(res, 500, 'Something went wrong');
  }
};

// Every syllabus this person studies or teaches, with a display name.
const mySyllabi = async (user) => {
  const filters = [{ uploadedBy: user._id }];
  const names = new Map();
  let subjects = [];
  if (user.role === 'student') {
    const placed = await StudentAssignment.findOne({ student: user._id, isActive: true });
    if (placed) subjects = await Subject.find({ branch: placed.branch, academicYear: placed.academicYear }).select('name');
  } else if (user.role === 'teacher') {
    const ids = await TeacherAssignment.distinct('subject', { teacher: user._id, isActive: true });
    subjects = await Subject.find({ _id: { $in: ids } }).select('name');
  }
  subjects.forEach((s) => names.set(String(s._id), s.name));
  if (subjects.length) filters.push({ subject: { $in: subjects.map((s) => s._id) } });
  const list = await Syllabus.find({ $or: filters }).select('title subject modules').lean();
  return list.map((s) => ({ ...s, name: names.get(String(s.subject)) || s.title }));
};
exports.mySyllabi = mySyllabi;

const topicKey = (syllabusId, moduleId, topic) => `${syllabusId}:${moduleId}:${topic}`;

// Mastery map, readiness, badges and "where did I stop" in one call.
exports.progress = handle(async (req, res) => {
  const [syllabi, done, mistakes, confidences, events, last, exams] = await Promise.all([
    mySyllabi(req.user),
    TopicProgress.find({ student: req.user._id }).lean(),
    Mistake.find({ user: req.user._id }).lean(),
    Item.find({ kind: 'confidence', author: req.user._id }).lean(),
    PointEvent.find({ user: req.user._id }).sort({ createdAt: -1 }).lean(),
    Item.findOne({ kind: 'last', author: req.user._id }).sort({ updatedAt: -1 }).lean(),
    Item.find({ kind: 'exam', author: req.user._id }).lean()
  ]);
  const doneAt = new Map(done.map((d) => [topicKey(d.syllabus, d.moduleId, d.topic), d.completedAt]));
  const confidence = new Map(confidences.map((c) => [c.key, c.data?.level]));
  const weak = new Map();
  mistakes.forEach((m) => weak.set(m.topic, (weak.get(m.topic) || 0) + 1));

  const subjects = syllabi.map((s) => {
    let total = 0;
    let covered = 0;
    let open = 0;
    let latest = null;
    const titles = [];
    const modules = s.modules.map((m) => {
      const topics = m.topics.map((topic) => {
        const key = topicKey(s._id, m._id, topic);
        const at = doneAt.get(key);
        const wrong = weak.get(topic) || 0;
        total += 1;
        open += wrong;
        if (at) {
          covered += 1;
          if (!latest || at > latest) latest = at;
        }
        return { key, topic, done: Boolean(at), wrong, confidence: confidence.get(key) || null };
      });
      // A module finished with no open mistakes earns a title.
      if (topics.length >= 2 && topics.every((t) => t.done && !t.wrong)) titles.push(`${m.title} specialist`);
      return { _id: m._id, title: m.title, topics };
    });
    const daysSince = latest ? (Date.now() - latest) / study.DAY : null;
    const accuracy = covered ? Math.max(0, 1 - open / (covered * 2)) : null;
    const exam = exams.find((e) => e.key === String(s._id));
    return {
      _id: s._id,
      name: s.name,
      modules,
      total,
      covered,
      titles,
      readiness: study.readiness({ covered, total, accuracy, daysSince }),
      examAt: exam?.at || null
    };
  });

  const monthAgo = new Date(Date.now() - 30 * study.DAY);
  const recent = events.filter((e) => e.createdAt >= monthAgo);
  const activeDays = new Set(recent.map((e) => e.createdAt.toDateString())).size;
  res.json({
    success: true,
    subjects,
    recap: {
      points: recent.reduce((n, e) => n + e.points, 0),
      activeDays,
      topics: done.filter((d) => d.completedAt >= monthAgo).length,
      quizzes: recent.filter((e) => ['live_quiz', 'practice_quiz'].includes(e.reason)).length,
      streak: points.streakFromDates(events.map((e) => e.createdAt), new Date(), true)
    },
    last: last ? { title: last.title, link: last.data?.link } : null,
    dueMistakes: mistakes.filter((m) => m.dueAt <= new Date()).length
  });
});

exports.mistakes = handle(async (req, res) => {
  const all = await Mistake.find({ user: req.user._id }).sort({ dueAt: 1 }).limit(200).lean();
  const now = new Date();
  res.json({
    success: true,
    due: all.filter((m) => m.dueAt <= now).slice(0, 20)
      .map((m) => ({ _id: m._id, topic: m.topic, question: m.question, options: m.options, wrong: m.wrong })),
    total: all.length,
    later: all.filter((m) => m.dueAt > now).length
  });
});

exports.answerMistake = handle(async (req, res) => {
  const mistake = mongoose.isValidObjectId(req.params.id) && await Mistake.findOne({ _id: req.params.id, user: req.user._id });
  if (!mistake) return fail(res, 404, 'Question not found');
  const correct = req.body.choice === mistake.answer;
  const next = study.review(mistake, correct);
  const { answer } = mistake;
  let earned = 0;
  if (correct) {
    const day = new Date().toISOString().slice(0, 10);
    earned = await points.award(req.user._id, 'revision', 3, `revise:${mistake._id}:${day}`, mistake.topic);
  }
  if (next.done) await mistake.deleteOne();
  else await Mistake.updateOne({ _id: mistake._id }, { box: next.box, wrong: next.wrong, dueAt: next.dueAt });
  return res.json({ success: true, correct, answer, learnt: next.done, earned });
});

exports.focus = handle(async (req, res) => {
  const minutes = Math.min(120, Math.max(1, Math.round(Number(req.body.minutes) || 0)));
  const topic = String(req.body.topic || 'Study').slice(0, 200);
  // Minutes cannot be claimed faster than they pass.
  const previous = await Item.findOne({ kind: 'studylog', author: req.user._id }).sort({ createdAt: -1 });
  if (previous && Date.now() - previous.createdAt < minutes * 60000 * 0.9) return fail(res, 429, 'That session overlaps the last one');
  const log = await Item.create({ kind: 'studylog', scope: `user:${req.user._id}`, author: req.user._id, title: topic, data: { minutes } });
  const earned = await points.award(req.user._id, 'focus', Math.floor(minutes / 5), `focus:${log._id}`, topic);
  res.json({ success: true, earned });
});

// Spread unfinished topics up to the exam date.
exports.plan = handle(async (req, res) => {
  const syllabi = await mySyllabi(req.user);
  const syllabus = syllabi.find((s) => String(s._id) === req.params.id);
  if (!syllabus) return fail(res, 404, 'Subject not found');
  const [done, confidences, exam] = await Promise.all([
    TopicProgress.find({ student: req.user._id, syllabus: syllabus._id }).lean(),
    Item.find({ kind: 'confidence', author: req.user._id }).lean(),
    Item.findOne({ kind: 'exam', author: req.user._id, key: req.params.id }).lean()
  ]);
  if (!exam?.at) return res.json({ success: true, days: [], examAt: null });
  const finished = new Set(done.map((d) => `${d.moduleId}:${d.topic}`));
  const level = new Map(confidences.map((c) => [c.key, c.data?.level]));
  const todo = syllabus.modules.flatMap((m) => m.topics
    .filter((t) => !finished.has(`${m._id}:${t}`))
    .map((topic) => ({ topic, module: m.title, confidence: level.get(topicKey(syllabus._id, m._id, topic)) })));
  const daysLeft = Math.ceil((exam.at - Date.now()) / study.DAY);
  res.json({ success: true, examAt: exam.at, daysLeft, days: study.examPlan(todo, daysLeft) });
});

// A practice paper in the usual 2 / 5 / 10 mark pattern, built from the syllabus itself.
exports.mockPaper = handle(async (req, res) => {
  const syllabus = (await mySyllabi(req.user)).find((s) => String(s._id) === req.params.id);
  if (!syllabus) return fail(res, 404, 'Subject not found');
  const topics = syllabus.modules.flatMap((m) => m.topics).sort(() => Math.random() - 0.5);
  if (topics.length < 3) return fail(res, 400, 'This syllabus needs a few more topics first');
  const take = (n, offset) => Array.from({ length: n }, (_, i) => topics[(offset + i) % topics.length]);
  res.json({
    success: true,
    title: `Mock paper: ${syllabus.name}`,
    minutes: 90,
    sections: [
      { name: 'Part A', marks: 2, questions: take(5, 0).map((t) => `Define or state the key idea of ${t}.`) },
      { name: 'Part B', marks: 5, questions: take(4, 5).map((t) => `Explain ${t} with a suitable example.`) },
      { name: 'Part C', marks: 10, questions: take(3, 9).map((t) => `Discuss ${t} in detail, with a diagram or worked example where it helps.`) }
    ]
  });
});

exports.search = handle(async (req, res) => {
  const q = String(req.query.q || '').trim().slice(0, 80);
  if (q.length < 2) return res.json({ success: true, results: [] });
  const rx = new RegExp(escapeRegex(q), 'i');
  const [syllabi, groups, resources] = await Promise.all([
    mySyllabi(req.user),
    StudyGroup.find({ $and: [{ $or: [{ members: req.user._id }, { visibility: 'public' }] }, { $or: [{ name: rx }, { topic: rx }] }] }).limit(8),
    Resource.find({ title: rx, uploadedBy: req.user._id }).limit(8).catch(() => [])
  ]);
  const scopes = [`user:${req.user._id}`, `college:${collegeKey(req.user.college) || '-'}`,
    ...groups.filter((g) => g.members.some((m) => m.equals(req.user._id))).map((g) => `group:${g._id}`)];
  const items = await Item.find({
    kind: { $in: ['note', 'shared', 'doubt', 'notice', 'formula', 'cards', 'paper'] },
    scope: { $in: scopes },
    $or: [{ title: rx }, { body: rx }]
  }).limit(20);

  const results = [];
  syllabi.forEach((s) => s.modules.forEach((m) => m.topics.forEach((t) => {
    if (rx.test(t) || rx.test(m.title)) results.push({ type: 'Topic', title: t, detail: `${s.name}, ${m.title}`, link: `/study/${s._id}` });
  })));
  groups.forEach((g) => results.push({ type: 'Group', title: g.name, detail: g.topic, link: g.members.some((m) => m.equals(req.user._id)) ? `/groups/${g._id}` : '/groups' }));
  resources.forEach((r) => results.push({ type: 'File', title: r.title, detail: '', link: '/my-courses' }));
  items.forEach((i) => results.push({
    type: { note: 'Note', shared: 'Senior note', doubt: 'Doubt', notice: 'Notice', formula: 'Formula sheet', cards: 'Flashcards', paper: 'Past paper' }[i.kind],
    title: i.title,
    detail: i.body.slice(0, 90),
    link: i.scope.startsWith('group:') ? `/groups/${i.scope.slice(6)}` : ['formula', 'cards'].includes(i.kind) ? '/practice' : '/campus'
  }));
  return res.json({ success: true, results: results.slice(0, 40) });
});

exports.deadlines = handle(async (req, res) => {
  const placed = await StudentAssignment.findOne({ student: req.user._id, isActive: true });
  const groups = await StudyGroup.find({ members: req.user._id }).select('name');
  const scopes = [`user:${req.user._id}`, ...groups.map((g) => `group:${g._id}`), ...(placed ? [`section:${placed.section}`] : [])];
  const sectionFilter = placed ? { section: placed.section, isPublished: true }
    : req.user.role === 'teacher' ? { teacher: req.user._id } : null;
  const [assignments, items] = await Promise.all([
    sectionFilter ? Assignment.find(sectionFilter).select('title dueDate').limit(100) : [],
    Item.find({ kind: { $in: ['session', 'exam', 'office'] }, scope: { $in: scopes }, at: { $ne: null } }).limit(100)
  ]);
  const events = [
    ...assignments.map((a) => ({ title: a.title, at: a.dueDate, type: 'Assignment due' })),
    ...items.filter((i) => i.kind !== 'office' || i.people.some((p) => String(p.user) === String(req.user._id)))
      .map((i) => ({ title: i.title, at: i.at, type: { session: 'Study session', exam: 'Exam', office: 'Office hour' }[i.kind] }))
  ].sort((a, b) => a.at - b.at);
  res.json({ success: true, events });
});

// Study material written by AI. If it is busy we say so rather than invent filler.
const AI_TOOLS = {
  explain: (t) => `Explain "${t}" to a college student three ways. Return only JSON {"simple": string, "exam": string, "example": string}. "exam" is a 5-mark answer, "example" a worked example.`,
  cards: (t) => `Make 8 revision flashcards on "${t}". Return only a JSON array of {"front": string, "back": string}.`,
  formula: (t) => `List the key formulas and definitions for "${t}". Return only JSON {"sheet": string} as short plain-text lines.`,
  coach: (t, answer) => `Question: ${t}\nStudent answer: ${answer}\nGive feedback as an examiner. Return only JSON {"score": number out of 10, "good": [strings], "missing": [strings], "tip": string}.`,
  quiz: (t) => `Write 5 multiple-choice questions on "${t}". Return only a JSON array of {"question": string, "options": [4 strings], "answer": 0-3}.`
};

exports.ai = handle(async (req, res) => {
  const build = AI_TOOLS[req.params.tool];
  const topic = String(req.body.topic || '').trim().slice(0, 500);
  if (!build || !topic) return fail(res, 400, 'Enter a topic first');
  try {
    let result = await generateJSON(build(topic, String(req.body.answer || '').slice(0, 4000)));
    if (req.params.tool === 'quiz') result = sanitizeQuestions(result);
    return res.json({ success: true, result });
  } catch (error) {
    console.error('AI tool failed:', error.message);
    return fail(res, 503, 'The AI is unavailable right now. Try again in a minute.');
  }
});
