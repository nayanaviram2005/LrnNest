const College = require('../models/College');
const Branch = require('../models/Branch');
const AcademicYear = require('../models/AcademicYear');
const Section = require('../models/Section');
const Subject = require('../models/Subject');
const TeacherAssignment = require('../models/TeacherAssignment');
const StudentAssignment = require('../models/StudentAssignment');
const User = require('../models/User');

// ===== COLLEGE MANAGEMENT =====
exports.createCollege = async (req, res) => {
  try {
    const { name, code, address, contactEmail, contactPhone } = req.body;

    const college = new College({
      name,
      code,
      address,
      contactEmail,
      contactPhone
    });

    await college.save();
    res.status(201).json({ success: true, college });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.getAllColleges = async (req, res) => {
  try {
    const colleges = await College.find({ isActive: true }).sort({ name: 1 });
    res.json({ success: true, colleges });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getCollegeById = async (req, res) => {
  try {
    const college = await College.findById(req.params.id);
    if (!college) {
      return res.status(404).json({ success: false, message: 'College not found' });
    }
    res.json({ success: true, college });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateCollege = async (req, res) => {
  try {
    const college = await College.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );
    if (!college) {
      return res.status(404).json({ success: false, message: 'College not found' });
    }
    res.json({ success: true, college });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.deleteCollege = async (req, res) => {
  try {
    const college = await College.findByIdAndUpdate(
      req.params.id,
      { isActive: false },
      { new: true }
    );
    if (!college) {
      return res.status(404).json({ success: false, message: 'College not found' });
    }
    res.json({ success: true, message: 'College deactivated successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ===== BRANCH MANAGEMENT =====
exports.createBranch = async (req, res) => {
  try {
    const { name, code, college, description } = req.body;

    const branch = new Branch({
      name,
      code,
      college,
      description
    });

    await branch.save();
    await branch.populate('college');
    res.status(201).json({ success: true, branch });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.getBranchesByCollege = async (req, res) => {
  try {
    const branches = await Branch.find({
      college: req.params.collegeId,
      isActive: true
    }).populate('college').sort({ name: 1 });
    res.json({ success: true, branches });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getBranchById = async (req, res) => {
  try {
    const branch = await Branch.findById(req.params.id).populate('college');
    if (!branch) {
      return res.status(404).json({ success: false, message: 'Branch not found' });
    }
    res.json({ success: true, branch });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateBranch = async (req, res) => {
  try {
    const branch = await Branch.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    ).populate('college');
    if (!branch) {
      return res.status(404).json({ success: false, message: 'Branch not found' });
    }
    res.json({ success: true, branch });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.deleteBranch = async (req, res) => {
  try {
    const branch = await Branch.findByIdAndUpdate(
      req.params.id,
      { isActive: false },
      { new: true }
    );
    if (!branch) {
      return res.status(404).json({ success: false, message: 'Branch not found' });
    }
    res.json({ success: true, message: 'Branch deactivated successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ===== ACADEMIC YEAR MANAGEMENT =====
exports.createAcademicYear = async (req, res) => {
  try {
    const { year, branch, numberOfSections } = req.body;

    const academicYear = new AcademicYear({
      year,
      branch,
      numberOfSections
    });

    await academicYear.save();

    // Get branch and college info for section creation
    const branchDoc = await Branch.findById(branch).populate('college');
    
    // Auto-create sections (A, B, C, etc.)
    const sectionNames = Array.from({ length: numberOfSections }, (_, i) => 
      String.fromCharCode(65 + i) // A, B, C, D...
    );

    const sections = await Promise.all(
      sectionNames.map(name => 
        new Section({
          name,
          academicYear: academicYear._id,
          branch: branch,
          college: branchDoc.college._id
        }).save()
      )
    );

    await academicYear.populate('branch');
    res.status(201).json({ success: true, academicYear, sections });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.getAcademicYearsByBranch = async (req, res) => {
  try {
    const academicYears = await AcademicYear.find({
      branch: req.params.branchId,
      isActive: true
    }).populate('branch').sort({ year: 1 });
    res.json({ success: true, academicYears });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getAcademicYearById = async (req, res) => {
  try {
    const academicYear = await AcademicYear.findById(req.params.id).populate('branch');
    if (!academicYear) {
      return res.status(404).json({ success: false, message: 'Academic year not found' });
    }
    res.json({ success: true, academicYear });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateAcademicYear = async (req, res) => {
  try {
    const academicYear = await AcademicYear.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    ).populate('branch');
    if (!academicYear) {
      return res.status(404).json({ success: false, message: 'Academic year not found' });
    }
    res.json({ success: true, academicYear });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.deleteAcademicYear = async (req, res) => {
  try {
    const academicYear = await AcademicYear.findByIdAndUpdate(
      req.params.id,
      { isActive: false },
      { new: true }
    );
    if (!academicYear) {
      return res.status(404).json({ success: false, message: 'Academic year not found' });
    }
    res.json({ success: true, message: 'Academic year deactivated successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ===== SECTION MANAGEMENT =====
exports.getSectionsByAcademicYear = async (req, res) => {
  try {
    const sections = await Section.find({
      academicYear: req.params.academicYearId,
      isActive: true
    }).populate('academicYear branch college').sort({ name: 1 });
    res.json({ success: true, sections });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getSectionById = async (req, res) => {
  try {
    const section = await Section.findById(req.params.id)
      .populate('academicYear branch college');
    if (!section) {
      return res.status(404).json({ success: false, message: 'Section not found' });
    }
    res.json({ success: true, section });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateSection = async (req, res) => {
  try {
    const section = await Section.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    ).populate('academicYear branch college');
    if (!section) {
      return res.status(404).json({ success: false, message: 'Section not found' });
    }
    res.json({ success: true, section });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.deleteSection = async (req, res) => {
  try {
    const section = await Section.findByIdAndUpdate(
      req.params.id,
      { isActive: false },
      { new: true }
    );
    if (!section) {
      return res.status(404).json({ success: false, message: 'Section not found' });
    }
    res.json({ success: true, message: 'Section deactivated successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ===== SUBJECT MANAGEMENT =====
exports.createSubject = async (req, res) => {
  try {
    const { name, code, academicYear, branch, description, chapters } = req.body;

    const subject = new Subject({
      name,
      code,
      academicYear,
      branch,
      description,
      chapters: chapters || []
    });

    await subject.save();
    await subject.populate('academicYear branch');
    res.status(201).json({ success: true, subject });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.getSubjectsByBranchAndYear = async (req, res) => {
  try {
    const subjects = await Subject.find({
      branch: req.params.branchId,
      academicYear: req.params.yearId,
      isActive: true
    }).populate('academicYear branch').sort({ name: 1 });
    res.json({ success: true, subjects });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getSubjectById = async (req, res) => {
  try {
    const subject = await Subject.findById(req.params.id)
      .populate('academicYear branch');
    if (!subject) {
      return res.status(404).json({ success: false, message: 'Subject not found' });
    }
    res.json({ success: true, subject });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateSubject = async (req, res) => {
  try {
    const subject = await Subject.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    ).populate('academicYear branch');
    if (!subject) {
      return res.status(404).json({ success: false, message: 'Subject not found' });
    }
    res.json({ success: true, subject });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.deleteSubject = async (req, res) => {
  try {
    const subject = await Subject.findByIdAndUpdate(
      req.params.id,
      { isActive: false },
      { new: true }
    );
    if (!subject) {
      return res.status(404).json({ success: false, message: 'Subject not found' });
    }
    res.json({ success: true, message: 'Subject deactivated successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.addChapterToSubject = async (req, res) => {
  try {
    const { name, order, learningObjectives, description } = req.body;
    const subject = await Subject.findById(req.params.id);
    
    if (!subject) {
      return res.status(404).json({ success: false, message: 'Subject not found' });
    }

    subject.chapters.push({ name, order, learningObjectives, description });
    await subject.save();
    
    res.json({ success: true, subject });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.updateChapter = async (req, res) => {
  try {
    const subject = await Subject.findById(req.params.id);
    
    if (!subject) {
      return res.status(404).json({ success: false, message: 'Subject not found' });
    }

    const chapter = subject.chapters.id(req.params.chapterId);
    if (!chapter) {
      return res.status(404).json({ success: false, message: 'Chapter not found' });
    }

    Object.assign(chapter, req.body);
    await subject.save();
    
    res.json({ success: true, subject });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.deleteChapter = async (req, res) => {
  try {
    const subject = await Subject.findById(req.params.id);
    
    if (!subject) {
      return res.status(404).json({ success: false, message: 'Subject not found' });
    }

    subject.chapters.id(req.params.chapterId).remove();
    await subject.save();
    
    res.json({ success: true, message: 'Chapter deleted successfully', subject });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ===== TEACHER ASSIGNMENT MANAGEMENT =====
exports.assignTeacherToSection = async (req, res) => {
  try {
    const { teacher, section, subject } = req.body;

    // Verify teacher exists and is a teacher
    const teacherUser = await User.findById(teacher);
    if (!teacherUser || teacherUser.role !== 'teacher') {
      return res.status(400).json({ success: false, message: 'Invalid teacher' });
    }

    // Get section details
    const sectionDoc = await Section.findById(section).populate('academicYear branch college');
    if (!sectionDoc) {
      return res.status(404).json({ success: false, message: 'Section not found' });
    }

    const assignment = new TeacherAssignment({
      teacher,
      section,
      subject,
      academicYear: sectionDoc.academicYear._id,
      branch: sectionDoc.branch._id,
      college: sectionDoc.college._id
    });

    await assignment.save();
    await assignment.populate('teacher section subject academicYear branch college');
    
    res.status(201).json({ success: true, assignment });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.getTeacherAssignments = async (req, res) => {
  try {
    const assignments = await TeacherAssignment.find({
      teacher: req.params.teacherId,
      isActive: true
    }).populate('teacher section subject academicYear branch college');
    
    res.json({ success: true, assignments });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getTeachersBySection = async (req, res) => {
  try {
    const assignments = await TeacherAssignment.find({
      section: req.params.sectionId,
      isActive: true
    }).populate('teacher section subject');
    
    res.json({ success: true, assignments });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.removeTeacherAssignment = async (req, res) => {
  try {
    const assignment = await TeacherAssignment.findByIdAndUpdate(
      req.params.assignmentId,
      { isActive: false },
      { new: true }
    );
    
    if (!assignment) {
      return res.status(404).json({ success: false, message: 'Assignment not found' });
    }
    
    res.json({ success: true, message: 'Teacher assignment removed successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ===== STUDENT ASSIGNMENT MANAGEMENT =====
exports.assignStudentToSection = async (req, res) => {
  try {
    const { student, section, rollNumber, linkedPersonalAccount } = req.body;

    // Verify student exists and is a student
    const studentUser = await User.findById(student);
    if (!studentUser || studentUser.role !== 'student') {
      return res.status(400).json({ success: false, message: 'Invalid student' });
    }

    // Get section details
    const sectionDoc = await Section.findById(section).populate('academicYear branch college');
    if (!sectionDoc) {
      return res.status(404).json({ success: false, message: 'Section not found' });
    }

    const assignment = new StudentAssignment({
      student,
      section,
      academicYear: sectionDoc.academicYear._id,
      branch: sectionDoc.branch._id,
      college: sectionDoc.college._id,
      rollNumber,
      linkedPersonalAccount: linkedPersonalAccount || null
    });

    await assignment.save();
    await assignment.populate('student section academicYear branch college linkedPersonalAccount');
    
    res.status(201).json({ success: true, assignment });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.getStudentAssignments = async (req, res) => {
  try {
    const assignments = await StudentAssignment.find({
      student: req.params.studentId,
      isActive: true
    }).populate('student section academicYear branch college linkedPersonalAccount');
    
    res.json({ success: true, assignments });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getStudentsBySection = async (req, res) => {
  try {
    const assignments = await StudentAssignment.find({
      section: req.params.sectionId,
      isActive: true
    }).populate('student section linkedPersonalAccount');
    
    res.json({ success: true, assignments });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.removeStudentAssignment = async (req, res) => {
  try {
    const assignment = await StudentAssignment.findByIdAndUpdate(
      req.params.assignmentId,
      { isActive: false },
      { new: true }
    );
    
    if (!assignment) {
      return res.status(404).json({ success: false, message: 'Assignment not found' });
    }
    
    res.json({ success: true, message: 'Student assignment removed successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.linkStudentAccounts = async (req, res) => {
  try {
    const { personalAccountId } = req.body;
    
    const assignment = await StudentAssignment.findByIdAndUpdate(
      req.params.assignmentId,
      { linkedPersonalAccount: personalAccountId },
      { new: true }
    ).populate('student section linkedPersonalAccount');
    
    if (!assignment) {
      return res.status(404).json({ success: false, message: 'Assignment not found' });
    }
    
    res.json({ success: true, assignment });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

// ===== BULK SUBJECT OPERATIONS =====
const { parseSubjectFile } = require('../utils/subjectParser');

// Parse subject list from file
exports.parseSubjectList = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No file uploaded'
      });
    }

    const subjects = await parseSubjectFile(req.file.buffer, req.file.mimetype);

    res.status(200).json({
      success: true,
      subjects,
      count: subjects.length
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Create multiple subjects at once
exports.createBulkSubjects = async (req, res) => {
  try {
    const { subjects, academicYear, branch } = req.body;

    if (!subjects || !Array.isArray(subjects) || subjects.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Subjects array is required'
      });
    }

    // Prepare subjects for insertion
    const subjectsToCreate = subjects.map(subject => ({
      name: subject.name,
      code: subject.code,
      description: subject.description || '',
      academicYear,
      branch,
      isActive: true
    }));

    // Bulk insert subjects
    const createdSubjects = await Subject.insertMany(subjectsToCreate, {
      ordered: false // Continue on duplicates
    }).catch(error => {
      // Handle duplicate key errors
      if (error.code === 11000) {
        return error.insertedDocs || [];
      }
      throw error;
    });

    res.status(201).json({
      success: true,
      subjects: createdSubjects,
      count: createdSubjects.length
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};
