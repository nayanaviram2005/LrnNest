import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Copy, Trophy, Video } from 'lucide-react';
import api, { errorText } from '../lib/api';
import GroupHub from '../components/GroupHub';
import { Card, Notice, PageHeader, Spinner, danger, primary, secondary } from '../components/kit';

export default function GroupDetail() {
  const { groupId } = useParams();
  const navigate = useNavigate();
  const [group, setGroup] = useState(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    api.get(`/groups/${groupId}`).then(({ data }) => setGroup(data.group)).catch((e) => setError(errorText(e)));
  }, [groupId]);

  const copy = () => navigator.clipboard?.writeText(group.inviteCode).then(() => setCopied(true));

  const leave = async () => {
    if (!window.confirm(`Leave ${group.name}?`)) return;
    try {
      await api.post(`/groups/${groupId}/leave`);
      navigate('/groups');
    } catch (e) {
      setError(errorText(e));
    }
  };

  if (error && !group) return <><Notice>{error}</Notice><Link to="/groups" className={secondary}>Back to groups</Link></>;
  if (!group) return <Spinner />;

  return (
    <>
      <PageHeader icon="groups" title={group.name} subtitle={[group.topic, group.college].filter(Boolean).join(' · ')}>
        <Link to={`/room/group/${group._id}`} className={primary}><Video className="h-4 w-4" /> Join video call</Link>
        <Link to={`/room/group/${group._id}?focus=1`} className={secondary}>Focus room</Link>
        <Link to={`/leaderboard?scope=group&groupId=${group._id}`} className={secondary}><Trophy className="h-4 w-4" /> Group board</Link>
      </PageHeader>
      <Notice>{error}</Notice>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="About" className="lg:col-span-2">
          <p className="whitespace-pre-wrap text-sm text-gray-700">{group.description || 'No description yet.'}</p>
          <div className="mt-4 rounded-lg bg-gray-50 p-4">
            <p className="text-xs text-gray-500">Invite code: share it with classmates</p>
            <p className="mt-1 flex items-center gap-3">
              <code className="text-lg font-bold tracking-widest">{group.inviteCode}</code>
              <button type="button" onClick={copy} className={secondary}><Copy className="h-4 w-4" /> {copied ? 'Copied' : 'Copy'}</button>
            </p>
          </div>
        </Card>

        <Card title={`Members (${group.memberCount}/${group.maxMembers})`}>
          <ul className="space-y-2">
            {group.members.map((m) => (
              <li key={m._id} className="flex justify-between text-sm">
                <span>{m.name}</span>
                {m.isOwner && <span className="text-xs text-gray-400">owner</span>}
              </li>
            ))}
          </ul>
          <button type="button" className={`${danger} mt-4 w-full`} onClick={leave}>Leave group</button>
        </Card>
      </div>
      <GroupHub groupId={groupId} />
    </>
  );
}
