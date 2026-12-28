const express = require('express');
const router = express.Router();
const {
  // College management
  createCollege,
  getAllColleges,
  getCollegeById,
  updateCollege,
  deleteCollege,
  
  // Branch management
  createBranch,
  getBranchesByCollege,
  getBranchById,
  updateBranch,
  deleteBranch,
  
  // Academic Year management
  createAcademicYear,
  getAcademicYearsByBranch,
  getAcademicYearById,
  updateAcademicYear,
  deleteAcademicYear,
  
  // Section management
  getSectionsByAcademicYear,
  getSectionById,
  updateSection,
  deleteSection,
  
  // Subject management
  createSubject,
  getSubjectsByBranchAndYear,
  getSubjectById,
  updateSubject,
  deleteSubject,
  addChapterToSubject,
  updateChapter,
  deleteChapter,
  
  // Teacher Assignment management
  assignTeacherToSection,
  getTeacherAssignments,
  getTeachersBySection,
  removeTeacherAssignment,
  
  // Student Assignment management
  assignStudentToSection,
  getStudentAssignments,
  getStudentsBySection,
  removeStudentAssignment,
  linkStudentAccounts,
  
  // Bulk Subject operations
  parseSubjectList,
  createBulkSubjects
} = require('../controllers/academicController');

const { authenticate, authorize } = require('../middleware/auth');
const upload = require('../middleware/upload');

// All routes require admin authentication
router.use(authenticate);
router.use(authorize('admin'));

// College routes
router.post('/colleges', createCollege);
router.get('/colleges', getAllColleges);
router.get('/colleges/:id', getCollegeById);
router.put('/colleges/:id', updateCollege);
router.delete('/colleges/:id', deleteCollege);

// Branch routes
router.post('/branches', createBranch);
router.get('/branches/college/:collegeId', getBranchesByCollege);
router.get('/branches/:id', getBranchById);
router.put('/branches/:id', updateBranch);
router.delete('/branches/:id', deleteBranch);

// Academic Year routes
router.post('/years', createAcademicYear);
router.get('/years/branch/:branchId', getAcademicYearsByBranch);
router.get('/years/:id', getAcademicYearById);
router.put('/years/:id', updateAcademicYear);
router.delete('/years/:id', deleteAcademicYear);

// Section routes
router.get('/sections/year/:academicYearId', getSectionsByAcademicYear);
router.get('/sections/:id', getSectionById);
router.put('/sections/:id', updateSection);
router.delete('/sections/:id', deleteSection);

// Subject routes
router.post('/subjects', createSubject);
router.get('/subjects/branch/:branchId/year/:yearId', getSubjectsByBranchAndYear);
router.get('/subjects/:id', getSubjectById);
router.put('/subjects/:id', updateSubject);
router.delete('/subjects/:id', deleteSubject);
router.post('/subjects/:id/chapters', addChapterToSubject);
router.put('/subjects/:id/chapters/:chapterId', updateChapter);
router.delete('/subjects/:id/chapters/:chapterId', deleteChapter);

// Teacher Assignment routes
router.post('/assignments/teachers', assignTeacherToSection);
router.get('/assignments/teachers/:teacherId', getTeacherAssignments);
router.get('/assignments/sections/:sectionId/teachers', getTeachersBySection);
router.delete('/assignments/teachers/:assignmentId', removeTeacherAssignment);

// Student Assignment routes
router.post('/assignments/students', assignStudentToSection);
router.get('/assignments/students/:studentId', getStudentAssignments);
router.get('/assignments/sections/:sectionId/students', getStudentsBySection);
router.delete('/assignments/students/:assignmentId', removeStudentAssignment);
router.post('/assignments/students/:assignmentId/link', linkStudentAccounts);

// Bulk Subject routes
router.post('/subjects/parse', upload.single('subjectList'), parseSubjectList);
router.post('/subjects/bulk', createBulkSubjects);

module.exports = router;
