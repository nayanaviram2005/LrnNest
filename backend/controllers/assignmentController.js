const Assignment = require('../models/Assignment');
const Submission = require('../models/Submission');
const TeacherAssignment = require('../models/TeacherAssignment');
const { getGridFSBucket } = require('../config/gridfs');
const { Readable } = require('stream');
const { sectionOfStudent, teachesSection } = require('../utils/access');

// Students never receive the answer key before they have submitted.
const withoutAnswers = (assignment) => {
  const plain = typeof assignment.toObject === 'function' ? assignment.toObject() : assignment;
  return { ...plain, questions: (plain.questions || []).map(({ correctAnswer, ...q }) => q) };
};

// @desc    Create assignment or quiz
// @route   POST /api/assignments
// @access  Private (Teacher)
exports.createAssignment = async (req, res) => {
  try {
    const teacherId = req.user._id;
    const {
      title,
      description,
      type,
      subjectId,
      sectionId,
      moduleId,
      questions,
      totalMarks,
      dueDate,
      allowLateSubmission,
      difficultyLevel
    } = req.body;

    // Verify teacher teaches this subject-section combination
    
    const teacherAssignment = await TeacherAssignment.findOne({
      teacher: teacherId,
      subject: subjectId,
      section: sectionId,
      isActive: true
    });
    
    if (teacherAssignment) {
    }

    if (!teacherAssignment) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to create assignments for this section'
      });
    }
    

    const assignment = await Assignment.create({
      title,
      description,
      type,
      teacher: teacherId,
      subject: subjectId,
      section: sectionId,
      module: moduleId || null,
      questions: questions || [],
      totalMarks,
      dueDate,
      allowLateSubmission: allowLateSubmission || false,
      difficultyLevel: difficultyLevel || 'medium'
    });

    await assignment.populate('subject section');
    

    res.status(201).json({
      success: true,
      message: `${type === 'quiz' ? 'Quiz' : 'Assignment'} created successfully`,
      assignment
    });
  } catch (error) {
    console.error('Error creating assignment:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Get all assignments for a teacher
// @route   GET /api/assignments/my-assignments
// @access  Private (Teacher)
exports.getMyAssignments = async (req, res) => {
  try {
    const teacherId = req.user._id;
    const { type, subjectId, sectionId } = req.query;

    const query = { teacher: teacherId };
    if (type) query.type = type;
    if (subjectId) query.subject = subjectId;
    if (sectionId) query.section = sectionId;

    const assignments = await Assignment.find(query)
      .populate('subject section')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      count: assignments.length,
      assignments
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Get assignment by ID
// @route   GET /api/assignments/:id
// @access  Private
exports.getAssignmentById = async (req, res) => {
  try {
    const assignment = await Assignment.findById(req.params.id)
      .populate('teacher subject section');

    if (!assignment) {
      return res.status(404).json({
        success: false,
        message: 'Assignment not found'
      });
    }

    // Check authorization
    const userId = req.user._id;
    const userRole = req.user.role;

    if (userRole === 'teacher' && assignment.teacher._id.toString() !== String(userId)) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to view this assignment'
      });
    }

    if (userRole === 'student') {
      const section = await sectionOfStudent(userId);
      if (!assignment.isPublished || String(section) !== String(assignment.section._id)) {
        return res.status(404).json({ success: false, message: 'Assignment not found' });
      }
    }

    res.json({
      success: true,
      assignment: userRole === 'student' ? withoutAnswers(assignment) : assignment
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Update assignment
// @route   PUT /api/assignments/:id
// @access  Private (Teacher - owner only)
exports.updateAssignment = async (req, res) => {
  try {
    const teacherId = req.user._id;
    const assignment = await Assignment.findById(req.params.id);

    if (!assignment) {
      return res.status(404).json({
        success: false,
        message: 'Assignment not found'
      });
    }

    // Check if teacher owns this assignment
    if (assignment.teacher.toString() !== String(teacherId)) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this assignment'
      });
    }

    // Don't allow updates if already published (except for some fields)
    if (assignment.isPublished) {
      const allowedUpdates = ['description', 'dueDate', 'allowLateSubmission'];
      const updates = Object.keys(req.body);
      const isValidUpdate = updates.every(update => allowedUpdates.includes(update));

      if (!isValidUpdate) {
        return res.status(400).json({
          success: false,
          message: 'Cannot modify core fields of published assignment'
        });
      }
    }

    Object.assign(assignment, req.body);
    await assignment.save();
    await assignment.populate('subject section');

    res.json({
      success: true,
      message: 'Assignment updated successfully',
      assignment
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Publish assignment
// @route   PATCH /api/assignments/:id/publish
// @access  Private (Teacher - owner only)
exports.publishAssignment = async (req, res) => {
  try {
    const teacherId = req.user._id;
    const assignment = await Assignment.findById(req.params.id);

    if (!assignment) {
      return res.status(404).json({
        success: false,
        message: 'Assignment not found'
      });
    }

    if (assignment.teacher.toString() !== String(teacherId)) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized'
      });
    }

    if (assignment.isPublished) {
      return res.status(400).json({
        success: false,
        message: 'Assignment is already published'
      });
    }

    assignment.isPublished = true;
    assignment.publishedAt = Date.now();
    await assignment.save();
    await require('./notificationController').createAssignmentNotification(assignment);

    res.json({
      success: true,
      message: 'Assignment published successfully',
      assignment
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Delete assignment
// @route   DELETE /api/assignments/:id
// @access  Private (Teacher - owner only)
exports.deleteAssignment = async (req, res) => {
  try {
    const teacherId = req.user._id;
    const assignment = await Assignment.findById(req.params.id);

    if (!assignment) {
      return res.status(404).json({
        success: false,
        message: 'Assignment not found'
      });
    }

    if (assignment.teacher.toString() !== String(teacherId)) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized'
      });
    }

    // Check if there are submissions
    const submissionCount = await Submission.countDocuments({
      assignment: assignment._id,
      status: { $ne: 'draft' }
    });

    if (submissionCount > 0) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete assignment with existing submissions'
      });
    }

    await assignment.deleteOne();

    res.json({
      success: true,
      message: 'Assignment deleted successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Get assignments for a section (for students)
// @route   GET /api/assignments/section/:sectionId
// @access  Private (Student/Teacher)
exports.getAssignmentsBySection = async (req, res) => {
  try {
    const { sectionId } = req.params;
    const { subjectId, type } = req.query;

    const allowed = req.user.role === 'student'
      ? String(await sectionOfStudent(req.user._id)) === sectionId
      : await teachesSection(req.user, sectionId);
    if (!allowed) {
      return res.status(403).json({ success: false, message: 'Not authorized for this section' });
    }

    const query = {
      section: sectionId,
      isPublished: true
    };

    if (subjectId) query.subject = subjectId;
    if (type) query.type = type;

    const assignments = await Assignment.find(query)
      .populate('teacher subject')
      .sort({ dueDate: 1 });

    res.json({
      success: true,
      count: assignments.length,
      assignments: req.user.role === 'student' ? assignments.map(withoutAnswers) : assignments
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Get submissions for an assignment
// @route   GET /api/assignments/:id/submissions
// @access  Private (Teacher - owner only)
exports.getAssignmentSubmissions = async (req, res) => {
  try {
    const teacherId = req.user._id;
    const assignment = await Assignment.findById(req.params.id);

    if (!assignment) {
      return res.status(404).json({
        success: false,
        message: 'Assignment not found'
      });
    }

    if (assignment.teacher.toString() !== String(teacherId)) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized'
      });
    }

    const submissions = await Submission.find({
      assignment: assignment._id,
      status: { $ne: 'draft' }
    })
      .populate('student', 'name email')
      .sort({ submittedAt: -1 });

    // Calculate statistics
    const totalSubmissions = submissions.length;
    const gradedSubmissions = submissions.filter(s => s.status === 'graded').length;
    const pendingGrading = submissions.filter(s => s.status === 'submitted').length;
    const averageScore = gradedSubmissions > 0
      ? Math.round(submissions
          .filter(s => s.status === 'graded')
          .reduce((sum, s) => sum + (s.score / s.totalMarks * 100), 0) / gradedSubmissions)
      : 0;

    res.json({
      success: true,
      statistics: {
        totalSubmissions,
        gradedSubmissions,
        pendingGrading,
        averageScore
      },
      submissions
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Grade a submission
// @route   PUT /api/assignments/submissions/:submissionId/grade
// @access  Private (Teacher)
exports.gradeSubmission = async (req, res) => {
  try {
    const teacherId = req.user._id;
    const { score, feedback, answers } = req.body;

    const submission = await Submission.findById(req.params.submissionId)
      .populate('assignment');

    if (!submission) {
      return res.status(404).json({
        success: false,
        message: 'Submission not found'
      });
    }

    // Check if teacher owns the assignment
    if (submission.assignment.teacher.toString() !== String(teacherId)) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized'
      });
    }

    // Update submission with grades
    submission.score = score;
    submission.feedback = feedback || '';
    submission.status = 'graded';

    // If answers with individual grading provided (for quiz questions)
    if (answers && Array.isArray(answers)) {
      submission.answers = answers;
    }

    await submission.save();
    await submission.populate('student', 'name email');

    res.json({
      success: true,
      message: 'Submission graded successfully',
      submission
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Get student assignments with their submissions
// @route   GET /api/assignments/student
// @access  Private (Student)
exports.getStudentAssignments = async (req, res) => {
  try {
    const studentId = req.user._id;
    const StudentAssignment = require('../models/StudentAssignment');

    // Get student's section
    const studentAssignment = await StudentAssignment.findOne({
      student: studentId,
      isActive: true
    });

    if (!studentAssignment) {
      return res.json({
        success: true,
        assignments: []
      });
    }

    // Get all published assignments for this section
    const assignments = await Assignment.find({
      section: studentAssignment.section,
      isPublished: true
    })
      .populate('subject section teacher', 'name')
      .sort({ dueDate: 1 });

    // Get submissions for this student
    const submissions = await Submission.find({
      student: studentId,
      assignment: { $in: assignments.map(a => a._id) }
    });

    // Map submissions to assignments
    const assignmentsWithSubmissions = assignments.map(assignment => {
      const submission = submissions.find(
        s => s.assignment.toString() === assignment._id.toString()
      );
      
      return {
        ...withoutAnswers(assignment),
        submission: submission ? {
          status: submission.status,
          grade: submission.score,
          submittedAt: submission.submittedAt,
          feedback: submission.feedback
        } : null
      };
    });

    res.json({
      success: true,
      assignments: assignmentsWithSubmissions
    });
  } catch (error) {
    console.error('Error fetching student assignments:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Auto-grade quiz submission
// @route   POST /api/assignments/:id/auto-grade
// @access  Private (Teacher)
exports.autoGradeQuiz = async (req, res) => {
  try {
    const teacherId = req.user._id;
    const assignment = await Assignment.findById(req.params.id);

    if (!assignment) {
      return res.status(404).json({
        success: false,
        message: 'Assignment not found'
      });
    }

    if (assignment.teacher.toString() !== String(teacherId)) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized'
      });
    }

    if (assignment.type !== 'quiz') {
      return res.status(400).json({
        success: false,
        message: 'Auto-grading is only available for quizzes'
      });
    }

    // Get all submitted but ungraded submissions
    const submissions = await Submission.find({
      assignment: assignment._id,
      status: 'submitted'
    });

    let gradedCount = 0;

    for (const submission of submissions) {
      let totalScore = 0;

      // Grade each answer
      const gradedAnswers = submission.answers.map(answer => {
        const question = assignment.questions.id(answer.questionId);
        if (!question) return answer;

        const isCorrect = answer.answer.trim().toLowerCase() === 
                         question.correctAnswer.trim().toLowerCase();
        const pointsAwarded = isCorrect ? question.points : 0;

        totalScore += pointsAwarded;

        return {
          ...answer.toObject(),
          isCorrect,
          pointsAwarded
        };
      });

      submission.answers = gradedAnswers;
      submission.score = totalScore;
      submission.status = 'graded';
      await submission.save();
      gradedCount++;
    }

    res.json({
      success: true,
      message: `Auto-graded ${gradedCount} submission(s)`,
      gradedCount
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};
