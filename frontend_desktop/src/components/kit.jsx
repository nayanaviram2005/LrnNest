import { t } from '../lib/i18n';
import { Sprite } from './PixelArt';

// The few building blocks every page shares, so screens look and behave alike.
export const btn = 'inline-flex whitespace-nowrap items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition disabled:opacity-50 disabled:cursor-not-allowed';
export const primary = `${btn} bg-primary-600 text-white hover:bg-primary-700`;
export const secondary = `${btn} border border-gray-300 bg-white text-gray-700 hover:bg-gray-50`;
export const danger = `${btn} border border-red-200 bg-white text-red-600 hover:bg-red-50`;
export const input = 'w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-200';

export function PageHeader({ title, subtitle, icon, children }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div className="flex items-center gap-4">
        {icon && (
          <span className="border border-ink bg-mango p-2.5 text-ink shadow">
            <Sprite name={icon} className="h-8 w-8" />
          </span>
        )}
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{t(title)}</h1>
          {subtitle && <p className="mt-1 text-sm text-gray-600">{subtitle}</p>}
        </div>
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </header>
  );
}

export function Card({ title, action, className = '', children }) {
  return (
    <section className={`rounded-xl border border-gray-200 bg-white p-5 ${className}`}>
      {(title || action) && (
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="font-semibold text-gray-900">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Empty({ children }) {
  return (
    <div className="flex flex-col items-center gap-3 border border-dashed border-gray-300 p-6 text-center text-sm text-gray-500">
      <Sprite name="owl" className="h-12 w-12" />
      <p>{children}</p>
    </div>
  );
}

export function Spinner() {
  return (
    <div className="px-load flex justify-center gap-2 py-12" role="status" aria-label="Loading">
      <i /><i /><i />
    </div>
  );
}

export function Notice({ tone = 'error', children }) {
  if (!children) return null;
  const colors = tone === 'error' ? 'border-red-200 bg-red-50 text-red-700' : 'border-green-200 bg-green-50 text-green-700';
  return <p role="alert" className={`mb-4 rounded-lg border px-4 py-3 text-sm ${colors}`}>{children}</p>;
}

export function Tabs({ value, onChange, options }) {
  return (
    <div className="inline-flex flex-wrap gap-1 rounded-lg bg-gray-100 p-1">
      {options.map(([id, label]) => (
        <button
          key={id}
          type="button"
          onClick={() => onChange(id)}
          aria-pressed={value === id}
          className={`rounded-md px-3 py-1.5 text-sm font-medium ${value === id ? 'bg-white text-primary-700 shadow-sm' : 'text-gray-600 hover:text-gray-900'}`}
        >
          {t(label)}
        </button>
      ))}
    </div>
  );
}
