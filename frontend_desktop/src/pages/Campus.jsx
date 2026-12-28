// College-wide boards: notices, shared material, people to study with.
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { errorText } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import Board, { Toggle, myValue } from '../components/Board';
import { Card, Empty, Notice, PageHeader, Spinner, Tabs, primary, secondary } from '../components/kit';
import { Doubts } from '../components/GroupHub';
import { useGet } from './Compete';

const safeLink = (url) => /^https?:\/\//.test(url || '');
const Link = ({ url, children = 'Open link' }) => (safeLink(url) ? <a className="text-sm text-primary-600 underline" href={url} target="_blank" rel="noreferrer">{children}</a> : null);

// Ratings, flags and a teacher's endorsement on shared material.
function Rated({ item, board }) {
  const { user } = useAuth();
  return (
    <>
      <Toggle item={item} board={board} value="useful">Useful</Toggle>
      {item.data.endorsed && <span className="bg-mango px-2 py-1 text-xs text-ink">Teacher endorsed</span>}
      {user.role !== 'student' && <button type="button" className={secondary} onClick={() => board.change(item._id, { data: { endorsed: !item.data.endorsed } })}>{item.data.endorsed ? 'Remove endorsement' : 'Endorse'}</button>}
      <Link url={item.data.link} />
    </>
  );
}

const byUseful = (a, b) => b.count - a.count;

