const crypto = require('crypto');
const mongoose = require('mongoose');
const Syllabus = require('../models/Syllabus');
const Subject = require('../models/Subject');
const StudentAssignment = require('../models/StudentAssignment');
const StudentProgress = require('../models/StudentProgress');
const TeacherAssignment = require('../models/TeacherAssignment');
const TopicProgress = require('../models/TopicProgress');
const points = require('../services/points');
const { generateJSON } = require('../services/gemini');
const { sanitizeQuestions } = require('../services/quizEngine');
const { recordMistake } = require('../services/study');

const fail = (res, status, message) => res.status(status).json({ success: false, message });

const handle = (fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (error) {
    console.error('Learning error:', error);
    res.status(500).json({ success: false, message: 'Something went wrong' });
  }
};

// { read, edit } rights on a syllabus.
const rightsFor = async (user, syllabus) => {
  const owner = String(syllabus.uploadedBy) === String(user._id);
  if (syllabus.accountType === 'personal') return { read: owner, edit: owner };
  if (user.role === 'admin') return { read: true, edit: true };
  if (user.role === 'teacher') {
    const teaches = Boolean(await TeacherAssignment.exists({ teacher: user._id, subject: syllabus.subject, isActive: true }));
    return { read: teaches, edit: teaches };
  }
  const assignment = await StudentAssignment.findOne({ student: user._id, isActive: true });
  const subject = assignment && await Subject.findOne({ _id: syllabus.subject, branch: assignment.branch, academicYear: assignment.academicYear });
  return { read: Boolean(subject), edit: false };
};

const loadSyllabus = async (req, res, need = 'read') => {
  const syllabus = mongoose.isValidObjectId(req.params.id) && await Syllabus.findById(req.params.id);
  if (!syllabus || !(await rightsFor(req.user, syllabus))[need]) {
    fail(res, 404, 'Syllabus not found');
    return null;
  }
  return syllabus;
};

const countTopics = (syllabus) => syllabus.modules.reduce((n, m) => n + m.topics.length, 0);

exports.getSyllabus = handle(async (req, res) => {
  const syllabus = await loadSyllabus(req, res);
  if (!syllabus) return;
  const done = await TopicProgress.find({ student: req.user._id, syllabus: syllabus._id }).lean();
  const { edit } = await rightsFor(req.user, syllabus);
  res.json({
    success: true,
    syllabus,
    canEdit: edit,
    completed: done.map((d) => `${d.moduleId}:${d.topic}`)
  });
});

exports.setTopic = handle(async (req, res) => {
  const syllabus = await loadSyllabus(req, res);
  if (!syllabus) return;
  const { moduleId, topic, done } = req.body;
  const module = syllabus.modules.id(moduleId);
  if (!module || !module.topics.includes(topic)) return fail(res, 400, 'Unknown topic');

  const key = { student: req.user._id, syllabus: syllabus._id, moduleId: module._id, topic };
  let earned = 0;
  if (done) {
    await TopicProgress.updateOne(key, { $setOnInsert: key }, { upsert: true });
    earned = await points.award(req.user._id, 'topic_completed', 10, `topic:${syllabus._id}:${module._id}:${topic}`, topic);
  } else {
    await TopicProgress.deleteOne(key);
  }

  const total = countTopics(syllabus);
  const count = await TopicProgress.countDocuments({ student: req.user._id, syllabus: syllabus._id });
  const percentage = total ? Math.min(100, Math.round((count / total) * 100)) : 0;

  if (syllabus.accountType === 'academic' && req.user.role === 'student') {
    const assignment = await StudentAssignment.findOne({ student: req.user._id, isActive: true });
    if (assignment) {
      await StudentProgress.updateOne(
        { student: req.user._id, subject: syllabus.subject, section: assignment.section },
        { $set: { overallCompletionPercentage: percentage, lastActivityDate: new Date() } },
        { upsert: true }
      );
    }
  }
  res.json({ success: true, earned, percentage });
});

// Fix a wrongly split module.
exports.updateModule = handle(async (req, res) => {
  const syllabus = await loadSyllabus(req, res, 'edit');
  if (!syllabus) return;
  const module = syllabus.modules.id(req.params.moduleId);
  if (!module) return fail(res, 404, 'Module not found');

  if (Array.isArray(req.body.topics)) {
    const topics = [...new Set(req.body.topics.map((t) => String(t).trim().slice(0, 140)).filter(Boolean))].slice(0, 40);
    module.topics = topics;
    await TopicProgress.deleteMany({ syllabus: syllabus._id, moduleId: module._id, topic: { $nin: topics } });
  }
  if (req.body.title) module.title = String(req.body.title).trim().slice(0, 120);
  await syllabus.save();
  res.json({ success: true, syllabus });
});

// Practice quizzes: answers stay on the server until the student submits.
const pending = new Map();
const QUIZ_TTL = 30 * 60 * 1000;

exports.practiceQuiz = handle(async (req, res) => {
  const topic = String(req.body.topic || '').trim().slice(0, 200);
  const subject = String(req.body.subject || '').trim().slice(0, 100);
  if (!topic) return fail(res, 400, 'Choose a topic first');

  let questions;
  try {
    questions = sanitizeQuestions(await generateJSON(
      `Write 5 multiple-choice questions for a college student on "${topic}"${subject ? ` (subject: ${subject})` : ''}.\n` +
      'Return only a JSON array of objects {"question": string, "options": [4 strings], "answer": index of the correct option 0-3}.'
    ));
  } catch (error) {
    console.error('Practice quiz generation failed:', error.message);
  }
  if (!questions?.length) return fail(res, 503, 'The AI quiz writer is unavailable right now. Try again in a minute.');

  for (const [id, quiz] of pending) if (Date.now() - quiz.at > QUIZ_TTL) pending.delete(id);
  const quizId = crypto.randomUUID();
  pending.set(quizId, { user: String(req.user._id), topic, questions, at: Date.now() });
  res.json({ success: true, quizId, questions: questions.map(({ question, options }) => ({ question, options })) });
});

exports.submitPracticeQuiz = handle(async (req, res) => {
  const quiz = pending.get(req.body.quizId);
  if (!quiz || quiz.user !== String(req.user._id)) return fail(res, 404, 'This quiz has expired. Start a new one.');
  pending.delete(req.body.quizId);

  const choices = Array.isArray(req.body.choices) ? req.body.choices : [];
  const answers = quiz.questions.map((q) => q.answer);
  const correct = answers.filter((a, i) => a === choices[i]).length;
  await Promise.all(quiz.questions.map((q, i) => (q.answer === choices[i] ? null : recordMistake(req.user._id, quiz.topic, q))));
  const day = new Date().toISOString().slice(0, 10);
  const earned = await points.award(req.user._id, 'practice_quiz', correct * 3, `practice:${quiz.topic}:${day}`, quiz.topic);
  res.json({ success: true, correct, total: answers.length, answers, earned });
});
