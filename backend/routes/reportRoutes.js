const express = require('express');
const router = express.Router();
const reportController = require('../controllers/reportController');
const { protect } = require('../middleware/auth');
const { requireSectionStaff } = require('../utils/access');

// Student report
router.get('/student', protect, requireSectionStaff, reportController.getStudentReport);

// Section analytics report
router.get('/section', protect, requireSectionStaff, reportController.getSectionReport);

// Comparative report (student vs class)
router.get('/comparative', protect, requireSectionStaff, reportController.getComparativeReport);

// Periodic analytics (weekly/monthly)
router.get('/analytics', protect, requireSectionStaff, reportController.getPeriodicAnalytics);

// Export CSV
router.get('/export/csv', protect, requireSectionStaff, reportController.exportStudentDataCSV);

module.exports = router;
