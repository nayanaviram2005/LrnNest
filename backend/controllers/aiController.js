const aiService = require('../services/aiService');
const StudentProgress = require('../models/StudentProgress');
const Submission = require('../models/Submission');
const Assignment = require('../models/Assignment');
const User = require('../models/User');
const StudentAssignment = require('../models/StudentAssignment');
const LiveClass = require('../models/LiveClass');

// Get AI insights for a specific student
exports.getStudentInsights = async (req, res) => {
  try {
    const { studentId, sectionId } = req.query;

    if (!studentId || !sectionId) {
      return res.status(400).json({
        success: false,
        message: 'Student ID and Section ID are required'
      });
    }

    // Get student info
    const student = await User.findById(studentId).select('name email');
    
    // Get progress data
    const progressData = await StudentProgress.find({
      student: studentId,
      section: sectionId
    }).populate('subject', 'name');

    // Get submissions
    const assignments = await Assignment.find({
      section: sectionId,
      isPublished: true
    });

    const submissions = await Submission.find({
      student: studentId,
      assignment: { $in: assignments.map(a => a._id) },
      status: 'graded'
    }).populate('assignment', 'type totalMarks');

    // Calculate metrics
    const averageProgress = progressData.length > 0
      ? progressData.reduce((sum, p) => sum + (p.overallCompletionPercentage || 0), 0) / progressData.length
      : 0;

    const assignmentSubmissions = submissions.filter(s => s.assignment?.type === 'assignment');
    const assignmentScore = assignmentSubmissions.length > 0
      ? assignmentSubmissions.reduce((sum, s) => 
          sum + (s.score / s.assignment.totalMarks * 100), 0
        ) / assignmentSubmissions.length
      : 0;

    const quizSubmissions = submissions.filter(s => s.assignment?.type === 'quiz');
    const quizScore = quizSubmissions.length > 0
      ? quizSubmissions.reduce((sum, s) => 
          sum + (s.score / s.assignment.totalMarks * 100), 0
        ) / quizSubmissions.length
      : 0;

    // Prepare data for AI
    const studentData = {
      name: student.name,
      averageProgress: Math.round(averageProgress),
      assignmentScore: Math.round(assignmentScore),
      quizScore: Math.round(quizScore),
      attendance: 85, // Placeholder - could be calculated from live classes
      subjects: progressData.map(p => ({
        name: p.subject?.name,
        progress: p.overallCompletionPercentage
      }))
    };

    // Get AI insights
    const insights = await aiService.analyzeStudentPerformance(studentData);

    res.json({
      success: true,
      insights: {
        ...insights,
        studentData
      }
    });
  } catch (error) {
    console.error('Error generating student insights:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate insights',
      error: error.message
    });
  }
};

// Get AI insights for entire class/section
exports.getClassInsights = async (req, res) => {
  try {
    const { sectionId } = req.query;

    if (!sectionId) {
      return res.status(400).json({
        success: false,
        message: 'Section ID is required'
      });
    }

    // Get section info
    const Section = require('../models/Section');
    const section = await Section.findById(sectionId).select('name');

    // Get all students' progress
    const progressData = await StudentProgress.find({ section: sectionId })
      .populate('student', 'name')
      .populate('subject', 'name');

    const students = await StudentProgress.distinct('student', { section: sectionId });

    // Get assignments and submissions
    const assignments = await Assignment.find({
      section: sectionId,
      isPublished: true
    });

    const submissions = await Submission.find({
      assignment: { $in: assignments.map(a => a._id) }
    });

    // Calculate class metrics
    const averageProgress = progressData.length > 0
      ? progressData.reduce((sum, p) => sum + (p.overallCompletionPercentage || 0), 0) / progressData.length
      : 0;

    const submissionRate = (assignments.length * students.length) > 0
      ? (submissions.length / (assignments.length * students.length)) * 100
      : 0;

    // Calculate top performers and struggling students
    const studentStats = {};
    progressData.forEach(p => {
      const studentId = p.student._id.toString();
      if (!studentStats[studentId]) {
        studentStats[studentId] = {
          name: p.student.name,
          totalProgress: 0,
          count: 0
        };
      }
      studentStats[studentId].totalProgress += p.overallCompletionPercentage || 0;
      studentStats[studentId].count += 1;
    });

    Object.keys(studentStats).forEach(id => {
      studentStats[id].average = studentStats[id].totalProgress / studentStats[id].count;
    });

    const topPerformers = Object.values(studentStats).filter(s => s.average >= 75);
    const strugglingStudents = Object.values(studentStats).filter(s => s.average < 50);

    // Subject-wise performance
    const subjectMap = {};
    progressData.forEach(p => {
      const subjectName = p.subject?.name;
      if (subjectName) {
        if (!subjectMap[subjectName]) {
          subjectMap[subjectName] = { total: 0, count: 0 };
        }
        subjectMap[subjectName].total += p.overallCompletionPercentage || 0;
        subjectMap[subjectName].count += 1;
      }
    });

    const subjectPerformance = Object.entries(subjectMap).map(([name, data]) => ({
      name,
      average: Math.round(data.total / data.count)
    }));

    // Prepare data for AI
    const classData = {
      sectionName: section.name,
      totalStudents: students.length,
      averageProgress: Math.round(averageProgress),
      submissionRate: Math.round(submissionRate),
      topPerformersCount: topPerformers.length,
      strugglingCount: strugglingStudents.length,
      subjectPerformance
    };

    // Get AI insights
    const insights = await aiService.analyzeClassPerformance(classData);

    res.json({
      success: true,
      insights: {
        ...insights,
        classMetrics: classData,
        topPerformers: topPerformers.slice(0, 5).map(s => ({ name: s.name, average: Math.round(s.average) })),
        strugglingStudents: strugglingStudents.slice(0, 5).map(s => ({ name: s.name, average: Math.round(s.average) }))
      }
    });
  } catch (error) {
    console.error('Error generating class insights:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate class insights',
      error: error.message
    });
  }
};

