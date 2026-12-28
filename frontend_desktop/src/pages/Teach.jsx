// Teacher tools for one class at a time.
import { useState } from 'react';
import api, { errorText } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import Board, { Toggle, when } from '../components/Board';
import { Card, Empty, Notice, PageHeader, Spinner, Tabs, input, primary, secondary } from '../components/kit';
import { useGet } from './Compete';

function Coverage({ sectionId }) {
  const { data, error, reload } = useGet(`/staff/sections/${sectionId}/coverage`);
  if (!data) return error ? <Notice>{error}</Notice> : <Spinner />;
  const toggle = async (topic, taught) => {
    const scope = `section:${sectionId}`;
    if (!taught) await api.post('/items', { kind: 'taught', scope, key: topic, title: topic });
    else {
      const { data: list } = await api.get('/items', { params: { kind: 'taught', scope } });
      const item = list.items.find((i) => i.key === topic);
      if (item) await api.delete(`/items/${item._id}`);
    }
    reload();
  };
  if (!data.subjects.length) return <Empty>Upload a syllabus for your subject to track what you have taught.</Empty>;
  return data.subjects.map((s) => {
    const all = s.modules.flatMap((m) => m.topics);
    return (
      <Card key={s.name} title={`${s.name}: ${all.filter((t) => data.taught.includes(t)).length} of ${all.length} taught`}>
        {s.modules.map((m) => (
          <div key={m.title} className="mb-2">
            <p className="text-sm font-semibold">{m.title}</p>
            {m.topics.map((t) => (
              <label key={t} className="mt-1 flex items-center gap-2 text-sm">
                <input type="checkbox" checked={data.taught.includes(t)} onChange={() => toggle(t, data.taught.includes(t))} />{t}
              </label>
            ))}
          </div>
        ))}
      </Card>
    );
  });
}

// Questions saved once, reused in any class, and the source for warm-ups and duels.
function Bank() {
  const { user } = useAuth();
  const [picked, setPicked] = useState([]);
  const scope = user.college ? 'college:mine' : 'user:me';
  const copy = () => navigator.clipboard?.writeText(picked.map((p) => `${p.question}\n${p.options.map((o, i) => `${i === p.answer ? '*' : '-'} ${o}`).join('\n')}`).join('\n\n'));
  return (
    <>
      <Board kind="bank" scope={scope} title="Question bank" empty="Save questions here to reuse them across sections."
        fields={[['title', 'Topic'], ['question', 'Question', 'text', 'required'], ['options', 'Options, one per line (2 to 4)', 'lines'], ['answer', 'Correct option number (1-4)', 'choice', 'required']]} button="Save question"
        render={(item) => {
          const q = item.data;
          const on = picked.some((p) => p.id === item._id);
          return (
            <>
              <span className="text-sm">{q.question} ({(q.options || []).join(' / ')})</span>
              <button type="button" className={on ? primary : secondary} aria-pressed={on} onClick={() => setPicked(on ? picked.filter((p) => p.id !== item._id) : [...picked, { id: item._id, ...q }])}>{on ? 'Picked' : 'Pick'}</button>
            </>
          );
        }} />
      {picked.length > 0 && <button type="button" className={`${primary} self-start`} onClick={copy}>Copy {picked.length} picked questions</button>}
    </>
  );
}

function Nudge({ sectionId }) {
  const [form, setForm] = useState({ topic: '', message: '' });
  const [note, setNote] = useState('');
  const send = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.post('/staff/nudge', { sectionId, ...form });
      setNote(`Sent to ${data.sent} students.`);
      setForm({ topic: '', message: '' });
    } catch (err) {
      setNote(errorText(err));
    }
  };
  return (
    <Card title="Nudge students">
      <form onSubmit={send} className="flex flex-col gap-2">
        <input aria-label="Only those who have not finished this topic" placeholder="Topic (only those who have not finished it)" className={input} value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })} />
        <textarea aria-label="Message" placeholder="Message" required rows={3} className={input} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
        <button type="submit" className={`${primary} self-start`}>Send</button>
      </form>
      {note && <p role="status" className="mt-2 text-sm">{note}</p>}
    </Card>
  );
}

