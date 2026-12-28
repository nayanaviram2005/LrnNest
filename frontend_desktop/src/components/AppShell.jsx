import { Suspense } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Spinner } from './kit';
import ErrorBoundary from './ErrorBoundary';
import { Logo, Sprite } from './PixelArt';
import Toggles from './Toggles';
import CommandSearch from './CommandSearch';
import { t } from '../lib/i18n';
import NavbarDropdown from './NavbarDropdown';
import { NotificationBell } from './NotificationBell';

// Five sections at most per role, so phones show them all. A section with several
// screens lists them as [path, name] and gets a row of links at the top of each.
const MENUS = {
  student: [
    ['Home', 'home', [['/dashboard/student', 'Home']]],
    ['Study', 'book', [['/my-courses', 'Courses'], ['/practice', 'Practice'], ['/assignments', 'Tasks']]],
    ['Community', 'groups', [['/groups', 'Groups'], ['/live', 'Live'], ['/campus', 'Campus']]],
    ['Progress', 'nest', [['/progress', 'Progress']]],
    ['Compete', 'trophy', [['/compete', 'Compete'], ['/leaderboard', 'Ranks']]]
  ],
  teacher: [
    ['Home', 'home', [['/dashboard/teacher', 'Home']]],
    ['Teach', 'cap', [['/teach', 'Teach']]],
    ['Live', 'live', [['/live', 'Live']]],
    ['Community', 'groups', [['/groups', 'Groups'], ['/campus', 'Campus']]],
    ['Ranks', 'ranks', [['/leaderboard', 'Ranks'], ['/compete', 'Compete']]]
  ],
  admin: [
    ['Home', 'home', [['/dashboard/admin', 'Home']]],
    ['Users', 'groups', [['/admin/users', 'Users']]],
    ['Colleges', 'building', [['/admin/colleges', 'Colleges']]],
    ['Teach', 'cap', [['/teach', 'Teach'], ['/campus', 'Campus']]]
  ]
};

// Detail pages that belong to a section but live under another address.
const ALSO = { '/my-courses': ['/course', '/study'], '/admin/colleges': ['/admin/branches', '/admin/years', '/admin/subjects', '/admin/sections'] };
const under = (pathname, path) => [path, ...(ALSO[path] || [])].some((p) => pathname === p || pathname.startsWith(`${p}/`));

export default function AppShell() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const menu = MENUS[user?.role] || [];
  const home = `/dashboard/${user?.role}`;
  const section = menu.find(([, , pages]) => pages.some(([path]) => under(pathname, path)));
  const screens = [...menu.flatMap(([, , pages]) => pages), ['/settings', 'Settings']];

  return (
    <div className="min-h-screen bg-gray-50">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-52 flex-col bg-ink md:flex">
        <Link to={home} className="px-4 py-5 text-mango"><Logo className="text-lg" /></Link>
        <nav aria-label="Main" className="flex flex-col gap-1 px-3">
          {menu.map(([label, icon, pages]) => (
            <Link
              key={label}
              to={pages[0][0]}
              aria-current={section?.[0] === label ? 'page' : undefined}
              className={`flex items-center gap-3 px-3 py-2.5 text-base ${section?.[0] === label ? 'bg-mango text-ink' : 'text-[#e4dfff] hover:bg-[#3e3659]'}`}
            >
              <Sprite name={icon} className="h-5 w-5" />
              {t(label)}
            </Link>
          ))}
        </nav>
      </aside>

      <div className="md:pl-52">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-gray-200 bg-white px-4 sm:px-6" style={{ borderBottomColor: '#221a3a' }}>
          <Link to={home} className="text-primary-600 md:invisible"><Logo className="text-base max-sm:[&>span]:sr-only" /></Link>
          <div className="flex items-center gap-2">
            <CommandSearch screens={screens} />
            <Toggles />
            <NotificationBell />
            <NavbarDropdown />
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-6 pb-24 sm:px-6 md:pb-8">
          {section?.[2].length > 1 && (
            <nav aria-label={t(section[0])} className="mb-5 flex gap-5 overflow-x-auto border-b border-gray-200">
              {section[2].map(([to, label]) => (
                <Link
                  key={to}
                  to={to}
                  aria-current={under(pathname, to) ? 'page' : undefined}
                  className={`whitespace-nowrap border-b-4 pb-2 text-base ${under(pathname, to) ? 'border-mango text-primary-600' : 'border-transparent text-gray-600'}`}
                >
                  {t(label)}
                </Link>
              ))}
            </nav>
          )}
          <ErrorBoundary key={pathname}>
            <Suspense fallback={<Spinner />}><Outlet /></Suspense>
          </ErrorBoundary>
        </main>
      </div>

      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 flex bg-ink md:hidden">
        {menu.map(([label, icon, pages]) => (
          <Link
            key={label}
            to={pages[0][0]}
            aria-current={section?.[0] === label ? 'page' : undefined}
            className={`flex min-w-0 flex-1 flex-col items-center gap-1 py-2 text-xs ${section?.[0] === label ? 'bg-mango text-ink' : 'text-[#e4dfff]'}`}
          >
            <Sprite name={icon} className="h-5 w-5" />
            {t(label)}
          </Link>
        ))}
      </nav>
    </div>
  );
}
