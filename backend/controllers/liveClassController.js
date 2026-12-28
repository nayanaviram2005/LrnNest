const LiveClass = require('../models/LiveClass');
const Notification = require('../models/Notification');
const points = require('../services/points');
const { studentIdsInSections, sectionOfStudent } = require('../utils/access');
const TeacherAssignment = require('../models/TeacherAssignment');

const createNotification = (data) => Notification.createNotification(data)
  .catch((error) => console.error('Notification failed:', error.message));

// Create/Schedule a live class
exports.createLiveClass = async (req, res) => {
  try {
    const {
      title,
      description,
      subject,
      section,
      scheduledStartTime,
      scheduledEndTime,
      roomConfig
    } = req.body;

    if (!title || !subject || !section || !scheduledStartTime || !scheduledEndTime) {
      return res.status(400).json({
        success: false,
        message: 'Required fields missing'
      });
    }

    if (req.user.role !== 'teacher' || !(await TeacherAssignment.exists({ teacher: req.user._id, section, subject, isActive: true }))) {
      return res.status(403).json({ success: false, message: 'You can only schedule classes for subjects you teach' });
    }

    // Generate unique meeting ID
    const meetingId = LiveClass.generateMeetingId();

    const liveClass = await LiveClass.create({
      title,
      description,
      teacher: req.user._id,
      subject,
      section,
      scheduledStartTime,
      scheduledEndTime,
      meetingId,
      roomConfig: roomConfig || {}
    });

    await liveClass.populate([
      { path: 'teacher', select: 'name email' },
      { path: 'subject', select: 'name code' },
      { path: 'section', select: 'name' }
    ]);

    // Create notifications for students in the section
    const students = await studentIdsInSections(section);
    
    if (students.length > 0) {
      await createNotification({
        recipients: students,
        type: 'live_class_scheduled',
        title: `Live Class Scheduled: ${title}`,
        message: `${liveClass.subject.name} - ${new Date(scheduledStartTime).toLocaleString()}`,
        priority: 'high',
        relatedModel: 'LiveClass',
        relatedId: liveClass._id,
        link: `/room/class/${liveClass._id}`,
        actions: [{
          label: 'Join Class',
          link: `/room/class/${liveClass._id}`,
          type: 'primary'
        }]
      });
    }

    res.status(201).json({
      success: true,
      message: 'Live class scheduled successfully',
      liveClass
    });
  } catch (error) {
    console.error('Error creating live class:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create live class',
      error: error.message
    });
  }
};

// Get live classes for teacher
exports.getTeacherLiveClasses = async (req, res) => {
  try {
    const { status, upcoming } = req.query;

    const filter = { teacher: req.user._id };
    
    if (status) {
      filter.status = status;
    }
    
    if (upcoming === 'true') {
      filter.scheduledStartTime = { $gte: new Date() };
      filter.status = { $in: ['scheduled', 'live'] };
    }

    const liveClasses = await LiveClass.find(filter)
      .populate('subject', 'name code')
      .populate('section', 'name')
      .sort({ scheduledStartTime: -1 });

    res.json({
      success: true,
      liveClasses
    });
  } catch (error) {
    console.error('Error fetching live classes:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch live classes',
      error: error.message
    });
  }
};

// Classes of the signed-in student's section
exports.getStudentLiveClasses = async (req, res) => {
  try {
    const section = await sectionOfStudent(req.user._id);
    const liveClasses = section ? await LiveClass.find({ section, status: { $in: ['scheduled', 'live'] } })
      .select('title description subject teacher status scheduledStartTime scheduledEndTime')
      .populate('subject', 'name code')
      .populate('teacher', 'name')
      .sort({ scheduledStartTime: 1 }) : [];
    res.json({ success: true, liveClasses });
  } catch (error) {
    console.error('Error fetching student classes:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch live classes' });
  }
};

