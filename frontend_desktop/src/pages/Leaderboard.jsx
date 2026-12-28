import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { TrendingUp } from 'lucide-react';
import { Avatar, Medal, Sprite } from '../components/PixelArt';
import api, { errorText } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { Card, Empty, Notice, PageHeader, Spinner, Tabs, input } from '../components/kit';

const EARN = [
  ['Finish a syllabus topic', '10'],
  ['Practice quiz, per correct answer', '3'],
  ['Live quiz, per correct answer (+ podium bonus)', '10'],
  ['Attend a live class', '20'],
  ['Submit work (more on time and for high scores)', '10+'],
  ['Show up each day', '5']
];

export default function Leaderboard() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const scope = params.get('scope') || 'global';
  const period = params.get('period') || 'week';
  const [groups, setGroups] = useState([]);
  const [board, setBoard] = useState(null);
  const [mine, setMine] = useState(null);
  const [error, setError] = useState('');
  const groupId = params.get('groupId') || groups[0]?._id || '';

  useEffect(() => {
    api.get('/groups/mine').then(({ data }) => setGroups(data.groups)).catch(() => {});
    api.get('/leaderboard/me').then(({ data }) => setMine(data)).catch(() => {});
  }, []);

  useEffect(() => {
    let stale = false;
    setBoard(null);
    api.get('/leaderboard', { params: { scope, period, groupId: groupId || undefined } })
      .then(({ data }) => { if (!stale) { setBoard(data); setError(''); } })
      .catch((e) => { if (!stale) { setBoard({ rows: [], mostImproved: [] }); setError(errorText(e)); } });
    return () => { stale = true; };
  }, [scope, period, groupId]);

  const set = (changes) => setParams({ scope, period, ...(groupId && { groupId }), ...changes }, { replace: true });
  const scopes = [['group', 'My group'], ...(user?.accountType === 'personal' ? [] : [['section', 'My section']]), ['college', 'My college'], ['global', 'Everyone']];

  return (
    <>
      <PageHeader icon="ranks" title="Leaderboard" subtitle="Points come from studying, so anyone can climb. The weekly board resets on Monday." />
      <Notice>{error}</Notice>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Tabs value={scope} onChange={(v) => set({ scope: v })} options={scopes} />
        <Tabs value={period} onChange={(v) => set({ period: v })} options={[['week', 'This week'], ['month', 'Month'], ['all', 'All time']]} />
        {scope === 'group' && groups.length > 1 && (
          <select className={`${input} w-auto`} aria-label="Group" value={groupId} onChange={(e) => set({ groupId: e.target.value })}>
            {groups.map((g) => <option key={g._id} value={g._id}>{g.name}</option>)}
          </select>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {board?.me && (
            <Card className="border-primary-200 bg-primary-50">
              <p className="text-sm text-primary-700">You are <b className="text-xl">#{board.me.rank}</b> of {board.totalPlayers} with <b>{board.me.points}</b> points.</p>
              {board.me.toNext > 0 && <p className="text-xs text-primary-700">{board.me.toNext} more points moves you up a place.</p>}
            </Card>
          )}
          {board?.rows?.length >= 3 && <Podium rows={board.rows.slice(0, 3)} />}
          <Card>
            {!board ? <Spinner /> : board.message ? (
              <Empty>
                {board.message}{' '}
                <Link className="text-primary-600 underline" to={scope === 'group' ? '/groups' : '/settings'}>{scope === 'group' ? 'Find a group' : 'Open settings'}</Link>
              </Empty>
            ) : board.rows.length ? (
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-gray-500">
                  <tr><th className="w-14 py-2">Rank</th><th>Student</th><th className="text-right">Points</th></tr>
                </thead>
                <tbody>
                  {board.rows.map((r) => (
                    <tr key={r.userId} className={`border-t border-gray-100 ${r.isMe ? 'bg-primary-50 font-semibold' : ''}`}>
                      <td className="py-2">{r.rank <= 3 ? <Medal rank={r.rank} /> : r.rank}</td>
                      <td><span className="flex items-center gap-2"><Avatar name={r.name} />{r.name}</span></td>
                      <td className="text-right tabular-nums">{r.points}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : <Empty>No points yet for this period. Be the first: finish a topic.</Empty>}
          </Card>
        </div>

        <div className="space-y-4">
          {board?.mostImproved?.length > 0 && (
            <Card title="Most improved this week">
              <ul className="space-y-1 text-sm">
                {board.mostImproved.map((m, i) => (
                  <li key={i} className="flex justify-between">
                    <span><TrendingUp className="mr-1 inline h-4 w-4 text-green-600" />{m.name}</span>
                    <span className="text-green-700">+{m.gain}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          {mine?.badges && (
            <Card title="Your badges">
              <ul className="space-y-2">
                {mine.badges.map((b) => (
                  <li key={b.id} className={`flex gap-2 text-sm ${b.earned ? '' : 'opacity-40'}`}>
                    <Sprite name={b.earned ? 'star' : 'lock'} className="h-5 w-5" />
                    <span><span className="block font-medium">{b.name}{b.earned ? '' : ' (locked)'}</span><span className="text-xs text-gray-500">{b.hint}</span></span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          <Card title="How to earn points">
            <ul className="space-y-1 text-xs text-gray-600">
              {EARN.map(([what, pts]) => <li key={what} className="flex justify-between gap-2"><span>{what}</span><b>{pts}</b></li>)}
            </ul>
            <p className="mt-2 text-xs text-gray-400">Daily caps stop grinding.</p>
          </Card>
        </div>
      </div>
    </>
  );
}

// The top three on blocks, first place in the middle.
function Podium({ rows }) {
  const places = [[rows[1], 'h-14'], [rows[0], 'h-20'], [rows[2], 'h-10']];
  return (
    <div className="grid grid-cols-3 items-end gap-2 border border-ink bg-ink px-3 pt-4">
      {places.map(([r, height]) => (
        <div key={r.userId} className="flex min-w-0 flex-col items-center gap-1">
          <Avatar name={r.name} className="h-12 w-12" />
          <p className="w-full truncate text-center text-xs text-white">{r.isMe ? 'You' : r.name}</p>
          <div className={`flex w-full flex-col items-center justify-center bg-mango ${height}`}>
            <span className="font-tag text-lg text-ink">{r.rank}</span>
          </div>
        </div>
      ))}
    </div>
  );
}
