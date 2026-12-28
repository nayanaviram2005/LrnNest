const StudentProgress = require('../models/StudentProgress');
const Submission = require('../models/Submission');
const Assignment = require('../models/Assignment');
const User = require('../models/User');
const Section = require('../models/Section');
const Subject = require('../models/Subject');

// Get detailed student report
exports.getStudentReport = async (req, res) => {
  try {
    const { studentId, sectionId, subjectId } = req.query;

    if (!studentId || !sectionId) {
      return res.status(400).json({
        success: false,
        message: 'Student ID and Section ID are required'
      });
    }

    // Get student info
    const student = await User.findById(studentId).select('name email');
    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student not found'
      });
    }

    // Get section info
    const section = await Section.findById(sectionId)
      .populate('branch')
      .populate('academicYear');

    // Get progress data
    const progressQuery = { student: studentId, section: sectionId };
    if (subjectId) progressQuery.subject = subjectId;

    const progressData = await StudentProgress.find(progressQuery)
      .populate('subject', 'name code');

    // Get submissions
    const assignments = await Assignment.find({
      section: sectionId,
      isPublished: true,
      ...(subjectId ? { subject: subjectId } : {})
    }).select('_id');

    const submissions = await Submission.find({
      student: studentId,
      assignment: { $in: assignments.map(a => a._id) }
    })
      .populate('assignment', 'title type totalMarks dueDate subject')
      .populate('assignment.subject', 'name')
      .sort({ submittedAt: -1 });

    // Calculate statistics
    const stats = {
      totalSubjects: progressData.length,
      averageProgress: progressData.length > 0
        ? progressData.reduce((sum, p) => sum + (p.overallCompletionPercentage || 0), 0) / progressData.length
        : 0,
      totalAssignments: submissions.filter(s => s.assignment?.type === 'assignment').length,
      totalQuizzes: submissions.filter(s => s.assignment?.type === 'quiz').length,
      averageAssignmentScore: 0,
      averageQuizScore: 0,
      submissionRate: 0
    };

    // Calculate average scores
    const gradedAssignments = submissions.filter(s => s.status === 'graded' && s.assignment?.type === 'assignment');
    if (gradedAssignments.length > 0) {
      stats.averageAssignmentScore = gradedAssignments.reduce((sum, s) => 
        sum + (s.score / s.assignment.totalMarks * 100), 0
      ) / gradedAssignments.length;
    }

    const gradedQuizzes = submissions.filter(s => s.status === 'graded' && s.assignment?.type === 'quiz');
    if (gradedQuizzes.length > 0) {
      stats.averageQuizScore = gradedQuizzes.reduce((sum, s) => 
        sum + (s.score / s.assignment.totalMarks * 100), 0
      ) / gradedQuizzes.length;
    }

    const totalAssignmentsCount = assignments.length;
    stats.submissionRate = totalAssignmentsCount > 0
      ? (submissions.length / totalAssignmentsCount * 100)
      : 0;

    res.json({
      success: true,
      report: {
        student,
        section,
        stats,
        progress: progressData,
        submissions,
        generatedAt: new Date()
      }
    });
  } catch (error) {
    console.error('Error generating student report:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate student report',
      error: error.message
    });
  }
};

