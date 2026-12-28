// Side panels of the video room: questions and polls, then host and recording tools.
import { useEffect, useRef, useState } from 'react';
import api, { errorText } from '../../lib/api';
import { saveFile } from '../../lib/files';
import { Card, Notice, input, primary, secondary, danger } from '../../components/kit';

export function AskPanel({ session }) {
  const { tools, self, emit } = session;
  const [question, setQuestion] = useState('');
  const [poll, setPoll] = useState({ question: '', options: '' });
  const [answers, setAnswers] = useState(['', '']);
  if (!tools) return null;
  const host = self?.isHost;

  return (
    <>
      {tools.exit && !host && (
        <Card title="Exit ticket">
          {tools.exit.done ? <p className="text-sm">Sent. Thank you.</p> : (
            <form className="flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); emit('exit:answer', { answers }); }}>
              {tools.exit.questions.map((q, i) => (
                <label key={q} className="text-sm">{q}
                  <textarea rows={2} className={input} value={answers[i]} onChange={(e) => setAnswers((a) => Object.assign([...a], { [i]: e.target.value }))} />
                </label>
              ))}
              <button type="submit" className={primary}>Send</button>
            </form>
          )}
        </Card>
      )}

      <Card title="Understanding">
        {host ? (
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm"><span className="font-tag text-2xl">{tools.lost}</span> feeling lost</p>
            <button type="button" className={secondary} onClick={() => emit('pulse:clear')}>Reset</button>
          </div>
        ) : (
          <button type="button" className={tools.iAmLost ? danger : secondary} aria-pressed={tools.iAmLost} onClick={() => emit('pulse:lost', { lost: !tools.iAmLost })}>
            {tools.iAmLost ? 'I said I am lost (undo)' : "I'm lost"}
          </button>
        )}
      </Card>

      <Card title="Quiet questions">
        <p className="mb-2 text-xs text-gray-500">Classmates never see who asked. In a class, the teacher does.</p>
        <form className="mb-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); emit('qa:ask', { text: question }); setQuestion(''); }}>
          <input aria-label="Your question" placeholder="Ask quietly" className={input} value={question} onChange={(e) => setQuestion(e.target.value)} />
          <button type="submit" className={primary} disabled={!question.trim()}>Ask</button>
        </form>
        <ul className="flex flex-col gap-2">
          {tools.questions.map((q) => (
            <li key={q.id} className={`flex items-start gap-2 border border-gray-200 p-2 text-sm ${q.answered ? 'opacity-60' : ''}`}>
              <button type="button" className={q.voted ? primary : secondary} aria-pressed={q.voted} aria-label={`Upvote: ${q.text}`} onClick={() => emit('qa:vote', { id: q.id })}>▲ {q.votes}</button>
              <span className="flex-1">{q.text}<span className="block text-xs text-gray-500">{q.mine ? 'You' : q.by || 'A classmate'}{q.answered ? ' · answered' : ''}</span></span>
              {host && !q.answered && <button type="button" className={secondary} onClick={() => emit('qa:done', { id: q.id })}>Done</button>}
            </li>
          ))}
          {!tools.questions.length && <li className="text-sm text-gray-400">No questions yet.</li>}
        </ul>
      </Card>

      {(tools.poll || host) && (
        <Card title="Quick poll">
          {tools.poll ? (
            <>
              <p className="mb-2 text-sm font-semibold">{tools.poll.question}</p>
              <div className="flex flex-col gap-2">
                {tools.poll.options.map((o, i) => (
                  <button key={o} type="button" className={`${tools.poll.mine === i ? primary : secondary} !justify-between`} onClick={() => emit('poll:vote', { choice: i })}>
                    <span>{o}</span><span>{tools.poll.counts[i]}</span>
                  </button>
                ))}
              </div>
              {host && <button type="button" className={`${danger} mt-2`} onClick={() => emit('poll:end')}>End poll</button>}
            </>
          ) : (
            <form className="flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); emit('poll:start', { question: poll.question, options: poll.options.split(',') }); setPoll({ question: '', options: '' }); }}>
              <input aria-label="Poll question" placeholder="Question" required className={input} value={poll.question} onChange={(e) => setPoll({ ...poll, question: e.target.value })} />
              <input aria-label="Poll options, comma separated" placeholder="Options, separated by commas" required className={input} value={poll.options} onChange={(e) => setPoll({ ...poll, options: e.target.value })} />
              <button type="submit" className={primary}>Start poll</button>
            </form>
          )}
        </Card>
      )}
      {tools.exit && host && <Card title="Exit ticket"><p className="text-sm">{tools.exit.count} answers saved. Read them under Teach.</p></Card>}
    </>
  );
}

