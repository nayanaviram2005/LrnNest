// Courses for someone without a college admin: upload a syllabus PDF and study it.
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errorText } from '../lib/api';
import { Card, Empty, Notice, PageHeader, Spinner, primary } from './kit';

export default function PersonalSyllabi() {
  const [subjects, setSubjects] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(() => api.get('/study/progress')
    .then((r) => setSubjects(r.data.subjects))
    .catch((e) => { setSubjects([]); setError(errorText(e)); }), []);
  useEffect(() => { load(); }, [load]);

  const upload = async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const body = new FormData(form);
    body.append('accountType', 'personal');
    setBusy(true);
    setError('');
    try {
      const { data } = await api.post('/syllabus/upload', body);
      if (data.syllabus?.parseStatus === 'failed') setError(data.message);
      form.reset();
      await load();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader icon="courses" title="Courses" subtitle="Add a syllabus and it is split into modules and topics" />
      <Card title="Add a syllabus">
        <Notice>{error}</Notice>
        <form className="flex flex-wrap items-center gap-2" onSubmit={upload}>
          <input type="file" name="syllabus" accept="application/pdf" required aria-label="Syllabus PDF" className="text-sm" />
          <button className={primary} disabled={busy}>{busy ? 'Reading…' : 'Upload PDF'}</button>
        </form>
      </Card>
      <div className="mt-4 flex flex-col gap-3">
        {!subjects && <Spinner />}
        {subjects?.length === 0 && <Empty>No syllabus yet. Upload one above, or copy one from Campus, Syllabus library.</Empty>}
        {subjects?.map((s) => (
          <Card key={s._id} title={s.name} action={<Link className={primary} to={`/study/${s._id}`}>Study</Link>}>
            <p className="text-sm text-gray-600">{s.readiness}% ready for the exam</p>
          </Card>
        ))}
      </div>
    </>
  );
}
