import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { ChevronDown, ChevronRight, HelpCircle, Pencil, PlayCircle } from 'lucide-react';
import api, { errorText } from '../lib/api';
import StudyVideos from '../components/StudyVideos';
import { Card, Empty, Notice, PageHeader, Spinner, input, primary, secondary } from '../components/kit';

export default function StudySyllabus() {
  const { syllabusId } = useParams();
  const [syllabus, setSyllabus] = useState(null);
  const [canEdit, setCanEdit] = useState(false);
  const [done, setDone] = useState(new Set());
  const [open, setOpen] = useState(null);
  const [editing, setEditing] = useState(null);
  const [draft, setDraft] = useState('');
  const [focus, setFocus] = useState(null); // { mode: 'videos' | 'quiz', topic }
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api.get(`/learn/syllabi/${syllabusId}`)
      .then(({ data }) => {
        setSyllabus(data.syllabus);
        setCanEdit(data.canEdit);
        setDone(new Set(data.completed));
        setOpen(data.syllabus.modules[0]?._id);
      })
      .catch((e) => setError(errorText(e)));
  }, [syllabusId]);

  if (!syllabus) return error ? <Notice>{error}</Notice> : <Spinner />;

  const subject = syllabus.subject?.name || syllabus.title;
  const total = syllabus.modules.reduce((n, m) => n + m.topics.length, 0);
  const percent = total ? Math.min(100, Math.round((done.size / total) * 100)) : 0;

  const tick = async (moduleId, topic, checked) => {
    const key = `${moduleId}:${topic}`;
    const apply = (value) => setDone((all) => { const next = new Set(all); if (value) next.add(key); else next.delete(key); return next; });
    apply(checked);
    try {
      const { data } = await api.post(`/learn/syllabi/${syllabusId}/topics`, { moduleId, topic, done: checked });
      setMessage(data.earned ? `+${data.earned} points for finishing "${topic}"` : '');
      // Remembered for "Where did I stop?".
      api.post('/items', { kind: 'last', scope: 'user:me', key: 'last', title: topic, data: { link: `/study/${syllabusId}` } }).catch(() => {});
      setError('');
    } catch (e) {
      apply(!checked);
      setError(errorText(e));
    }
  };

  const save = async (moduleId) => {
    try {
      const { data } = await api.put(`/learn/syllabi/${syllabusId}/modules/${moduleId}`, { topics: draft.split('\n') });
      setSyllabus((s) => ({ ...s, modules: data.syllabus.modules }));
      setDone((all) => {
        const kept = data.syllabus.modules.flatMap((m) => m.topics.map((t) => `${m._id}:${t}`));
        return new Set([...all].filter((key) => kept.includes(key)));
      });
      setEditing(null);
    } catch (e) {
      setError(errorText(e));
    }
  };

  return (
    <>
      <PageHeader icon="book" title={syllabus.title} subtitle={`${done.size} of ${total} topics done`} />
      <div className="mb-4 h-2 rounded-full bg-gray-200" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-2 rounded-full bg-primary-600 transition-all" style={{ width: `${percent}%` }} />
      </div>
      <Notice>{error}</Notice>
      <Notice tone="ok">{message}</Notice>

      <div className="grid gap-4 lg:grid-cols-5">
        <div className="space-y-3 lg:col-span-3">
          {syllabus.modules.map((m) => {
            const finished = m.topics.filter((t) => done.has(`${m._id}:${t}`)).length;
            const expanded = open === m._id;
            return (
              <Card key={m._id}>
                <button type="button" className="flex w-full items-center gap-2 text-left" aria-expanded={expanded} onClick={() => setOpen(expanded ? null : m._id)}>
                  {expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                  <span className="flex-1 font-semibold">Module {m.moduleNumber}: {m.title}</span>
                  <span className="text-xs text-gray-500">{finished}/{m.topics.length}</span>
                </button>

                {expanded && (editing === m._id ? (
                  <div className="mt-3">
                    <p className="mb-1 text-xs text-gray-500">One topic per line.</p>
                    <textarea className={input} rows={Math.min(16, m.topics.length + 3)} aria-label="Topics" value={draft} onChange={(e) => setDraft(e.target.value)} />
                    <div className="mt-2 flex gap-2">
                      <button type="button" className={primary} onClick={() => save(m._id)}>Save topics</button>
                      <button type="button" className={secondary} onClick={() => setEditing(null)}>Cancel</button>
                    </div>
                  </div>
                ) : (
                  <>
                    <ul className="mt-3 divide-y divide-gray-100">
                      {m.topics.map((topic) => (
                        <li key={topic} className="flex items-center gap-2 py-2">
                          <label className="flex flex-1 items-center gap-2 text-sm">
                            <input type="checkbox" checked={done.has(`${m._id}:${topic}`)} onChange={(e) => tick(m._id, topic, e.target.checked)} />
                            <span className={done.has(`${m._id}:${topic}`) ? 'text-gray-400 line-through' : ''}>{topic}</span>
                          </label>
                          <button type="button" className="rounded p-1.5 text-gray-500 hover:bg-gray-100 hover:text-primary-700" aria-label={`Videos on ${topic}`} title="Find videos" onClick={() => setFocus({ mode: 'videos', topic })}><PlayCircle className="h-4 w-4" /></button>
                          <button type="button" className="rounded p-1.5 text-gray-500 hover:bg-gray-100 hover:text-primary-700" aria-label={`Quiz me on ${topic}`} title="Quiz me" onClick={() => setFocus({ mode: 'quiz', topic })}><HelpCircle className="h-4 w-4" /></button>
                        </li>
                      ))}
                    </ul>
                    {canEdit && (
                      <button type="button" className="mt-2 flex items-center gap-1 text-xs text-gray-500 hover:text-primary-700" onClick={() => { setEditing(m._id); setDraft(m.topics.join('\n')); }}>
                        <Pencil className="h-3 w-3" /> Fix topics
                      </button>
                    )}
                  </>
                ))}
              </Card>
            );
          })}
          {!syllabus.modules.length && <Empty>{syllabus.parseError || 'No modules were found in this PDF.'}</Empty>}
        </div>

        <div className="lg:col-span-2">
          <Card className="lg:sticky lg:top-20" title={focus ? `${focus.mode === 'videos' ? 'Videos' : 'Quiz'}: ${focus.topic}` : 'Study helper'}>
            {!focus && <p className="text-sm text-gray-500">Pick the play button next to a topic for ranked videos, or the question mark for a 5-question quiz.</p>}
            {focus?.mode === 'videos' && <StudyVideos topic={focus.topic} subject={subject} />}
            {focus?.mode === 'quiz' && <PracticeQuiz key={focus.topic} topic={focus.topic} subject={subject} />}
          </Card>
        </div>
      </div>
    </>
  );
}