// Get section analytics report
exports.getSectionReport = async (req, res) => {
  try {
    const { sectionId, subjectId, startDate, endDate } = req.query;

    if (!sectionId) {
      return res.status(400).json({
        success: false,
        message: 'Section ID is required'
      });
    }

    // Get section info
    const section = await Section.findById(sectionId)
      .populate('branch')
      .populate('academicYear');

    // Get all students in section
    const students = await StudentProgress.distinct('student', { section: sectionId });

    // Get progress data
    const progressQuery = { section: sectionId };
    if (subjectId) progressQuery.subject = subjectId;

    const progressData = await StudentProgress.find(progressQuery)
      .populate('student', 'name email')
      .populate('subject', 'name code');

    // Get assignments
    const assignmentQuery = {
      section: sectionId,
      isPublished: true,
      ...(subjectId ? { subject: subjectId } : {})
    };

    if (startDate) assignmentQuery.createdAt = { $gte: new Date(startDate) };
    if (endDate) {
      assignmentQuery.createdAt = assignmentQuery.createdAt || {};
      assignmentQuery.createdAt.$lte = new Date(endDate);
    }

    const assignments = await Assignment.find(assignmentQuery)
      .populate('subject', 'name');

    // Get submissions
    const submissions = await Submission.find({
      assignment: { $in: assignments.map(a => a._id) }
    }).populate('student', 'name');

    // Calculate section statistics
    const stats = {
      totalStudents: students.length,
      totalAssignments: assignments.filter(a => a.type === 'assignment').length,
      totalQuizzes: assignments.filter(a => a.type === 'quiz').length,
      averageProgress: progressData.length > 0
        ? progressData.reduce((sum, p) => sum + (p.overallCompletionPercentage || 0), 0) / progressData.length
        : 0,
      submissionRate: 0,
      averageScore: 0,
      topPerformers: [],
      strugglingStudents: [],
      subjectWisePerformance: []
    };

    // Calculate submission rate
    const totalPossibleSubmissions = assignments.length * students.length;
    stats.submissionRate = totalPossibleSubmissions > 0
      ? (submissions.length / totalPossibleSubmissions * 100)
      : 0;

    // Calculate average score
    const gradedSubmissions = submissions.filter(s => s.status === 'graded');
    if (gradedSubmissions.length > 0) {
      stats.averageScore = gradedSubmissions.reduce((sum, s) => {
        const assignment = assignments.find(a => a._id.toString() === s.assignment.toString());
        return sum + (assignment ? (s.score / assignment.totalMarks * 100) : 0);
      }, 0) / gradedSubmissions.length;
    }

    // Calculate per-student averages for rankings
    const studentStats = {};
    progressData.forEach(p => {
      const studentId = p.student._id.toString();
      if (!studentStats[studentId]) {
        studentStats[studentId] = {
          student: p.student,
          totalProgress: 0,
          count: 0,
          averageProgress: 0
        };
      }
      studentStats[studentId].totalProgress += p.overallCompletionPercentage || 0;
      studentStats[studentId].count += 1;
    });

    Object.keys(studentStats).forEach(studentId => {
      studentStats[studentId].averageProgress = 
        studentStats[studentId].totalProgress / studentStats[studentId].count;
    });

    // Top performers (top 5)
    stats.topPerformers = Object.values(studentStats)
      .sort((a, b) => b.averageProgress - a.averageProgress)
      .slice(0, 5)
      .map(s => ({
        student: s.student,
        averageProgress: Math.round(s.averageProgress * 100) / 100
      }));

    // Struggling students (bottom 5 with < 50% progress)
    stats.strugglingStudents = Object.values(studentStats)
      .filter(s => s.averageProgress < 50)
      .sort((a, b) => a.averageProgress - b.averageProgress)
      .slice(0, 5)
      .map(s => ({
        student: s.student,
        averageProgress: Math.round(s.averageProgress * 100) / 100
      }));

    // Subject-wise performance
    const subjectMap = {};
    progressData.forEach(p => {
      const subjectId = p.subject._id.toString();
      if (!subjectMap[subjectId]) {
        subjectMap[subjectId] = {
          subject: p.subject,
          totalProgress: 0,
          count: 0
        };
      }
      subjectMap[subjectId].totalProgress += p.overallCompletionPercentage || 0;
      subjectMap[subjectId].count += 1;
    });

    stats.subjectWisePerformance = Object.values(subjectMap).map(s => ({
      subject: s.subject,
      averageProgress: Math.round((s.totalProgress / s.count) * 100) / 100,
      studentCount: s.count
    }));

    res.json({
      success: true,
      report: {
        section,
        stats,
        progressData,
        assignments,
        submissions,
        generatedAt: new Date()
      }
    });
  } catch (error) {
    console.error('Error generating section report:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate section report',
      error: error.message
    });
  }
};

// Get comparative report (student vs class average)
exports.getComparativeReport = async (req, res) => {
  try {
    const { studentId, sectionId, subjectId } = req.query;

    if (!studentId || !sectionId) {
      return res.status(400).json({
        success: false,
        message: 'Student ID and Section ID are required'
      });
    }

    // Get student data
    const studentProgress = await StudentProgress.find({
      student: studentId,
      section: sectionId,
      ...(subjectId ? { subject: subjectId } : {})
    }).populate('subject', 'name');

    // Get class average data
    const classProgress = await StudentProgress.find({
      section: sectionId,
      ...(subjectId ? { subject: subjectId } : {})
    });

    // Calculate comparisons
    const comparison = {
      student: {
        averageProgress: studentProgress.length > 0
          ? studentProgress.reduce((sum, p) => sum + (p.overallCompletionPercentage || 0), 0) / studentProgress.length
          : 0
      },
      class: {
        averageProgress: classProgress.length > 0
          ? classProgress.reduce((sum, p) => sum + (p.overallCompletionPercentage || 0), 0) / classProgress.length
          : 0
      },
      subjectWise: []
    };

    // Subject-wise comparison
    const studentSubjectMap = {};
    studentProgress.forEach(p => {
      const subjectId = p.subject._id.toString();
      studentSubjectMap[subjectId] = {
        subject: p.subject,
        studentProgress: p.overallCompletionPercentage || 0
      };
    });

    const classSubjectMap = {};
    classProgress.forEach(p => {
      const subjectId = p.subject._id.toString();
      if (!classSubjectMap[subjectId]) {
        classSubjectMap[subjectId] = {
          total: 0,
          count: 0
        };
      }
      classSubjectMap[subjectId].total += p.overallCompletionPercentage || 0;
      classSubjectMap[subjectId].count += 1;
    });

    Object.keys(studentSubjectMap).forEach(subjectId => {
      const classData = classSubjectMap[subjectId];
      comparison.subjectWise.push({
        subject: studentSubjectMap[subjectId].subject,
        studentProgress: studentSubjectMap[subjectId].studentProgress,
        classAverage: classData ? classData.total / classData.count : 0,
        difference: studentSubjectMap[subjectId].studentProgress - 
          (classData ? classData.total / classData.count : 0)
      });
    });

    res.json({
      success: true,
      comparison
    });
  } catch (error) {
    console.error('Error generating comparative report:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate comparative report',
      error: error.message
    });
  }
};