// Get live class details
exports.getLiveClassDetails = async (req, res) => {
  try {
    const { classId } = req.params;

    const liveClass = await LiveClass.findById(classId)
      .populate('teacher', 'name email')
      .populate('subject', 'name code')
      .populate('section', 'name')
      .populate('attendees.student', 'name email');

    const own = liveClass && String(liveClass.teacher._id) === String(req.user._id);
    const inSection = liveClass && !own && String(await sectionOfStudent(req.user._id)) === String(liveClass.section._id);
    if (!own && !inSection && req.user.role !== 'admin') {
      return res.status(404).json({ success: false, message: 'Live class not found' });
    }
    if (!own && req.user.role !== 'admin') liveClass.attendees = [];

    res.json({
      success: true,
      liveClass
    });
  } catch (error) {
    console.error('Error fetching live class details:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch live class details',
      error: error.message
    });
  }
};

// Start live class
exports.startLiveClass = async (req, res) => {
  try {
    const { classId } = req.params;

    const liveClass = await LiveClass.findOne({
      _id: classId,
      teacher: req.user._id
    });

    if (!liveClass) {
      return res.status(404).json({
        success: false,
        message: 'Live class not found or unauthorized'
      });
    }

    if (liveClass.status === 'live') {
      return res.status(400).json({
        success: false,
        message: 'Class is already live'
      });
    }

    if (liveClass.status === 'ended') {
      return res.status(400).json({
        success: false,
        message: 'Class has already ended'
      });
    }

    await liveClass.startClass();

    // Send notification to students
    const students = await studentIdsInSections(liveClass.section);
    
    if (students.length > 0) {
      await createNotification({
        recipients: students,
        type: 'live_class_starting',
        title: `Live Class Starting Now: ${liveClass.title}`,
        message: 'Join the live class',
        priority: 'urgent',
        relatedModel: 'LiveClass',
        relatedId: liveClass._id,
        link: `/room/class/${liveClass._id}`,
        actions: [{
          label: 'Join Now',
          link: `/room/class/${liveClass._id}`,
          type: 'primary'
        }]
      });
    }

    res.json({
      success: true,
      message: 'Live class started',
      liveClass
    });
  } catch (error) {
    console.error('Error starting live class:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to start live class',
      error: error.message
    });
  }
};

// End live class
exports.endLiveClass = async (req, res) => {
  try {
    const { classId } = req.params;

    const liveClass = await LiveClass.findOne({
      _id: classId,
      teacher: req.user._id
    });

    if (!liveClass) {
      return res.status(404).json({
        success: false,
        message: 'Live class not found or unauthorized'
      });
    }

    if (liveClass.status !== 'live') {
      return res.status(400).json({
        success: false,
        message: 'Class is not currently live'
      });
    }

    await liveClass.endClass();
    await req.app.get('io')?.closeRoom(`class:${liveClass._id}`);
    for (const a of liveClass.attendees.filter(x => x.isPresent)) {
      await points.award(a.student, 'class_attended', 20, `class:${liveClass._id}`, liveClass.title);
    }

    res.json({
      success: true,
      message: 'Live class ended',
      liveClass,
      attendance: {
        totalStudents: liveClass.attendees.length,
        presentCount: liveClass.attendees.filter(a => a.isPresent).length
      }
    });
  } catch (error) {
    console.error('Error ending live class:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to end live class',
      error: error.message
    });
  }
};

// Join live class (for students)
exports.joinLiveClass = async (req, res) => {
  try {
    const { classId } = req.params;

    const liveClass = await LiveClass.findById(classId);

    if (!liveClass) {
      return res.status(404).json({
        success: false,
        message: 'Live class not found'
      });
    }

    if (liveClass.status !== 'live') {
      return res.status(400).json({
        success: false,
        message: 'Class is not currently live'
      });
    }

    const section = await sectionOfStudent(req.user._id);
    if (!section || !section.equals(liveClass.section)) {
      return res.status(403).json({ success: false, message: 'This class is for another section' });
    }

    // Add student to attendees
    await liveClass.addAttendee(req.user._id);

    res.json({
      success: true,
      message: 'Joined live class',
      meetingId: liveClass.meetingId,
      roomConfig: liveClass.roomConfig
    });
  } catch (error) {
    console.error('Error joining live class:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to join live class',
      error: error.message
    });
  }
};