function Buddies() {
  const { data, error, reload } = useGet('/compete/buddies');
  const { user } = useAuth();
  const [about, setAbout] = useState('');
  const [message, setMessage] = useState('');
  const join = async () => {
    try {
      await api.post('/items', { kind: 'buddy', scope: 'college:mine', key: user.id, title: user.name, body: about });
      await reload();
    } catch (e) {
      setMessage(errorText(e));
    }
  };
  if (!data) return error ? <Notice>{error}</Notice> : <Spinner />;
  return (
    <Card title="Study buddy matching">
      <p className="mb-3 text-sm text-gray-600">Rate topics on the Progress screen; we pair people whose strong topics cover your weak ones.</p>
      <Notice>{message || data.message}</Notice>
      {!data.listed ? (
        <div className="flex flex-wrap gap-2">
          <input aria-label="About you" placeholder="When do you study? What subjects?" className="w-full max-w-sm border border-gray-300 bg-white px-3 py-2 text-sm" value={about} onChange={(e) => setAbout(e.target.value)} />
          <button type="button" className={primary} onClick={join}>List me</button>
        </div>
      ) : data.matches.length === 0 ? <Empty>You are listed. Matches appear as classmates join.</Empty> : (
        <ul className="flex flex-col gap-2">
          {data.matches.map((m) => (
            <li key={m.name + m.about} className="border border-gray-200 p-3 text-sm">
              <b>{m.name}</b> <span className="text-gray-600">{m.about}</span>
              {m.canHelpYou.length > 0 && <p>Can help you with: {m.canHelpYou.join(', ')}</p>}
              {m.youCanHelp.length > 0 && <p>You can help with: {m.youCanHelp.join(', ')}</p>}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

// One student uploads a syllabus; everyone on that course takes a copy with its modules.
function Library() {
  const mine = useGet('/study/progress');
  const navigate = useNavigate();
  const [chosen, setChosen] = useState('');
  const [version, setVersion] = useState(0);
  const [message, setMessage] = useState('');
  const run = async (request) => {
    setMessage('');
    try {
      await request();
    } catch (e) {
      setMessage(errorText(e));
    }
  };
  return (
    <>
      <Card title="Share a syllabus">
        <Notice>{message}</Notice>
        <div className="flex flex-wrap gap-2">
          <select aria-label="Syllabus to share" className="border border-gray-300 bg-white px-3 py-2 text-sm" value={chosen} onChange={(e) => setChosen(e.target.value)}>
            <option value="">Choose one of yours</option>
            {(mine.data?.subjects || []).map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
          </select>
          <button type="button" className={primary} disabled={!chosen} onClick={() => run(async () => { await api.post('/study/library', { syllabusId: chosen }); setVersion((v) => v + 1); })}>Share with my college</button>
        </div>
      </Card>
      <Board key={version} kind="syllabus" scope="college:mine" title="Syllabus library" empty="Nothing shared yet."
        render={(item) => (
          <button type="button" className={secondary} onClick={() => run(async () => { const { data } = await api.post(`/study/library/${item._id}`); navigate(`/study/${data.syllabusId}`); })}>Use this syllabus</button>
        )} />
    </>
  );
}

const TRACKS = ['Aptitude', 'Coding', 'Interview', 'Core subjects'];

export default function Campus() {
  const { user } = useAuth();
  const [tab, setTab] = useState('notices');
  const scope = 'college:mine';

  if (!user.college && user.role !== 'admin') {
    return (
      <>
        <PageHeader title="Campus" icon="building" />
        <Empty>Add your college in Settings, or open the invite link from your teacher, to see campus boards.</Empty>
      </>
    );
  }

  return (
    <>
      <PageHeader title="Campus" subtitle={user.college} icon="building" />
      <div className="mb-4"><Tabs value={tab} onChange={setTab} options={[['notices', 'Noticeboard'], ['share', 'Shared notes'], ['papers', 'Past papers'], ['syllabus', 'Syllabus library'], ['people', 'Buddies & mentors'], ['placement', 'Placement'], ['doubts', 'Doubts']]} /></div>
      <div className="flex flex-col gap-4">
        {tab === 'notices' && (
          <Board kind="notice" scope={scope} title="Internships, hackathons and events" empty="Nothing posted yet."
            fields={[['title', 'Title'], ['type', 'Type', 'select', ['Internship', 'Hackathon', 'Event', 'Looking for teammates']], ['body', 'Details', 'textarea'], ['link', 'Link', 'url']]}
            render={(item, board) => (
              <>
                {item.data.type && <span className="border border-gray-300 px-2 py-1 text-xs">{item.data.type}</span>}
                <Toggle item={item} board={board} value="interested">Interested</Toggle>
                <Link url={item.data.link} />
                {item.mine && item.people.length > 0 && <span className="text-xs">{item.people.map((p) => p.name).join(', ')}</span>}
              </>
            )} />
        )}
        {tab === 'share' && (
          <Board kind="shared" scope={scope} title="Notes shared by seniors" empty="Be the first to share your notes." sort={byUseful}
            fields={[['title', 'Subject and topic'], ['body', 'Notes', 'textarea'], ['link', 'Link to a file (optional)', 'url']]} button="Share"
            render={(item, board) => <Rated item={item} board={board} />} />
        )}
        {tab === 'papers' && (
          <Board kind="paper" scope={scope} title="Previous-year questions" empty="Add questions from past papers, tagged by topic."
            hint="Topics asked most often are listed first."
            fields={[['title', 'Topic'], ['body', 'Question', 'textarea', 'required'], ['year', 'Year', 'number'], ['marks', 'Marks', 'number']]} button="Add question"
            sort={(a, b) => a.title.localeCompare(b.title)}
            render={(item, board) => (
              <>
                <span className="text-xs">{item.data.year || ''}{item.data.marks ? ` · ${item.data.marks} marks` : ''} · asked {board.items.filter((i) => i.title.toLowerCase() === item.title.toLowerCase()).length}× on this topic</span>
                <Toggle item={item} board={board} value="useful">Useful</Toggle>
              </>
            )} />
        )}
        {tab === 'syllabus' && (
          <Library />
        )}
        {tab === 'people' && (
          <>
            <Buddies />
            <Board kind="mentor" scope={scope} title="Senior mentors" empty="Seniors can offer to guide juniors here."
              fields={[['title', 'What I can mentor'], ['body', 'When and how', 'textarea']]} button="Offer to mentor"
              render={(item, board) => (
                <>
                  {!item.mine && <Toggle item={item} board={board} value="mentee">Ask to be mentored</Toggle>}
                  {item.count > 0 && <span className="bg-mango px-2 py-1 text-xs text-ink">Mentor badge · {item.count} mentees</span>}
                  {item.mine && <span className="text-xs">{item.people.map((p) => p.name).join(', ')}</span>}
                </>
              )} />
          </>
        )}
        {tab === 'placement' && (
          <Board kind="notice" scope={scope} title="Placement track" empty="Post a practice problem or a study slot for your track."
            hint="Aptitude and coding practice together. Solving others' problems counts you in."
            filter={(i) => i.data.track} fields={[['title', 'Problem or session'], ['track', 'Track', 'select', TRACKS], ['body', 'Details', 'textarea']]}
            render={(item, board) => (
              <>
                <span className="border border-gray-300 px-2 py-1 text-xs">{item.data.track}</span>
                <Toggle item={item} board={board} value="solved">{myValue(item) === 'solved' ? 'Solved' : 'Mark solved'}</Toggle>
              </>
            )} />
        )}
        {tab === 'doubts' && <Doubts scope={scope} />}
      </div>
    </>
  );
}