// Export student data as CSV
exports.exportStudentDataCSV = async (req, res) => {
  try {
    const { sectionId, subjectId } = req.query;

    if (!sectionId) {
      return res.status(400).json({
        success: false,
        message: 'Section ID is required'
      });
    }

    // Get progress data
    const progressQuery = { section: sectionId };
    if (subjectId) progressQuery.subject = subjectId;

    const progressData = await StudentProgress.find(progressQuery)
      .populate('student', 'name email')
      .populate('subject', 'name code');

    // Generate CSV
    const csvRows = [];
    csvRows.push(['Student Name', 'Email', 'Subject', 'Completion %', 'Chapters Completed', 'Chapters Tracked']);

    progressData.forEach(p => {
      const completedModules = p.chapterProgress.filter(c => c.completionPercentage >= 100).length;
      csvRows.push([
        p.student?.name || 'N/A',
        p.student?.email || 'N/A',
        p.subject?.name || 'N/A',
        Math.round(p.overallCompletionPercentage || 0),
        completedModules,
        p.chapterProgress.length
      ]);
    });

    // Quote every cell and neutralise spreadsheet formulas.
    const cell = (v) => `"${String(v).replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"`;
    const csvContent = csvRows.map(row => row.map(cell).join(',')).join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="student-report-${Date.now()}.csv"`);
    res.send(csvContent);
  } catch (error) {
    console.error('Error exporting CSV:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to export CSV',
      error: error.message
    });
  }
};

// Get weekly/monthly analytics
exports.getPeriodicAnalytics = async (req, res) => {
  try {
    const { sectionId, period = 'week' } = req.query;

    if (!sectionId) {
      return res.status(400).json({
        success: false,
        message: 'Section ID is required'
      });
    }

    const now = new Date();
    let startDate;

    if (period === 'week') {
      startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    } else if (period === 'month') {
      startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    } else {
      return res.status(400).json({
        success: false,
        message: 'Invalid period. Use "week" or "month"'
      });
    }

    // Get assignments created in period
    const assignments = await Assignment.find({
      section: sectionId,
      createdAt: { $gte: startDate, $lte: now }
    }).populate('subject', 'name');

    // Get submissions in period
    const submissions = await Submission.find({
      assignment: { $in: assignments.map(a => a._id) },
      submittedAt: { $gte: startDate, $lte: now }
    });

    // Get progress updates (approximate by checking current progress)
    const progressData = await StudentProgress.find({
      section: sectionId,
      updatedAt: { $gte: startDate, $lte: now }
    });

    const analytics = {
      period,
      startDate,
      endDate: now,
      assignmentsCreated: assignments.length,
      quizzesCreated: assignments.filter(a => a.type === 'quiz').length,
      submissionsReceived: submissions.length,
      averageSubmissionTime: 0,
      activeStudents: new Set(submissions.map(s => s.student.toString())).size,
      progressUpdates: progressData.length,
      dailyBreakdown: []
    };

    // Calculate average submission time
    const submissionsWithTime = submissions.filter(s => {
      const assignment = assignments.find(a => a._id.toString() === s.assignment.toString());
      return assignment && assignment.createdAt;
    });

    if (submissionsWithTime.length > 0) {
      const totalTime = submissionsWithTime.reduce((sum, s) => {
        const assignment = assignments.find(a => a._id.toString() === s.assignment.toString());
        return sum + (new Date(s.submittedAt) - new Date(assignment.createdAt));
      }, 0);
      analytics.averageSubmissionTime = Math.round(totalTime / submissionsWithTime.length / (1000 * 60 * 60)); // hours
    }

    res.json({
      success: true,
      analytics
    });
  } catch (error) {
    console.error('Error generating periodic analytics:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate analytics',
      error: error.message
    });
  }
};

module.exports = exports;
