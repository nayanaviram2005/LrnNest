// Who is allowed to see what.
const mongoose = require('mongoose');
const StudentAssignment = require('../models/StudentAssignment');
const TeacherAssignment = require('../models/TeacherAssignment');
const LiveClass = require('../models/LiveClass');
const StudyGroup = require('../models/StudyGroup');

const studentIdsInSections = async (sectionIds) => (
  StudentAssignment.distinct('student', { section: { $in: [].concat(sectionIds) }, isActive: true })
);

const sectionOfStudent = async (studentId) => {
  const assignment = await StudentAssignment.findOne({ student: studentId, isActive: true });
  return assignment ? assignment.section : null;
};

const teachesSection = async (user, sectionId) => {
  if (user.role === 'admin') return true;
  if (user.role !== 'teacher' || !mongoose.isValidObjectId(sectionId)) return false;
  return Boolean(await TeacherAssignment.exists({ teacher: user._id, section: sectionId, isActive: true }));
};

// Express middleware for staff reports: ?sectionId= must be a section the teacher teaches.
const requireSectionStaff = async (req, res, next) => {
  try {
    const { sectionId, studentId } = req.query;
    let allowed = await teachesSection(req.user, sectionId);
    if (allowed && studentId) {
      allowed = mongoose.isValidObjectId(studentId) && Boolean(
        await StudentAssignment.exists({ student: studentId, section: sectionId, isActive: true })
      );
    }
    if (!allowed) return res.status(403).json({ success: false, message: 'You do not have access to this section' });
    return next();
  } catch (error) {
    return next(error);
  }
};

// Resolves a video room ("group:<id>" or "class:<id>") for a user, or null if not allowed.
const roomAccess = async (user, kind, id) => {
  if (!mongoose.isValidObjectId(id)) return null;

  if (kind === 'group') {
    const group = await StudyGroup.findById(id);
    if (!group || !group.members.some((m) => m.equals(user._id))) return null;
    return { kind, id, title: group.name, isHost: group.owner.equals(user._id), canQuiz: true };
  }

  if (kind === 'class') {
    const liveClass = await LiveClass.findById(id);
    if (!liveClass || liveClass.status !== 'live') return null;
    const isTeacher = liveClass.teacher.equals(user._id);
    if (!isTeacher) {
      const section = await sectionOfStudent(user._id);
      if (user.role !== 'student' || !section || !section.equals(liveClass.section)) return null;
    }
    return { kind, id, title: liveClass.title, isHost: isTeacher, canQuiz: isTeacher, sectionId: String(liveClass.section) };
  }

  return null;
};

module.exports = { studentIdsInSections, sectionOfStudent, teachesSection, requireSectionStaff, roomAccess };
