const express = require('express');
const router = express.Router();
const {
  generateNotes,
  generateAssessment,
  evaluateAssessment,
  logActivity,
  getActivityAnalytics,
  getLearningSummary,
  getDetailedProgress
} = require('../controllers/aiContentController');
const { protect } = require('../middleware/auth');

// All routes require authentication
router.use(protect);

// @route   POST /api/ai-content/generate-notes
// @desc    Generate AI study notes for a topic
// @access  Private (Student)
router.post('/generate-notes', generateNotes);

// @route   POST /api/ai-content/generate-assessment
// @desc    Generate AI assessment/quiz for a topic
// @access  Private (Student)
router.post('/generate-assessment', generateAssessment);

// @route   POST /api/ai-content/evaluate-assessment
// @desc    Evaluate and grade student's assessment submission
// @access  Private (Student)
router.post('/evaluate-assessment', evaluateAssessment);

// @route   POST /api/ai-content/log-activity
// @desc    Log student content consumption activity
// @access  Private (Student)
router.post('/log-activity', logActivity);

// @route   GET /api/ai-content/analytics/:subjectId?
// @desc    Get student activity analytics (all subjects or specific)
// @access  Private (Student)
router.get('/analytics/:subjectId?', getActivityAnalytics);

// @route   GET /api/ai-content/learning-summary
// @desc    Get subject-wise learning summary for dashboard
// @access  Private (Student)
router.get('/learning-summary', getLearningSummary);

// @route   GET /api/ai-content/progress/:subjectId
// @desc    Get detailed progress with topic counts for a subject
// @access  Private (Student)
router.get('/progress/:subjectId', getDetailedProgress);

module.exports = router;
