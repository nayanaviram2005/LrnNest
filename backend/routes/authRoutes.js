const express = require('express');
const router = express.Router();
const passport = require('../config/passport');
const {
  register,
  login,
  getMe,
  logout,
  createAcademicAccount,
  createTeacher,
  getUsers,
  googleCallback
} = require('../controllers/authController');
const { authenticate, authorize } = require('../middleware/auth');

// Public routes
router.post('/register', register);
router.post('/login', login);

// Google OAuth routes
router.get('/google',
  passport.authenticate('google', { scope: ['profile', 'email'] })
);

router.get('/google/callback',
  passport.authenticate('google', { failureRedirect: '/login/student', session: false }),
  googleCallback
);

// Protected routes
router.get('/me', authenticate, getMe);
router.post('/logout', authenticate, logout);
router.get('/users', authenticate, authorize('admin'), getUsers);
router.post('/create-teacher', authenticate, authorize('admin'), createTeacher);

// Admin only routes
router.post('/create-academic-account', authenticate, authorize('admin'), createAcademicAccount);

module.exports = router;
