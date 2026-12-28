import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Hand, Mic, MicOff, MonitorUp, PhoneOff, Video, VideoOff } from 'lucide-react';
import api, { errorText } from '../../lib/api';
import { Card, Notice, PageHeader, Spinner, Tabs, danger, input, primary, secondary } from '../../components/kit';
import { Avatar } from '../../components/PixelArt';
import useRoom from './useRoom';
import QuizPanel from './QuizPanel';
import { AskPanel, ToolsPanel } from './ClassTools';

export default function Room() {
  const { kind, id } = useParams();
  // A new key per room resets all call state when you move between rooms.
  return <RoomSession key={`${kind}:${id}`} kind={kind} id={id} />;
}

function RoomSession({ kind, id }) {
  const navigate = useNavigate();
  const session = useRoom(kind, id);
  const { status, error, room, self, peers, streams, localStream, media, sharing, messages, quiz, result } = session;
  const [panel, setPanel] = useState(window.location.search.includes('focus') ? 'tools' : 'quiz');
  const [text, setText] = useState('');
  const [actionError, setActionError] = useState('');
  const [blocked, setBlocked] = useState([]);
  useEffect(() => { api.get('/account/prefs').then((r) => setBlocked(r.data.prefs.blocked || [])).catch(() => {}); }, []);
  const back = kind === 'group' ? `/groups/${id}` : '/live';

  // Bring the quiz forward when it starts, even if the chat is open.
  useEffect(() => { if (quiz || result) setPanel('quiz'); }, [quiz?.index, Boolean(result)]);

  if (status === 'failed') return <><Notice>{error}</Notice><Link to={back} className={secondary}>Go back</Link></>;
  if (status === 'closed') return <><Notice tone="ok">The class has ended.</Notice><Link to="/leaderboard" className={primary}>See the leaderboard</Link></>;
  if (!room) return <><Spinner /><p className="text-center text-sm text-gray-500">Allow camera and microphone access to join.</p></>;

  const others = Object.values(peers).filter((p) => (p.breakout || 0) === (self.breakout || 0));
  const shown = messages.filter((m) => !blocked.includes(m.userId));
  const block = async (userId) => {
    const next = [...blocked, userId];
    setBlocked(next);
    await api.put('/account/prefs', { blocked: next });
  };
  const send = (e) => {
    e.preventDefault();
    session.emit('chat', { text });
    setText('');
  };

  const endClass = async () => {
    if (!window.confirm('End the class for everyone?')) return;
    try {
      await api.post(`/live-class/${id}/end`);
      navigate('/live');
    } catch (e) {
      setActionError(errorText(e));
    }
  };

  return (
    <>
      <PageHeader title={room.title} subtitle={`${others.length + 1} in the room${status === 'connecting' ? ' · reconnecting…' : ''}`} />
      <Notice>{actionError}</Notice>
      {session.tools?.recording && <p role="status" className="mb-3 border border-red-500 bg-red-50 p-2 text-sm font-semibold text-red-700">{session.tools.recording} is recording this call.</p>}
      {self.breakout > 0 && <p role="status" className="mb-3 border border-primary-500 bg-primary-50 p-2 text-sm">You are in breakout room {self.breakout}.</p>}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <div className={`grid gap-2 ${others.length ? 'sm:grid-cols-2' : ''}`}>
            <Tile stream={localStream} name={`${self.name} (you)`} hand={self.hand} video={media.video || sharing} audio={media.audio} muted mirrored={!sharing} />
            {others.map((p) => (
              <Tile key={p.peerId} stream={streams[p.peerId]} name={p.name + (p.isHost ? ' · host' : '')} hand={p.hand} video={p.media.video} audio={p.media.audio} />
            ))}
          </div>
          {!others.length && <p className="mt-2 text-center text-sm text-gray-500">You are the first one here. Others join from their {kind === 'group' ? 'group page' : 'Live page'}.</p>}

          <div className="mt-3 flex flex-wrap justify-center gap-2">
            <button type="button" disabled={!localStream?.getAudioTracks().length} title={localStream?.getAudioTracks().length ? undefined : 'No microphone access'} className={media.audio ? secondary : danger} onClick={() => session.toggle('audio')}>
              {media.audio ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />} {media.audio ? 'Mute' : 'Unmute'}
            </button>
            <button type="button" disabled={!localStream?.getVideoTracks().length} title={localStream?.getVideoTracks().length ? undefined : 'No camera access'} className={media.video ? secondary : danger} onClick={() => session.toggle('video')}>
              {media.video ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />} {media.video ? 'Stop video' : 'Start video'}
            </button>
            {navigator.mediaDevices?.getDisplayMedia && (
              <button type="button" className={sharing ? primary : secondary} onClick={session.share}><MonitorUp className="h-4 w-4" /> {sharing ? 'Stop sharing' : 'Share screen'}</button>
            )}
            <button type="button" className={self.hand ? primary : secondary} onClick={() => session.emit('peer:update', { hand: !self.hand })}><Hand className="h-4 w-4" /> {self.hand ? 'Lower hand' : 'Raise hand'}</button>
            <Link to={back} className={danger}><PhoneOff className="h-4 w-4" /> Leave</Link>
            {kind === 'class' && room.isHost && <button type="button" className={danger} onClick={endClass}>End class</button>}
          </div>
        </div>

        <div className="space-y-3">
          <Tabs value={panel} onChange={setPanel} options={[['quiz', 'Quiz'], ['ask', `Ask${session.tools?.questions.length ? ` (${session.tools.questions.length})` : ''}`], ['chat', `Chat${shown.length ? ` (${shown.length})` : ''}`], ['tools', 'Tools']]} />
          <div className={panel === 'ask' ? 'space-y-3' : 'hidden'}><AskPanel session={session} /></div>
          {/* Mounted always, so recording and captions carry on behind other tabs. */}
          <div className={panel === 'tools' ? 'space-y-3' : 'hidden'}><ToolsPanel session={session} kind={kind} id={id} /></div>
          {/* Kept mounted so a half-written quiz survives a look at the chat. */}
          <div className={panel === 'quiz' ? 'space-y-3' : 'hidden'}><QuizPanel session={session} /></div>
          {panel === 'chat' && (
            <Card>
              <ul className="mb-3 h-72 space-y-2 overflow-y-auto text-sm" aria-live="polite">
                {shown.map((m, i) => (
                  <li key={i}>
                    <b>{m.userId === self.userId ? 'You' : m.name}:</b> {m.text}
                    {m.userId !== self.userId && <button type="button" className="ml-2 text-xs text-gray-400 underline" onClick={() => block(m.userId)}>Block</button>}
                  </li>
                ))}
                {!shown.length && <li className="text-gray-400">No messages yet.</li>}
              </ul>
              <form className="flex gap-2" onSubmit={send}>
                <input className={input} aria-label="Message" placeholder="Message everyone" maxLength={500} value={text} onChange={(e) => setText(e.target.value)} />
                <button className={primary} disabled={!text.trim()}>Send</button>
              </form>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}

function Tile({ stream, name, hand, video, audio, muted = false, mirrored = false }) {
  const ref = useRef(null);
  useEffect(() => {
    if (ref.current && ref.current.srcObject !== stream) ref.current.srcObject = stream || null;
  });

  return (
    <div className="relative aspect-video overflow-hidden border border-ink bg-ink">
      {/* The video element stays mounted so audio keeps playing with the camera off. */}
      <video ref={ref} autoPlay playsInline muted={muted} className={`h-full w-full object-contain ${mirrored ? '-scale-x-100' : ''} ${video ? '' : 'invisible'}`} />
      {!video && <span className="absolute inset-0 flex items-center justify-center"><Avatar name={name.replace(/ (\(you\)|· host)$/, '')} className="h-1/2 w-auto aspect-square" /></span>}
      <span className="absolute bottom-2 left-2 flex items-center gap-1 rounded bg-black/60 px-2 py-0.5 text-xs text-white">
        {!audio && <MicOff className="h-3 w-3" aria-label="Muted" />}
        {name}
      </span>
      {hand && <span className="absolute right-2 top-2 rounded-full bg-amber-400 p-1.5" title="Hand raised"><Hand className="h-4 w-4" /></span>}
    </div>
  );
}
