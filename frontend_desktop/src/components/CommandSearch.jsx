// Ctrl+K: jump to any screen, or search topics, groups and notes.
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import api from '../lib/api';
import { t } from '../lib/i18n';
import { input } from './kit';

export default function CommandSearch({ screens }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [found, setFound] = useState([]);
  const [index, setIndex] = useState(0);
  const navigate = useNavigate();
  const box = useRef(null);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((o) => !o);
      }
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (open) box.current?.focus();
    else { setQuery(''); setFound([]); }
  }, [open]);

  // Wait for a pause in typing before asking the server.
  useEffect(() => {
    setIndex(0);
    if (query.trim().length < 2) { setFound([]); return undefined; }
    let stale = false;
    const id = setTimeout(() => api.get('/study/search', { params: { q: query } })
      .then((r) => { if (!stale) setFound(r.data.results); })
      .catch(() => {}), 250);
    return () => { stale = true; clearTimeout(id); };
  }, [query]);

  const pages = screens
    .filter(([, label]) => t(label).toLowerCase().includes(query.toLowerCase()) || label.toLowerCase().includes(query.toLowerCase()))
    .map(([link, label]) => ({ type: 'Screen', title: t(label), link }));
  const results = [...pages, ...found];

  const go = (result) => {
    setOpen(false);
    navigate(result.link);
  };
  const keys = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setIndex((i) => Math.min(results.length - 1, i + 1)); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setIndex((i) => Math.max(0, i - 1)); }
    if (e.key === 'Enter' && results[index]) go(results[index]);
  };

  return (
    <>
      <button type="button" className="cursor-target flex h-9 items-center gap-2 border border-gray-300 px-2 text-gray-700 hover:bg-gray-100" onClick={() => setOpen(true)} aria-label="Search (Ctrl+K)" title="Search (Ctrl+K)">
        <Search className="h-4 w-4" />
        <span className="hidden text-xs lg:inline">Ctrl+K</span>
      </button>
      {open && (
        <div className="fixed inset-0 z-50 bg-black/60 p-4 pt-24" onClick={() => setOpen(false)}>
          <div role="dialog" aria-label="Search" className="mx-auto max-w-lg border border-gray-300 bg-white p-3 shadow" onClick={(e) => e.stopPropagation()}>
            <input ref={box} className={input} placeholder="Search topics, notes, groups or a screen" aria-label="Search" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={keys} />
            <ul className="mt-2 max-h-80 overflow-y-auto">
              {results.map((r, i) => (
                <li key={`${r.type}${r.title}${i}`}>
                  <button type="button" className={`flex w-full items-center gap-3 px-2 py-2 text-left text-sm ${i === index ? 'bg-primary-50' : ''}`} onClick={() => go(r)}>
                    <span className="w-24 shrink-0 text-xs text-gray-500">{r.type}</span>
                    <span className="min-w-0 flex-1 truncate">{r.title}</span>
                  </button>
                </li>
              ))}
              {!results.length && <li className="p-2 text-sm text-gray-500">No matches.</li>}
            </ul>
          </div>
        </div>
      )}
    </>
  );
}
