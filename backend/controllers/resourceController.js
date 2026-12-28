const Resource = require('../models/Resource');
const { getGridFSBucket } = require('../config/gridfs');
const { Readable } = require('stream');

// @desc    Upload resource
// @route   POST /api/resources/upload
// @access  Private (Teacher)
exports.uploadResource = async (req, res) => {
  try {
    const { title, description, type, subjectId, sectionId, moduleId, tags, isPublic } = req.body;
    
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No file uploaded' });
    }

    const bucket = getGridFSBucket();
    const uploadStream = bucket.openUploadStream(req.file.originalname, {
      contentType: req.file.mimetype,
      metadata: { uploadedBy: req.user.id, type }
    });

    const readableStream = Readable.from(req.file.buffer);
    readableStream.pipe(uploadStream);

    uploadStream.on('finish', async () => {
      const resource = await Resource.create({
        title: title || req.file.originalname,
        description,
        type,
        uploadedBy: req.user.id,
        subject: subjectId || null,
        section: sectionId || null,
        module: moduleId || null,
        fileId: uploadStream.id,
        filename: req.file.originalname,
        contentType: req.file.mimetype,
        fileSize: req.file.size,
        tags: tags ? tags.split(',').map(t => t.trim()) : [],
        isPublic: isPublic === 'true'
      });

      await resource.populate('uploadedBy subject section');
      res.status(201).json({ success: true, resource });
    });

    uploadStream.on('error', (error) => {
      res.status(500).json({ success: false, message: 'Upload failed', error: error.message });
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error', error: error.message });
  }
};

// @desc    Create link resource
// @route   POST /api/resources/link
// @access  Private (Teacher)
exports.createLinkResource = async (req, res) => {
  try {
    const { title, description, url, subjectId, sectionId, moduleId, tags, isPublic } = req.body;
    
    const resource = await Resource.create({
      title,
      description,
      type: 'link',
      url,
      uploadedBy: req.user.id,
      subject: subjectId || null,
      section: sectionId || null,
      module: moduleId || null,
      tags: tags || [],
      isPublic: isPublic || false
    });

    await resource.populate('uploadedBy subject section');
    res.status(201).json({ success: true, resource });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error', error: error.message });
  }
};

// @desc    Get resources (with filters)
// @route   GET /api/resources
// @access  Private
exports.getResources = async (req, res) => {
  try {
    const { subjectId, type, tag } = req.query;
    
    const query = {};
    if (subjectId) query.subject = subjectId;
    if (type) query.type = type;
    if (tag) query.tags = tag;

    // Teachers see their own resources, students see public or assigned
    if (req.user.role === 'teacher') {
      query.uploadedBy = req.user.id;
    } else if (req.user.role === 'student') {
      query.$or = [
        { isPublic: true },
        { assignedStudents: req.user.id }
      ];
    }

    const resources = await Resource.find(query)
      .populate('uploadedBy', 'name')
      .populate('subject', 'name code')
      .sort({ createdAt: -1 });

    res.json({ success: true, count: resources.length, resources });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error', error: error.message });
  }
};

// @desc    Download resource
// @route   GET /api/resources/:id/download
// @access  Private
exports.downloadResource = async (req, res) => {
  try {
    const resource = await Resource.findById(req.params.id);
    
    if (!resource) {
      return res.status(404).json({ success: false, message: 'Resource not found' });
    }

    if (!resource.fileId) {
      return res.status(400).json({ success: false, message: 'No file to download' });
    }

    resource.downloads += 1;
    await resource.save();

    const bucket = getGridFSBucket();
    const downloadStream = bucket.openDownloadStream(resource.fileId);

    res.set({
      'Content-Type': resource.contentType,
      'Content-Disposition': `attachment; filename="${resource.filename}"`
    });

    downloadStream.pipe(res);
    downloadStream.on('error', (error) => {
      res.status(500).json({ success: false, message: 'Download failed', error: error.message });
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error', error: error.message });
  }
};

// @desc    Delete resource
// @route   DELETE /api/resources/:id
// @access  Private (Teacher - owner only)
exports.deleteResource = async (req, res) => {
  try {
    const resource = await Resource.findById(req.params.id);
    
    if (!resource) {
      return res.status(404).json({ success: false, message: 'Resource not found' });
    }

    if (resource.uploadedBy.toString() !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    if (resource.fileId) {
      const bucket = getGridFSBucket();
      await bucket.delete(resource.fileId);
    }

    await resource.deleteOne();
    res.json({ success: true, message: 'Resource deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error', error: error.message });
  }
};

// @desc    Assign resource to students
// @route   POST /api/resources/:id/assign
// @access  Private (Teacher)
exports.assignResource = async (req, res) => {
  try {
    const { studentIds } = req.body;
    const resource = await Resource.findById(req.params.id);
    
    if (!resource) {
      return res.status(404).json({ success: false, message: 'Resource not found' });
    }

    if (resource.uploadedBy.toString() !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    resource.assignedStudents = [...new Set([...resource.assignedStudents, ...studentIds])];
    await resource.save();

    res.json({ success: true, message: 'Resource assigned successfully', resource });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error', error: error.message });
  }
};
