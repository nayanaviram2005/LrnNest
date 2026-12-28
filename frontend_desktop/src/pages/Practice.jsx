import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api, { errorText } from '../lib/api';
import { play } from '../lib/fx';
import { offlinePack, saveFile } from '../lib/files';
import Board, { useItems, when } from '../components/Board';
import { Card, Empty, Notice, PageHeader, Spinner, Tabs, input, primary, secondary } from '../components/kit';

export function useProgress() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const load = useCallback(() => api.get('/study/progress')
    .then((r) => setData(r.data))
    .catch((e) => setError(errorText(e))), []);
  useEffect(() => { load(); }, [load]);
  return { data, error, reload: load };
}

export function SubjectPicker({ subjects, value, onChange }) {
  return (
    <select aria-label="Subject" className={input} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">Choose a subject</option>
      {subjects.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
    </select>
  );
}

function Mistakes() {
  const [data, setData] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const load = useCallback(() => api.get('/study/mistakes').then((r) => setData(r.data)).catch((e) => setError(errorText(e))), []);
  useEffect(() => { load(); }, [load]);

  if (!data) return error ? <Notice>{error}</Notice> : <Spinner />;
  const current = result?.question || data.due[0];
  const answer = async (choice) => {
    try {
      const { data: r } = await api.post(`/study/mistakes/${current._id}`, { choice });
      play(r.correct ? 'correct' : 'wrong');
      setResult({ ...r, question: current, choice });
    } catch (e) {
      setError(errorText(e));
    }
  };

  return (
    <Card title="Mistake notebook">
      <p className="mb-3 text-sm text-gray-600">Questions you got wrong come back after 1, 3, 7 and 14 days until you know them. {data.total} saved, {data.later} waiting.</p>
      <Notice>{error}</Notice>
      {!current ? <Empty>Nothing to revise right now. Wrong answers from any quiz will land here.</Empty> : (
        <div>
          <p className="text-xs text-gray-500">{current.topic}</p>
          <p className="mb-3 font-semibold text-gray-900">{current.question}</p>
          <div className="flex flex-col gap-2">
            {current.options.map((option, i) => {
              let style = secondary;
              if (result && i === result.answer) style = `${secondary} !border-green-600 !bg-green-50`;
              else if (result && i === result.choice) style = `${secondary} !border-red-500 !bg-red-50`;
              return <button key={option} type="button" disabled={Boolean(result)} className={`${style} !justify-start !whitespace-normal text-left`} onClick={() => answer(i)}>{option}</button>;
            })}
          </div>
          {result && (
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <p className="text-sm font-semibold">{result.correct ? (result.learnt ? 'Learnt! It leaves your notebook.' : 'Right.') : 'Not yet. It will come back.'}</p>
              <button type="button" className={primary} onClick={() => { setResult(null); load(); }}>Next question</button>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

function Timer() {
  const [minutes, setMinutes] = useState(25);
  const [topic, setTopic] = useState('');
  const [left, setLeft] = useState(null);
  const [message, setMessage] = useState('');
  const logs = useItems('studylog', 'user:me');
  const end = useRef(0);

  useEffect(() => {
    if (left === null) return undefined;
    if (left <= 0) {
      setLeft(null);
      play('fanfare');
      api.post('/study/focus', { minutes, topic: topic || 'Study' })
        .then((r) => setMessage(r.data.earned ? `Session saved. +${r.data.earned} points.` : 'Session saved.'))
        .catch((e) => setMessage(errorText(e)));
      return undefined;
    }
    // Based on the clock, so a background tab does not slow the timer down.
    const id = setTimeout(() => setLeft(Math.max(0, Math.round((end.current - Date.now()) / 1000))), 1000);
    return () => clearTimeout(id);
  }, [left, minutes, topic]);

  const start = () => {
    end.current = Date.now() + minutes * 60000;
    setMessage('');
    setLeft(minutes * 60);
  };
  const total = logs.items.reduce((n, l) => n + (l.data.minutes || 0), 0);

  return (
    <Card title="Focus timer">
      <p className="mb-3 text-sm text-gray-600">{total} minutes logged so far.</p>
      <div className="flex flex-wrap items-center gap-2">
        <input aria-label="Topic" placeholder="What are you studying?" className={`${input} !w-60`} value={topic} onChange={(e) => setTopic(e.target.value)} />
        <select aria-label="Minutes" className={`${input} !w-32`} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} disabled={left !== null}>
          {[5, 15, 25, 45, 60].map((m) => <option key={m} value={m}>{m} minutes</option>)}
        </select>
        {left === null
          ? <button type="button" className={primary} onClick={start}>Start</button>
          : <button type="button" className={secondary} onClick={() => setLeft(null)}>Stop</button>}
      </div>
      {left !== null && <p className="font-tag mt-4 text-4xl text-gray-900" role="timer">{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</p>}
      {message && <p role="status" className="mt-3 text-sm text-gray-700">{message}</p>}
    </Card>
  );
}

function ExamMode({ subjects, reload }) {
  const [subject, setSubject] = useState('');
  const [date, setDate] = useState('');
  const [plan, setPlan] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback((id) => api.get(`/study/plan/${id}`).then((r) => setPlan(r.data)).catch((e) => setError(errorText(e))), []);
  useEffect(() => { setPlan(null); if (subject) load(subject); }, [subject, load]);

  const save = async () => {
    try {
      const name = subjects.find((s) => s._id === subject)?.name;
      await api.post('/items', { kind: 'exam', scope: 'user:me', key: subject, title: `${name} exam`, at: date });
      await load(subject);
      reload();
    } catch (e) {
      setError(errorText(e));
    }
  };

  return (
    <Card title="Exam mode">
      <Notice>{error}</Notice>
      <div className="flex flex-wrap items-center gap-2">
        <div className="w-60"><SubjectPicker subjects={subjects} value={subject} onChange={setSubject} /></div>
        {subject && (
          <>
            <input type="date" aria-label="Exam date" className={`${input} !w-44`} value={date} onChange={(e) => setDate(e.target.value)} />
            <button type="button" className={primary} disabled={!date} onClick={save}>Set exam date</button>
          </>
        )}
      </div>
      {plan?.examAt && (
        <div className="mt-4">
          <p className="font-tag text-3xl text-gray-900">{Math.max(0, plan.daysLeft)} days left</p>
          {plan.days.length === 0 ? <p className="mt-2 text-sm">Every topic is done. Use the mock paper and your notebook.</p> : (
            <ol className="mt-3 flex flex-col gap-2">
              {plan.days.slice(0, 14).map((day, i) => (
                <li key={day[0].topic} className="border border-gray-200 p-2 text-sm">
                  <span className="font-semibold">{i === 0 ? 'Today' : `Day ${i + 1}`}: </span>
                  {day.map((t) => t.topic).join(', ')}
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </Card>
  );
}

function MockPaper({ subjects }) {
  const [subject, setSubject] = useState('');
  const [paper, setPaper] = useState(null);
  const [left, setLeft] = useState(null);
  const [error, setError] = useState('');

  const make = async () => {
    setError('');
    try {
      const { data } = await api.get(`/study/mock/${subject}`);
      setPaper(data);
      setLeft(null);
    } catch (e) {
      setError(errorText(e));
    }
  };
  useEffect(() => {
    if (left === null || left <= 0) return undefined;
    const id = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(id);
  }, [left]);

  return (
    <Card title="Timed mock paper">
      <Notice>{error}</Notice>
      <div className="flex flex-wrap items-center gap-2">
        <div className="w-60"><SubjectPicker subjects={subjects} value={subject} onChange={setSubject} /></div>
        <button type="button" className={primary} disabled={!subject} onClick={make}>Make a paper</button>
        {paper && left === null && <button type="button" className={secondary} onClick={() => setLeft(paper.minutes * 60)}>Start {paper.minutes} min clock</button>}
        {paper && <button type="button" className={secondary} onClick={() => window.print()}>Print</button>}
      </div>
      {left !== null && <p className="font-tag mt-3 text-3xl" role="timer">{left > 0 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : 'Time is up'}</p>}
      {paper && (
        <div className="mt-4">
          <h3 className="font-semibold">{paper.title}</h3>
          {paper.sections.map((section) => (
            <div key={section.name} className="mt-3">
              <p className="text-sm font-semibold">{section.name} ({section.marks} marks each)</p>
              <ol className="ml-5 list-decimal text-sm text-gray-700">
                {section.questions.map((q) => <li key={q} className="mt-1">{q}</li>)}
              </ol>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

// Explain three ways, flashcards, formula sheet and answer feedback share one screen.
function AiTools() {
  const [tool, setTool] = useState('explain');
  const [topic, setTopic] = useState('');
  const [answer, setAnswer] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [flipped, setFlipped] = useState({});
  const [version, setVersion] = useState(0);

  const run = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setResult(null);
    try {
      const { data } = await api.post(`/study/ai/${tool}`, { topic, answer });
      setResult({ tool, value: data.result });
    } catch (e) {
      setError(errorText(e));
    }
    setBusy(false);
  };

  const keep = async () => {
    const body = result.tool === 'cards'
      ? { kind: 'cards', title: topic, data: { cards: result.value } }
      : { kind: 'formula', title: topic, body: result.value.sheet };
    await api.post('/items', { scope: 'user:me', ...body });
    setResult(null);
    setVersion((v) => v + 1);
  };

  const v = result?.value;
  return (
    <>
      <Card title="Study helper">
        <form onSubmit={run} className="flex flex-col gap-2">
          <Tabs value={tool} onChange={(t) => { setTool(t); setResult(null); }} options={[['explain', 'Explain 3 ways'], ['cards', 'Flashcards'], ['formula', 'Formula sheet'], ['coach', 'Check my answer']]} />
          <input aria-label="Topic or question" placeholder={tool === 'coach' ? 'The question' : 'Topic or module'} className={input} value={topic} onChange={(e) => setTopic(e.target.value)} required />
          {tool === 'coach' && <textarea aria-label="Your answer" placeholder="Your answer" rows={5} className={input} value={answer} onChange={(e) => setAnswer(e.target.value)} required />}
          <button type="submit" disabled={busy} className={`${primary} self-start`}>{busy ? 'Writing…' : 'Go'}</button>
        </form>
        <div className="mt-3"><Notice>{error}</Notice></div>
        {v && result.tool === 'explain' && [['Simply', v.simple], ['For the exam', v.exam], ['Worked example', v.example]].map(([h, text]) => (
          <div key={h} className="mt-3"><p className="font-semibold">{h}</p><p className="whitespace-pre-wrap text-sm">{text}</p></div>
        ))}
        {v && result.tool === 'coach' && (
          <div className="mt-3 text-sm">
            <p className="font-tag text-2xl">{v.score}/10</p>
            <p className="mt-2 font-semibold">Good</p><ul className="ml-5 list-disc">{(v.good || []).map((s) => <li key={s}>{s}</li>)}</ul>
            <p className="mt-2 font-semibold">Missing</p><ul className="ml-5 list-disc">{(v.missing || []).map((s) => <li key={s}>{s}</li>)}</ul>
            <p className="mt-2">{v.tip}</p>
          </div>
        )}
        {v && result.tool === 'formula' && <pre className="mt-3 whitespace-pre-wrap text-sm">{v.sheet}</pre>}
        {v && result.tool === 'cards' && <ul className="mt-3 flex flex-col gap-2">{v.map((c) => <li key={c.front} className="border border-gray-200 p-2 text-sm"><b>{c.front}</b><br />{c.back}</li>)}</ul>}
        {v && ['cards', 'formula'].includes(result.tool) && <button type="button" className={`${secondary} mt-3`} onClick={keep}>Save it</button>}
      </Card>
      <Board
        key={`cards${version}`}
        kind="cards" scope="user:me" title="My flashcards" empty="Save generated cards, or write your own."
        fields={[['title', 'Deck name'], ['lines', 'One card per line: front | back', 'lines']]} button="Add deck"
        render={(item) => {
          const cards = item.data.cards || (item.data.lines || []).map((l) => ({ front: l.split('|')[0], back: l.split('|')[1] || '' }));
          return (
            <>
              {cards.map((c, i) => (
                <button key={`${c.front}${i}`} type="button" className={`${secondary} !whitespace-normal`} onClick={() => setFlipped((f) => ({ ...f, [item._id + i]: !f[item._id + i] }))}>
                  {flipped[item._id + i] ? c.back : c.front}
                </button>
              ))}
              <button type="button" className={primary} onClick={() => offlinePack(item.title, cards.map((c) => `Q: ${c.front}\nA: ${c.back}`).join('\n\n'))}>Download</button>
            </>
          );
        }}
      />
      <Board key={`formula${version}`} kind="formula" scope="user:me" title="My formula sheets" empty="No sheets yet." fields={[['title', 'Module'], ['body', 'Formulas and definitions', 'textarea']]} button="Add sheet"
        render={(item) => <button type="button" className={secondary} onClick={() => offlinePack(item.title, item.body)}>Download</button>} />
    </>
  );
}

// JavaScript practice. Code runs in a throwaway worker with no access to the page.
function CodePad() {
  const [code, setCode] = useState('// Write JavaScript and print with console.log\nfunction sum(list) {\n  return list.reduce((a, b) => a + b, 0);\n}\nconsole.log(sum([1, 2, 3]));');
  const [output, setOutput] = useState('');

  const run = () => {
    const source = `const out=[];const console={log:(...a)=>out.push(a.map(x=>typeof x==='object'?JSON.stringify(x):String(x)).join(' '))};
self.fetch=self.XMLHttpRequest=self.WebSocket=self.importScripts=undefined;
try{(function(){${code}\n})();}catch(e){out.push(String(e));}postMessage(out.join('\\n'));`;
    const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
    let worker;
    try {
      worker = new Worker(url);
    } catch {
      setOutput('This browser cannot run code here.');
      return;
    }
    const stop = setTimeout(() => { worker.terminate(); setOutput('Stopped: it ran for more than 3 seconds.'); }, 3000);
    worker.onmessage = (e) => { clearTimeout(stop); worker.terminate(); URL.revokeObjectURL(url); setOutput(e.data || '(no output)'); };
    worker.onerror = (e) => { clearTimeout(stop); worker.terminate(); setOutput(e.message); };
  };

  return (
    <Card title="Code practice (JavaScript)">
      <textarea aria-label="Code" rows={12} spellCheck={false} className={`${input} font-mono`} value={code} onChange={(e) => setCode(e.target.value)} />
      <div className="mt-2 flex gap-2">
        <button type="button" className={primary} onClick={run}>Run</button>
        <button type="button" className={secondary} onClick={() => saveFile('practice.js', code, 'text/javascript')}>Save file</button>
      </div>
      <pre className="mt-3 min-h-12 whitespace-pre-wrap border border-gray-200 p-3 text-sm" aria-live="polite">{output}</pre>
    </Card>
  );
}

const TABS = [['mistakes', 'Mistakes'], ['exam', 'Exam mode'], ['mock', 'Mock paper'], ['timer', 'Focus timer'], ['helper', 'Study helper'], ['code', 'Code']];

export default function Practice() {
  const { data, error, reload } = useProgress();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'mistakes';
  const subjects = data?.subjects || [];

  return (
    <>
      <PageHeader title="Practice" subtitle="Fix what you got wrong, then get ready for the exam" icon="book" />
      <Notice>{error}</Notice>
      {data?.last?.link && <p className="mb-4 text-sm"><a className="text-primary-600 underline" href={data.last.link}>Continue where you stopped: {data.last.title}</a></p>}
      <div className="mb-4"><Tabs value={tab} onChange={(t) => setParams({ tab: t })} options={TABS} /></div>
      <div className="flex flex-col gap-4">
        {tab === 'mistakes' && <Mistakes />}
        {tab === 'exam' && <ExamMode subjects={subjects} reload={reload} />}
        {tab === 'mock' && <MockPaper subjects={subjects} />}
        {tab === 'timer' && <Timer />}
        {tab === 'helper' && <AiTools />}
        {tab === 'code' && <CodePad />}
      </div>
    </>
  );
}

export { when };
