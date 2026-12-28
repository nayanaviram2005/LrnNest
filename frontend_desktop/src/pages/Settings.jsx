import { useState } from 'react';
import api, { errorText } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { Card, Notice, PageHeader, input, primary } from '../components/kit';
import SettingsExtras from '../components/SettingsExtras';

export default function Settings() {
  const { user, updateUser } = useAuth();
  const [form, setForm] = useState({
    name: user?.name || '',
    college: user?.college || '',
    leaderboardAnonymous: Boolean(user?.leaderboardAnonymous)
  });
  const [saved, setSaved] = useState('');
  const [error, setError] = useState('');

  const save = async (e) => {
    e.preventDefault();
    setSaved('');
    setError('');
    try {
      const { data } = await api.put('/profile', form);
      updateUser(data.user);
      setSaved('Saved.');
    } catch (err) {
      setError(errorText(err));
    }
  };

  return (
    <>
      <PageHeader icon="owl" title="Settings" subtitle={user?.email} />
      <Card className="max-w-lg">
        <Notice>{error}</Notice>
        <Notice tone="ok">{saved}</Notice>
        <form className="space-y-4" onSubmit={save}>
          <label className="block text-sm font-medium">Name
            <input className={`${input} mt-1`} required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </label>
          {user?.role === 'student' && user?.accountType === 'personal' && (
          <label className="block text-sm font-medium">College
            <input className={`${input} mt-1`} placeholder="As your classmates write it" value={form.college} onChange={(e) => setForm({ ...form, college: e.target.value })} />
          </label>
          )}
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1" checked={form.leaderboardAnonymous} onChange={(e) => setForm({ ...form, leaderboardAnonymous: e.target.checked })} />
            <span>Hide my name on leaderboards<span className="block text-xs text-gray-500">You still earn points and see your own rank.</span></span>
          </label>
          <button className={primary}>Save changes</button>
        </form>
      </Card>
      <SettingsExtras />
    </>
  );
}
