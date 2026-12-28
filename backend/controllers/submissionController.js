const mongoose = require('mongoose');
const Assignment = require('../models/Assignment');
const Submission = require('../models/Submission');
const points = require('../services/points');
const { sectionOfStudent } = require('../utils/access');

const fail = (res, status, message) => res.status(status).json({ success: false, message });
const normalise = (s) => String(s ?? '').trim().toLowerCase();
const AUTO = ['multiple-choice', 'true-false', 'short-answer'];

// @route POST /api/assignments/:id/submit
exports.submit = async (req, res) => {
  try {
    const assignment = mongoose.isValidObjectId(req.params.id) && await Assignment.findById(req.params.id);
    const section = await sectionOfStudent(req.user._id);
    if (!assignment || !assignment.isPublished || !section || !section.equals(assignment.section)) {
      return fail(res, 404, 'Assignment not found');
    }
    const late = assignment.dueDate < new Date();
    if (late && !assignment.allowLateSubmission) return fail(res, 400, 'The due date has passed');

    const existing = await Submission.findOne({ assignment: assignment._id, student: req.user._id });
    if (existing && existing.status !== 'draft') return fail(res, 400, 'You have already submitted this');

    const given = new Map((req.body.answers || []).map((a) => [String(a.questionId), String(a.answer ?? '').slice(0, 5000)]));
    const textSubmission = String(req.body.textSubmission || '').slice(0, 20000);
    if (assignment.questions.length ? given.size === 0 : !textSubmission.trim()) {
      return fail(res, 400, 'Write or choose an answer before submitting');
    }

    const autoGradable = assignment.questions.length > 0 &&
      assignment.questions.every((q) => AUTO.includes(q.type) && q.correctAnswer);

    let score = 0;
    const answers = assignment.questions.map((q) => {
      const answer = given.get(String(q._id)) || '';
      if (!autoGradable) return { questionId: q._id, answer };
      const isCorrect = normalise(answer) === normalise(q.correctAnswer);
      if (isCorrect) score += q.points;
      return { questionId: q._id, answer, isCorrect, pointsAwarded: isCorrect ? q.points : 0 };
    });

    const submission = existing || new Submission({ assignment: assignment._id, student: req.user._id });
    Object.assign(submission, {
      section,
      answers,
      textSubmission,
      score,
      totalMarks: assignment.totalMarks,
      isLate: late,
      status: autoGradable ? 'graded' : 'submitted',
      submittedAt: new Date()
    });
    await submission.save();

    // Effort counts first; accuracy adds a bonus.
    const bonus = autoGradable && assignment.totalMarks ? Math.round(Math.min(1, score / assignment.totalMarks) * 30) : 0;
    const earned = await points.award(req.user._id, 'submission', (late ? 10 : 20) + bonus, `submission:${assignment._id}`, assignment.title);

    return res.status(201).json({
      success: true,
      earned,
      graded: autoGradable,
      score: autoGradable ? score : null,
      totalMarks: assignment.totalMarks
    });
  } catch (error) {
    if (error.code === 11000) return fail(res, 400, 'You have already submitted this');
    console.error('Submit error:', error);
    return fail(res, 500, 'Could not submit. Please try again.');
  }
};