const clock = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;

function FocusTimer({ session }) {
  const left = session.tools?.focusLeft || 0;
  const [seconds, setSeconds] = useState(0);
  useEffect(() => setSeconds(Math.round(left / 1000)), [left]);
  useEffect(() => {
    if (seconds <= 0) return undefined;
    const id = setTimeout(() => setSeconds((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [seconds]);
  return (
    <Card title="Shared focus timer">
      {seconds > 0 ? (
        <>
          <p className="font-tag text-3xl" role="timer">{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</p>
          <button type="button" className={secondary} onClick={() => session.emit('focus:start', { minutes: 0 })}>Stop</button>
        </>
      ) : (
        <div className="flex flex-wrap gap-2">
          {[25, 50].map((m) => <button key={m} type="button" className={secondary} onClick={() => session.emit('focus:start', { minutes: m })}>{m} min</button>)}
        </div>
      )}
    </Card>
  );
}

export function ToolsPanel({ session, kind, id }) {
  const { tools, self, room, emit, messages, captions, result, localStream, streams, peers } = session;
  const [marks, setMarks] = useState([]);
  const [label, setLabel] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [captioning, setCaptioning] = useState(false);
  const [recording, setRecording] = useState(false);
  const started = useRef(Date.now());
  const rec = useRef(null);
  const recognition = useRef(null);
  const host = self?.isHost;
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;

  const mark = (title) => setMarks((m) => [...m, { at: Date.now() - started.current, title, chat: messages.slice(-3).map((x) => `${x.name}: ${x.text}`) }]);
  // Each finished quiz becomes a chapter on its own.
  useEffect(() => { if (result) mark(`Quiz: ${result.title}`); }, [result]);

  useEffect(() => () => {
    recognition.current?.stop();
    recognition.current = null;
    if (rec.current?.recorder.state === 'recording') rec.current.recorder.stop();
  }, []);

  const toggleCaptions = () => {
    if (captioning) {
      recognition.current?.stop();
      recognition.current = null;
      setCaptioning(false);
      return;
    }
    const r = new Speech();
    r.continuous = true;
    r.lang = localStorage.getItem('captionLang') || 'en-IN';
    r.onresult = (e) => emit('caption', { text: e.results[e.results.length - 1][0].transcript });
    r.onerror = () => { setError('Captions are not available right now.'); recognition.current = null; setCaptioning(false); };
    r.onend = () => { if (recognition.current === r) r.start(); };
    r.start();
    recognition.current = r;
    setCaptioning(true);
  };

  const download = () => {
    const text = marks.map((m) => `${clock(m.at)}  ${m.title}\n${m.chat.map((c) => `    ${c}`).join('\n')}`).join('\n');
    saveFile(`${room.title}-chapters.txt`, text || 'No bookmarks.');
  };

  const toggleRecording = async () => {
    if (rec.current?.recorder.state === 'recording') {
      rec.current.recorder.stop();
      return;
    }
    if (!window.confirm('Record this call? Everyone will see that you are recording. Only record if they agree.')) return;
    try {
      // Everyone's sound mixed into one track, with your camera or shared screen as the picture.
      const audio = new AudioContext();
      const mix = audio.createMediaStreamDestination();
      [localStream, ...Object.keys(peers).map((p) => streams[p])].forEach((s) => {
        if (s?.getAudioTracks().length) audio.createMediaStreamSource(s).connect(mix);
      });
      const stream = new MediaStream([...mix.stream.getAudioTracks(), ...(localStream?.getVideoTracks() || [])]);
      const recorder = new MediaRecorder(stream);
      const chunks = [];
      recorder.ondataavailable = (e) => chunks.push(e.data);
      recorder.onstop = () => {
        saveFile(`${room.title}.webm`, new Blob(chunks, { type: 'video/webm' }));
        audio.close();
        setRecording(false);
        emit('rec:state', { on: false });
      };
      recorder.start(1000);
      started.current = Date.now();
      setMarks([]);
      rec.current = { recorder };
      setRecording(true);
      emit('rec:state', { on: true });
    } catch {
      setError('This browser cannot record here.');
    }
  };

  const saveRecap = async () => {
    const body = [
      `Recap of ${room.title}, ${new Date().toDateString()}`,
      marks.length ? `\nMoments:\n${marks.map((m) => `- ${clock(m.at)} ${m.title}`).join('\n')}` : '',
      tools?.questions.length ? `\nQuestions asked:\n${tools.questions.map((q) => `- ${q.text}`).join('\n')}` : '',
      result ? `\nLast quiz: ${result.title}, top score ${result.scoreboard[0]?.name || '-'}` : '',
      messages.length ? `\nChat:\n${messages.slice(-40).map((m) => `${m.name}: ${m.text}`).join('\n')}` : ''
    ].join('\n').slice(0, 5000);
    const scope = kind === 'group' ? `group:${id}` : room.isHost ? `section:${room.sectionId}` : 'user:me';
    try {
      await api.post('/items', { kind: 'recap', scope, title: `Recap: ${room.title}`, body });
      setNote('Recap saved.');
    } catch (e) {
      setError(errorText(e));
    }
  };

  return (
    <>
      <Notice>{error}</Notice>
      <FocusTimer session={session} />
      <Card title="Bookmarks">
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); mark(label || 'Bookmark'); setLabel(''); }}>
          <input aria-label="Bookmark name" placeholder="Name this moment" className={input} value={label} onChange={(e) => setLabel(e.target.value)} />
          <button type="submit" className={primary}>Mark</button>
        </form>
        <ul className="mt-2 text-sm">{marks.map((m) => <li key={m.at}>{clock(m.at)} · {m.title}</li>)}</ul>
        <div className="mt-2 flex flex-wrap gap-2">
          {marks.length > 0 && <button type="button" className={secondary} onClick={download}>Download list</button>}
          <button type="button" className={secondary} onClick={saveRecap}>Save class recap</button>
        </div>
        {note && <p role="status" className="mt-2 text-sm">{note}</p>}
      </Card>

      <Card title="Captions">
        {Speech ? (
          <>
            <p className="mb-2 text-xs text-gray-500">Turns your speech into text for the others. Your browser sends the audio to its speech service.</p>
            <button type="button" className={captioning ? primary : secondary} aria-pressed={captioning} onClick={toggleCaptions}>{captioning ? 'Stop captioning me' : 'Caption my voice'}</button>
          </>
        ) : <p className="text-sm text-gray-500">This browser cannot make captions. You can still read other people&apos;s.</p>}
        <ul className="mt-2 text-sm" aria-live="polite">{captions.map((c) => <li key={c.at}><b>{c.name}:</b> {c.text}</li>)}</ul>
      </Card>

      {host && (
        <Card title="Host tools">
          <p className="text-sm font-semibold">Breakout rooms</p>
          <div className="mt-1 flex flex-wrap gap-2">
            {[2, 3, 4].map((n) => <button key={n} type="button" className={secondary} onClick={() => emit('breakout:start', { count: n })}>{n} rooms</button>)}
            <button type="button" className={secondary} onClick={() => emit('breakout:start', { count: 0 })}>Bring back</button>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            <span className="text-sm">Visit:</span>
            {[0, 1, 2, 3, 4].map((n) => <button key={n} type="button" className={(self.breakout || 0) === n ? primary : secondary} onClick={() => emit('breakout:visit', { to: n })}>{n || 'Main'}</button>)}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className={secondary} onClick={() => emit('exit:start')}>Send exit ticket</button>
            {window.MediaRecorder && <button type="button" className={recording ? danger : secondary} onClick={toggleRecording}>{recording ? 'Stop and save recording' : 'Record call'}</button>}
          </div>
        </Card>
      )}
    </>
  );
}