// Generate personalized learning path for student
exports.generateLearningPath = async (req, res) => {
  try {
    const { studentId, sectionId, subjectId } = req.query;

    if (!studentId || !sectionId) {
      return res.status(400).json({
        success: false,
        message: 'Student ID and Section ID are required'
      });
    }

    // Get student progress
    const query = { student: studentId, section: sectionId };
    if (subjectId) query.subject = subjectId;

    const progress = await StudentProgress.findOne(query)
      .populate('subject', 'name');

    if (!progress) {
      return res.status(404).json({
        success: false,
        message: 'No progress data found'
      });
    }

    const chapters = progress.chapterProgress;
    const names = (list) => list.map(c => c.chapterName);
    const studentData = {
      progress: progress.overallCompletionPercentage || 0,
      completedModules: names(chapters.filter(c => c.completionPercentage >= 100)).join(', '),
      pendingModules: names(chapters.filter(c => c.completionPercentage < 100)).join(', '),
      weakAreas: names(chapters.filter(c => c.completionPercentage < 30)),
      strongAreas: names(chapters.filter(c => c.completionPercentage > 80))
    };

    // Get AI-generated learning path
    const learningPath = await aiService.generateLearningPath(studentData);

    res.json({
      success: true,
      learningPath
    });
  } catch (error) {
    console.error('Error generating learning path:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate learning path',
      error: error.message
    });
  }
};

// Generate adaptive quiz using AI
exports.generateAdaptiveQuiz = async (req, res) => {
  try {
    const { topic, subject, weakAreas } = req.body;

    if (!topic || !subject) {
      return res.status(400).json({
        success: false,
        message: 'Topic and subject are required'
      });
    }

    const topicData = {
      topic,
      subject,
      weakAreas: weakAreas || []
    };

    // Generate quiz using AI
    const questions = await aiService.generateAdaptiveQuiz(topicData);

    res.json({
      success: true,
      quiz: {
        topic,
        subject,
        questionCount: questions.length,
        questions
      }
    });
  } catch (error) {
    console.error('Error generating adaptive quiz:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate quiz',
      error: error.message
    });
  }
};

// Get at-risk students predictions
exports.getAtRiskStudents = async (req, res) => {
  try {
    const { sectionId } = req.query;

    const [enrolled, assignments, classes] = await Promise.all([
      StudentAssignment.find({ section: sectionId, isActive: true }).populate('student', 'name'),
      Assignment.find({ section: sectionId, isPublished: true }).select('dueDate'),
      LiveClass.find({ section: sectionId, status: 'ended' }).select('attendees')
    ]);
    const submissions = await Submission.find({ assignment: { $in: assignments.map(a => a._id) } })
      .sort({ submittedAt: 1 });
    const overdue = assignments.filter(a => a.dueDate && a.dueDate < new Date());
    const average = list => Math.round(list.reduce((sum, n) => sum + n, 0) / list.length);

    const atRiskStudents = enrolled.filter(e => e.student).map((entry) => {
      const id = String(entry.student._id);
      const own = submissions.filter(s => String(s.student) === id);
      const grades = own.filter(s => s.status === 'graded' && s.totalMarks).map(s => (s.score / s.totalMarks) * 100);
      const missed = overdue.filter(a => !own.some(s => String(s.assignment) === String(a._id))).length;
      const attended = classes.filter(c => c.attendees.some(x => x.isPresent && String(x.student) === id)).length;
      const attendanceRate = classes.length ? Math.round((attended / classes.length) * 100) : null;
      const avgGrade = grades.length ? average(grades) : null;
      const half = Math.floor(grades.length / 2);
      const trend = half ? average(grades.slice(-half)) - average(grades.slice(0, half)) : null;

      const reasons = [];
      const recommendations = [];
      if (avgGrade !== null && avgGrade < 50) {
        reasons.push(`Average grade is ${avgGrade}%`);
        recommendations.push('Go through recent mistakes together');
      }
      if (missed) {
        reasons.push(`${missed} overdue ${missed === 1 ? 'assignment' : 'assignments'} not submitted`);
        recommendations.push('Agree a date for the missing work');
      }
      if (attendanceRate !== null && attendanceRate < 60) {
        reasons.push(`Attended ${attendanceRate}% of live classes`);
        recommendations.push('Ask what is keeping them from class');
      }
      if (trend !== null && trend <= -15) {
        reasons.push(`Grades dropped ${-trend} points recently`);
        recommendations.push('Check in one-on-one');
      }

      return {
        studentId: entry.rollNumber || id,
        studentName: entry.student.name,
        riskLevel: reasons.length >= 2 ? 'high' : 'medium',
        avgGrade: avgGrade === null ? null : `${avgGrade}%`,
        attendanceRate: attendanceRate === null ? 100 : attendanceRate,
        gradeTrend: trend === null ? 'n/a' : `${trend > 0 ? '+' : ''}${trend}`,
        reasons,
        recommendations
      };
    })
      .filter(s => s.reasons.length)
      .sort((a, b) => b.reasons.length - a.reasons.length);

    res.json({
      success: true,
      atRiskStudents,
      summary: {
        total: atRiskStudents.length,
        high: atRiskStudents.filter(s => s.riskLevel === 'high').length,
        medium: atRiskStudents.filter(s => s.riskLevel === 'medium').length
      }
    });
  } catch (error) {
    console.error('Error identifying at-risk students:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to identify at-risk students'
    });
  }
};

module.exports = exports;
