const Syllabus = require('../models/Syllabus');
const Subject = require('../models/Subject');
const { getGridFSBucket } = require('../config/gridfs');
const pdfParse = require('pdf-parse');
const mongoose = require('mongoose');
const { Readable } = require('stream');
const TeacherAssignment = require('../models/TeacherAssignment');
const { parseSyllabusText, splitTopics } = require('../services/syllabusParser');
const { generateJSON } = require('../services/gemini');

// Text is split by rules; the AI is only asked when the layout defeats them.
const parsePDFToModules = async (pdfBuffer) => {
  // A copy as Uint8Array: the bundled pdf.js misreads Node Buffers ("bad XRef entry")
  const { text } = await pdfParse(new Uint8Array(pdfBuffer));
  if (!text.trim()) throw new Error('This PDF has no selectable text (it looks scanned)');
  const parsed = parseSyllabusText(text);
  if (parsed.modules.length >= 2) return parsed;

  try {
    const ai = await generateJSON(
      'Split this college syllabus into its modules. Use only text from the document. Return only JSON ' +
      '{"modules":[{"title":string,"topics":[string]}]}.\n\n' + text.slice(0, 20000)
    );
    const modules = (ai.modules || []).map((m, i) => ({
      moduleNumber: i + 1,
      title: String(m.title || `Module ${i + 1}`).slice(0, 120),
      topics: (m.topics || []).map((t) => String(t).slice(0, 140)).filter(Boolean).slice(0, 40),
      content: (m.topics || []).join(', ').slice(0, 4000)
    })).filter((m) => m.topics.length);
    if (modules.length > parsed.modules.length) return { ...parsed, modules };
  } catch (error) {
    console.error('AI syllabus split unavailable:', error.message);
  }

  if (parsed.modules.length) return parsed;
  return {
    ...parsed,
    modules: [{ moduleNumber: 1, title: 'Course content', content: text.slice(0, 4000), topics: splitTopics(text.replace(/\n+/g, '; ').slice(0, 4000)) }]
  };
};

