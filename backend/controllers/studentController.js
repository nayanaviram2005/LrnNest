const StudentAssignment = require('../models/StudentAssignment');
const TeacherAssignment = require('../models/TeacherAssignment');
const StudentProgress = require('../models/StudentProgress');
const Subject = require('../models/Subject');
const StudentNote = require('../models/StudentNote');

exports.getStudentDashboard = async (req, res) => {
  try {
    const studentId = req.user._id;

    // Get student's assignment
    const assignment = await StudentAssignment.findOne({
      student: studentId,
      isActive: true
    }).populate('section academicYear branch college linkedPersonalAccount');

    if (!assignment) {
      return res.json({
        success: true,
        stats: {
          totalSubjects: 0,
          overallProgress: 0,
          achievements: 0
        },
        assignment: null
      });
    }

    // Get subjects for this section
    const subjects = await Subject.find({
      branch: assignment.branch._id,
      academicYear: assignment.academicYear._id,
      isActive: true
    });

    // Get progress
    const progressRecords = await StudentProgress.find({
      student: studentId,
      section: assignment.section._id
    });

    // Calculate overall progress
    const overallProgress = progressRecords.length > 0
      ? Math.round(progressRecords.reduce((sum, p) => sum + p.overallCompletionPercentage, 0) / progressRecords.length)
      : 0;

    // Count achievements (placeholder)
    const achievements = 0;

    res.json({
      success: true,
      stats: {
        totalSubjects: subjects.length,
        overallProgress,
        achievements
      },
      assignment: {
        section: assignment.section.name,
        branch: assignment.branch.name,
        college: assignment.college.name,
        year: assignment.academicYear.year,
        rollNumber: assignment.rollNumber,
        accountType: assignment.linkedPersonalAccount ? 'academic (linked)' : 'academic'
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getMyAssignment = async (req, res) => {
  try {
    const studentId = req.user._id;

    const assignment = await StudentAssignment.findOne({
      student: studentId,
      isActive: true
    }).populate('section academicYear branch college linkedPersonalAccount');

    if (!assignment) {
      return res.status(404).json({ success: false, message: 'No assignment found' });
    }

    // Get teachers for this section
    const teachers = await TeacherAssignment.find({
      section: assignment.section._id,
      isActive: true
    }).populate('teacher subject');

    res.json({
      success: true,
      assignment,
      teachers
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getMySubjects = async (req, res) => {
  try {
    const studentId = req.user._id;

    const assignment = await StudentAssignment.findOne({
      student: studentId,
      isActive: true
    }).populate('academicYear branch');

    if (!assignment) {
      return res.json({ success: true, subjects: [] });
    }

    // Get subjects for this branch and year
    const subjects = await Subject.find({
      branch: assignment.branch._id,
      academicYear: assignment.academicYear._id,
      isActive: true
    }).populate('academicYear branch');

    // Get progress for each subject
    const progressRecords = await StudentProgress.find({
      student: studentId,
      section: assignment.section,
      subject: { $in: subjects.map(s => s._id) }
    });

    // Map progress to subjects
    const subjectsWithProgress = subjects.map(subject => {
      const progress = progressRecords.find(p => p.subject.toString() === subject._id.toString());
      return {
        ...subject.toObject(),
        progress: progress ? {
          completionPercentage: progress.overallCompletionPercentage,
          correctAnswers: progress.correctAnswers,
          totalQuestions: progress.totalQuestions
        } : null
      };
    });

    res.json({ success: true, subjects: subjectsWithProgress });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getMyProgress = async (req, res) => {
  try {
    const studentId = req.user._id;

    const assignment = await StudentAssignment.findOne({
      student: studentId,
      isActive: true
    });

    if (!assignment) {
      return res.json({ success: true, progress: [] });
    }

    const progress = await StudentProgress.find({
      student: studentId,
      section: assignment.section
    }).populate('subject section');

    res.json({ success: true, progress });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getSubjectDetails = async (req, res) => {
  try {
    const studentId = req.user._id;
    const { subjectId } = req.params;

    // Verify student has access to this subject
    const assignment = await StudentAssignment.findOne({
      student: studentId,
      isActive: true
    }).populate('academicYear branch');

    if (!assignment) {
      return res.status(404).json({ success: false, message: 'No assignment found' });
    }

    const subject = await Subject.findOne({
      _id: subjectId,
      branch: assignment.branch._id,
      academicYear: assignment.academicYear._id,
      isActive: true
    }).populate('academicYear branch');

    if (!subject) {
      return res.status(404).json({ success: false, message: 'Subject not found or access denied' });
    }

    // Get progress for this subject
    const progress = await StudentProgress.findOne({
      student: studentId,
      subject: subjectId,
      section: assignment.section
    });

    res.json({
      success: true,
      subject,
      progress
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateProgress = async (req, res) => {
  try {
    const studentId = req.user._id;
    const { subjectId, chapterId, chapterName, correct, incorrect, completionPercentage } = req.body;

    // Get student's assignment
    const assignment = await StudentAssignment.findOne({
      student: studentId,
      isActive: true
    });

    if (!assignment) {
      return res.status(404).json({ success: false, message: 'No assignment found' });
    }

    // Find or create progress record
    let progress = await StudentProgress.findOne({
      student: studentId,
      subject: subjectId,
      section: assignment.section
    });

    if (!progress) {
      progress = new StudentProgress({
        student: studentId,
        subject: subjectId,
        section: assignment.section,
        totalQuestions: 0,
        correctAnswers: 0,
        incorrectAnswers: 0,
        overallCompletionPercentage: 0,
        chapterProgress: []
      });
    }

    // Update chapter progress
    if (chapterId && chapterName) {
      progress.updateChapterProgress(chapterId, chapterName, correct || 0, incorrect || 0);
    } else {
      // Update overall progress
      progress.totalQuestions += (correct || 0) + (incorrect || 0);
      progress.correctAnswers += (correct || 0);
      progress.incorrectAnswers += (incorrect || 0);
    }

    // Update completion percentage if provided
    if (completionPercentage !== undefined) {
      progress.overallCompletionPercentage = completionPercentage;
    }

    await progress.save();

    res.json({ success: true, progress });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

// @desc    Save note (including video transcripts)
// @route   POST /api/student/notes
// @access  Private (Student)
exports.saveNote = async (req, res) => {
  try {
    const studentId = req.user._id;
    const {
      subjectId,
      title,
      content,
      source,
      module,
      topic,
      tags
    } = req.body;

    if (!subjectId || !title || !content) {
      return res.status(400).json({
        success: false,
        message: 'Subject, title, and content are required'
      });
    }

    // Verify student has access to this subject
    const assignment = await StudentAssignment.findOne({
      student: studentId,
      isActive: true
    }).populate('academicYear branch');

    if (!assignment) {
      return res.status(404).json({
        success: false,
        message: 'No assignment found'
      });
    }

    const subject = await Subject.findOne({
      _id: subjectId,
      branch: assignment.branch._id,
      academicYear: assignment.academicYear._id,
      isActive: true
    });

    if (!subject) {
      return res.status(404).json({
        success: false,
        message: 'Subject not found or access denied'
      });
    }

    // Create note
    const note = await StudentNote.create({
      student: studentId,
      subject: subjectId,
      title,
      content,
      source: source || { type: 'manual' },
      module,
      topic,
      tags,
      lastSyncedAt: new Date()
    });

    await note.populate('subject', 'name code');

    res.status(201).json({
      success: true,
      message: 'Note saved successfully',
      note
    });

  } catch (error) {
    console.error('Save note error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to save note',
      error: error.message
    });
  }
};

// @desc    Get all notes for a student
// @route   GET /api/student/notes
// @access  Private (Student)
exports.getMyNotes = async (req, res) => {
  try {
    const studentId = req.user._id;
    const { subjectId, limit = 50, skip = 0 } = req.query;

    const query = { student: studentId };
    if (subjectId) {
      query.subject = subjectId;
    }

    const notes = await StudentNote.find(query)
      .populate('subject', 'name code')
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip(parseInt(skip));

    const totalCount = await StudentNote.countDocuments(query);

    res.json({
      success: true,
      notes,
      count: notes.length,
      total: totalCount
    });

  } catch (error) {
    console.error('Get notes error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch notes',
      error: error.message
    });
  }
};

// @desc    Get single note
// @route   GET /api/student/notes/:noteId
// @access  Private (Student)
exports.getNoteById = async (req, res) => {
  try {
    const studentId = req.user._id;
    const { noteId } = req.params;

    const note = await StudentNote.findOne({
      _id: noteId,
      student: studentId
    }).populate('subject', 'name code');

    if (!note) {
      return res.status(404).json({
        success: false,
        message: 'Note not found'
      });
    }

    res.json({
      success: true,
      note
    });

  } catch (error) {
    console.error('Get note error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch note',
      error: error.message
    });
  }
};

// @desc    Delete note
// @route   DELETE /api/student/notes/:noteId
// @access  Private (Student)
exports.deleteNote = async (req, res) => {
  try {
    const studentId = req.user._id;
    const { noteId } = req.params;

    const note = await StudentNote.findOneAndDelete({
      _id: noteId,
      student: studentId
    });

    if (!note) {
      return res.status(404).json({
        success: false,
        message: 'Note not found'
      });
    }

    res.json({
      success: true,
      message: 'Note deleted successfully'
    });

  } catch (error) {
    console.error('Delete note error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete note',
      error: error.message
    });
  }
};
