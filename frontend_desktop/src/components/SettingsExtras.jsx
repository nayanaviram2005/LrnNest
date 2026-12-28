// Notifications, everyday choices and a person's control over their own data.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errorText } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { LANGUAGES, language, setLanguage } from '../lib/i18n';
import { saveFile } from '../lib/files';
import { Card, Notice, input, primary, secondary, danger } from './kit';

const TYPES = [['announcement', 'Announcements'], ['message', 'Messages'], ['assignment_created', 'New assignments'], ['assignment_graded', 'Grades'], ['live_class_scheduled', 'Classes scheduled'], ['live_class_starting', 'Classes starting'], ['general', 'Study reminders and nudges']];

export default function SettingsExtras() {
  const { user } = useAuth();
  const [prefs, setPrefs] = useState(null);
  const [saver, setSaver] = useState(localStorage.getItem('datasaver') === 'on');
  const [install, setInstall] = useState(window.installPrompt || null);
  const [confirm, setConfirm] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/account/prefs').then((r) => setPrefs(r.data.prefs)).catch((e) => setError(errorText(e)));
    const ready = () => setInstall(window.installPrompt);
    window.addEventListener('installable', ready);
    return () => window.removeEventListener('installable', ready);
  }, []);

  const save = async (changes) => {
    setPrefs((p) => ({ ...p, ...changes }));
    try {
      await api.put('/account/prefs', changes);
      // The bell reads quiet hours without asking the server.
      if (changes.quietFrom !== undefined || changes.quietTo !== undefined) {
        const next = { ...prefs, ...changes };
        localStorage.setItem('quiet', `${next.quietFrom || ''}-${next.quietTo || ''}`);
      }
      setNote('Saved.');
    } catch (e) {
      setError(errorText(e));
    }
  };

  const exportData = async () => {
    const { data } = await api.get('/account/export');
    saveFile('lrnnest-my-data.json', JSON.stringify(data.data, null, 2), 'application/json');
  };
  const remove = async () => {
    if (!window.confirm('Delete your account and everything you made? This cannot be undone.')) return;
    try {
      await api.post('/account/delete', { confirm });
      localStorage.clear();
      window.location.assign('/');
    } catch (e) {
      setError(errorText(e));
    }
  };

  if (!prefs) return <Notice>{error}</Notice>;
  const muted = prefs.muted || [];

  return (
    <div className="mt-4 flex max-w-lg flex-col gap-4">
      <Notice>{error}</Notice>
      {note && <p role="status" className="text-sm text-gray-600">{note}</p>}

      <Card title="Notifications">
        {TYPES.map(([type, label]) => (
          <label key={type} className="mt-1 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={!muted.includes(type)} onChange={(e) => save({ muted: e.target.checked ? muted.filter((m) => m !== type) : [...muted, type] })} />{label}
          </label>
        ))}
        <p className="mt-3 text-sm font-semibold">Quiet hours</p>
        <p className="text-xs text-gray-500">The bell stays silent and shows no count.</p>
        <div className="mt-1 flex items-center gap-2 text-sm">
          <input type="time" aria-label="Quiet from" className={`${input} !w-32`} value={prefs.quietFrom || ''} onChange={(e) => save({ quietFrom: e.target.value })} />
          to
          <input type="time" aria-label="Quiet until" className={`${input} !w-32`} value={prefs.quietTo || ''} onChange={(e) => save({ quietTo: e.target.value })} />
        </div>
      </Card>

      <Card title="Study and display">
        <label className="flex items-center justify-between gap-2 text-sm">Daily point goal
          <input type="number" min={0} max={500} className={`${input} !w-28`} defaultValue={prefs.dailyGoal || ''} onBlur={(e) => save({ dailyGoal: Number(e.target.value) })} />
        </label>
        <label className="mt-2 flex items-center justify-between gap-2 text-sm">Language of menus and headings
          <select className={`${input} !w-40`} value={language()} onChange={(e) => setLanguage(e.target.value)}>
            {LANGUAGES.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
          </select>
        </label>
        <label className="mt-2 flex items-start gap-2 text-sm">
          <input type="checkbox" className="mt-1" checked={saver} onChange={(e) => { setSaver(e.target.checked); localStorage.setItem('datasaver', e.target.checked ? 'on' : 'off'); }} />
          <span>Data saver<span className="block text-xs text-gray-500">Calls join with sound only and video pictures are not loaded.</span></span>
        </label>
        {install && <button type="button" className={`${primary} mt-3`} onClick={() => { install.prompt(); setInstall(null); window.installPrompt = null; }}>Install as an app</button>}
        {!install && <p className="mt-3 text-xs text-gray-500">To install on a phone, use your browser&apos;s &quot;Add to home screen&quot;.</p>}
      </Card>

      {prefs.blocked?.length > 0 && (
        <Card title="Blocked in chat">
          <p className="text-sm">{prefs.blocked.length} person(s) blocked.</p>
          <button type="button" className={`${secondary} mt-2`} onClick={() => save({ blocked: [] })}>Unblock everyone</button>
        </Card>
      )}

      <Card title="Your data">
        <button type="button" className={secondary} onClick={exportData}>Download my data</button>
        {user.role === 'student' && (
          <div className="mt-3">
            <p className="text-sm">To delete your account, type your email address.</p>
            <div className="mt-1 flex flex-wrap gap-2">
              <input aria-label="Confirm email" className={`${input} !w-60`} value={confirm} onChange={(e) => setConfirm(e.target.value)} />
              <button type="button" className={danger} disabled={confirm !== user.email} onClick={remove}>Delete my account</button>
            </div>
          </div>
        )}
        <p className="mt-2 text-xs text-gray-500"><Link className="underline" to="/progress">Summaries you share</Link> are only ever sent by you.</p>
      </Card>
    </div>
  );
}