function PracticeQuiz({ topic, subject }) {
  const [quiz, setQuiz] = useState(null);
  const [choices, setChoices] = useState([]);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const request = async (call) => {
    setBusy(true);
    setError('');
    try {
      await call();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const start = () => request(async () => {
    const { data } = await api.post('/learn/quiz', { topic, subject });
    setQuiz(data);
    setChoices([]);
    setResult(null);
  });

  const submit = () => request(async () => {
    const { data } = await api.post('/learn/quiz/submit', { quizId: quiz.quizId, choices });
    setResult(data);
  });

  if (!quiz) {
    return (
      <>
        <Notice>{error}</Notice>
        <button type="button" className={primary} disabled={busy} onClick={start}>{busy ? 'Writing questions…' : 'Start 5-question quiz'}</button>
      </>
    );
  }

  return (
    <div className="space-y-4">
      {quiz.questions.map((q, i) => (
        <fieldset key={i}>
          <legend className="mb-1 text-sm font-medium">{i + 1}. {q.question}</legend>
          {q.options.map((o, n) => (
            <label key={n} className={`flex items-center gap-2 rounded px-2 py-1 text-sm ${result && result.answers[i] === n ? 'bg-green-50' : result && choices[i] === n ? 'bg-red-50' : ''}`}>
              <input type="radio" name={`practice-${i}`} disabled={!!result} checked={choices[i] === n} onChange={() => setChoices((all) => { const next = [...all]; next[i] = n; return next; })} />
              {o}
            </label>
          ))}
        </fieldset>
      ))}
      <Notice>{error}</Notice>
      {result ? (
        <>
          <Notice tone="ok">You got {result.correct}/{result.total}.{result.earned ? ` +${result.earned} points.` : ''}</Notice>
          <button type="button" className={secondary} disabled={busy} onClick={start}>Try new questions</button>
        </>
      ) : (
        <button type="button" className={primary} disabled={busy || choices.filter((c) => c !== undefined).length < quiz.questions.length} onClick={submit}>Check answers</button>
      )}
    </div>
  );
}
