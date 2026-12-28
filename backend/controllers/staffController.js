// Teacher tools and college-level views.
const Item = require('../models/Item');
const Mistake = require('../models/Mistake');
const Notification = require('../models/Notification');
const PointEvent = require('../models/PointEvent');
const StudentAssignment = require('../models/StudentAssignment');
const Submission = require('../models/Submission');
const Assignment = require('../models/Assignment');
const TeacherAssignment = require('../models/TeacherAssignment');
const TopicProgress = require('../models/TopicProgress');
const Branch = require('../models/Branch');
const College = require('../models/College');
require('../models/Subject');
require('../models/Section');
const { mySyllabi } = require('./studyController');
const { teachesSection, studentIdsInSections } = require('../utils/access');
const { suspiciousPairs, DAY } = require('../services/study');

const fail = (res, status, message) => res.status(status).json({ success: false, message });
const handle = (fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (error) {
    console.error('Staff tool error:', error);
    res.status(500).json({ success: false, message: 'Something went wrong' });
  }
};

// Every route here works on a section the person actually teaches.
const sectionGuard = (fn) => handle(async (req, res) => {
  const sectionId = req.params.sectionId || req.body.sectionId;
  if (!(await teachesSection(req.user, sectionId))) return fail(res, 403, 'You do not teach this section');
  return fn(req, res, sectionId);
});

exports.sections = handle(async (req, res) => {
  const filter = req.user.role === 'admin' ? {} : { teacher: req.user._id };
  const rows = await TeacherAssignment.find({ ...filter, isActive: true }).populate('section', 'name').populate('subject', 'name');
  res.json({
    success: true,
    sections: rows.filter((r) => r.section && r.subject).map((r) => ({ sectionId: r.section._id, section: r.section.name, subjectId: r.subject._id, subject: r.subject.name }))
  });
});

exports.coverage = sectionGuard(async (req, res, sectionId) => {
  const subjects = (await TeacherAssignment.find({ section: sectionId, isActive: true, ...(req.user.role === 'teacher' && { teacher: req.user._id }) })).map((t) => String(t.subject));
  const syllabi = (await mySyllabi(req.user)).filter((s) => subjects.includes(String(s.subject)));
  const taught = await Item.find({ kind: 'taught', scope: `section:${sectionId}` }).lean();
  res.json({
    success: true,
    subjects: syllabi.map((s) => ({ name: s.name, modules: s.modules.map((m) => ({ title: m.title, topics: m.topics })) })),
    taught: taught.map((t) => t.key)
  });
});

exports.nudge = sectionGuard(async (req, res, sectionId) => {
  const message = String(req.body.message || '').trim().slice(0, 500);
  const topic = String(req.body.topic || '').trim();
  if (!message) return fail(res, 400, 'Write a message first');
  let students = (await studentIdsInSections(sectionId)).map(String);
  if (topic) {
    const done = new Set((await TopicProgress.find({ topic, student: { $in: students } })).map((d) => String(d.student)));
    students = students.filter((id) => !done.has(id));
  }
  if (students.length) {
    await Notification.createNotification({ recipients: students, type: 'general', title: `From ${req.user.name}`, message, link: '/progress' });
  }
  res.json({ success: true, sent: students.length });
});

// Which topics and questions the class gets wrong most.
exports.heatmap = sectionGuard(async (req, res, sectionId) => {
  const students = await studentIdsInSections(sectionId);
  const [mistakes, done] = await Promise.all([
    Mistake.find({ user: { $in: students } }).lean(),
    TopicProgress.find({ student: { $in: students } }).lean()
  ]);
  const topics = new Map();
  const questions = new Map();
  mistakes.forEach((m) => {
    const t = topics.get(m.topic) || { topic: m.topic, students: new Set() };
    t.students.add(String(m.user));
    topics.set(m.topic, t);
    const q = questions.get(m.question) || { question: m.question, topic: m.topic, students: 0 };
    q.students += 1;
    questions.set(m.question, q);
  });
  const finished = new Map();
  done.forEach((d) => finished.set(d.topic, (finished.get(d.topic) || 0) + 1));
  const size = students.length || 1;
  res.json({
    success: true,
    size: students.length,
    topics: [...topics.values()].map((t) => ({ topic: t.topic, wrong: t.students.size, percent: Math.round((t.students.size / size) * 100), finished: finished.get(t.topic) || 0 })).sort((a, b) => b.wrong - a.wrong).slice(0, 20),
    // Missed by most of the class: probably a badly worded question.
    flagged: [...questions.values()].filter((q) => q.students >= 2 && q.students / size >= 0.7).slice(0, 10)
  });
});

// Hints at copied quiz answers. A teacher decides; nothing is penalised automatically.
exports.answerSharing = sectionGuard(async (req, res, sectionId) => {
  const assignments = await Assignment.find({ section: sectionId, ...(req.user.role === 'teacher' && { teacher: req.user._id }) }).select('title');
  const flags = [];
  for (const a of assignments) {
    const subs = await Submission.find({ assignment: a._id, status: { $ne: 'draft' } }).populate('student', 'name');
    suspiciousPairs(subs.filter((s) => s.student && s.submittedAt).map((s) => ({ name: s.student.name, at: s.submittedAt, answers: s.answers.map((x) => x.answer) })))
      .forEach((f) => flags.push({ ...f, assignment: a.title }));
  }
  res.json({ success: true, flags });
});

// Engagement by branch. Counts only: no student is named.
exports.insights = handle(async (req, res) => {
  const weekAgo = new Date(Date.now() - 7 * DAY);
  const [colleges, branches, placed, events] = await Promise.all([
    College.find().select('name'),
    Branch.find().select('name college'),
    StudentAssignment.find({ isActive: true }).select('student branch'),
    PointEvent.find({ createdAt: { $gte: weekAgo } }).select('user points')
  ]);
  const earned = new Map();
  events.forEach((e) => earned.set(String(e.user), (earned.get(String(e.user)) || 0) + e.points));
  const collegeName = new Map(colleges.map((c) => [String(c._id), c.name]));
  res.json({
    success: true,
    branches: branches.map((b) => {
      const students = placed.filter((p) => String(p.branch) === String(b._id)).map((p) => String(p.student));
      const active = students.filter((s) => earned.has(s));
      return {
        college: collegeName.get(String(b.college)),
        branch: b.name,
        students: students.length,
        // Tiny groups would identify people, so their averages are withheld.
        active: students.length >= 3 ? active.length : null,
        average: students.length >= 3 ? Math.round(students.reduce((n, s) => n + (earned.get(s) || 0), 0) / students.length) : null
      };
    })
  });
});
