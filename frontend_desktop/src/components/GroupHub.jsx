import { useState } from 'react';
import api, { errorText } from '../lib/api';
import { offlinePack } from '../lib/files';
import Board, { Toggle, myValue, when } from './Board';
import { Card, Notice, Spinner, Tabs, input, primary, secondary, danger } from './kit';
import { Avatar } from './PixelArt';
import { useGet } from '../pages/Compete';

function Goals({ groupId, scope }) {
  const { data } = useGet(`/compete/goals/${groupId}`);
  return (
    <Board kind="goal" scope={scope} title="This week's group goal" empty="Set a shared target such as 40 topics this week."
      fields={[['title', 'Goal name'], ['target', 'Target number', 'number'], ['metric', 'Count', 'select', ['topics', 'points']]]} button="Set goal"
      render={(item) => {
        const metric = item.data.metric || 'topics';
        const now = data?.[metric] || 0;
        const target = item.data.target || 1;
        return (
          <div className="w-full">
            <div className="h-3 bg-gray-200" role="progressbar" aria-label={item.title} aria-valuemin={0} aria-valuemax={target} aria-valuenow={Math.min(now, target)}>
              <div className="h-full bg-green-500" style={{ width: `${Math.min(100, (now / target) * 100)}%` }} />
            </div>
            <p className="mt-1 text-xs">{now} of {target} {metric} this week{now >= target ? ' · Done!' : ''}</p>
          </div>
        );
      }} />
  );
}

function Sessions({ scope }) {
  return (
    <Board kind="session" scope={scope} title="Planned sessions" empty="Plan a call ahead of time."
      fields={[['title', 'What will you study?'], ['at', 'When', 'datetime-local', 'required'], ['body', 'Notes', 'textarea']]} button="Schedule"
      sort={(a, b) => new Date(a.at) - new Date(b.at)}
      render={(item, board) => (
        <>
          <Toggle item={item} board={board} value="going">Going</Toggle>
          <Toggle item={item} board={board} value="maybe">Maybe</Toggle>
          {new Date(item.at) - Date.now() < 3600000 && new Date(item.at) - Date.now() > -7200000 && <span className="text-sm font-semibold text-green-700">Starting now</span>}
        </>
      )} />
  );
}

function Doubts({ scope }) {
  return (
    <Board kind="doubt" scope={scope} title="Doubt queue" empty="Post what you are stuck on. Whoever helps earns points."
      fields={[['title', 'Your doubt'], ['body', 'Details', 'textarea'], ['anonymous', 'Ask anonymously', 'checkbox']]} button="Ask"
      render={(item, board) => {
        const helper = item.people.find((p) => p.value === 'taking');
        return (
          <>
            {!item.mine && item.status === 'open' && <Toggle item={item} board={board} value="taking">I can help</Toggle>}
            {helper && <span className="text-xs">{helper.isMe ? 'You are' : `${helper.name} is`} helping</span>}
            {item.status !== 'solved' && (item.mine || helper?.isMe) && <button type="button" className={secondary} onClick={() => board.change(item._id, { status: 'solved' })}>Mark solved</button>}
            {item.mine && item.status === 'solved' && myValue(item) !== 'thanks' && <button type="button" className={primary} onClick={() => board.respond(item._id, 'thanks')}>Say thanks</button>}
          </>
        );
      }} />
  );
}

// Each member takes a part, teaches it, then the group quizzes itself in the room.
function Jigsaw({ scope }) {
  return (
    <Board kind="jigsaw" scope={scope} title="Teach one part each" empty="Split a topic into parts and give one to each member."
      hint="Add a topic with one subtopic per line. Members claim a part, teach it on a call, then run a quiz."
      fields={[['title', 'Topic'], ['parts', 'One subtopic per line', 'lines']]} button="Split it"
      render={(item, board) => (item.data.parts || []).map((part, i) => {
        const owner = item.people.find((p) => p.value === i);
        return (
          <button key={part} type="button" className={owner?.isMe ? primary : secondary} disabled={Boolean(owner) && !owner.isMe} onClick={() => board.respond(item._id, owner ? null : i)}>
            {part}{owner ? `: ${owner.isMe ? 'you' : owner.name}` : ''}
          </button>
        );
      })} />
  );
}

function Relay({ scope }) {
  const [drafts, setDrafts] = useState({});
  return (
    <Board kind="note" scope={scope} title="Shared revision sheets" empty="Start a sheet; each member writes one section."
      fields={[['title', 'Sheet name']]} button="Start sheet"
      render={(item, board) => (
        <div className="w-full">
          {item.people.map((p) => (
            <div key={p.user} className="mb-2 border-l-4 border-primary-500 pl-2">
              <p className="text-xs font-semibold">{p.name}</p>
              <p className="whitespace-pre-wrap text-sm">{p.value}</p>
            </div>
          ))}
          <textarea aria-label={`Your section of ${item.title}`} rows={2} placeholder="Your section" className={input} value={drafts[item._id] ?? myValue(item) ?? ''} onChange={(e) => setDrafts((d) => ({ ...d, [item._id]: e.target.value }))} />
          <div className="mt-1 flex gap-2">
            <button type="button" className={primary} onClick={() => board.respond(item._id, drafts[item._id] ?? myValue(item) ?? '')}>Save my section</button>
            <button type="button" className={secondary} onClick={() => offlinePack(item.title, item.people.map((p) => `${p.name}\n${p.value}`).join('\n\n'))}>Download sheet</button>
          </div>
        </div>
      )} />
  );
}

