const TeacherAssignment = require('../models/TeacherAssignment');
const StudentAssignment = require('../models/StudentAssignment');
const StudentProgress = require('../models/StudentProgress');
const Subject = require('../models/Subject');
const Assignment = require('../models/Assignment');
const Submission = require('../models/Submission');
const LiveClass = require('../models/LiveClass');

exports.getTeacherDashboard = async (req, res) => {
  try {
    const teacherId = req.user._id;

    // Get all assignments for this teacher
    const assignments = await TeacherAssignment.find({
      teacher: teacherId,
      isActive: true
    }).populate('section subject branch');
    

    // Count unique sections and subjects
    const uniqueSections = new Set(assignments.map(a => a.section._id.toString()));
    const uniqueSubjects = new Set(assignments.map(a => a.subject._id.toString()));

    // Get all students from all sections
    const sectionIds = Array.from(uniqueSections);
    const studentAssignments = await StudentAssignment.find({
      section: { $in: sectionIds },
      isActive: true
    });

    // Get progress for all students in teacher's subjects
    const subjectIds = Array.from(uniqueSubjects);
    const progressRecords = await StudentProgress.find({
      subject: { $in: subjectIds },
      section: { $in: sectionIds }
    });

    // Calculate average progress
    const avgProgress = progressRecords.length > 0
      ? progressRecords.reduce((sum, p) => sum + p.overallCompletionPercentage, 0) / progressRecords.length
      : 0;

    // Count pending reviews (placeholder - will be implemented with assignments feature)
    const pendingReviews = 0;

    res.json({
      success: true,
      stats: {
        totalSections: uniqueSections.size,
        totalStudents: studentAssignments.length,
        pendingReviews,
        averageProgress: Math.round(avgProgress)
      },
      assignments: assignments.map(a => ({
        section: a.section.name,
        subject: a.subject.name,
        branch: a.branch.name,
        sectionId: a.section._id,
        subjectId: a.subject._id
      }))
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getMyAssignments = async (req, res) => {
  try {
    const teacherId = req.user._id;

    const assignments = await TeacherAssignment.find({
      teacher: teacherId,
      isActive: true
    }).populate('section subject academicYear branch college');

    res.json({ success: true, assignments });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getMyStudents = async (req, res) => {
  try {
    const teacherId = req.user._id;

    // Get teacher's sections
    const assignments = await TeacherAssignment.find({
      teacher: teacherId,
      isActive: true
    }).populate('section');

    const sectionIds = assignments.map(a => a.section._id);

    // Get students from these sections
    const students = await StudentAssignment.find({
      section: { $in: sectionIds },
      isActive: true
    }).populate('student section branch');

    res.json({ success: true, students });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getStudentProgress = async (req, res) => {
  try {
    const teacherId = req.user._id;
    const { studentId } = req.params;

    // Verify teacher has access to this student
    const teacherAssignments = await TeacherAssignment.find({
      teacher: teacherId,
      isActive: true
    });

    const teacherSectionIds = teacherAssignments.map(a => a.section.toString());

    const studentAssignment = await StudentAssignment.findOne({
      student: studentId,
      section: { $in: teacherSectionIds },
      isActive: true
    });

    if (!studentAssignment) {
      return res.status(403).json({ success: false, message: 'Access denied to this student' });
    }

    // Get student progress
    const progress = await StudentProgress.find({
      student: studentId
    }).populate('subject section');

    res.json({ success: true, progress });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getSubjectProgress = async (req, res) => {
  try {
    const teacherId = req.user._id;
    const { subjectId } = req.params;

    // Verify teacher teaches this subject
    const assignment = await TeacherAssignment.findOne({
      teacher: teacherId,
      subject: subjectId,
      isActive: true
    }).populate('section');

    if (!assignment) {
      return res.status(403).json({ success: false, message: 'Access denied to this subject' });
    }

    // Get all students in this section
    const students = await StudentAssignment.find({
      section: assignment.section._id,
      isActive: true
    }).populate('student');

    // Get progress for all students in this subject
    const progressRecords = await StudentProgress.find({
      subject: subjectId,
      section: assignment.section._id
    }).populate('student');

    res.json({
      success: true,
      section: assignment.section,
      students,
      progress: progressRecords
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getSectionProgress = async (req, res) => {
  try {
    const teacherId = req.user._id;
    const { sectionId } = req.params;

    // Verify teacher teaches in this section
    const assignments = await TeacherAssignment.find({
      teacher: teacherId,
      section: sectionId,
      isActive: true
    }).populate('subject');

    if (assignments.length === 0) {
      return res.status(403).json({ success: false, message: 'Access denied to this section' });
    }

    // Get all students in this section
    const students = await StudentAssignment.find({
      section: sectionId,
      isActive: true
    }).populate('student');

    // Get progress for all teacher's subjects in this section
    const subjectIds = assignments.map(a => a.subject._id);
    const progressRecords = await StudentProgress.find({
      section: sectionId,
      subject: { $in: subjectIds }
    }).populate('student subject');

    res.json({
      success: true,
      subjects: assignments.map(a => a.subject),
      students,
      progress: progressRecords
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getSectionStudentsWithProgress = async (req, res) => {
  try {
    const teacherId = req.user._id;
    const { sectionId } = req.params;

    // Verify teacher teaches in this section
    const teacherAssignments = await TeacherAssignment.find({
      teacher: teacherId,
      section: sectionId,
      isActive: true
    }).populate('subject');

    if (teacherAssignments.length === 0) {
      return res.status(403).json({ success: false, message: 'Access denied to this section' });
    }

    // Get all students in this section
    const studentAssignments = await StudentAssignment.find({
      section: sectionId,
      isActive: true
    }).populate('student');

    // Get subject IDs
    const subjectIds = teacherAssignments.map(a => a.subject._id);

    const assignments = await Assignment.find({ section: sectionId, subject: { $in: subjectIds }, isPublished: true }).select('_id');
    const classes = await LiveClass.find({ section: sectionId, teacher: teacherId, status: 'ended' }).select('attendees');

    // Build student data with progress metrics
    const studentsWithProgress = await Promise.all(
      studentAssignments.map(async (sa) => {
        const studentId = sa.student._id;
        
        // Get progress for all teacher's subjects for this student
        const progressRecords = await StudentProgress.find({
          student: studentId,
          section: sectionId,
          subject: { $in: subjectIds }
        });

        // Calculate metrics
        const totalQuestions = progressRecords.reduce((sum, p) => sum + p.totalQuestions, 0);
        const correctAnswers = progressRecords.reduce((sum, p) => sum + p.correctAnswers, 0);
        const averageProgress = progressRecords.length > 0
          ? progressRecords.reduce((sum, p) => sum + p.overallCompletionPercentage, 0) / progressRecords.length
          : 0;
        
        const quizScore = totalQuestions > 0 ? Math.round((correctAnswers / totalQuestions) * 100) : 0;

        const graded = await Submission.find({ student: studentId, assignment: { $in: assignments.map(a => a._id) }, status: 'graded' });
        const assignmentScore = graded.length
          ? Math.round(graded.reduce((sum, g) => sum + (g.totalMarks ? (g.score / g.totalMarks) * 100 : 0), 0) / graded.length)
          : 0;
        const attended = classes.filter(c => c.attendees.some(a => a.isPresent && String(a.student) === String(studentId))).length;

        return {
          studentId: sa.student._id,
          name: sa.student.name,
          email: sa.student.email,
          rollNumber: sa.rollNumber,
          moduleCompletion: Math.round(averageProgress),
          assignmentScore,
          quizScore,
          attendance: classes.length ? Math.round((attended / classes.length) * 100) : 0,
          averageProgress: Math.round(averageProgress),
          lastActivity: sa.updatedAt
        };
      })
    );

    res.json({
      success: true,
      students: studentsWithProgress
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
