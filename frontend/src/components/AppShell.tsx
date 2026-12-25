import { NavLink, Link, Outlet } from 'react-router-dom';
import { Bell, Layers, Settings as SettingsIcon, WifiOff } from 'lucide-react';
import { useAccounts, useAlertStats } from '../lib/queries';
import { useNow } from '../lib/hooks';
import { accountView, overallSync } from '../lib/usage';
import { cn, formatSpan } from '../lib/utils';
import { Logo } from './ui';
import { ThemeToggle } from './ThemeToggle';
import { useMemo } from 'react';

const TABS = [
  { to: '/', label: 'Accounts', icon: Layers, end: true },
  { to: '/alerts', label: 'Alerts', icon: Bell, end: false },
  { to: '/settings', label: 'Settings', icon: SettingsIcon, end: false },
];

function SyncPill() {
  const { data, isError } = useAccounts();
  const now = useNow();
  const views = useMemo(() => (data ?? []).map((a) => accountView(a, now)), [data, now]);
  const sync = overallSync(views, now);

  let dot = 'bg-ink3';
  let text = 'Waiting for first sync';
  if (isError && !data) {
    dot = 'bg-danger';
    text = 'Offline';
  } else if (isError) {
    dot = 'bg-danger';
    text = 'Server unreachable';
  } else if (sync.lastSync != null) {
    const age = formatSpan(now - sync.lastSync);
    if (sync.state === 'live') {
      dot = 'bg-ok animate-pulse-dot';
      text = `Syncing · ${age} ago`;
    } else if (sync.state === 'idle') {
      dot = 'bg-ok';
      text = `Idle · ${age} ago`;
    } else {
      dot = 'bg-warn';
      text = `Stale · ${age} ago`;
    }
  }
  return (
    <Link
      to="/settings#sync"
      className="inline-flex h-8 items-center gap-2 rounded-full border border-line bg-surface px-3 text-xs text-ink2 transition hover:text-ink"
    >
      {isError ? <WifiOff size={12} className="text-danger" /> : <span className={cn('h-1.5 w-1.5 rounded-full', dot)} />}
      <span className="tnum whitespace-nowrap">{text}</span>
    </Link>
  );
}

function Bell24() {
  const { data } = useAlertStats();
  return (
    <Link to="/alerts" aria-label="Alerts" className="relative flex h-9 w-9 items-center justify-center rounded-full text-ink2 transition hover:bg-tile hover:text-ink">
      <Bell size={18} />
      {!!data?.last_24h && <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-danger ring-2 ring-canvas" />}
    </Link>
  );
}

export function AppShell() {
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-line bg-canvas/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 w-full max-w-[1620px] items-center gap-6 px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2.5 font-semibold tracking-tight">
            <Logo />
            <span>UsageOS</span>
          </Link>
          <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
            {TABS.map(({ to, label, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  cn(
                    'rounded-lg px-3 py-1.5 text-sm transition',
                    isActive ? 'bg-surface font-medium text-ink shadow-card ring-1 ring-line' : 'text-ink2 hover:text-ink',
                  )
                }
              >
                {label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <SyncPill />
            <Bell24 />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1620px] px-4 pb-32 pt-6 sm:px-6 lg:px-8 lg:pb-16 lg:pt-10">
        <Outlet />
      </main>

      <nav
        aria-label="Main"
        className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 backdrop-blur-md lg:hidden"
      >
        <div className="mx-auto grid h-16 max-w-md grid-cols-3">
          {TABS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn('flex flex-col items-center justify-center gap-1 text-[11px] transition', isActive ? 'font-medium text-ink' : 'text-ink3')
              }
            >
              <Icon size={20} />
              {label}
            </NavLink>
          ))}
        </div>
      </nav>

      <ThemeToggle />
    </div>
  );
}