// @desc    Upload syllabus PDF
// @route   POST /api/syllabus/upload
// @access  Private
exports.uploadSyllabus = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No file uploaded'
      });
    }

    const { title, accountType, subjectId, branchId, yearId, section } = req.body;

    // Validate account type
    if (!['personal', 'academic'].includes(accountType)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid account type'
      });
    }

    // For academic syllabi, admin must provide subject info
    if (accountType === 'academic') {
      const teaches = req.user.role === 'teacher' && mongoose.isValidObjectId(subjectId) &&
        await TeacherAssignment.exists({ teacher: req.user._id, subject: subjectId, isActive: true });
      if (req.user.role !== 'admin' && !teaches) {
        return res.status(403).json({
          success: false,
          message: 'Only admins and the subject teacher can upload academic syllabi'
        });
      }

      if (!subjectId) {
        return res.status(400).json({
          success: false,
          message: 'Subject is required for academic syllabi'
        });
      }

      // Verify subject exists
      const subject = await Subject.findById(subjectId);
      if (!subject) {
        return res.status(404).json({
          success: false,
          message: 'Subject not found'
        });
      }
    }

    // For personal syllabi, only students with personal accounts can upload
    if (accountType === 'personal' && req.user.accountType !== 'personal') {
      return res.status(403).json({
        success: false,
        message: 'Personal syllabi can only be uploaded to personal student accounts'
      });
    }

    // Upload file to GridFS
    const bucket = getGridFSBucket();
    const uploadStream = bucket.openUploadStream(req.file.originalname, {
      contentType: req.file.mimetype,
      metadata: {
        uploadedBy: req.user.id,
        accountType
      }
    });

    const readableStream = Readable.from(req.file.buffer);
    readableStream.pipe(uploadStream);

    uploadStream.on('finish', async () => {
      try {
        // Create syllabus document
        const syllabus = await Syllabus.create({
          title: title || req.file.originalname,
          uploadedBy: req.user.id,
          accountType,
          subject: accountType === 'academic' ? subjectId : null,
          branch: accountType === 'academic' ? branchId : null,
          year: accountType === 'academic' ? yearId : null,
          section: accountType === 'academic' ? section : null,
          fileId: uploadStream.id,
          filename: req.file.originalname,
          contentType: req.file.mimetype,
          fileSize: req.file.size,
          parseStatus: 'parsing'
        });

        try {
          Object.assign(syllabus, await parsePDFToModules(req.file.buffer), { parseStatus: 'completed' });
        } catch (error) {
          syllabus.parseStatus = 'failed';
          syllabus.parseError = error.message;
        }
        await syllabus.save();

        res.status(201).json({
          success: true,
          message: syllabus.parseStatus === 'completed' ? 'Syllabus uploaded and split into modules.' : syllabus.parseError,
          syllabus
        });
      } catch (error) {
        res.status(500).json({
          success: false,
          message: 'Error creating syllabus document',
          error: error.message
        });
      }
    });

    uploadStream.on('error', (error) => {
      res.status(500).json({
        success: false,
        message: 'Error uploading file',
        error: error.message
      });
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Get syllabi for user
// @route   GET /api/syllabus/my-syllabi
// @access  Private
exports.getMySyllabi = async (req, res) => {
  try {
    const query = { uploadedBy: req.user.id };
    
    // Filter by account type if specified
    if (req.query.accountType) {
      query.accountType = req.query.accountType;
    }

    const syllabi = await Syllabus.find(query)
      .populate('subject', 'name code')
      .populate('branch', 'name')
      .populate('year', 'name')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: syllabi.length,
      syllabi
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Get syllabus by ID
// @route   GET /api/syllabus/:id
// @access  Private
exports.getSyllabusById = async (req, res) => {
  try {
    const syllabus = await Syllabus.findById(req.params.id)
      .populate('uploadedBy', 'name email')
      .populate('subject', 'name code')
      .populate('branch', 'name')
      .populate('year', 'name')
      .populate({
        path: 'modules.assignedTeacher',
        select: 'name email'
      });

    if (!syllabus) {
      return res.status(404).json({
        success: false,
        message: 'Syllabus not found'
      });
    }

    // Check authorization
    if (syllabus.accountType === 'personal' && 
        syllabus.uploadedBy._id.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to access this syllabus'
      });
    }

    res.status(200).json({
      success: true,
      syllabus
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Download syllabus PDF
// @route   GET /api/syllabus/:id/download
// @access  Private
exports.downloadSyllabus = async (req, res) => {
  try {
    const syllabus = await Syllabus.findById(req.params.id);

    if (!syllabus) {
      return res.status(404).json({
        success: false,
        message: 'Syllabus not found'
      });
    }

    // Check authorization
    if (syllabus.accountType === 'personal' && 
        syllabus.uploadedBy.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to download this syllabus'
      });
    }

    const bucket = getGridFSBucket();
    const downloadStream = bucket.openDownloadStream(syllabus.fileId);

    res.set({
      'Content-Type': syllabus.contentType,
      'Content-Disposition': `attachment; filename="${syllabus.filename}"`
    });

    downloadStream.pipe(res);

    downloadStream.on('error', (error) => {
      res.status(500).json({
        success: false,
        message: 'Error downloading file',
        error: error.message
      });
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Assign teacher to module
// @route   PUT /api/syllabus/:id/modules/:moduleId/assign-teacher
// @access  Private (Admin only)
exports.assignTeacherToModule = async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Only admins can assign teachers to modules'
      });
    }

    const { teacherId } = req.body;
    const { id, moduleId } = req.params;

    // Validate teacherId
    if (!teacherId) {
      return res.status(400).json({
        success: false,
        message: 'Teacher ID is required'
      });
    }

    // Validate ObjectIds
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid syllabus ID'
      });
    }

    if (!mongoose.Types.ObjectId.isValid(moduleId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid module ID'
      });
    }

    if (!mongoose.Types.ObjectId.isValid(teacherId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid teacher ID'
      });
    }

    const syllabus = await Syllabus.findById(id);

    if (!syllabus) {
      return res.status(404).json({
        success: false,
        message: 'Syllabus not found'
      });
    }

    if (syllabus.accountType !== 'academic') {
      return res.status(400).json({
        success: false,
        message: 'Can only assign teachers to academic syllabi'
      });
    }

    // Find module using id() method for subdocuments
    const module = syllabus.modules.id(moduleId);

    if (!module) {
      return res.status(404).json({
        success: false,
        message: 'Module not found in syllabus'
      });
    }

    // Assign teacher
    module.assignedTeacher = teacherId;
    await syllabus.save();

    // Populate and return updated syllabus
    const populatedSyllabus = await Syllabus.findById(id)
      .populate('modules.assignedTeacher', 'name email');

    res.status(200).json({
      success: true,
      message: 'Teacher assigned successfully',
      syllabus: populatedSyllabus
    });

  } catch (error) {
    console.error('Error in assignTeacherToModule:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Get syllabi by subject (for students in that subject)
// @route   GET /api/syllabus/subject/:subjectId
// @access  Private
exports.getSyllabiBySubject = async (req, res) => {
  try {
    const syllabi = await Syllabus.find({
      subject: req.params.subjectId,
      accountType: 'academic',
      parseStatus: 'completed'
    })
      .populate('uploadedBy', 'name')
      .populate({
        path: 'modules.assignedTeacher',
        select: 'name email'
      })
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: syllabi.length,
      syllabi
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Delete syllabus
// @route   DELETE /api/syllabus/:id
// @access  Private
exports.deleteSyllabus = async (req, res) => {
  try {
    const syllabus = await Syllabus.findById(req.params.id);

    if (!syllabus) {
      return res.status(404).json({
        success: false,
        message: 'Syllabus not found'
      });
    }

    // Check authorization
    if (syllabus.uploadedBy.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to delete this syllabus'
      });
    }

    // Delete file from GridFS
    const bucket = getGridFSBucket();
    await bucket.delete(syllabus.fileId);

    // Delete syllabus document
    await syllabus.deleteOne();

    res.status(200).json({
      success: true,
      message: 'Syllabus deleted successfully'
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};