function Viva({ scope }) {
  return (
    <Board kind="viva" scope={scope} title="Mock viva" empty="Set up a question list and pair off."
      fields={[['title', 'Subject or topic'], ['questions', 'One question per line', 'lines']]} button="Create viva"
      render={(item, board) => (
        <div className="w-full">
          <div className="flex flex-wrap gap-2">
            <Toggle item={item} board={board} value="examiner">I examine</Toggle>
            <Toggle item={item} board={board} value="candidate">I answer</Toggle>
          </div>
          <p className="mt-1 text-xs">{item.people.map((p) => `${p.name} (${p.value})`).join(', ')}</p>
          {myValue(item) === 'examiner' && (
            <>
              <ol className="ml-5 mt-2 list-decimal text-sm">{(item.data.questions || []).map((q) => <li key={q}>{q}</li>)}</ol>
              <p className="mt-2 text-xs text-gray-600">Feedback to give: was it correct, was it clear, one thing to improve.</p>
              {item.mine && <input aria-label="Feedback" className={`${input} mt-1`} defaultValue={item.data.feedback || ''} placeholder="Write feedback, then press Enter" onKeyDown={(e) => e.key === 'Enter' && board.change(item._id, { data: { feedback: e.target.value } })} />}
            </>
          )}
          {item.data.feedback && <p className="mt-2 text-sm">Feedback: {item.data.feedback}</p>}
        </div>
      )} />
  );
}

function TeachBack({ scope }) {
  return (
    <Board kind="teachback" scope={scope} title="Teach it back" empty="Explain a topic to your group. Clear explanations earn helper points."
      fields={[['title', 'Topic'], ['body', 'Explain it in your own words', 'textarea']]} button="Share explanation"
      render={(item, board) => !item.mine && (
        <>
          <Toggle item={item} board={board} value="clear">Clear</Toggle>
          <Toggle item={item} board={board} value="unclear">Not yet</Toggle>
        </>
      )} />
  );
}

function ProjectBoard({ scope }) {
  const NEXT = { open: 'doing', doing: 'done', done: 'open' };
  return (
    <Board kind="project" scope={scope} title="Group project tasks" empty="List the tasks and who owns each."
      fields={[['title', 'Task'], ['body', 'Details', 'textarea'], ['at', 'Due', 'datetime-local']]} button="Add task"
      render={(item, board) => (
        <>
          <Toggle item={item} board={board} value="taking">Mine</Toggle>
          <span className="text-xs">{item.people.map((p) => p.name).join(', ') || 'No owner'}</span>
          <button type="button" className={secondary} onClick={() => board.change(item._id, { status: NEXT[item.status] || 'doing' })}>Move to {NEXT[item.status] || 'doing'}</button>
        </>
      )} />
  );
}

function Members({ groupId }) {
  const { data, error, reload } = useGet(`/account/groups/${groupId}/roles`);
  const [message, setMessage] = useState('');
  const act = async (userId, action) => {
    try {
      await api.post(`/account/groups/${groupId}/roles`, { userId, action });
      await reload();
    } catch (e) {
      setMessage(errorText(e));
    }
  };
  if (!data) return error ? <Notice>{error}</Notice> : <Spinner />;
  return (
    <Card title="Members and roles">
      <Notice>{message}</Notice>
      <ul className="flex flex-col gap-2">
        {data.members.map((m) => (
          <li key={m._id} className="flex flex-wrap items-center gap-2 border border-gray-200 p-2">
            <Avatar name={m.name} className="h-8 w-8" />
            <span className="flex-1 text-sm font-semibold">{m.name} <span className="font-normal text-gray-500">{m.role}{m.muted ? ' · muted' : ''}</span></span>
            {data.canManage && !m.isMe && m.role !== 'owner' && (
              <>
                {data.isOwner && <button type="button" className={secondary} onClick={() => act(m._id, m.role === 'moderator' ? 'member' : 'moderator')}>{m.role === 'moderator' ? 'Make member' : 'Make moderator'}</button>}
                <button type="button" className={secondary} onClick={() => act(m._id, m.muted ? 'unmute' : 'mute')}>{m.muted ? 'Unmute' : 'Mute'}</button>
                <button type="button" className={danger} onClick={() => act(m._id, 'remove')}>Remove</button>
              </>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}

const TABS = [['plan', 'Goals & sessions'], ['doubts', 'Doubts'], ['learn', 'Teach each other'], ['notes', 'Notes'], ['project', 'Project'], ['members', 'Roles']];

export default function GroupHub({ groupId }) {
  const [tab, setTab] = useState('plan');
  const scope = `group:${groupId}`;
  return (
    <div className="mt-4">
      <div className="mb-4"><Tabs value={tab} onChange={setTab} options={TABS} /></div>
      <div className="flex flex-col gap-4">
        {tab === 'plan' && <><Goals groupId={groupId} scope={scope} /><Sessions scope={scope} /></>}
        {tab === 'doubts' && <Doubts scope={scope} />}
        {tab === 'learn' && <><Jigsaw scope={scope} /><Viva scope={scope} /><TeachBack scope={scope} /></>}
        {tab === 'notes' && <><Relay scope={scope} /><Board kind="recap" scope={scope} title="Class and call recaps" empty="Save a recap from inside the video room." render={(i) => <button type="button" className={secondary} onClick={() => offlinePack(i.title, i.body)}>Download</button>} /></>}
        {tab === 'project' && <ProjectBoard scope={scope} />}
        {tab === 'members' && <Members groupId={groupId} />}
      </div>
    </div>
  );
}

export { when, Doubts };
