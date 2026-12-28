const express = require('express');
const router = express.Router();
const {
  getTeacherDashboard,
  getMyAssignments,
  getMyStudents,
  getStudentProgress,
  getSubjectProgress,
  getSectionProgress,
  getSectionStudentsWithProgress
} = require('../controllers/teacherController');

const { authenticate, authorize } = require('../middleware/auth');

// All routes require teacher authentication
router.use(authenticate);
router.use(authorize('teacher'));

// Dashboard and overview
router.get('/dashboard', getTeacherDashboard);

// Teacher's assignments (sections and subjects)
router.get('/assignments', getMyAssignments);

// Students assigned to teacher
router.get('/students', getMyStudents);
router.get('/students/:studentId/progress', getStudentProgress);

// Progress by subject
router.get('/subjects/:subjectId/progress', getSubjectProgress);

// Progress by section
router.get('/sections/:sectionId/progress', getSectionProgress);

// Students with progress metrics for a section
router.get('/sections/:sectionId/students', getSectionStudentsWithProgress);

module.exports = router;
