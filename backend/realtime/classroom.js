// In-call tools: quiet questions, "I'm lost", polls, exit tickets, breakouts,
// captions and the recording notice. State lives with the room and dies with it.
const Item = require('../models/Item');

const text = (value, max) => String(value || '').trim().slice(0, max);

const stateOf = (room) => {
  if (!room.tools) room.tools = { questions: [], lost: new Set(), poll: null, exit: null, recording: null, nextId: 1 };
  return room.tools;
};

// What one person may see: classmates never learn who asked, a teacher does.
const viewFor = (room, peer, seesNames) => {
  const tools = stateOf(room);
  const host = peer.isHost;
  return {
    questions: tools.questions.map((q) => ({
      id: q.id,
      text: q.text,
      votes: q.votes.size,
      voted: q.votes.has(peer.userId),
      mine: q.userId === peer.userId,
      by: seesNames ? q.name : null,
      answered: q.answered
    })).sort((a, b) => Number(a.answered) - Number(b.answered) || b.votes - a.votes),
    lost: host ? tools.lost.size : null,
    iAmLost: tools.lost.has(peer.userId),
    poll: tools.poll && {
      question: tools.poll.question,
      options: tools.poll.options,
      counts: tools.poll.options.map((_, i) => [...tools.poll.votes.values()].filter((v) => v === i).length),
      mine: tools.poll.votes.get(peer.userId) ?? null
    },
    exit: tools.exit && { questions: tools.exit.questions, done: tools.exit.done.has(peer.userId), count: tools.exit.done.size },
    recording: tools.recording,
    focusLeft: tools.focusEndsAt > Date.now() ? tools.focusEndsAt - Date.now() : 0
  };
};

const broadcast = (io, rooms, joined) => {
  const room = rooms.get(joined.key);
  if (!room) return;
  room.peers.forEach((peer, socketId) => {
    io.to(socketId).emit('class:state', viewFor(room, peer, joined.access.kind === 'class' && peer.isHost));
  });
};

// Only people in the same breakout hear each other's chat and captions.
const sendToBreakout = (io, room, socketId, event, payload) => {
  const mine = room.peers.get(socketId)?.breakout || 0;
  room.peers.forEach((peer, id) => {
    if ((peer.breakout || 0) === mine) io.to(id).emit(event, payload);
  });
};

const register = ({ io, rooms, socket, user, on, current, publicPeer }) => {
  const userId = String(user._id);
  const context = () => {
    const joined = current();
    const room = joined && rooms.get(joined.key);
    const peer = room?.peers.get(socket.id);
    return peer ? { joined, room, peer, tools: stateOf(room) } : null;
  };
  // Run an action, then send everyone the new picture.
  const action = (name, hostOnly, fn) => on(name, async (payload, reply) => {
    const c = context();
    if (!c || (hostOnly && !c.peer.isHost)) return reply({ ok: false, message: 'Only the host can do that' });
    const result = await fn(c, payload);
    broadcast(io, rooms, c.joined);
    return reply({ ok: true, ...result });
  });

  action('class:sync', false, () => {});

  action('qa:ask', false, ({ tools }, p) => {
    const body = text(p.text, 300);
    if (body && tools.questions.length < 100) tools.questions.push({ id: tools.nextId++, text: body, userId, name: user.name, votes: new Set(), answered: false });
  });
  action('qa:vote', false, ({ tools }, p) => {
    const q = tools.questions.find((x) => x.id === p.id);
    if (!q) return;
    if (q.votes.has(userId)) q.votes.delete(userId);
    else q.votes.add(userId);
  });
  action('qa:done', true, ({ tools }, p) => {
    const q = tools.questions.find((x) => x.id === p.id);
    if (q) q.answered = true;
  });

  action('pulse:lost', false, ({ tools }, p) => {
    if (p.lost) tools.lost.add(userId);
    else tools.lost.delete(userId);
  });
  action('pulse:clear', true, ({ tools }) => tools.lost.clear());

  action('poll:start', true, ({ tools }, p) => {
    const options = (Array.isArray(p.options) ? p.options : []).map((o) => text(o, 80)).filter(Boolean).slice(0, 4);
    if (text(p.question, 200) && options.length >= 2) tools.poll = { question: text(p.question, 200), options, votes: new Map() };
  });
  action('poll:vote', false, ({ tools }, p) => {
    if (tools.poll && Number.isInteger(p.choice) && p.choice >= 0 && p.choice < tools.poll.options.length) tools.poll.votes.set(userId, p.choice);
  });
  action('poll:end', true, ({ tools }) => { tools.poll = null; });

  // Exit ticket: answers are kept for the teacher after the class is gone.
  action('exit:start', true, async ({ joined, tools }) => {
    const questions = ['What is one thing you understood today?', 'What is still unclear?'];
    const { access } = joined;
    const scope = access.kind === 'class' ? `section:${access.sectionId}` : `group:${access.id}`;
    const item = await Item.create({ kind: 'exit', scope, author: user._id, authorName: user.name, title: `Exit ticket: ${access.title}`, data: { questions } });
    tools.exit = { questions, itemId: item._id, done: new Set() };
  });
  action('exit:answer', false, async ({ tools }, p) => {
    if (!tools.exit || tools.exit.done.has(userId)) return;
    const answers = [text(p.answers?.[0], 500), text(p.answers?.[1], 500)];
    tools.exit.done.add(userId);
    await Item.updateOne({ _id: tools.exit.itemId }, { $push: { people: { user: user._id, name: user.name, value: answers } } });
  });

  // Split everyone except the host into `count` small calls; 0 brings them back.
  on('breakout:start', (p, reply) => {
    const c = context();
    if (!c || !c.peer.isHost) return reply({ ok: false, message: 'Only the host can do that' });
    const count = Math.min(4, Math.max(0, Number(p.count) || 0));
    let i = 0;
    c.room.peers.forEach((peer) => {
      peer.breakout = peer.isHost || !count ? 0 : (i++ % count) + 1;
    });
    c.room.breakouts = count;
    c.room.peers.forEach((peer, id) => io.to(c.joined.key).emit('peer:updated', publicPeer(id, peer)));
    return reply({ ok: true });
  });
  on('breakout:visit', (p, reply) => {
    const c = context();
    if (!c || !c.peer.isHost) return reply({ ok: false });
    c.peer.breakout = Math.min(c.room.breakouts || 0, Math.max(0, Number(p.to) || 0));
    io.to(c.joined.key).emit('peer:updated', publicPeer(socket.id, c.peer));
    return reply({ ok: true });
  });

  on('caption', (p) => {
    const c = context();
    const line = text(p.text, 300);
    if (c && line) sendToBreakout(io, c.room, socket.id, 'caption', { name: user.name, userId, text: line, at: Date.now() });
  });

  action('focus:start', false, ({ tools }, p) => {
    const minutes = Math.min(60, Math.max(0, Number(p.minutes) || 0));
    tools.focusEndsAt = minutes ? Date.now() + minutes * 60000 : 0;
  });

  // Everyone is told when somebody records.
  action('rec:state', true, ({ tools }, p) => { tools.recording = p.on ? user.name : null; });
};

module.exports = { register, broadcast, sendToBreakout };
