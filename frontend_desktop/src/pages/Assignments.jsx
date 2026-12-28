import { useCallback, useEffect, useState } from 'react';
import api, { errorText } from '../lib/api';
import { Card, Empty, Notice, PageHeader, Spinner, Tabs, input, primary, secondary } from '../components/kit';

export default function Assignments() {
  const [list, setList] = useState(null);
  const [tab, setTab] = useState('todo');
  const [openId, setOpenId] = useState(null);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');

  const load = useCallback(() => {
    api.get('/assignments/student')
      .then(({ data }) => setList(data.assignments))
      .catch((e) => { setList([]); setError(errorText(e)); });
  }, []);
  useEffect(load, [load]);

  if (!list) return <Spinner />;
  const todo = list.filter((a) => !a.submission);
  const shown = tab === 'todo' ? todo : list.filter((a) => a.submission);

  const submitted = (data) => {
    const score = data.graded ? ` You scored ${data.score}/${data.totalMarks}.` : ' Your teacher will grade it.';
    setDone(`Submitted.${score}${data.earned ? ` +${data.earned} leaderboard points.` : ''}`);
    setOpenId(null);
    load();
  };

  return (
    <>
      <PageHeader icon="tasks" title="Assignments and quizzes" subtitle="Submit on time for extra leaderboard points." />
      <Notice>{error}</Notice>
      <Notice tone="ok">{done}</Notice>
      <Tabs value={tab} onChange={setTab} options={[['todo', `To do (${todo.length})`], ['done', 'Submitted']]} />

      <div className="mt-4 space-y-3">
        {shown.map((a) => {
          const late = !a.submission && a.dueDate && new Date(a.dueDate) < new Date();
          return (
            <Card key={a._id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-semibold">{a.title}</h2>
                  <p className="text-xs text-gray-500">
                    {[a.subject?.name, a.type, a.dueDate && `due ${new Date(a.dueDate).toLocaleString()}`].filter(Boolean).join(' · ')}
                    {late && <span className="ml-2 font-semibold text-red-600">Overdue</span>}
                  </p>
                </div>
                {a.submission ? (
                  <p className="text-sm font-medium text-gray-700">{a.submission.status === 'graded' ? `Graded: ${a.submission.grade}` : 'Awaiting grade'}</p>
                ) : (
                  <button type="button" className={openId === a._id ? secondary : primary} onClick={() => setOpenId(openId === a._id ? null : a._id)}>
                    {openId === a._id ? 'Close' : 'Start'}
                  </button>
                )}
              </div>
              {a.submission?.feedback && <p className="mt-2 rounded-lg bg-gray-50 p-3 text-sm">{a.submission.feedback}</p>}
              {openId === a._id && <SubmitForm assignment={a} onDone={submitted} />}
            </Card>
          );
        })}
        {!shown.length && <Empty>{tab === 'todo' ? 'Nothing pending. Nice work.' : 'Nothing submitted yet.'}</Empty>}
      </div>
    </>
  );
}

function SubmitForm({ assignment, onDone }) {
  const [answers, setAnswers] = useState({});
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const questions = [...(assignment.questions || [])].sort((a, b) => a.order - b.order);
  const set = (id, value) => setAnswers((all) => ({ ...all, [id]: value }));

  const submit = async (e) => {
    e.preventDefault();
    const unanswered = questions.length - questions.filter((q) => answers[q._id]?.trim()).length;
    if (unanswered && !window.confirm(`${unanswered} question(s) are blank. You can only submit once. Submit anyway?`)) return;
    setBusy(true);
    setError('');
    try {
      const { data } = await api.post(`/assignments/${assignment._id}/submit`, {
        answers: Object.entries(answers).map(([questionId, answer]) => ({ questionId, answer })),
        textSubmission: text
      });
      onDone(data);
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  };

  return (
    <form className="mt-4 space-y-4 border-t border-gray-100 pt-4" onSubmit={submit}>
      {assignment.description && <p className="whitespace-pre-wrap text-sm text-gray-700">{assignment.description}</p>}
      {questions.map((q, i) => {
        const options = q.type === 'true-false' && !q.options?.length ? ['True', 'False'] : q.options;
        return (
          <fieldset key={q._id}>
            <legend className="mb-2 text-sm font-medium">{i + 1}. {q.question} <span className="text-xs text-gray-400">({q.points} marks)</span></legend>
            {options?.length ? options.map((o) => (
              <label key={o} className="flex items-center gap-2 py-1 text-sm">
                <input type="radio" name={q._id} checked={answers[q._id] === o} onChange={() => set(q._id, o)} /> {o}
              </label>
            )) : (
              <textarea className={input} rows={q.type === 'short-answer' ? 2 : 5} aria-label={`Answer ${i + 1}`} value={answers[q._id] || ''} onChange={(e) => set(q._id, e.target.value)} />
            )}
          </fieldset>
        );
      })}
      {!questions.length && <textarea className={input} rows={6} required aria-label="Your work" placeholder="Write your answer or paste a link to your work" value={text} onChange={(e) => setText(e.target.value)} />}
      <Notice>{error}</Notice>
      <button className={primary} disabled={busy}>{busy ? 'Submitting…' : 'Submit'}</button>
    </form>
  );
}
