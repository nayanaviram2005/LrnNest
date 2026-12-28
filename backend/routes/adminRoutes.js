const express = require('express');
const router = express.Router();
const {
  getDashboardStats,
  getAllUsers,
  getUsersByRole,
  updateUser,
  toggleUserStatus,
  deleteUser
} = require('../controllers/adminController');
const { authenticate, authorize } = require('../middleware/auth');

// All routes require admin authentication
router.use(authenticate);
router.use(authorize('admin'));

// Get dashboard statistics
router.get('/stats', getDashboardStats);

// Get all users
router.get('/users', getAllUsers);

// Get users by role
router.get('/users/:role', getUsersByRole);

// Convenience route for getting teachers
router.get('/teachers', (req, res, next) => {
  req.params.role = 'teacher';
  getUsersByRole(req, res, next);
});

// Update user
router.put('/users/:id', updateUser);

// Toggle user active/inactive status
router.put('/users/:id/toggle-status', toggleUserStatus);

// Delete user
router.delete('/users/:id', deleteUser);

module.exports = router;
