import { useCallback, useEffect, useState } from 'react';
import api, { errorText } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import Board, { when } from '../components/Board';
import { Card, Empty, Notice, PageHeader, Spinner, Tabs, input, primary, secondary } from '../components/kit';
import { Avatar, Sprite } from '../components/PixelArt';

export function useGet(url) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const load = useCallback(() => {
    if (!url) return Promise.resolve();
    return api.get(url).then((r) => { setData(r.data); setError(''); }).catch((e) => setError(errorText(e)));
  }, [url]);
  useEffect(() => { setData(null); load(); }, [load]);
  return { data, error, reload: load };
}

export function Ranking({ rows, unit = 'points', empty = 'Nobody has scored yet.' }) {
  if (!rows.length) return <Empty>{empty}</Empty>;
  return (
    <ol className="flex flex-col gap-2">
      {rows.map((r, i) => (
        <li key={`${r.name}${i}`} className={`flex items-center gap-3 border p-2 ${r.isMe || r.mine ? 'border-primary-500 bg-primary-50' : 'border-gray-200'}`}>
          <span className="font-tag w-8 text-center">{i + 1}</span>
          <Avatar name={r.name || '?'} className="h-8 w-8" />
          <span className="min-w-0 flex-1 truncate text-sm font-semibold">{r.name}</span>
          <span className="font-tag text-sm">{r.points ?? r.average} {unit}</span>
        </li>
      ))}
    </ol>
  );
}

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function Myself() {
  const { data, error } = useGet('/compete/me');
  if (!data) return error ? <Notice>{error}</Notice> : <Spinner />;
  const top = Math.max(10, ...data.days.flatMap((d) => [d.now, d.last]));
  return (
    <>
      <Card title="Beat your last week">
        <p className="text-sm">This week <span className="font-tag text-xl">{data.thisWeek}</span> · last week <span className="font-tag text-xl">{data.lastWeek}</span>
          {data.thisWeek > data.lastWeek ? ' · You are ahead!' : ` · ${data.lastWeek - data.thisWeek + 1} more to pass it`}</p>
        <table className="mt-3 w-full text-xs">
          <caption className="sr-only">Points per day, this week and last week</caption>
          <tbody>
            {data.days.map((d, i) => (
              <tr key={DAYS[i]}>
                <th className="w-10 py-1 text-left font-medium">{DAYS[i]}</th>
                <td>
                  <div className="h-2 bg-primary-600" style={{ width: `${(d.now / top) * 100}%` }} />
                  <div className="mt-0.5 h-2 bg-gray-300" style={{ width: `${(d.last / top) * 100}%` }} />
                </td>
                <td className="w-20 text-right">{d.now} / {d.last}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-2 text-xs text-gray-600">Purple is this week, grey is last week. One missed day a week does not break your streak.</p>
      </Card>
      <Card title={`${data.league.name} league`}>
        <p className="mb-3 text-sm text-gray-600">About 30 people working at your pace. Resets every Monday.</p>
        <Ranking rows={data.league.rows} />
      </Card>
    </>
  );
}

function Duels() {
  const { data, error, reload } = useGet('/compete/duels');
  const peers = useGet('/compete/peers');
  const [form, setForm] = useState({ opponentId: '', topic: '' });
  const [playing, setPlaying] = useState(null);
  const [choices, setChoices] = useState([]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const send = async (request) => {
    setBusy(true);
    setMessage('');
    try {
      await request();
      await reload();
    } catch (e) {
      setMessage(errorText(e));
    }
    setBusy(false);
  };
  const challenge = (event) => {
    event.preventDefault();
    send(async () => {
      await api.post('/compete/duels', form);
      setForm({ opponentId: '', topic: '' });
    });
  };
  const submit = () => send(async () => {
    const { data: r } = await api.post(`/compete/duels/${playing._id}`, { choices });
    setMessage(`You scored ${r.score} of ${r.total}.`);
    setPlaying(null);
    setChoices([]);
  });

  return (
    <Card title="Topic duels">
      <p className="mb-3 text-sm text-gray-600">Five questions, one try each. Scores show after you play.</p>
      <Notice>{message || error}</Notice>
      <form onSubmit={challenge} className="mb-4 flex flex-wrap gap-2">
        <select aria-label="Opponent" required className={`${input} !w-52`} value={form.opponentId} onChange={(e) => setForm({ ...form, opponentId: e.target.value })}>
          <option value="">Choose who</option>
          {(peers.data?.peers || []).map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
        </select>
        <input aria-label="Topic" required placeholder="Topic" className={`${input} !w-52`} value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })} />
        <button type="submit" disabled={busy} className={primary}>Challenge</button>
      </form>
      {playing ? (
        <div>
          {playing.questions.map((q, i) => (
            <fieldset key={q.question} className="mb-3">
              <legend className="text-sm font-semibold">{i + 1}. {q.question}</legend>
              {q.options.map((o, j) => (
                <label key={o} className="mt-1 flex items-center gap-2 text-sm">
                  <input type="radio" name={`q${i}`} checked={choices[i] === j} onChange={() => setChoices((c) => Object.assign([...c], { [i]: j }))} />{o}
                </label>
              ))}
            </fieldset>
          ))}
          <button type="button" className={primary} disabled={busy} onClick={submit}>Submit answers</button>
        </div>
      ) : !data ? <Spinner /> : data.duels.length === 0 ? <Empty>No duels yet. Challenge someone from your group or section.</Empty> : (
        <ul className="flex flex-col gap-2">
          {data.duels.map((d) => (
            <li key={d._id} className="flex flex-wrap items-center justify-between gap-2 border border-gray-200 p-3 text-sm">
              <span><b>{d.topic}</b> · {d.players.map((p) => `${p.isMe ? 'You' : p.name}: ${p.score ?? (p.played ? 'played' : 'waiting')}`).join(' vs ')}</span>
              {!d.played && <button type="button" className={primary} onClick={() => { setPlaying(d); setChoices([]); }}>Play</button>}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function Teams() {
  const boss = useGet('/compete/boss');
  const groups = useGet('/compete/groups');
  const colleges = useGet('/compete/colleges');
  const toggle = async () => {
    await api.put('/account/prefs', { interCollege: !colleges.data.joined });
    colleges.reload();
  };
  const b = boss.data?.boss;
  return (
    <>
      {b && (
        <Card title="Weekly section boss">
          <p className="text-sm">{b.damage >= b.hp ? 'Boss defeated! Your section did it.' : `Your section needs ${b.hp - b.damage} more points to win.`}</p>
          <div className="mt-2 h-5 w-full border border-gray-300 bg-red-50" role="progressbar" aria-label="Boss health left" aria-valuemin={0} aria-valuemax={b.hp} aria-valuenow={Math.max(0, b.hp - b.damage)}>
            <div className="h-full bg-red-500" style={{ width: `${Math.max(0, 100 - (b.damage / b.hp) * 100)}%` }} />
          </div>
          <p className="mt-2 text-xs text-gray-600">{b.players} of {b.members} classmates joined in. You dealt {b.mine}.</p>
        </Card>
      )}
      <Card title="Study group leagues">
        <p className="mb-3 text-sm text-gray-600">Ranked by average points per member this week, so small groups can win.</p>
        {!groups.data ? <Spinner /> : (
          <Ranking unit="avg" empty="Groups with two or more members appear here." rows={groups.data.rows.map((r) => ({ name: `${r.name} · ${r.tier}`, average: r.average, mine: r.mine }))} />
        )}
      </Card>
      <Card title="Inter-college challenge" action={colleges.data && <button type="button" className={secondary} onClick={toggle}>{colleges.data.joined ? 'Leave' : 'Join for my college'}</button>}>
        <p className="mb-3 text-sm text-gray-600">Opt in to add your weekly points to your college total.</p>
        {!colleges.data ? <Spinner /> : <Ranking rows={colleges.data.rows} empty="No college has joined yet." />}
      </Card>
    </>
  );
}

function Standings({ id }) {
  const [open, setOpen] = useState(false);
  const { data } = useGet(open ? `/compete/season/${id}` : null);
  return (
    <div className="w-full">
      <button type="button" className={secondary} onClick={() => setOpen((o) => !o)}>{open ? 'Hide standings' : 'Standings'}</button>
      {open && data && <div className="mt-2"><Ranking rows={data.rows} /></div>}
    </div>
  );
}

function Badges() {
  const { data } = useGet('/compete/badges');
  if (!data?.badges.length) return null;
  return (
    <Card title="Your badges">
      <ul className="flex flex-wrap gap-2">
        {data.badges.map((b) => (
          <li key={b._id} className="flex items-center gap-2 border border-gray-300 px-3 py-2 text-sm">
            <Sprite name="medal" className="h-6 w-6" />
            <span><b>{b.title}</b><span className="block text-xs text-gray-500">Rank {b.rank} · {b.points} points</span></span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function Seasons() {
  const { user } = useAuth();
  return (
    <>
    <Badges />
    <Board
      kind="event" scope="college:mine" title="Seasonal sprints" hostOnly
      hint="Exam-time sprints. Points earned between the post and its end date count."
      empty={user.college ? 'No sprint running right now.' : 'Add your college in Settings to see its sprints.'}
      fields={[['title', 'Sprint name'], ['body', 'Rules or prize', 'textarea'], ['at', 'Ends on', 'datetime-local', 'required']]}
      button="Start sprint"
      render={(item) => (
        <>
          <span className="border border-gray-300 bg-mango px-2 py-1 text-xs text-ink">{new Date(item.at) < new Date() ? 'Ended' : `Ends ${when(item.at)}`}</span>
          <Standings id={item._id} />
        </>
      )}
    />
    </>
  );
}

function Helpers() {
  const { data, error } = useGet('/compete/helpers');
  return (
    <Card title="Helper board">
      <p className="mb-3 text-sm text-gray-600">Points for solving doubts and teaching your group, over 30 days.</p>
      <Notice>{error}</Notice>
      {!data ? <Spinner /> : <Ranking rows={data.rows} empty="Claim a doubt in a study group to get on this board." />}
    </Card>
  );
}

export default function Compete() {
  const [tab, setTab] = useState('me');
  return (
    <>
      <PageHeader title="Compete" subtitle="Beat yourself first, then your league, then help your team" icon="trophy" />
      <div className="mb-4"><Tabs value={tab} onChange={setTab} options={[['me', 'Me & league'], ['duels', 'Duels'], ['teams', 'Teams'], ['seasons', 'Sprints'], ['helpers', 'Helpers']]} /></div>
      <div className="flex flex-col gap-4">
        {tab === 'me' && <Myself />}
        {tab === 'duels' && <Duels />}
        {tab === 'teams' && <Teams />}
        {tab === 'seasons' && <Seasons />}
        {tab === 'helpers' && <Helpers />}
      </div>
    </>
  );
}
