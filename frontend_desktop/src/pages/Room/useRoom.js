// Video room state: socket signalling, peer-to-peer media, chat and the live quiz.
import { useCallback, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { SOCKET_URL } from '../../lib/api';

const RTC_CONFIG = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };

const openMedia = async () => {
  const video = { width: { ideal: 640 }, height: { ideal: 360 } };
  // Data saver joins with sound only.
  const tries = localStorage.getItem('datasaver') === 'on' ? [{ audio: true }] : [{ audio: true, video }, { audio: true }, { video }];
  for (const constraints of tries) {
    try {
      return await navigator.mediaDevices.getUserMedia(constraints);
    } catch {
      // Try with less; people without a camera or mic can still join.
    }
  }
  return new MediaStream();
};

export default function useRoom(kind, id) {
  const [status, setStatus] = useState('connecting');
  const [error, setError] = useState('');
  const [room, setRoom] = useState(null);
  const [self, setSelf] = useState(null);
  const [peers, setPeers] = useState({});
  const [streams, setStreams] = useState({});
  const [localStream, setLocalStream] = useState(null);
  const [media, setMedia] = useState({ audio: false, video: false });
  const [sharing, setSharing] = useState(false);
  const [messages, setMessages] = useState([]);
  const [quiz, setQuiz] = useState(null);
  const [result, setResult] = useState(null);
  const [tools, setTools] = useState(null);
  const [captions, setCaptions] = useState([]);
  const refs = useRef({ socket: null, local: null, screen: null, connections: new Map() });

  const outgoing = (trackKind) => {
    const { local, screen } = refs.current;
    if (trackKind === 'video' && screen) return screen.getVideoTracks()[0];
    return local?.getTracks().find((t) => t.kind === trackKind) || null;
  };

  useEffect(() => {
    let cancelled = false;
    const state = refs.current;
    const { connections } = state;
    let socket = null;

    const closePeer = (peerId) => {
      connections.get(peerId)?.pc.close();
      connections.delete(peerId);
      setStreams((s) => { const { [peerId]: _, ...rest } = s; return rest; });
    };

    const createPeer = (peerId) => {
      const pc = new RTCPeerConnection(RTC_CONFIG);
      const entry = { pc, candidates: [], stream: new MediaStream() };
      connections.set(peerId, entry);
      pc.onicecandidate = (e) => e.candidate && socket.emit('signal', { to: peerId, data: { candidate: e.candidate } });
      pc.ontrack = (e) => {
        entry.stream.addTrack(e.track);
        setStreams((s) => ({ ...s, [peerId]: entry.stream }));
      };
      return entry;
    };

    // The newcomer calls everyone already in the room.
    const call = async (peerId) => {
      const { pc } = createPeer(peerId);
      for (const trackKind of ['audio', 'video']) {
        const transceiver = pc.addTransceiver(trackKind, { direction: 'sendrecv' });
        await transceiver.sender.replaceTrack(outgoing(trackKind));
      }
      await pc.setLocalDescription(await pc.createOffer());
      socket.emit('signal', { to: peerId, data: { sdp: pc.localDescription } });
    };

    const onSignal = async ({ from, data }) => {
      const entry = connections.get(from) || createPeer(from);
      const { pc } = entry;
      if (data.candidate) {
        if (pc.remoteDescription) await pc.addIceCandidate(data.candidate);
        else entry.candidates.push(data.candidate);
        return;
      }
      await pc.setRemoteDescription(data.sdp);
      if (data.sdp.type === 'offer') {
        for (const transceiver of pc.getTransceivers()) {
          transceiver.direction = 'sendrecv';
          await transceiver.sender.replaceTrack(outgoing(transceiver.receiver.track.kind));
        }
        await pc.setLocalDescription(await pc.createAnswer());
        socket.emit('signal', { to: from, data: { sdp: pc.localDescription } });
      }
      for (const candidate of entry.candidates.splice(0)) await pc.addIceCandidate(candidate);
    };

    const join = () => {
      [...connections.keys()].forEach(closePeer);
      const tracks = state.local.getTracks();
      const wanted = { audio: tracks.some((t) => t.kind === 'audio' && t.enabled), video: tracks.some((t) => t.kind === 'video' && t.enabled) };
      socket.emit('room:join', { kind, id, media: wanted }, (ack) => {
        if (cancelled) return;
        if (!ack?.ok) {
          setError(ack?.message || 'Could not join');
          setStatus('failed');
          return;
        }
        setRoom(ack.room);
        setSelf(ack.self);
        setMedia(wanted);
        setPeers(Object.fromEntries(ack.peers.map((p) => [p.peerId, p])));
        setQuiz(ack.quiz ? { ...ack.quiz, phase: 'question', endsAt: Date.now() + ack.quiz.remainingMs } : null);
        setStatus('joined');
        socket.emit('class:sync', {}, () => {});
        ack.peers.forEach((p) => call(p.peerId).catch((e) => console.error('Call failed', e)));
      });
    };

    (async () => {
      const local = await openMedia();
      if (cancelled) { local.getTracks().forEach((t) => t.stop()); return; }
      // A focus room is silent: join muted.
      if (new URLSearchParams(window.location.search).has('focus')) local.getAudioTracks().forEach((t) => { t.enabled = false; });
      state.local = local;
      setLocalStream(local);

      socket = io(SOCKET_URL, { auth: { token: localStorage.getItem('token') } });
      state.socket = socket;
      socket.on('connect', join);
      socket.on('connect_error', (e) => { setError(e.message); setStatus('failed'); });
      socket.on('disconnect', () => setStatus((s) => (s === 'joined' ? 'connecting' : s)));
      socket.on('peer:joined', (p) => setPeers((all) => ({ ...all, [p.peerId]: p })));
      socket.on('peer:updated', (p) => {
        if (p.peerId === socket.id) setSelf(p);
        else setPeers((all) => ({ ...all, [p.peerId]: p }));
      });
      socket.on('peer:left', ({ peerId }) => {
        closePeer(peerId);
        setPeers((all) => { const { [peerId]: _, ...rest } = all; return rest; });
      });
      socket.on('signal', (message) => onSignal(message).catch((e) => console.error('Signal failed', e)));
      socket.on('chat', (m) => setMessages((all) => [...all.slice(-199), m]));
      socket.on('quiz:question', (q) => { setResult(null); setQuiz({ ...q, phase: 'question', endsAt: Date.now() + q.remainingMs }); });
      socket.on('quiz:progress', ({ answered }) => setQuiz((q) => q && { ...q, answeredCount: answered }));
      socket.on('quiz:reveal', (r) => setQuiz((q) => q && { ...q, ...r, phase: 'reveal' }));
      socket.on('quiz:end', (r) => { setQuiz(null); setResult(r); });
      socket.on('class:state', setTools);
      socket.on('caption', (c) => setCaptions((all) => [...all.slice(-4), c]));
      socket.on('room:closed', () => { setStatus('closed'); socket.disconnect(); });
    })();

    return () => {
      cancelled = true;
      socket?.disconnect();
      [...connections.keys()].forEach(closePeer);
      state.local?.getTracks().forEach((t) => t.stop());
      state.screen?.getTracks().forEach((t) => t.stop());
      state.local = null;
      state.screen = null;
    };
  }, [kind, id]);

  // Breakouts: send no sound or picture to people in another small room.
  const others = Object.values(peers).map((p) => `${p.peerId}:${p.breakout || 0}`).join();
  const mine = self?.breakout || 0;
  useEffect(() => {
    refs.current.connections.forEach(({ pc }, peerId) => {
      const together = (peers[peerId]?.breakout || 0) === mine;
      pc.getTransceivers().forEach((t) => {
        t.sender.replaceTrack(together ? outgoing(t.receiver.track.kind) : null).catch(() => {});
      });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [others, mine, streams]);

  const emit = useCallback((event, payload) => new Promise((resolve) => {
    refs.current.socket.emit(event, payload, resolve);
  }), []);

  const toggle = (trackKind) => {
    const track = refs.current.local?.getTracks().find((t) => t.kind === trackKind);
    if (!track) return;
    track.enabled = !track.enabled;
    const next = { ...media, [trackKind]: track.enabled };
    setMedia(next);
    refs.current.socket.emit('peer:update', { media: next });
  };

  const sendVideo = () => refs.current.connections.forEach(({ pc }) => {
    const transceiver = pc.getTransceivers().find((t) => t.receiver.track.kind === 'video');
    transceiver?.sender.replaceTrack(outgoing('video'));
  });

  const stopShare = () => {
    refs.current.screen?.getTracks().forEach((t) => t.stop());
    refs.current.screen = null;
    setSharing(false);
    sendVideo();
  };

  const share = async () => {
    if (refs.current.screen) return stopShare();
    try {
      const screen = await navigator.mediaDevices.getDisplayMedia({ video: true });
      screen.getVideoTracks()[0].onended = stopShare;
      refs.current.screen = screen;
      setSharing(true);
      sendVideo();
    } catch {
      // The person closed the screen picker.
    }
    return undefined;
  };

  return {
    status, error, room, self, peers, streams, localStream, media, sharing, messages, quiz, result, tools, captions,
    toggle, share, emit,
    clearResult: () => setResult(null),
    markChoice: (myChoice) => setQuiz((q) => q && { ...q, myChoice, answered: true })
  };
}
