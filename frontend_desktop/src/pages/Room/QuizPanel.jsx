import { useEffect, useState } from 'react';
import { Plus, Sparkles, X } from 'lucide-react';
import { celebrate, play } from '../../lib/fx';
import { Medal, Sprite } from '../../components/PixelArt';
import { Card, Notice, Tabs, input, primary, secondary } from '../../components/kit';

// Answer keys like buttons on a game pad.
const KEYS = ['bg-coral', 'bg-sky2', 'bg-mango', 'bg-mint'];

const blank = () => ({ question: '', options: ['', '', '', ''], answer: 0 });

export default function QuizPanel({ session }) {
  const { quiz, result, room, self, emit } = session;

  // One fanfare when the results arrive.
  useEffect(() => {
    if (!result) return;
    play('fanfare');
    celebrate(result.points?.[self?.userId]);
  }, [result]);

  if (quiz) return <Question session={session} />;

  return (
    <>
      {result && (
        <Card title={`Results: ${result.title}`} action={<button type="button" aria-label="Close results" onClick={session.clearResult}><X className="h-4 w-4" /></button>}>
          <Sprite name="trophy" className="mx-auto mb-3 h-14 w-14" />
          {result.teams && (
            <ul className="mb-3 grid grid-cols-2 gap-2 text-center">
              {result.teams.map((t) => <li key={t.name} className="border border-gray-200 p-2"><b>{t.name} team</b><span className="font-tag block text-xl">{t.score}</span><span className="text-xs text-gray-500">{t.players.join(', ')}</span></li>)}
            </ul>
          )}
          <Scoreboard rows={result.scoreboard} selfId={self?.userId} points={result.points} />
        </Card>
      )}
      {room?.canQuiz
        ? <QuizBuilder emit={emit} isClass={room.kind === 'class'} />
        : !result && <Card title="Live quiz"><p className="text-sm text-gray-500">When your teacher starts a quiz it appears here. Correct and quick answers earn leaderboard points.</p></Card>}
    </>
  );
}

