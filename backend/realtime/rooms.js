// Video call signalling, chat and the live quiz. Media itself flows peer to peer (WebRTC).
const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const LiveClass = require('../models/LiveClass');
const { roomAccess } = require('../utils/access');
const points = require('../services/points');
const engine = require('../services/quizEngine');
const classroom = require('./classroom');
const StudyGroup = require('../models/StudyGroup');
const { generateJSON } = require('../services/gemini');
const Item = require('../models/Item');
const { collegeKey } = require('../utils/scope');
const { recordMistake } = require('../services/study');

// A full mesh sends your video to every peer, so keep rooms small.
const MAX_PEERS = Number(process.env.ROOM_LIMIT) || 8;
const REVEAL_MS = Number(process.env.QUIZ_REVEAL_MS) || 5000;

const rooms = new Map(); // key -> { peers: Map<socketId, peer>, quiz }

const getRoom = (key) => {
  if (!rooms.has(key)) rooms.set(key, { peers: new Map(), quiz: null });
  return rooms.get(key);
};

const publicPeer = (socketId, p) => ({
  peerId: socketId, userId: p.userId, name: p.name, isHost: p.isHost, hand: p.hand, media: p.media, breakout: p.breakout || 0
});

const questionPayload = (quiz) => {
  const q = quiz.questions[quiz.index];
  return {
    title: quiz.title,
    index: quiz.index,
    total: quiz.questions.length,
    question: q.question,
    options: q.options,
    seconds: quiz.seconds,
    remainingMs: Math.max(0, quiz.startedAt + quiz.seconds * 1000 - Date.now()),
    excludedUserId: quiz.excludedUserId
  };
};