function Insight({ sectionId }) {
  const heat = useGet(`/staff/sections/${sectionId}/heatmap`);
  const sharing = useGet(`/staff/sections/${sectionId}/sharing`);
  if (!heat.data) return heat.error ? <Notice>{heat.error}</Notice> : <Spinner />;
  return (
    <>
      <Card title="Where the class goes wrong">
        {heat.data.topics.length === 0 ? <Empty>Wrong quiz answers will build this map.</Empty> : (
          <ul className="flex flex-col gap-2">
            {heat.data.topics.map((t) => (
              <li key={t.topic} className="text-sm">
                <div className="flex justify-between gap-2"><span>{t.topic || 'Untitled'}</span><span>{t.wrong} of {heat.data.size} students</span></div>
                <div className="h-3 bg-gray-200"><div className="h-full bg-coral" style={{ width: `${t.percent}%` }} /></div>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card title="Questions to check">
        <p className="mb-2 text-sm text-gray-600">Missed by 70% or more, so possibly badly worded.</p>
        {heat.data.flagged.length === 0 ? <p className="text-sm">None.</p> : <ul className="ml-5 list-disc text-sm">{heat.data.flagged.map((q) => <li key={q.question}>{q.question}</li>)}</ul>}
      </Card>
      <Card title="Possible answer sharing">
        <p className="mb-2 text-sm text-gray-600">Identical answers sent within a minute. This is a hint for you to check, not proof.</p>
        {!sharing.data?.flags.length ? <p className="text-sm">Nothing to look at.</p> : <ul className="ml-5 list-disc text-sm">{sharing.data.flags.map((f) => <li key={`${f.a}${f.b}${f.assignment}`}>{f.assignment}: {f.a} and {f.b}, {f.seconds}s apart</li>)}</ul>}
      </Card>
    </>
  );
}

function Classroom({ sectionId }) {
  const scope = `section:${sectionId}`;
  const { data } = useGet(`/staff/sections/${sectionId}/coverage`);
  const recent = (data?.taught || []).slice(-3);
  return (
    <>
      <Card title="Start-of-class warm-up">
        {recent.length === 0 ? <p className="text-sm">Tick taught topics under Coverage and they become warm-up topics.</p> : (
          <p className="text-sm">Open a live class, choose Quiz, and press Start warm-up. It will cover: <b>{recent.join(', ')}</b></p>
        )}
      </Card>
      <Board kind="office" scope={scope} title="Office-hour slots" empty="Offer short video slots students can book."
        fields={[['title', 'Slot name'], ['at', 'When', 'datetime-local', 'required'], ['link', 'Meeting link (optional)', 'url']]} button="Add slot"
        sort={(a, b) => new Date(a.at) - new Date(b.at)}
        render={(item) => <span className="text-sm">{item.people[0] ? `Booked by ${item.people[0].name}` : `Free · ${when(item.at)}`}</span>} />
      <Board kind="exit" scope={scope} title="Exit tickets" empty="Send one from a live class (Tools tab)."
        render={(item) => (
          <ul className="w-full text-sm">
            {item.people.map((p) => <li key={p.user} className="mb-1"><b>{p.name}:</b> understood {p.value[0] || '-'}; unclear {p.value[1] || '-'}</li>)}
          </ul>
        )} />
      <Board kind="session" scope={scope} title="Class study sessions" empty="Schedule a revision session."
        fields={[['title', 'Session'], ['at', 'When', 'datetime-local', 'required']]} button="Schedule"
        render={(item, board) => <Toggle item={item} board={board} value="going">Going</Toggle>} />
    </>
  );
}

function College() {
  const { user } = useAuth();
  const insights = useGet(user.role === 'admin' ? '/staff/insights' : null);
  const [college, setCollege] = useState('');
  const [link, setLink] = useState('');
  const [error, setError] = useState('');
  const invite = async () => {
    try {
      const { data } = await api.post('/account/invite', { college });
      setLink(`${window.location.origin}/join?code=${data.code}`);
    } catch (e) {
      setError(errorText(e));
    }
  };
  return (
    <>
      <Card title="Invite your college">
        <p className="mb-2 text-sm text-gray-600">Students who open this link join your college without an admin typing their accounts. It works for 30 days.</p>
        <Notice>{error}</Notice>
        <div className="flex flex-wrap gap-2">
          {user.role === 'admin' && <input aria-label="College name" placeholder="College name" className={`${input} !w-60`} value={college} onChange={(e) => setCollege(e.target.value)} />}
          <button type="button" className={primary} onClick={invite}>Make invite link</button>
          {link && <button type="button" className={secondary} onClick={() => navigator.clipboard?.writeText(link)}>Copy link</button>}
        </div>
        {link && <p className="mt-2 break-all text-xs">{link}</p>}
      </Card>
      {insights.data && (
        <Card title="Engagement by branch">
          <p className="mb-2 text-sm text-gray-600">Counts for the last 7 days. No student is named, and groups under 3 are hidden.</p>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead><tr><th>College</th><th>Branch</th><th>Students</th><th>Active</th><th>Avg points</th></tr></thead>
              <tbody>{insights.data.branches.map((b) => <tr key={b.college + b.branch}><td>{b.college}</td><td>{b.branch}</td><td>{b.students}</td><td>{b.active ?? '-'}</td><td>{b.average ?? '-'}</td></tr>)}</tbody>
            </table>
          </div>
        </Card>
      )}
      {user.role === 'admin' && (
        <Board kind="report" scope="all" title="Reports to review" empty="No reports."
          render={(item, board) => <button type="button" className={secondary} onClick={() => board.change(item._id, { status: 'reviewed' })}>Mark reviewed</button>} />
      )}
    </>
  );
}

export default function Teach() {
  const { user } = useAuth();
  const { data, error } = useGet('/staff/sections');
  const [sectionId, setSectionId] = useState('');
  const [tab, setTab] = useState(user.role === 'admin' ? 'college' : 'class');
  const sections = [...new Map((data?.sections || []).map((s) => [s.sectionId, s])).values()];
  const current = sectionId || sections[0]?.sectionId;
  const needsSection = ['class', 'coverage', 'insight', 'nudge'].includes(tab);

  return (
    <>
      <PageHeader title="Teach" subtitle="Plan, check understanding and reach the right students" icon="cap" />
      <Notice>{error}</Notice>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Tabs value={tab} onChange={setTab} options={[['class', 'Class'], ['coverage', 'Coverage'], ['insight', 'Class insight'], ['nudge', 'Nudge'], ['bank', 'Question bank'], ['college', 'College']]} />
        {needsSection && sections.length > 1 && (
          <select aria-label="Section" className={`${input} !w-52`} value={current} onChange={(e) => setSectionId(e.target.value)}>
            {sections.map((s) => <option key={s.sectionId} value={s.sectionId}>Section {s.section} · {s.subject}</option>)}
          </select>
        )}
      </div>
      <div className="flex flex-col gap-4">
        {needsSection && !current && (data ? <Empty>You have no sections assigned yet.</Empty> : <Spinner />)}
        {current && tab === 'class' && <Classroom key={current} sectionId={current} />}
        {current && tab === 'coverage' && <Coverage key={current} sectionId={current} />}
        {current && tab === 'insight' && <Insight key={current} sectionId={current} />}
        {current && tab === 'nudge' && <Nudge key={current} sectionId={current} />}
        {tab === 'bank' && <Bank />}
        {tab === 'college' && <College />}
      </div>
    </>
  );
}
