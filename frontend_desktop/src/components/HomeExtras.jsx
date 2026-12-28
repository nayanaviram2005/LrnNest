// What changes day to day on the student home: setup, exam countdown, calls in progress.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { Card, input, primary, secondary } from './kit';

const get = (url) => api.get(url).then((r) => r.data).catch(() => null);

// College, branch and semester, asked once. Academic accounts get theirs from the admin.
function Details({ prefs, onSaved }) {
  const { user, updateUser } = useAuth();
  const [form, setForm] = useState({ college: user.college || '', branch: prefs.branch || '', semester: prefs.semester || '' });
  const [note, setNote] = useState('');
  const save = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.put('/profile', { name: user.name, college: form.college, leaderboardAnonymous: Boolean(user.leaderboardAnonymous) });
      updateUser(data.user);
      await api.put('/account/prefs', { branch: form.branch, semester: form.semester });
      setNote('Saved.');
      onSaved();
    } catch {
      setNote('Could not save. Try again.');
    }
  };
  return (
    <form className="mb-3 flex flex-wrap items-center gap-2" onSubmit={save}>
      <input aria-label="College" placeholder="College" required className={`${input} !w-52`} value={form.college} onChange={(e) => setForm({ ...form, college: e.target.value })} />
      <input aria-label="Branch" placeholder="Branch, e.g. CSE" className={`${input} !w-40`} value={form.branch} onChange={(e) => setForm({ ...form, branch: e.target.value })} />
      <select aria-label="Semester" className={`${input} !w-36`} value={form.semester} onChange={(e) => setForm({ ...form, semester: e.target.value })}>
        <option value="">Semester</option>
        {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => <option key={n} value={String(n)}>{n}</option>)}
      </select>
      <button className={primary}>Save</button>
      <span role="status" className="text-xs text-gray-500">{note}</span>
    </form>
  );
}

export default function HomeExtras() {
  const { user } = useAuth();
  const [version, setVersion] = useState(0);
  const [data, setData] = useState(null);

  useEffect(() => {
    Promise.all([get('/study/progress'), get('/compete/studying'), get('/account/prefs'), get('/account/setup'), get('/leaderboard/me')])
      .then(([progress, studying, prefs, setup, points]) => setData({ progress, rooms: studying?.rooms || [], prefs: prefs?.prefs || {}, groups: setup?.groups || [], points }));
  }, [version]);

  if (!data?.progress) return null;
  const { progress, rooms, prefs, groups, points } = data;
  const exam = progress.subjects
    .filter((s) => s.examAt && new Date(s.examAt) > new Date(Date.now() - 86400000))
    .sort((a, b) => new Date(a.examAt) - new Date(b.examAt))[0];
  const weakest = exam?.modules.flatMap((m) => m.topics).filter((t) => !t.done || t.wrong).slice(0, 4);
  const today = (points?.recent || []).filter((e) => new Date(e.createdAt).toDateString() === new Date().toDateString()).reduce((n, e) => n + e.points, 0);
  const finishSetup = async () => {
    await api.put('/account/prefs', { setupDone: true });
    setData({ ...data, prefs: { ...prefs, setupDone: true } });
  };

  return (
    <div className="mb-6 flex flex-col gap-3">
      {!prefs.setupDone && (
        <Card title="Get started">
          {user.accountType === 'personal' && <Details prefs={prefs} onSaved={() => setVersion((v) => v + 1)} />}
          <ol className="ml-5 list-decimal text-sm">
            <li><Link className="text-primary-600 underline" to="/settings">Set a daily goal</Link></li>
            <li>{progress.subjects.length ? `${progress.subjects.length} subject(s) ready for you` : <Link className="text-primary-600 underline" to="/my-courses">Add your syllabus</Link>}</li>
            <li>{groups.length ? <>Join a group: {groups.map((g) => <Link key={g._id} className="mr-2 text-primary-600 underline" to="/groups">{g.name}</Link>)}</> : <Link className="text-primary-600 underline" to="/groups">Start a study group</Link>}</li>
          </ol>
          <button type="button" className={`${secondary} mt-2`} onClick={finishSetup}>Done, hide this</button>
        </Card>
      )}
      {exam && (
        <Card title={`Exam mode: ${exam.name}`} action={<Link className={primary} to="/practice?tab=exam">Today&apos;s plan</Link>}>
          <p className="text-sm"><span className="font-tag text-3xl">{Math.max(0, Math.ceil((new Date(exam.examAt) - Date.now()) / 86400000))}</span> days left · {exam.readiness}% ready</p>
          {weakest.length > 0 && <p className="mt-1 text-sm text-gray-600">Weak spots: {weakest.map((t) => t.topic).join(', ')}</p>}
        </Card>
      )}
      {rooms.length > 0 && (
        <Card title="Who is studying now">
          <ul className="flex flex-col gap-2">
            {rooms.map((r) => (
              <li key={r._id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span><b>{r.name}</b>: {r.people.join(', ')}</span>
                <Link to={`/room/group/${r._id}`} className={primary}>Drop in</Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
      {(prefs.dailyGoal > 0 || progress.dueMistakes > 0 || progress.last?.link) && (
        <Card>
          <div className="flex flex-wrap items-center gap-4 text-sm">
            {prefs.dailyGoal > 0 && <span>Today: <b>{today}</b> of {prefs.dailyGoal} points{today >= prefs.dailyGoal ? ' · goal met!' : ''}</span>}
            {progress.dueMistakes > 0 && <Link className="text-primary-600 underline" to="/practice">{progress.dueMistakes} questions to revise</Link>}
            {progress.last?.link && <Link className="text-primary-600 underline" to={progress.last.link}>Where did I stop? {progress.last.title}</Link>}
          </div>
        </Card>
      )}
    </div>
  );
}
