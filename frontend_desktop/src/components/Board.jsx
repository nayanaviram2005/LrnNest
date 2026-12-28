import { useCallback, useEffect, useState } from 'react';
import api, { errorText } from '../lib/api';
import { Card, Empty, Notice, Spinner, input, primary, secondary, danger } from './kit';
import { Avatar } from './PixelArt';

/** Load and change the items of one kind in one scope. */
export function useItems(kind, scope) {
  const [state, setState] = useState({ items: [], host: false, available: true, loading: true });
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/items', { params: { kind, scope } });
      setState({ items: data.items, host: data.host, available: data.available, loading: false });
    } catch (e) {
      setError(errorText(e));
      setState((s) => ({ ...s, loading: false }));
    }
  }, [kind, scope]);

  useEffect(() => { load(); }, [load]);

  // Every change reloads, so what is on screen is what the server has.
  const run = async (request) => {
    setError('');
    try {
      await request();
      await load();
      return true;
    } catch (e) {
      setError(errorText(e));
      return false;
    }
  };

  return {
    ...state,
    error,
    add: (body) => run(() => api.post('/items', { kind, scope, ...body })),
    change: (id, body) => run(() => api.patch(`/items/${id}`, body)),
    respond: (id, value) => run(() => api.post(`/items/${id}/respond`, { value })),
    remove: (id) => run(() => api.delete(`/items/${id}`))
  };
}

export const when = (date) => new Date(date).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

export const myValue = (item) => item.people.find((p) => p.isMe)?.value;

/** A button that sets (or clears) my response to an item. */
export function Toggle({ item, board, value, children }) {
  const on = myValue(item) === value;
  const count = item.people.filter((p) => p.value === value).length;
  return (
    <button type="button" aria-pressed={on} className={on ? primary : secondary} onClick={() => board.respond(item._id, on ? null : value)}>
      {children}{count > 0 ? ` (${count})` : ''}
    </button>
  );
}

// A form built from a list: [name, label, type, extra]. "title" and "body" and "at"
// are stored on the item; everything else goes into item.data.
export function ItemForm({ fields, onSubmit, button = 'Post', initial = {} }) {
  const [values, setValues] = useState(initial);
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    const body = { data: {} };
    fields.forEach(([name, , type]) => {
      let value = values[name] ?? (type === 'checkbox' ? false : '');
      if (type === 'number') value = Number(value) || 0;
      if (type === 'choice') value = Number(value) - 1;
      if (type === 'lines') value = String(value).split('\n').map((s) => s.trim()).filter(Boolean);
      if (['title', 'body', 'at', 'key'].includes(name)) body[name] = value;
      else body.data[name] = value;
    });
    setBusy(true);
    if (await onSubmit(body)) setValues(initial);
    setBusy(false);
  };

  return (
    <form onSubmit={submit} className="mb-4 flex flex-col gap-2">
      {fields.map(([name, label, type = 'text', extra]) => {
        const set = (value) => setValues((v) => ({ ...v, [name]: value }));
        const common = { 'aria-label': label, value: values[name] ?? '', onChange: (e) => set(e.target.value), required: extra === 'required' || name === 'title' };
        if (type === 'textarea' || type === 'lines') return <textarea key={name} rows={3} placeholder={label} className={input} {...common} />;
        if (type === 'select') {
          return (
            <select key={name} className={input} {...common}>
              <option value="">{label}</option>
              {extra.map((o) => <option key={o} value={o}>{o}</option>)}
            </select>
          );
        }
        if (type === 'checkbox') {
          return (
            <label key={name} className="flex items-center gap-2 text-sm text-gray-700">
              <input type="checkbox" checked={Boolean(values[name])} onChange={(e) => set(e.target.checked)} />
              {label}
            </label>
          );
        }
        if (type === 'datetime-local') {
          return (
            <label key={name} className="flex flex-col gap-1 text-sm text-gray-600">
              {label}
              <input type={type} className={input} {...common} />
            </label>
          );
        }
        return <input key={name} type={type === 'choice' ? 'number' : type} placeholder={label} className={input} {...common} />;
      })}
      <button type="submit" disabled={busy} className={`${primary} self-start`}>{button}</button>
    </form>
  );
}

/**
 * A titled list of items with its posting form.
 * render(item, board) adds anything specific to the kind under each entry.
 */
export default function Board({ kind, scope, title, hint, fields, button, render, empty, hostOnly, initial, sort, filter }) {
  const board = useItems(kind, scope);
  if (board.loading) return <Card title={title}><Spinner /></Card>;
  if (!board.available) return <Card title={title}><p className="text-sm text-gray-500">{empty || 'Not available for your account yet.'}</p></Card>;
  let items = filter ? board.items.filter(filter) : board.items;
  if (sort) items = [...items].sort(sort);

  return (
    <Card title={title}>
      {hint && <p className="mb-3 text-sm text-gray-600">{hint}</p>}
      <Notice>{board.error}</Notice>
      {fields && (!hostOnly || board.host) && <ItemForm fields={fields} onSubmit={board.add} button={button} initial={initial} />}
      {items.length === 0 ? <Empty>{empty || 'Nothing here yet.'}</Empty> : (
        <ul className="flex flex-col gap-3">
          {items.map((item) => (
            <li key={item._id} className="border border-gray-200 p-3">
              <div className="flex items-start gap-3">
                <Avatar name={item.authorName} className="h-8 w-8 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-gray-900">{item.title}</p>
                  <p className="text-xs text-gray-500">
                    {item.authorName}{item.at ? ` · ${when(item.at)}` : ''}{item.status !== 'open' ? ` · ${item.status}` : ''}
                  </p>
                  {item.body && <p className="mt-1 whitespace-pre-wrap break-words text-sm text-gray-700">{item.body}</p>}
                  {render && <div className="mt-2 flex flex-wrap items-center gap-2">{render(item, board)}</div>}
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  {item.canManage && <button type="button" className={danger} onClick={() => board.remove(item._id)} aria-label={`Remove ${item.title}`}>×</button>}
                  {!item.mine && !['user'].includes(scope.split(':')[0]) && <ReportButton item={item} />}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export function ReportButton({ item }) {
  const [sent, setSent] = useState(false);
  const report = async () => {
    try {
      await api.post('/items', { kind: 'report', scope: 'all', title: `${item.kind}: ${item.title}`.slice(0, 200), body: item.body, data: { item: item._id, from: item.scope } });
    } finally {
      setSent(true);
    }
  };
  return (
    <button type="button" className="text-xs text-gray-500 underline" disabled={sent} onClick={report}>
      {sent ? 'Reported' : 'Report'}
    </button>
  );
}
