const express = require('express');
const router = express.Router();
const { chat, getWeakAreas, getSuggestions, getStudyStreak } = require('../controllers/chirpGPTController');
const { authenticate } = require('../middleware/auth');

// All routes require authentication
router.use(authenticate);

// Chat with ChirpGPT
router.post('/chat', chat);

// Get weak areas analysis (students only)
router.get('/analysis', getWeakAreas);

// Get intelligent content suggestions for toast notifications
router.post('/suggest', getSuggestions);

// Get study streak for motivation
router.get('/streak/:subjectId?', getStudyStreak);

module.exports = router;
