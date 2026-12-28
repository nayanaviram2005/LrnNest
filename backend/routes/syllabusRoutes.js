const express = require('express');
const router = express.Router();
const {
  uploadSyllabus,
  getMySyllabi,
  getSyllabusById,
  downloadSyllabus,
  assignTeacherToModule,
  getSyllabiBySubject,
  deleteSyllabus
} = require('../controllers/syllabusController');
const { authenticate } = require('../middleware/auth');
const upload = require('../middleware/upload');

// All routes require authentication
router.use(authenticate);

// Upload syllabus (with PDF file)
router.post('/upload', upload.single('syllabus'), uploadSyllabus);

// Get user's syllabi
router.get('/my-syllabi', getMySyllabi);

// Get syllabi by subject
router.get('/subject/:subjectId', getSyllabiBySubject);

// Get specific syllabus
router.get('/:id', getSyllabusById);

// Download syllabus PDF
router.get('/:id/download', downloadSyllabus);

// Assign teacher to module (admin only)
router.put('/:id/modules/:moduleId/assign-teacher', assignTeacherToModule);

// Delete syllabus
router.delete('/:id', deleteSyllabus);

module.exports = router;
