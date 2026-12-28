import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api, { errorText } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { Card, Notice, PageHeader, input, primary } from '../components/kit';

/** Lands here from a college invite link. */
export default function Join() {
  const [params] = useSearchParams();
  const { user, updateUser } = useAuth();
  const [code, setCode] = useState(params.get('code') || '');
  const [joined, setJoined] = useState('');
  const [error, setError] = useState('');

  const join = async () => {
    setError('');
    try {
      const { data } = await api.post('/account/join-college', { code });
      updateUser(data.user);
      setJoined(data.college);
    } catch (e) {
      setError(errorText(e));
    }
  };

  return (
    <main className="mx-auto max-w-lg px-4 py-16">
      <PageHeader icon="building" title="Join your college" />
      <Card>
        <Notice>{error}</Notice>
        {joined ? (
          <p className="text-sm">You are now part of {joined}. <Link className="text-primary-600 underline" to="/campus">See your campus</Link></p>
        ) : !user ? (
          <p className="text-sm">
            <Link className="text-primary-600 underline" to="/register">Create a personal student account</Link> or <Link className="text-primary-600 underline" to="/login/student">sign in</Link>, then open this link again.
          </p>
        ) : (
          <div className="flex flex-col gap-2">
            <input aria-label="Invite code" placeholder="Invite code" className={input} value={code} onChange={(e) => setCode(e.target.value)} />
            <button type="button" className={`${primary} self-start`} disabled={!code.trim()} onClick={join}>Join</button>
          </div>
        )}
      </Card>
    </main>
  );
}
