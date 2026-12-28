const express = require('express');
const router = express.Router();
const {
  uploadResource,
  createLinkResource,
  getResources,
  downloadResource,
  deleteResource,
  assignResource
} = require('../controllers/resourceController');
const { authenticate, authorize } = require('../middleware/auth');
const upload = require('../middleware/upload');

router.use(authenticate);

// Upload file resource
router.post('/upload', authorize('teacher'), upload.single('resource'), uploadResource);

// Create link resource
router.post('/link', authorize('teacher'), createLinkResource);

// Get resources
router.get('/', getResources);

// Download resource
router.get('/:id/download', downloadResource);

// Assign resource to students
router.post('/:id/assign', authorize('teacher'), assignResource);

// Delete resource
router.delete('/:id', authorize('teacher'), deleteResource);

module.exports = router;
