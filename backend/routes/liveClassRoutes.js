const express = require('express');
const router = express.Router();
const liveClassController = require('../controllers/liveClassController');
const { protect } = require('../middleware/auth');

// Create/Schedule live class
router.post('/', protect, liveClassController.createLiveClass);

// Get teacher's live classes
router.get('/teacher', protect, liveClassController.getTeacherLiveClasses);

// Get live class details
router.get('/student', protect, liveClassController.getStudentLiveClasses);
router.get('/:classId', protect, liveClassController.getLiveClassDetails);

// Start live class
router.post('/:classId/start', protect, liveClassController.startLiveClass);

// End live class
router.post('/:classId/end', protect, liveClassController.endLiveClass);

// Join live class
router.post('/:classId/join', protect, liveClassController.joinLiveClass);

// Leave live class
router.post('/:classId/leave', protect, liveClassController.leaveLiveClass);

// Get attendance
router.get('/:classId/attendance', protect, liveClassController.getAttendance);

// Share resource
router.post('/:classId/share-resource', protect, liveClassController.shareResource);

// Update live class
router.put('/:classId', protect, liveClassController.updateLiveClass);

// Delete/Cancel live class
router.delete('/:classId', protect, liveClassController.deleteLiveClass);

module.exports = router;