// Leave live class
exports.leaveLiveClass = async (req, res) => {
  try {
    const { classId } = req.params;

    const liveClass = await LiveClass.findById(classId);

    if (!liveClass) {
      return res.status(404).json({
        success: false,
        message: 'Live class not found'
      });
    }

    await liveClass.markStudentLeft(req.user._id);

    res.json({
      success: true,
      message: 'Left live class'
    });
  } catch (error) {
    console.error('Error leaving live class:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to leave live class',
      error: error.message
    });
  }
};

// Get attendance for a live class
exports.getAttendance = async (req, res) => {
  try {
    const { classId } = req.params;

    const liveClass = await LiveClass.findOne({
      _id: classId,
      teacher: req.user._id
    }).populate('attendees.student', 'name email');

    if (!liveClass) {
      return res.status(404).json({
        success: false,
        message: 'Live class not found or unauthorized'
      });
    }

    const attendance = {
      classTitle: liveClass.title,
      totalAttendees: liveClass.attendees.length,
      presentCount: liveClass.attendees.filter(a => a.isPresent).length,
      attendees: liveClass.attendees.map(a => ({
        student: a.student,
        joinedAt: a.joinedAt,
        leftAt: a.leftAt,
        duration: a.duration,
        isPresent: a.isPresent
      }))
    };

    res.json({
      success: true,
      attendance
    });
  } catch (error) {
    console.error('Error fetching attendance:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch attendance',
      error: error.message
    });
  }
};

// Share resource during live class
exports.shareResource = async (req, res) => {
  try {
    const { classId } = req.params;
    const { type, title, content, fileId } = req.body;

    const liveClass = await LiveClass.findOne({
      _id: classId,
      teacher: req.user._id
    });

    if (!liveClass) {
      return res.status(404).json({
        success: false,
        message: 'Live class not found or unauthorized'
      });
    }

    liveClass.sharedResources.push({
      type,
      title,
      content,
      fileId,
      sharedAt: new Date()
    });

    await liveClass.save();

    res.json({
      success: true,
      message: 'Resource shared successfully'
    });
  } catch (error) {
    console.error('Error sharing resource:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to share resource',
      error: error.message
    });
  }
};

// Update live class
exports.updateLiveClass = async (req, res) => {
  try {
    const { classId } = req.params;
    const updates = req.body;

    const liveClass = await LiveClass.findOne({
      _id: classId,
      teacher: req.user._id
    });

    if (!liveClass) {
      return res.status(404).json({
        success: false,
        message: 'Live class not found or unauthorized'
      });
    }

    if (liveClass.status === 'ended') {
      return res.status(400).json({
        success: false,
        message: 'Cannot update ended class'
      });
    }

    const allowedUpdates = ['title', 'description', 'scheduledStartTime', 'scheduledEndTime', 'roomConfig'];
    allowedUpdates.forEach(field => {
      if (updates[field] !== undefined) {
        liveClass[field] = updates[field];
      }
    });

    await liveClass.save();

    res.json({
      success: true,
      message: 'Live class updated',
      liveClass
    });
  } catch (error) {
    console.error('Error updating live class:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update live class',
      error: error.message
    });
  }
};

// Cancel/Delete live class
exports.deleteLiveClass = async (req, res) => {
  try {
    const { classId } = req.params;

    const liveClass = await LiveClass.findOne({
      _id: classId,
      teacher: req.user._id
    });

    if (!liveClass) {
      return res.status(404).json({
        success: false,
        message: 'Live class not found or unauthorized'
      });
    }

    if (liveClass.status === 'live') {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete a live class. Please end it first.'
      });
    }

    if (liveClass.status === 'scheduled') {
      liveClass.status = 'cancelled';
      await liveClass.save();
    } else {
      await liveClass.deleteOne();
    }

    res.json({
      success: true,
      message: 'Live class deleted/cancelled'
    });
  } catch (error) {
    console.error('Error deleting live class:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete live class',
      error: error.message
    });
  }
};

module.exports = exports;
