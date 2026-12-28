// Study groups, leaderboards, topic learning and the user's own profile.
const express = require('express');
const groups = require('../controllers/groupController');
const boards = require('../controllers/leaderboardController');
const learn = require('../controllers/learnController');
const User = require('../models/User');
const { authenticate } = require('../middleware/auth');

const router = express.Router();
router.use(['/groups', '/leaderboard', '/learn', '/profile'], authenticate);

router.get('/groups/mine', groups.mine);
router.get('/groups/discover', groups.discover);
router.post('/groups', groups.create);
router.post('/groups/join', groups.joinByCode);
router.get('/groups/:id', groups.details);
router.post('/groups/:id/join', groups.join);
router.post('/groups/:id/leave', groups.leave);

router.get('/leaderboard', boards.leaderboard);
router.get('/leaderboard/me', boards.me);

router.get('/learn/syllabi/:id', learn.getSyllabus);
router.post('/learn/syllabi/:id/topics', learn.setTopic);
router.put('/learn/syllabi/:id/modules/:moduleId', learn.updateModule);
router.post('/learn/quiz', learn.practiceQuiz);
router.post('/learn/quiz/submit', learn.submitPracticeQuiz);

router.put('/profile', async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    const name = String(req.body.name || '').trim();
    if (name) user.name = name.slice(0, 80);
    // College accounts are managed by the admin; personal and teacher-less users set their own.
    if (typeof req.body.college === 'string' && user.role === 'student' && user.accountType === 'personal') {
      user.college = req.body.college.trim().slice(0, 120);
    }
    if (typeof req.body.leaderboardAnonymous === 'boolean') user.leaderboardAnonymous = req.body.leaderboardAnonymous;
    await user.save();
    res.json({ success: true, user: user.toAuthJSON() });
  } catch (error) {
    console.error('Profile error:', error);
    res.status(500).json({ success: false, message: 'Could not save your profile' });
  }
});

module.exports = router;