function Question({ session }) {
  const { quiz, self, room, emit, markChoice } = session;
  const [now, setNow] = useState(Date.now());
  const [error, setError] = useState('');
  const host = quiz.excludedUserId === self?.userId;
  const revealed = quiz.phase === 'reveal';
  const left = Math.max(0, Math.ceil((quiz.endsAt - now) / 1000));
  const total = revealed ? quiz.counts.reduce((a, b) => a + b, 0) : 0;

  useEffect(() => {
    if (revealed) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [revealed, quiz.index]);

  useEffect(() => {
    if (revealed && quiz.myChoice != null) play(quiz.myChoice === quiz.answer ? 'correct' : 'wrong');
  }, [revealed, quiz.index]);

  const answer = async (choice) => {
    play('click');
    const reply = await emit('quiz:answer', { index: quiz.index, choice });
    if (reply.ok) markChoice(choice);
    else setError(reply.message || 'Could not send your answer');
  };

  return (
    <Card title={`${quiz.title} · ${quiz.index + 1}/${quiz.total}`} action={!revealed && <span className={`text-lg font-bold tabular-nums ${left <= 5 ? 'text-red-600' : 'text-gray-900'}`}>{left}s</span>}>
      {!revealed && (
        <div className="mb-3 flex gap-1" aria-hidden="true">
          {Array.from({ length: 10 }, (_, i) => {
            const lit = i < Math.ceil((left / Math.max(1, quiz.seconds || 20)) * 10);
            return <i key={i} className={`h-2 flex-1 ${lit ? (left <= 5 ? 'bg-coral' : 'bg-mint') : 'bg-gray-200'}`} />;
          })}
        </div>
      )}
      <p className="mb-3 text-sm font-medium" aria-live="polite">{quiz.question}</p>
      <Notice>{error}</Notice>
      <div className="space-y-2">
        {quiz.options.map((option, i) => {
          let tone = 'border-gray-300 hover:border-primary-500';
          if (quiz.myChoice === i) tone = 'border-primary-600 bg-primary-50';
          if (revealed && i === quiz.answer) tone = 'border-green-600 bg-green-50';
          else if (revealed && quiz.myChoice === i) tone = 'border-red-500 bg-red-50';
          return (
            <button key={i} type="button" disabled={revealed || host || quiz.answered} onClick={() => answer(i)} className={`flex w-full justify-between gap-2 rounded-lg border px-3 py-2 text-left text-sm ${tone}`}>
              <span className="flex items-center gap-2">
                <span className={`flex h-6 w-6 shrink-0 items-center justify-center border border-ink font-tag text-xs text-ink ${KEYS[i % KEYS.length]}`}>{'ABCD'[i]}</span>
                {option}
              </span>
              {revealed && <span className="text-xs text-gray-500">{quiz.counts[i]}{total ? ` (${Math.round((quiz.counts[i] / total) * 100)}%)` : ''}</span>}
            </button>
          );
        })}
      </div>

      <p className="mt-2 text-xs text-gray-500">
        {host ? `You are hosting. ${quiz.answeredCount || 0} answered so far.` : !revealed && quiz.answered ? 'Answer locked in. Waiting for the others.' : ''}
      </p>
      {revealed && <div className="mt-3"><Scoreboard rows={quiz.scoreboard} selfId={self?.userId} /></div>}
      {room?.canQuiz && <button type="button" className={`${secondary} mt-3 w-full`} onClick={() => emit('quiz:stop', {})}>End quiz now</button>}
    </Card>
  );
}

function Scoreboard({ rows, selfId, points }) {
  if (!rows?.length) return <p className="text-sm text-gray-500">Nobody has scored yet.</p>;
  return (
    <ol className="space-y-1 text-sm">
      {rows.slice(0, 8).map((r) => (
        <li key={r.userId} className={`flex justify-between gap-2 rounded px-2 py-1 ${r.userId === selfId ? 'bg-primary-50 font-semibold' : ''}`}>
          <span className="flex items-center gap-2">{r.rank <= 3 ? <Medal rank={r.rank} className="h-5 w-5" /> : `${r.rank}.`} {r.name}</span>
          <span className="tabular-nums">
            {r.score}
            {points?.[r.userId] > 0 && <span className="ml-2 text-green-700">+{points[r.userId]} pts</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}

function QuizBuilder({ emit, isClass }) {
  const [mode, setMode] = useState('ai');
  const [topic, setTopic] = useState('');
  const [count, setCount] = useState(5);
  const [seconds, setSeconds] = useState(20);
  const [ready, setReady] = useState(0);
  const [teams, setTeams] = useState(false);
  const [questions, setQuestions] = useState([blank()]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const generate = async () => {
    setBusy(true);
    setError('');
    setReady(0);
    const reply = await emit('quiz:generate', { topic, count });
    setBusy(false);
    if (reply.ok) setReady(reply.count);
    else setError(reply.message);
  };

  const warmUp = async () => {
    setBusy(true);
    setError('');
    const reply = await emit('quiz:warmup', {});
    setBusy(false);
    if (reply.ok) await start({ useDraft: true });
    else setError(reply.message);
  };

  const start = async (payload) => {
    setError('');
    const reply = await emit('quiz:start', { seconds, teams, ...payload });
    if (!reply.ok) setError(reply.message);
  };

  const edit = (i, changes) => setQuestions((all) => all.map((q, n) => (n === i ? { ...q, ...changes } : q)));

  const startOwn = () => {
    // Blank options are dropped, so keep the marked answer pointing at the same text.
    const cleaned = questions.map((q) => {
      const kept = q.options.map((text, i) => ({ text: text.trim(), i })).filter((o) => o.text);
      return { question: q.question.trim(), options: kept.map((o) => o.text), answer: kept.findIndex((o) => o.i === q.answer) };
    });
    if (cleaned.some((q) => !q.question || q.options.length < 2 || q.answer < 0)) {
      setError('Every question needs text, at least two options and a marked correct answer.');
      return;
    }
    start({ title: topic.trim() || 'Quick quiz', questions: cleaned });
  };

  return (
    <Card title="Run a live quiz">
      <Tabs value={mode} onChange={setMode} options={[['ai', 'AI writes it'], ['own', 'Write my own']]} />
      <div className="mt-3 space-y-2">
        <Notice>{error}</Notice>
        {isClass && <button type="button" className={`${secondary} w-full`} disabled={busy} onClick={warmUp}>Start warm-up on last taught topics</button>}
        <input className={input} placeholder={mode === 'ai' ? 'Topic, e.g. AVL tree rotations' : 'Quiz title'} aria-label="Quiz topic" value={topic} onChange={(e) => { setTopic(e.target.value); setReady(0); }} />
        <label className="flex items-center justify-between gap-2 text-sm text-gray-600">
          Seconds per question
          <select className={`${input} w-24`} value={seconds} onChange={(e) => setSeconds(Number(e.target.value))}>
            {[15, 20, 30, 45, 60].map((n) => <option key={n}>{n}</option>)}
          </select>
        </label>

        <label className="flex items-center gap-2 text-sm text-gray-600">
          <input type="checkbox" checked={teams} onChange={(e) => setTeams(e.target.checked)} /> Two-team battle
        </label>

        {mode === 'ai' ? (
          <>
            <label className="flex items-center justify-between gap-2 text-sm text-gray-600">
              Questions
              <select className={`${input} w-24`} value={count} onChange={(e) => setCount(Number(e.target.value))}>
                {[3, 5, 8, 10].map((n) => <option key={n}>{n}</option>)}
              </select>
            </label>
            {ready ? (
              <button type="button" className={`${primary} w-full`} onClick={() => start({ useDraft: true })}>Start {ready}-question quiz</button>
            ) : (
              <button type="button" className={`${primary} w-full`} disabled={busy || !topic.trim()} onClick={generate}>
                <Sparkles className="h-4 w-4" /> {busy ? 'Writing questions…' : 'Write questions'}
              </button>
            )}
            <p className="text-xs text-gray-500">{isClass ? 'Students compete; you host.' : 'You do not see the answers, so you can play too.'}</p>
          </>
        ) : (
          <>
            {questions.map((q, i) => (
              <fieldset key={i} className="space-y-1 rounded-lg border border-gray-200 p-2">
                <input className={input} placeholder={`Question ${i + 1}`} aria-label={`Question ${i + 1}`} value={q.question} onChange={(e) => edit(i, { question: e.target.value })} />
                {q.options.map((option, o) => (
                  <div key={o} className="flex items-center gap-2">
                    <input type="radio" name={`answer-${i}`} aria-label={`Option ${o + 1} is correct`} checked={q.answer === o} onChange={() => edit(i, { answer: o })} />
                    <input className={input} placeholder={`Option ${o + 1}`} aria-label={`Question ${i + 1} option ${o + 1}`} value={option} onChange={(e) => edit(i, { options: q.options.map((x, n) => (n === o ? e.target.value : x)) })} />
                  </div>
                ))}
              </fieldset>
            ))}
            <button type="button" className={`${secondary} w-full`} disabled={questions.length >= 20} onClick={() => setQuestions([...questions, blank()])}><Plus className="h-4 w-4" /> Add question</button>
            <button type="button" className={`${primary} w-full`} onClick={startOwn}>Start quiz</button>
            <p className="text-xs text-gray-500">Mark the correct option. Since you know the answers, you host and do not score.</p>
          </>
        )}
      </div>
    </Card>
  );
}