const attach = (httpServer, corsOrigin) => {
  const io = new Server(httpServer, { cors: { origin: corsOrigin, credentials: true }, maxHttpBufferSize: 1e5 });

  io.use(async (socket, next) => {
    try {
      const decoded = jwt.verify(socket.handshake.auth?.token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id);
      if (!user || !user.isActive) return next(new Error('Not allowed'));
      socket.data.user = user;
      return next();
    } catch {
      return next(new Error('Please sign in again'));
    }
  });

  const finishQuiz = async (key) => {
    const room = rooms.get(key);
    const quiz = room?.quiz;
    if (!quiz) return;
    clearTimeout(quiz.timer);
    room.quiz = null;

    const board = engine.scoreboard(quiz.players);
    const earned = engine.leaderboardPoints(board);
    const granted = {};
    for (const row of earned) {
      try {
        granted[row.userId] = await points.award(row.userId, 'live_quiz', row.points, `quiz:${quiz.id}`, quiz.title);
      } catch (error) {
        console.error('Could not award quiz points:', error.message);
      }
    }
    const teams = quiz.teams && ['Red', 'Blue'].map((name) => ({
      name,
      score: [...quiz.players.values()].filter((p) => p.team === name).reduce((n, p) => n + p.score, 0),
      players: [...quiz.players.values()].filter((p) => p.team === name).map((p) => p.name)
    }));
    io.to(key).emit('quiz:end', { title: quiz.title, scoreboard: board, points: granted, teams });
  };

  const reveal = (key) => {
    const room = rooms.get(key);
    const quiz = room?.quiz;
    if (!quiz || quiz.phase !== 'question') return;
    clearTimeout(quiz.timer);
    quiz.phase = 'reveal';

    const q = quiz.questions[quiz.index];
    const counts = q.options.map((_, i) => [...quiz.answers.values()].filter((c) => c === i).length);
    io.to(key).emit('quiz:reveal', {
      index: quiz.index, answer: q.answer, counts, scoreboard: engine.scoreboard(quiz.players)
    });

    quiz.timer = setTimeout(() => {
      if (quiz.index + 1 >= quiz.questions.length) finishQuiz(key);
      else ask(key, quiz.index + 1);
    }, REVEAL_MS);
  };

  const ask = (key, index) => {
    const quiz = rooms.get(key)?.quiz;
    if (!quiz) return;
    Object.assign(quiz, { index, phase: 'question', startedAt: Date.now(), answers: new Map() });
    io.to(key).emit('quiz:question', questionPayload(quiz));
    quiz.timer = setTimeout(() => reveal(key), quiz.seconds * 1000);
  };

  // Reveal early once every connected player has answered.
  const revealIfAllAnswered = (key) => {
    const room = rooms.get(key);
    const quiz = room?.quiz;
    if (!quiz || quiz.phase !== 'question') return;
    const waiting = [...room.peers.values()].filter((p) => p.userId !== quiz.excludedUserId && !quiz.answers.has(p.userId));
    if (waiting.length === 0 && quiz.answers.size > 0) reveal(key);
  };

  io.on('connection', (socket) => {
    const user = socket.data.user;
    const userId = String(user._id);
    let joined = null; // { key, access }

    const leave = async () => {
      if (!joined) return;
      const { key, access } = joined;
      joined = null;
      socket.leave(key);
      const room = rooms.get(key);
      if (!room) return;
      room.peers.delete(socket.id);
      socket.to(key).emit('peer:left', { peerId: socket.id });

      const stillHere = [...room.peers.values()].some((p) => p.userId === userId);
      if (access.kind === 'class' && !access.isHost && !stillHere) {
        const liveClass = await LiveClass.findById(access.id);
        if (liveClass && liveClass.status === 'live') await liveClass.markStudentLeft(user._id);
      }
      if (room.peers.size === 0) {
        await finishQuiz(key);
        rooms.delete(key);
      } else {
        revealIfAllAnswered(key);
      }
    };

    // Every handler answers through ack and never throws out of the socket.
    const on = (event, handler) => socket.on(event, async (payload, ack) => {
      const reply = typeof ack === 'function' ? ack : () => {};
      try {
        await handler(payload || {}, reply);
      } catch (error) {
        console.error(`${event} failed:`, error.message);
        reply({ ok: false, message: 'Something went wrong' });
      }
    });

    on('room:join', async ({ kind, id, media }, reply) => {
      const access = await roomAccess(user, kind, id);
      if (!access) return reply({ ok: false, message: 'You cannot join this room. A class must be live, and you must belong to it.' });
      await leave();

      const key = `${kind}:${id}`;
      const room = getRoom(key);
      if (room.peers.size >= MAX_PEERS) return reply({ ok: false, message: `This room is full (${MAX_PEERS} people).` });

      const peers = [...room.peers].map(([sid, p]) => publicPeer(sid, p));
      const peer = { userId, name: user.name, isHost: access.isHost, hand: false, media: { audio: !!media?.audio, video: !!media?.video } };
      room.peers.set(socket.id, peer);
      joined = { key, access };
      socket.join(key);
      socket.to(key).emit('peer:joined', publicPeer(socket.id, peer));

      if (kind === 'class' && !access.isHost) {
        const liveClass = await LiveClass.findById(id);
        await liveClass.addAttendee(user._id);
      }

      const quiz = room.quiz && room.quiz.phase === 'question'
        ? { ...questionPayload(room.quiz), answered: room.quiz.answers.has(userId) }
        : null;
      return reply({ ok: true, room: access, peers, self: publicPeer(socket.id, peer), quiz });
    });

    on('room:leave', async (_, reply) => {
      await leave();
      reply({ ok: true });
    });

    // Relay WebRTC offers, answers and ICE candidates, only between people in the same room.
    on('signal', ({ to, data }) => {
      if (joined && rooms.get(joined.key)?.peers.has(to)) io.to(to).emit('signal', { from: socket.id, data });
    });

    on('peer:update', ({ hand, media }) => {
      const peer = joined && rooms.get(joined.key)?.peers.get(socket.id);
      if (!peer) return;
      if (typeof hand === 'boolean') peer.hand = hand;
      if (media) peer.media = { audio: !!media.audio, video: !!media.video };
      io.to(joined.key).emit('peer:updated', publicPeer(socket.id, peer));
    });

    on('chat', async ({ text }) => {
      const message = String(text || '').trim().slice(0, 500);
      if (!joined || !message) return;
      if (joined.access.kind === 'group' && await StudyGroup.exists({ _id: joined.access.id, muted: user._id })) return;
      const room = rooms.get(joined?.key);
      if (room) classroom.sendToBreakout(io, room, socket.id, 'chat', { userId, name: user.name, text: message, at: Date.now() });
    });

    classroom.register({ io, rooms, socket, user, on, publicPeer, current: () => joined });

    on('quiz:generate', async ({ topic, count }, reply) => {
      if (!joined?.access.canQuiz) return reply({ ok: false, message: 'Only the host can run a quiz' });
      const subject = String(topic || '').trim().slice(0, 200);
      if (!subject) return reply({ ok: false, message: 'Enter a topic first' });
      const n = Math.min(10, Math.max(3, Number(count) || 5));
      try {
        const raw = await generateJSON(
          `Write ${n} multiple-choice questions for college students on: ${subject}.\n` +
          'Return only a JSON array of objects {"question": string, "options": [4 strings], "answer": index of the correct option 0-3}.'
        );
        const questions = engine.sanitizeQuestions(raw);
        if (!questions.length) throw new Error('No usable questions');
        // Held on the server so the host can play without seeing the answers.
        socket.data.draft = { title: subject, questions };
        return reply({ ok: true, count: questions.length });
      } catch (error) {
        console.error('Quiz generation failed:', error.message);
        return reply({ ok: false, message: 'AI could not write a quiz right now. Type your own questions instead.' });
      }
    });

    // Five questions on what the teacher last marked as taught.
    on('quiz:warmup', async (_, reply) => {
      if (!joined?.access.canQuiz || joined.access.kind !== 'class') return reply({ ok: false, message: 'Warm-ups are for class teachers' });
      const taught = await Item.find({ kind: 'taught', scope: `section:${joined.access.sectionId}` }).sort({ createdAt: -1 }).limit(3);
      const topics = taught.map((t) => t.title);
      if (!topics.length) return reply({ ok: false, message: 'Tick taught topics under Teach, Coverage first' });
      let questions = [];
      try {
        questions = engine.sanitizeQuestions(await generateJSON(
          `Write 5 short multiple-choice revision questions on: ${topics.join(', ')}.\n` +
          'Return only a JSON array of objects {"question": string, "options": [4 strings], "answer": index of the correct option 0-3}.'
        ));
      } catch (error) {
        console.error('Warm-up generation failed:', error.message);
      }
      if (!questions.length) {
        const bank = await Item.find({ kind: 'bank', title: { $in: topics }, scope: { $in: [`college:${collegeKey(user.college) || '-'}`, `user:${userId}`] } }).limit(20);
        questions = engine.sanitizeQuestions(bank.map((b) => b.data).sort(() => Math.random() - 0.5).slice(0, 5));
      }
      if (!questions.length) return reply({ ok: false, message: 'The AI is busy and the question bank has nothing on these topics' });
      socket.data.draft = { title: `Warm-up: ${topics.join(', ')}`.slice(0, 100), questions };
      return reply({ ok: true, count: questions.length });
    });

    on('quiz:start', ({ title, questions, seconds, useDraft, teams }, reply) => {
      if (!joined?.access.canQuiz) return reply({ ok: false, message: 'Only the host can run a quiz' });
      const room = rooms.get(joined.key);
      if (room.quiz) return reply({ ok: false, message: 'A quiz is already running' });

      const draft = useDraft ? socket.data.draft : null;
      const list = draft ? draft.questions : engine.sanitizeQuestions(questions);
      if (!list.length) return reply({ ok: false, message: 'Each question needs 2 to 4 options and a marked answer' });
      socket.data.draft = null;

      room.quiz = {
        id: `${joined.key}:${Date.now()}`,
        title: String(draft?.title || title || 'Quick quiz').slice(0, 100),
        questions: list,
        seconds: engine.clampSeconds(seconds),
        players: new Map(),
        teams: Boolean(teams),
        // Whoever typed the answers cannot also compete.
        excludedUserId: draft ? null : userId,
        index: 0
      };
      // A class teacher never competes with the students.
      if (joined.access.kind === 'class') room.quiz.excludedUserId = userId;
      reply({ ok: true });
      return ask(joined.key, 0);
    });

    on('quiz:answer', ({ index, choice }, reply) => {
      const quiz = joined && rooms.get(joined.key)?.quiz;
      if (!quiz || quiz.phase !== 'question' || quiz.index !== index) return reply({ ok: false, message: 'Too late' });
      if (quiz.excludedUserId === userId) return reply({ ok: false, message: 'The host does not play this quiz' });
      const q = quiz.questions[index];
      if (!Number.isInteger(choice) || choice < 0 || choice >= q.options.length) return reply({ ok: false });
      if (quiz.answers.has(userId)) return reply({ ok: false, message: 'Already answered' });

      quiz.answers.set(userId, choice);
      // Newcomers join whichever team is smaller.
      const reds = [...quiz.players.values()].filter((p) => p.team === 'Red').length;
      const player = quiz.players.get(userId) || { name: user.name, score: 0, correct: 0, team: reds <= quiz.players.size - reds ? 'Red' : 'Blue' };
      const correct = choice === q.answer;
      player.score += engine.answerScore(correct, Date.now() - quiz.startedAt, quiz.seconds);
      if (correct) player.correct += 1;
      else recordMistake(user._id, quiz.title, q).catch((e) => console.error('Mistake not saved:', e.message));
      quiz.players.set(userId, player);

      reply({ ok: true });
      io.to(joined.key).emit('quiz:progress', { answered: quiz.answers.size });
      return revealIfAllAnswered(joined.key);
    });

    on('quiz:stop', (_, reply) => {
      if (!joined?.access.canQuiz) return reply({ ok: false });
      reply({ ok: true });
      return finishQuiz(joined.key);
    });

    socket.on('disconnect', () => leave().catch((e) => console.error('Leave failed:', e.message)));
  });

  // Called when a teacher ends a class.
  io.closeRoom = async (key) => {
    await finishQuiz(key);
    io.to(key).emit('room:closed');
    io.in(key).socketsLeave(key);
    rooms.delete(key);
  };

  return io;
};

// Names of the people currently in a room.
const presence = (key) => [...(rooms.get(key)?.peers.values() || [])].map((p) => p.name);

module.exports = { attach, presence };
