const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const {
  getSettings,
  updateSettings,
  updateCategory,
  resetSettings,
  toggleQuickAction,
  togglePinnedSection,
  updateWidgetOrder,
  toggleWidgetVisibility
} = require('../controllers/settingsController');

// All routes require authentication
router.use(authMiddleware);

// Get user's dashboard settings
router.get('/', getSettings);

// Update all settings
router.put('/', updateSettings);

// Update specific category
router.put('/category/:category', updateCategory);

// Reset to defaults
router.post('/reset', resetSettings);

// Quick actions
router.post('/quick-actions/toggle', toggleQuickAction);

// Pinned sections
router.post('/pinned-sections/toggle', togglePinnedSection);

// Widget management
router.put('/widgets/order', updateWidgetOrder);
router.post('/widgets/toggle', toggleWidgetVisibility);

module.exports = router;
