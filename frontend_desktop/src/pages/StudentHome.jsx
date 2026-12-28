import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../lib/api';
import { Card, Empty, PageHeader, Spinner } from '../components/kit';
import { PersonalSyllabusSection } from '../components/PersonalSyllabusSection';
import { OwlSays, Sprite } from '../components/PixelArt';
import ChirpGPT from '../components/ChirpGPT';
import HomeExtras from '../components/HomeExtras';

// Every request is optional: one failing endpoint must not blank the page.
const get = (url, fallback) => api.get(url).then((r) => r.data).catch(() => fallback);

export default function StudentHome() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const academic = user?.accountType !== 'personal';

  useEffect(() => {
    Promise.all([
      get('/leaderboard/me', {}),
      get('/leaderboard?scope=global&period=week', {}),
      get('/groups/mine', {}),
      get('/live-class/student', {}),
      get('/assignments/student', {}),
      get('/student/subjects', {}),
      academic ? {} : get('/syllabus/my-syllabi?accountType=personal', {})
    ]).then(([mine, board, groups, live, work, subjects, syllabi]) => setData({
      points: mine,
      rank: board.me?.rank,
      groups: groups.groups || [],
      live: live.liveClasses || [],
      due: (work.assignments || []).filter((a) => !a.submission),
      subjects: subjects.subjects || [],
      syllabi: (syllabi.syllabi || []).filter((s) => s.parseStatus === 'completed')
    }));
  }, [academic]);

  if (!data) return <Spinner />;

  // The most urgent thing first.
  const steps = [
    ...data.live.filter((c) => c.status === 'live').map((c) => ({ to: `/room/class/${c._id}`, title: `Join "${c.title}" now`, hint: `${c.subject?.name || 'Class'} is live` })),
    ...data.due.slice(0, 3).map((a) => ({ to: '/assignments', title: `Submit "${a.title}"`, hint: a.dueDate ? `Due ${new Date(a.dueDate).toLocaleDateString()}` : 'Not submitted yet' })),
    ...data.syllabi.slice(0, 1).map((s) => ({ to: `/study/${s._id}`, title: `Continue ${s.title}`, hint: 'Tick off a topic, watch a video or take a 5-question quiz (+10 points a topic)' })),
    !data.groups.length && { to: '/groups', title: 'Find a study group', hint: 'Video study sessions with live quizzes' },
    !academic && !user?.college && { to: '/settings', title: 'Add your college', hint: 'Unlocks your college leaderboard and groups' },
    { to: '/leaderboard', title: 'See where you stand', hint: 'Weekly boards reset every Monday' }
  ].filter(Boolean).slice(0, 5);

  const stats = [
    ['Points this week', data.points.week ?? 0, 'star'],
    ['Day streak', data.points.streak ?? 0, 'flame'],
    ['All-time points', data.points.total ?? 0, 'nest'],
    ['Weekly rank', data.rank ? `#${data.rank}` : '—', 'trophy']
  ];

  return (
    <>
      <PageHeader title={`Hi, ${user?.name?.split(' ')[0] || 'there'}`} />
      <OwlSays>{data.points.streak > 0 ? `${data.points.streak}-day streak! Here is what to do next.` : 'Hoo! Here is what to do next.'}</OwlSays>

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(([label, value, icon]) => (
          <Card key={label} className="shadow">
            <div className="flex items-center gap-3">
              <Sprite name={icon} className="h-9 w-9" />
              <div>
                <p className="font-tag text-xl text-gray-900">{value}</p>
                <p className="text-xs text-gray-500">{label}</p>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <HomeExtras />

      <Card title="Do this next" className="mb-6">
        <ul className="divide-y divide-gray-100">
          {steps.map((step) => (
            <li key={step.title}>
              <Link to={step.to} className="flex items-center justify-between gap-3 py-3 hover:text-primary-700">
                <span>
                  <span className="block text-sm font-medium">{step.title}</span>
                  <span className="block text-xs text-gray-500">{step.hint}</span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-gray-400" />
              </Link>
            </li>
          ))}
        </ul>
      </Card>

      {academic ? (
        <Card title="Your courses" action={<Link to="/my-courses" className="text-sm text-primary-600">All courses</Link>}>
          {data.subjects.length ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {data.subjects.map((s) => (
                <Link key={s._id} to={`/course/${s._id}`} className="rounded-lg border border-gray-200 p-4 hover:border-primary-400">
                  <p className="font-medium text-gray-900">{s.name}</p>
                  <p className="text-xs text-gray-500">{s.code}</p>
                  <div className="mt-3 h-1.5 rounded-full bg-gray-200">
                    <div className="h-1.5 rounded-full bg-primary-600" style={{ width: `${s.progress?.completionPercentage || 0}%` }} />
                  </div>
                  <p className="mt-1 text-xs text-gray-500">{s.progress?.completionPercentage || 0}% of topics done</p>
                </Link>
              ))}
            </div>
          ) : (
            <Empty>No courses yet. Your admin adds them when you are placed in a section.</Empty>
          )}
        </Card>
      ) : (
        <PersonalSyllabusSection />
      )}

      <ChirpGPT context={{ currentPage: 'Student Home', subjects: data.subjects.map((s) => s.name) }} />
    </>
  );
}
