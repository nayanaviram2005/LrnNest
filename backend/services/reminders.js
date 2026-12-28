// Tells people who said "going" that their study session is about to start.
const Item = require('../models/Item');
const Notification = require('../models/Notification');

const run = async () => {
  const soon = new Date(Date.now() + 30 * 60 * 1000);
  const due = await Item.find({ kind: 'session', at: { $gte: new Date(), $lte: soon }, 'data.reminded': { $ne: true } }).limit(50);
  for (const session of due) {
    // Mark first so a slow send is never repeated.
    await Item.updateOne({ _id: session._id }, { 'data.reminded': true });
    const going = [...new Set([String(session.author), ...session.people.filter((p) => p.value === 'going').map((p) => String(p.user))])];
    const link = session.scope.startsWith('group:') ? `/groups/${session.scope.slice(6)}` : '/live';
    await Notification.createNotification({ recipients: going, type: 'general', title: 'Study session soon', message: session.title, link });
  }
};

module.exports = { run, start: () => setInterval(() => run().catch((e) => console.error('Reminder failed:', e.message)), 5 * 60 * 1000).unref() };
