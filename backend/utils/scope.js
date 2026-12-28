// Turns an item scope into what this user may do there.
const mongoose = require('mongoose');
const StudyGroup = require('../models/StudyGroup');
const Section = require('../models/Section');
const { sectionOfStudent, teachesSection } = require('./access');

const collegeKey = (name) => String(name || '').trim().toLowerCase();

// Returns null (no access) or { scope, type, id, host } where host may moderate.
const scopeFor = async (user, raw) => {
  const [type, ...rest] = String(raw || '').split(':');
  const id = rest.join(':');
  const admin = user.role === 'admin';

  if (type === 'all') return { scope: 'all', type, id: '', host: admin };

  if (type === 'user') {
    const own = id === 'me' || id === String(user._id);
    return own ? { scope: `user:${user._id}`, type, id: String(user._id), host: true } : null;
  }

  if (type === 'college') {
    const mine = collegeKey(user.college);
    const wanted = id === 'mine' ? mine : collegeKey(id);
    if (!wanted || (!admin && wanted !== mine)) return null;
    return { scope: `college:${wanted}`, type, id: wanted, host: admin || user.role === 'teacher' };
  }

  if (type === 'group') {
    const group = mongoose.isValidObjectId(id) && await StudyGroup.findById(id);
    if (!group || !group.members.some((m) => m.equals(user._id))) return null;
    const moderator = (group.moderators || []).some((m) => m.equals(user._id));
    return { scope: `group:${id}`, type, id, host: group.owner.equals(user._id) || moderator, group };
  }

  if (type === 'section') {
    let sectionId = id;
    if (id === 'mine') sectionId = String((await sectionOfStudent(user._id)) || '');
    if (!mongoose.isValidObjectId(sectionId) || !(await Section.exists({ _id: sectionId }))) return null;
    if (await teachesSection(user, sectionId)) return { scope: `section:${sectionId}`, type, id: sectionId, host: true };
    const own = await sectionOfStudent(user._id);
    return own && String(own) === sectionId ? { scope: `section:${sectionId}`, type, id: sectionId, host: false } : null;
  }

  return null;
};

module.exports = { scopeFor, collegeKey };
