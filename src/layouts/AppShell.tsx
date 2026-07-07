import { NavLink, Outlet } from 'react-router-dom';
import { SyncIndicator } from '../components/SyncIndicator';
import { useAuth } from '../hooks/useAuth';

const nav = [
  { to: '/', label: 'Dashboard', end: true },
  { to: '/projects', label: 'Projects' },
  { to: '/teams', label: 'Teams' },
  { to: '/employees', label: 'Employees' },
  { to: '/attendance', label: 'Attendance' },
  { to: '/job-cards', label: 'Job cards' },
  { to: '/petty-cash', label: 'Petty cash' },
  { to: '/tools', label: 'Tools & PPE' },
  { to: '/payroll', label: 'Overtime & advances' },
  { to: '/invoices', label: 'Invoicing' },
];

export function AppShell() {
  const { user, signOut } = useAuth();

  return (
    <div className="flex min-h-screen bg-mist-50">
      <aside className="hidden md:flex w-60 shrink-0 flex-col bg-ink-950 text-mist-100">
        <div className="px-5 py-6">
          <div className="font-display text-lg tracking-tight text-white">Fieldline</div>
          <div className="text-xs text-mist-500">Telecom ops platform</div>
        </div>
        <nav className="flex-1 px-2 space-y-1">
          {nav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `block rounded-md px-3 py-2 text-sm transition-colors ${
                  isActive
                    ? 'bg-ink-800 text-white'
                    : 'text-mist-200 hover:bg-ink-900 hover:text-white'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="px-5 py-4 text-xs text-mist-500 border-t border-ink-800">
          Compupower Solutions
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="flex items-center justify-between border-b border-mist-200 bg-white px-6 py-3">
          <div className="font-display text-base text-ink-900 md:hidden">Fieldline</div>
          <div className="flex-1" />
          <div className="flex items-center gap-4">
            <SyncIndicator />
            <span className="text-sm text-mist-500 hidden sm:inline">{user?.email}</span>
            <button
              onClick={signOut}
              className="text-sm text-mist-500 hover:text-ink-900"
            >
              Sign out
            </button>
          </div>
        </header>
        <main className="flex-1 p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
