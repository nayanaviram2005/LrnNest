const express = require('express');
const router = express.Router();
const {
  getStudentDashboard,
  getMyAssignment,
  getMySubjects,
  getMyProgress,
  getSubjectDetails,
  updateProgress,
  saveNote,
  getMyNotes,
  getNoteById,
  deleteNote
} = require('../controllers/studentController');

const { authenticate, authorize } = require('../middleware/auth');

// All routes require student authentication
router.use(authenticate);
router.use(authorize('student'));

// Dashboard and overview
router.get('/dashboard', getStudentDashboard);

// Student's assignment (section, teachers, etc.)
router.get('/assignment', getMyAssignment);

// Student's subjects
router.get('/subjects', getMySubjects);
router.get('/subjects/:subjectId', getSubjectDetails);

// Student's progress
router.get('/progress', getMyProgress);
router.post('/progress', updateProgress);

// Student's notes
router.post('/notes', saveNote);
router.get('/notes', getMyNotes);
router.get('/notes/:noteId', getNoteById);
router.delete('/notes/:noteId', deleteNote);

module.exports = router;
