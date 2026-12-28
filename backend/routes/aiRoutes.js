const express = require('express');
const router = express.Router();
const aiController = require('../controllers/aiController');
const { protect } = require('../middleware/auth');
const { requireSectionStaff } = require('../utils/access');

// Get AI insights for a student
router.get('/insights/student', protect, requireSectionStaff, aiController.getStudentInsights);

// Get AI insights for entire class
router.get('/insights/class', protect, requireSectionStaff, aiController.getClassInsights);

// Generate personalized learning path
router.get('/learning-path', protect, requireSectionStaff, aiController.generateLearningPath);

// Generate adaptive quiz
router.post('/generate-quiz', protect, aiController.generateAdaptiveQuiz);

// Get at-risk students
router.get(['/at-risk-students', '/insights/at-risk'], protect, requireSectionStaff, aiController.getAtRiskStudents);

module.exports = router;
