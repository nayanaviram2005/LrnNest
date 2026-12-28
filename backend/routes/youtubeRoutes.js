const express = require('express');
const router = express.Router();
const { getTranscript } = require('../controllers/youtubeController');
const { searchVideos } = require('../controllers/youtubeSearch');
const { authenticate, authorize } = require('../middleware/auth');

// All routes require authentication
router.use(authenticate);

// Search YouTube videos (students and teachers)
router.post('/search', authorize('student', 'teacher'), searchVideos);

// Get video transcript (students and teachers)
router.post('/transcript', authorize('student', 'teacher'), getTranscript);

module.exports = router;
