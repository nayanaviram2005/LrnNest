import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Users, Video } from 'lucide-react';
import { Crest, Sprite } from '../components/PixelArt';
import api, { errorText } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { Card, Empty, Notice, PageHeader, Spinner, Tabs, input, primary, secondary } from '../components/kit';

const emptyForm = { name: '', topic: '', description: '', visibility: 'public' };

export default function Groups() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState(null);
  const [mine, setMine] = useState(null);
  const [found, setFound] = useState(null);
  const [query, setQuery] = useState('');
  const [mineCollege, setMineCollege] = useState(false);
  const [code, setCode] = useState('');
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/groups/mine')
      .then(({ data }) => {
        setMine(data.groups);
        // New students land on discovery, not on an empty list.
        setTab(data.groups.length ? 'mine' : 'find');
      })
      .catch((e) => { setMine([]); setTab('find'); setError(errorText(e)); });
  }, []);

  const search = useCallback(() => {
    api.get('/groups/discover', { params: { q: query, mineCollege } })
      .then(({ data }) => setFound(data.groups))
      .catch((e) => setError(errorText(e)));
  }, [query, mineCollege]);

  useEffect(() => {
    if (tab !== 'find') return undefined;
    const timer = setTimeout(search, 250);
    return () => clearTimeout(timer);
  }, [tab, search]);

  const open = async (request) => {
    setError('');
    try {
      const { data } = await request;
      navigate(`/groups/${data.group._id}`);
    } catch (e) {
      setError(errorText(e));
    }
  };

  if (!mine || !tab) return <Spinner />;

  return (
    <>
      <PageHeader icon="groups" title="Study groups" subtitle="Meet on video, quiz each other, climb your group's board.">
        <button type="button" className={primary} onClick={() => setTab('create')}>
          <Plus className="h-4 w-4" /> New group
        </button>
      </PageHeader>
      <Notice>{error}</Notice>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Tabs value={tab} onChange={setTab} options={[['mine', `My groups (${mine.length})`], ['find', 'Find groups'], ['create', 'Create']]} />
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); open(api.post('/groups/join', { code })); }}>
          <input className={`${input} w-40 uppercase`} placeholder="Invite code" aria-label="Invite code" value={code} onChange={(e) => setCode(e.target.value)} />
          <button className={secondary} disabled={!code.trim()}>Join</button>
        </form>
      </div>

      {tab === 'mine' && (mine.length ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {mine.map((g) => (
            <GroupCard key={g._id} group={g}>
              <Link to={`/groups/${g._id}`} className={secondary}>Open</Link>
              <Link to={`/room/group/${g._id}`} className={primary}><Video className="h-4 w-4" /> Join call</Link>
            </GroupCard>
          ))}
        </div>
      ) : <Empty>You are not in a group yet. Find one, or create one and share its invite code.</Empty>)}

      {tab === 'find' && (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <input className={`${input} max-w-sm`} placeholder="Search by subject, topic or name" aria-label="Search groups" value={query} onChange={(e) => setQuery(e.target.value)} />
            {user?.college && (
              <label className="flex items-center gap-2 text-sm text-gray-600">
                <input type="checkbox" checked={mineCollege} onChange={(e) => setMineCollege(e.target.checked)} />
                Only {user.college}
              </label>
            )}
          </div>
          {!found ? <Spinner /> : found.length ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {found.map((g) => (
                <GroupCard key={g._id} group={g}>
                  <button type="button" className={primary} disabled={g.memberCount >= g.maxMembers} onClick={() => open(api.post(`/groups/${g._id}/join`))}>
                    {g.memberCount >= g.maxMembers ? 'Full' : 'Join group'}
                  </button>
                </GroupCard>
              ))}
            </div>
          ) : <Empty>No public groups match. Start the first one.</Empty>}
        </>
      )}

      {tab === 'create' && (
        <Card title="New study group" className="max-w-lg">
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); open(api.post('/groups', form)); }}>
            <input className={input} required minLength={3} maxLength={80} placeholder="Name, e.g. DSA night owls" aria-label="Group name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <input className={input} maxLength={80} placeholder="Subject or topic" aria-label="Topic" value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })} />
            <textarea className={input} rows={3} maxLength={500} placeholder="What will you do, and when do you meet?" aria-label="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            <select className={input} aria-label="Who can join" value={form.visibility} onChange={(e) => setForm({ ...form, visibility: e.target.value })}>
              <option value="public">Public: anyone can find and join</option>
              <option value="private">Private: invite code only</option>
            </select>
            <button className={primary}>Create group</button>
          </form>
        </Card>
      )}
    </>
  );
}

function GroupCard({ group, children }) {
  return (
    <Card className="flex flex-col">
      <div className="flex items-center gap-3">
        <Crest name={group.name} className="h-12 w-12" />
        <div>
          <h3 className="flex items-center gap-2 font-semibold text-gray-900">
            {group.name}
            {group.visibility === 'private' && <span title="Private"><Sprite name="lock" className="h-4 w-4" /></span>}
          </h3>
          {group.topic && <p className="text-xs font-medium text-primary-600">{group.topic}</p>}
        </div>
      </div>
      <p className="mt-2 line-clamp-2 flex-1 text-sm text-gray-600">{group.description}</p>
      <p className="mt-3 flex items-center gap-1 text-xs text-gray-500">
        <Users className="h-3.5 w-3.5" /> {group.memberCount}/{group.maxMembers}
        {group.college && <span>· {group.college}</span>}
      </p>
      <div className="mt-3 flex gap-2">{children}</div>
    </Card>
  );
}
