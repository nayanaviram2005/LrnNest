import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../lib/api';
import { calendarFile, offlinePack } from '../lib/files';
import Board, { when } from '../components/Board';
import { Card, Empty, Notice, PageHeader, Spinner, Tabs, primary, secondary } from '../components/kit';
import { Sprite } from '../components/PixelArt';
import { useProgress } from './Practice';

// Colour says how well a topic is known, the label says why, so colour is never the only cue.
const stateOf = (t) => {
  if (t.wrong) return ['bg-red-50 border-red-400', `${t.wrong} missed`];
  if (t.done && t.confidence === 3) return ['bg-green-100 border-green-600', 'solid'];
  if (t.done) return ['bg-green-50 border-green-400', 'done'];
  if (t.confidence === 1) return ['bg-yellow-50 border-yellow-500', 'weak'];
  return ['border-gray-300', 'not yet'];
};

function Mastery({ subjects, reload }) {
  const rate = async (topic, level) => {
    await api.post('/items', { kind: 'confidence', scope: 'user:me', key: topic.key, title: topic.topic, data: { level } });
    reload();
  };
  if (!subjects.length) return <Empty>No syllabus yet. Upload one from Courses and it appears here.</Empty>;
  return subjects.map((s) => (
    <Card key={s._id} title={s.name} action={<Link className="text-sm text-primary-600" to={`/study/${s._id}`}>Study</Link>}>
      <p className="text-sm text-gray-700">
        Exam readiness <span className="font-tag text-xl">{s.readiness}%</span> · {s.covered} of {s.total} topics done
      </p>
      <div className="mt-2 h-3 w-full bg-gray-200" role="progressbar" aria-valuenow={s.readiness} aria-valuemin={0} aria-valuemax={100} aria-label={`${s.name} readiness`}>
        <div className="h-full bg-primary-600" style={{ width: `${s.readiness}%` }} />
      </div>
      {s.titles.length > 0 && <p className="mt-2 flex flex-wrap gap-2 text-xs">{s.titles.map((t) => <span key={t} className="border border-gray-300 bg-mango px-2 py-1 text-ink">{t}</span>)}</p>}
      {s.modules.map((m) => (
        <div key={m._id} className="mt-3">
          <p className="text-sm font-semibold">{m.title}</p>
          <ul className="mt-1 flex flex-wrap gap-2">
            {m.topics.map((t) => {
              const [color, label] = stateOf(t);
              return (
                <li key={t.key} className={`border p-2 text-xs ${color}`}>
                  <span className="font-semibold">{t.topic}</span> <span className="text-gray-600">({label})</span>
                  <span className="mt-1 flex items-center gap-1">
                    <span>How sure?</span>
                    {[1, 2, 3].map((n) => (
                      <button key={n} type="button" aria-label={`${t.topic}: confidence ${n} of 3`} aria-pressed={t.confidence === n} className={`h-6 w-6 border border-gray-300 ${t.confidence === n ? 'bg-primary-600 text-white' : 'bg-white'}`} onClick={() => rate(t, n)}>{n}</button>
                    ))}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </Card>
  ));
}

function Recap({ recap, subjects }) {
  const text = `My last 30 days on LrnNest\n\nPoints: ${recap.points}\nDays studied: ${recap.activeDays}\nTopics finished: ${recap.topics}\nQuizzes: ${recap.quizzes}\nStreak: ${recap.streak} days\n\n${subjects.map((s) => `${s.name}: ${s.readiness}% ready, ${s.covered}/${s.total} topics`).join('\n')}`;
  const [copied, setCopied] = useState(false);
  return (
    <Card title="My last 30 days">
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[['Points', recap.points, 'star'], ['Days studied', recap.activeDays, 'flame'], ['Topics', recap.topics, 'book'], ['Quizzes', recap.quizzes, 'trophy']].map(([label, value, icon]) => (
          <li key={label} className="border border-gray-200 p-3 text-center">
            <Sprite name={icon} className="mx-auto h-8 w-8" />
            <p className="font-tag text-2xl">{value}</p>
            <p className="text-xs text-gray-600">{label}</p>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm text-gray-600">Sharing is your choice. Nothing is sent to anyone automatically.</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" className={primary} onClick={() => navigator.clipboard?.writeText(text).then(() => setCopied(true))}>{copied ? 'Copied' : 'Copy summary'}</button>
        <button type="button" className={secondary} onClick={() => offlinePack('LrnNest summary for parent or mentor', text)}>Download for parent or mentor</button>
      </div>
    </Card>
  );
}

function Calendar() {
  const [events, setEvents] = useState(null);
  useEffect(() => { api.get('/study/deadlines').then((r) => setEvents(r.data.events)).catch(() => setEvents([])); }, []);
  if (!events) return <Spinner />;
  return (
    <Card title="Deadlines" action={events.length > 0 && <button type="button" className={secondary} onClick={() => calendarFile(events)}>Add to phone calendar</button>}>
      {events.length === 0 ? <Empty>No due dates yet. Assignments, exams and booked sessions show up here.</Empty> : (
        <ul className="flex flex-col gap-2">
          {events.map((e) => (
            <li key={`${e.type}${e.title}${e.at}`} className={`border border-gray-200 p-2 text-sm ${new Date(e.at) < new Date() ? 'opacity-60' : ''}`}>
              <span className="font-semibold">{when(e.at)}</span> · {e.type}: {e.title}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

// A page that collects finished work, to show an employer or a mentor.
function Portfolio({ subjects }) {
  const done = subjects.filter((s) => s.total && s.covered === s.total);
  const certificate = (s) => offlinePack(`Certificate of completion - ${s.name}`, `This confirms that the holder of this LrnNest account finished all ${s.total} topics of ${s.name}.\n\nIssued ${new Date().toDateString()}.\nSelf-study record; not an official university certificate.`);
  return (
    <>
      <Card title="Completed courses">
        {done.length === 0 ? <Empty>Finish every topic in a subject to get its certificate.</Empty> : (
          <ul className="flex flex-col gap-2">
            {done.map((s) => (
              <li key={s._id} className="flex flex-wrap items-center justify-between gap-2 border border-gray-200 p-3">
                <span className="font-semibold">{s.name}</span>
                <button type="button" className={primary} onClick={() => certificate(s)}>Get certificate</button>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Board kind="portfolio" scope="user:me" title="Projects and achievements" empty="Add a project you are proud of." fields={[['title', 'Project name'], ['body', 'What you did', 'textarea'], ['link', 'Link (optional)', 'url']]} button="Add"
        render={(item) => (item.data.link && /^https?:\/\//.test(item.data.link) ? <a className="text-sm text-primary-600 underline" href={item.data.link} target="_blank" rel="noreferrer">Open</a> : null)} />
    </>
  );
}

export default function Progress() {
  const { data, error, reload } = useProgress();
  const [tab, setTab] = useState('map');

  return (
    <>
      <PageHeader title="Progress" subtitle="What you know, what is weak and what is due" icon="nest" />
      <Notice>{error}</Notice>
      {!data && !error && <Spinner />}
      {data && (
        <>
          <div className="mb-4"><Tabs value={tab} onChange={setTab} options={[['map', 'Mastery map'], ['recap', 'Recap'], ['calendar', 'Deadlines'], ['portfolio', 'Portfolio']]} /></div>
          <div className="flex flex-col gap-4">
            {tab === 'map' && <Mastery subjects={data.subjects} reload={reload} />}
            {tab === 'recap' && <Recap recap={data.recap} subjects={data.subjects} />}
            {tab === 'calendar' && <Calendar />}
            {tab === 'portfolio' && <Portfolio subjects={data.subjects} />}
          </div>
        </>
      )}
    </>
  );
}
