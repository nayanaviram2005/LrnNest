// Boards, revision, competition, staff tools and account choices.
const express = require('express');
const items = require('../controllers/itemController');
const study = require('../controllers/studyController');
const compete = require('../controllers/competeController');
const staff = require('../controllers/staffController');
const account = require('../controllers/accountController');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();
router.use(['/items', '/study', '/compete', '/staff', '/account'], authenticate);
const teaching = authorize('teacher', 'admin');

router.get('/items', items.list);
router.post('/items', items.create);
router.patch('/items/:id', items.update);
router.post('/items/:id/respond', items.respond);
router.delete('/items/:id', items.remove);

router.get('/study/progress', study.progress);
router.get('/study/mistakes', study.mistakes);
router.post('/study/mistakes/:id', study.answerMistake);
router.post('/study/focus', study.focus);
router.get('/study/plan/:id', study.plan);
router.get('/study/mock/:id', study.mockPaper);
router.get('/study/search', study.search);
router.get('/study/deadlines', study.deadlines);
router.post('/study/ai/:tool', study.ai);
router.post('/study/library', study.shareSyllabus);
router.post('/study/library/:id', study.copySyllabus);

router.get('/compete/me', compete.me);
router.get('/compete/helpers', compete.helpers);
router.get('/compete/groups', compete.groupLeagues);
router.get('/compete/colleges', compete.colleges);
router.get('/compete/season/:id', compete.season);
router.get('/compete/badges', compete.badges);
router.get('/compete/goals/:groupId', compete.goals);
router.get('/compete/boss', compete.boss);
router.get('/compete/buddies', compete.buddies);
router.get('/compete/studying', compete.studying);
router.get('/compete/peers', compete.peers);
router.get('/compete/duels', compete.duels);
router.post('/compete/duels', compete.createDuel);
router.post('/compete/duels/:id', compete.answerDuel);

router.get('/staff/sections', teaching, staff.sections);
router.get('/staff/sections/:sectionId/coverage', teaching, staff.coverage);
router.get('/staff/sections/:sectionId/heatmap', teaching, staff.heatmap);
router.get('/staff/sections/:sectionId/sharing', teaching, staff.answerSharing);
router.post('/staff/nudge', teaching, staff.nudge);
router.get('/staff/insights', authorize('admin'), staff.insights);

router.get('/account/prefs', account.getPrefs);
router.put('/account/prefs', account.savePrefs);
router.post('/account/invite', account.invite);
router.post('/account/join-college', account.joinCollege);
router.get('/account/setup', account.setup);
router.get('/account/groups/:id/roles', account.groupRoles);
router.post('/account/groups/:id/roles', account.groupRole);
router.get('/account/export', account.exportData);
router.post('/account/delete', account.deleteAccount);

module.exports = router;
