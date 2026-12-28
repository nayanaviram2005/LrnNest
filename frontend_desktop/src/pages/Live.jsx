import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarPlus, Video } from 'lucide-react';
import api, { errorText } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { Crest } from '../components/PixelArt';
import { LiveClassManager } from '../components/LiveClassManager';
import { Card, Empty, Notice, PageHeader, Spinner, primary, secondary } from '../components/kit';

export default function Live() {
  const { user } = useAuth();
  const teacher = user?.role === 'teacher';
  const [classes, setClasses] = useState(null);
  const [groups, setGroups] = useState([]);
  const [manage, setManage] = useState(false);
  const [error, setError] = useState('');
  const [teaching, setTeaching] = useState({ sections: [], subjects: [] });

  // The class scheduler needs to know what this teacher teaches.
  useEffect(() => {
    if (!teacher) return;
    api.get('/teacher/dashboard').then(({ data }) => {
      const rows = data.assignments || [];
      const unique = (list) => [...new Map(list.map((x) => [x.id, x])).values()];
      setTeaching({
        sections: unique(rows.map((a) => ({ id: a.sectionId, name: a.section, branch: a.branch }))),
        subjects: unique(rows.map((a) => ({ id: a.subjectId, name: a.subject })))
      });
    }).catch(() => {});
  }, [teacher]);

  const load = useCallback(() => {
    api.get(teacher ? '/live-class/teacher' : '/live-class/student')
      .then(({ data }) => setClasses((data.liveClasses || []).filter((c) => c.status === 'live' || c.status === 'scheduled')))
      .catch((e) => { setClasses([]); setError(errorText(e)); });
    api.get('/groups/mine').then(({ data }) => setGroups(data.groups)).catch(() => {});
  }, [teacher]);

  // Refresh so a class that just started appears without reloading.
  useEffect(() => {
    load();
    const timer = setInterval(() => document.hidden || load(), 20000);
    return () => clearInterval(timer);
  }, [load]);

  if (!classes) return <Spinner />;
  const ordered = [...classes].sort((a, b) => (b.status === 'live') - (a.status === 'live'));

  return (
    <>
      <PageHeader icon="live" title="Live" subtitle="Classes and group study calls, with live quizzes.">
        {teacher && <button type="button" className={primary} onClick={() => setManage(true)}><CalendarPlus className="h-4 w-4" /> Schedule or start a class</button>}
      </PageHeader>
      <Notice>{error}</Notice>

      <Card title="Classes" className="mb-4">
        {ordered.length ? (
          <ul className="divide-y divide-gray-100">
            {ordered.map((c) => (
              <li key={c._id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="text-sm font-medium">
                    {c.status === 'live' && <span className="mr-2 bg-red-600 px-1.5 py-0.5 font-tag text-xs text-white"><span className="px-twinkle">● </span>LIVE</span>}
                    {c.title}
                  </p>
                  <p className="text-xs text-gray-500">{[c.subject?.name, c.teacher?.name, new Date(c.scheduledStartTime).toLocaleString()].filter(Boolean).join(' · ')}</p>
                </div>
                {c.status === 'live'
                  ? <Link to={`/room/class/${c._id}`} className={primary}><Video className="h-4 w-4" /> Join class</Link>
                  : <span className="text-xs text-gray-400">{teacher ? 'Start it from the class manager' : 'Join button appears when it starts'}</span>}
              </li>
            ))}
          </ul>
        ) : <Empty>No classes scheduled.</Empty>}
      </Card>

      <Card title="Group study calls" action={<Link to="/groups" className="text-sm text-primary-600">Find groups</Link>}>
        {groups.length ? (
          <ul className="divide-y divide-gray-100">
            {groups.map((g) => (
              <li key={g._id} className="flex items-center justify-between gap-3 py-3">
                <div className="flex items-center gap-3">
                  <Crest name={g.name} />
                  <div>
                    <p className="text-sm font-medium">{g.name}</p>
                    <p className="text-xs text-gray-500">{g.memberCount} {g.memberCount === 1 ? 'member' : 'members'}{g.topic ? ` · ${g.topic}` : ''}</p>
                  </div>
                </div>
                <Link to={`/room/group/${g._id}`} className={secondary}><Video className="h-4 w-4" /> Join call</Link>
              </li>
            ))}
          </ul>
        ) : <Empty>Join a study group to call each other any time.</Empty>}
      </Card>

      {teacher && <LiveClassManager {...teaching} isOpen={manage} onClose={() => { setManage(false); load(); }} />}
    </>
  );
}
