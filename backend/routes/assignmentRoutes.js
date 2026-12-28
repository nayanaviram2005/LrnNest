const express = require('express');
const router = express.Router();
const {
  createAssignment,
  getMyAssignments,
  getAssignmentById,
  updateAssignment,
  publishAssignment,
  deleteAssignment,
  getAssignmentsBySection,
  getAssignmentSubmissions,
  gradeSubmission,
  autoGradeQuiz,
  getStudentAssignments
} = require('../controllers/assignmentController');
const { authenticate, authorize } = require('../middleware/auth');

// All routes require authentication
router.use(authenticate);

// Student routes
router.get('/student', authorize('student'), getStudentAssignments);
router.post('/:id/submit', authorize('student'), require('../controllers/submissionController').submit);

// Teacher routes
router.post('/', authorize('teacher'), createAssignment);
router.get('/my-assignments', authorize('teacher'), getMyAssignments);
router.put('/:id', authorize('teacher'), updateAssignment);
router.patch('/:id/publish', authorize('teacher'), publishAssignment);
router.delete('/:id', authorize('teacher'), deleteAssignment);

// Grading routes
router.get('/:id/submissions', authorize('teacher'), getAssignmentSubmissions);
router.put('/submissions/:submissionId/grade', authorize('teacher'), gradeSubmission);
router.post('/:id/auto-grade', authorize('teacher'), autoGradeQuiz);

// Shared routes
router.get('/section/:sectionId', getAssignmentsBySection);
router.get('/:id', getAssignmentById);

module.exports = router;
