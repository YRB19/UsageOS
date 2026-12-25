import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import * as Switch from '@radix-ui/react-switch';
import { useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Bell, Check, KeyRound, LogOut, Minus, Plug, Plus, RefreshCw, Send, Users, X } from 'lucide-react';
import { toast } from 'sonner';
import { getMe, logout, pingHealth } from '../lib/api';
import { useAccounts, useActivity, useAlertStats, usePreferences, useUpdatePreferences } from '../lib/queries';
import { useNow } from '../lib/hooks';
import { accountView, overallSync } from '../lib/usage';
import { cn, formatHM, formatSpan, parseTs } from '../lib/utils';
import { Avatar } from '../components/Avatar';
import { Segmented } from '../components/Segmented';
import { CHAT_ID_PATTERN } from '../components/TelegramChatIdPicker';
import { Badge, Button, Card, Skeleton, inputClass } from '../components/ui';

const SECTIONS = [
  { id: 'connection', label: 'Connection', icon: KeyRound },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'sync', label: 'Sync health', icon: RefreshCw },
  { id: 'accounts', label: 'Accounts', icon: Users },
];

function Section({ id, title, desc, children, aside }: { id: string; title: string; desc: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
      <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
        <div>
          <h2 className="text-base font-semibold">{title}</h2>
          <p className="mt-0.5 text-[13px] text-ink2">{desc}</p>
        </div>
        {aside}
      </div>
      {children}
    </section>
  );
}

function Row({ label, hint, children, className }: { label: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-col gap-3 border-b border-line px-5 py-4 last:border-b-0 sm:flex-row sm:items-center sm:justify-between sm:px-6', className)}>
      <div className="sm:max-w-[40%]">
        <p className="text-sm font-medium">{label}</p>
        {hint && <p className="mt-0.5 text-xs text-ink3">{hint}</p>}
      </div>
      <div className="min-w-0 sm:flex-1 sm:max-w-[420px]">{children}</div>
    </div>
  );
}

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <Switch.Root
      checked={checked}
      onCheckedChange={onChange}
      aria-label={label}
      className="relative h-6 w-11 flex-shrink-0 rounded-full bg-track transition data-[state=checked]:bg-btn"
    >
      <Switch.Thumb className="block h-5 w-5 translate-x-0.5 rounded-full bg-surface shadow transition-transform data-[state=checked]:translate-x-[22px] data-[state=checked]:bg-btn-ink" />
    </Switch.Root>
  );
}

type Test = { status: 'idle' } | { status: 'testing' } | { status: 'ok'; ms: number; at: number } | { status: 'fail'; message: string; at: number };

function Connection() {
  const qc = useQueryClient();
  const now = useNow();
  const [test, setTest] = useState<Test>({ status: 'idle' });

  const run = async () => {
    setTest({ status: 'testing' });
    try {
      const ms = await pingHealth();
      await getMe();
      setTest({ status: 'ok', ms, at: Date.now() });
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      setTest({
        status: 'fail',
        at: Date.now(),
        message: status === 401 ? 'This device is no longer signed in. Sign in again.' : "The server didn't respond. Check that the containers are running.",
      });
    }
  };

  const signOut = async () => {
    try {
      await logout();
    } finally {
      // Drop all cached data except the auth check, then re-run it: it now returns 401 and the gate shows the login screen.
      qc.removeQueries({ predicate: (q) => q.queryKey[0] !== 'auth' });
      await qc.invalidateQueries({ queryKey: ['auth'] });
    }
  };

  return (
    <Section id="connection" title="Connection" desc="How this device talks to your UsageOS server. The browser extension uses its own API key.">
      <Row label="Server">
        <div className="truncate rounded-lg bg-tile px-3 py-2.5 font-mono text-[13px] text-ink2 ring-1 ring-inset ring-line">{window.location.origin}</div>
      </Row>
      <Row label="This device" hint="Signed in for a year. The password is DASHBOARD_PASSWORD in the server's .env.">
        <div className="flex flex-wrap gap-2 sm:justify-end">
          <Button onClick={run} loading={test.status === 'testing'} variant="primary">
            <Plug size={14} /> Test connection
          </Button>
          <Button onClick={signOut}>
            <LogOut size={14} /> Sign out
          </Button>
        </div>
      </Row>
      {test.status === 'ok' && (
        <div className="mx-5 mb-5 rounded-xl bg-ok-soft p-4 text-[13px] sm:mx-6" role="status">
          <div className="flex items-center justify-between font-medium text-ok">
            <span className="inline-flex items-center gap-2"><Check size={14} /> Connected</span>
            <span className="text-xs font-normal text-ink3">Tested {formatSpan(now - test.at)} ago</span>
          </div>
          <ul className="mt-2 space-y-1 text-ink2">
            <li className="flex items-center gap-2"><Check size={12} className="text-ok" /> Server reachable <span className="font-mono text-xs text-ink3">GET /health · {test.ms} ms</span></li>
            <li className="flex items-center gap-2"><Check size={12} className="text-ok" /> Signed in <span className="font-mono text-xs text-ink3">read + write</span></li>
          </ul>
        </div>
      )}
      {test.status === 'fail' && (
        <div className="mx-5 mb-5 flex gap-2 rounded-xl bg-danger-soft p-4 text-[13px] text-danger sm:mx-6" role="alert">
          <X size={14} className="mt-0.5 flex-shrink-0" /> {test.message}
        </div>
      )}
    </Section>
  );
}

const PRESETS = [5, 10, 15, 30];

function Notifications() {
  const { data: prefs, isPending } = usePreferences();
  const { data: accounts } = useAccounts();
  const { data: stats } = useAlertStats();
  const update = useUpdatePreferences();
  const now = useNow();
  const [chat, setChat] = useState('');

  useEffect(() => {
    if (prefs) setChat(prefs.default_telegram_chat_id);
  }, [prefs?.default_telegram_chat_id]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = (patch: Parameters<typeof update.mutate>[0], okMsg?: string) =>
    update.mutate(patch, { onSuccess: () => okMsg && toast.success(okMsg), onError: () => toast.error("Couldn't save that setting") });

  const example = useMemo(() => {
    const m = prefs?.notify_minutes_before ?? 10;
    const next = (accounts ?? [])
      .map((a) => accountView(a, now))
      .filter((v) => v.session && !v.session.estimated)
      .sort((a, b) => a.session!.resetsAt - b.session!.resetsAt)[0];
    const resetAt = next?.session?.resetsAt ?? new Date().setHours(21, 40, 0, 0);
    return { name: next?.name ?? 'A limit', reset: formatHM(resetAt), alert: formatHM(resetAt - m * 60_000) };
  }, [accounts, prefs?.notify_minutes_before, now]);

  if (isPending || !prefs) {
    return (
      <Section id="notifications" title="Notifications" desc="“Limit resets soon” alerts go to each account's Telegram chat.">
        <div className="space-y-4 p-6"><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /></div>
      </Section>
    );
  }

  const minutes = prefs.notify_minutes_before;
  const chatTrim = chat.trim();
  const chatValid = chatTrim === '' || CHAT_ID_PATTERN.test(chatTrim);

  return (
    <Section id="notifications" title="Notifications" desc="“Limit resets soon” alerts go to each account's Telegram chat.">
      <Row label="Alert me before reset">
        <div className="flex flex-wrap items-center gap-3">
          <Segmented
            value={PRESETS.includes(minutes) ? String(minutes) : null}
            onChange={(v) => save({ notify_minutes_before: Number(v) })}
            options={PRESETS.map((m) => ({ value: String(m), label: `${m} min` }))}
            ariaLabel="Minutes before reset"
          />
          <span className="text-xs text-ink3">or</span>
          <div className="inline-flex items-center rounded-lg bg-surface ring-1 ring-inset ring-line">
            <button aria-label="Fewer minutes" disabled={minutes <= 1} onClick={() => save({ notify_minutes_before: minutes - 1 })} className="flex h-9 w-9 items-center justify-center text-ink2 hover:text-ink disabled:opacity-40">
              <Minus size={14} />
            </button>
            <span className="tnum w-9 text-center text-sm font-medium">{minutes}</span>
            <button aria-label="More minutes" disabled={minutes >= 120} onClick={() => save({ notify_minutes_before: minutes + 1 })} className="flex h-9 w-9 items-center justify-center text-ink2 hover:text-ink disabled:opacity-40">
              <Plus size={14} />
            </button>
          </div>
        </div>
        <p className="mt-3 flex items-center gap-2 rounded-lg bg-tile px-3 py-2 text-xs text-ink2">
          <Send size={12} className="flex-shrink-0 text-info" />
          <span>
            Example: {example.name} resets at <span className="font-mono text-ink">{example.reset}</span> → you'll be messaged at <span className="font-mono text-ink">{example.alert}</span>.
          </span>
        </p>
      </Row>
      <Row label="Alert on 5-hour session resets" hint="Several times a day">
        <div className="flex sm:justify-end"><Toggle label="Session reset alerts" checked={prefs.notify_session} onChange={(v) => save({ notify_session: v })} /></div>
      </Row>
      <Row label="Alert on weekly resets" hint="Once a week per account">
        <div className="flex sm:justify-end"><Toggle label="Weekly reset alerts" checked={prefs.notify_weekly} onChange={(v) => save({ notify_weekly: v })} /></div>
      </Row>
      <Row label="Default chat for new accounts" hint="Used when an account first appears">
        <div className="flex gap-2">
          <div className="relative min-w-0 flex-1">
            <Send size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-info" />
            <input
              value={chat}
              inputMode="numeric"
              placeholder="Chat ID"
              aria-label="Default Telegram chat ID"
              onChange={(e) => setChat(e.target.value)}
              className={cn(inputClass, 'pl-9 font-mono', !chatValid && 'ring-danger focus:ring-danger')}
            />
          </div>
          <Button variant="primary" disabled={!chatValid || chatTrim === prefs.default_telegram_chat_id} onClick={() => save({ default_telegram_chat_id: chatTrim }, 'Default chat saved')}>
            Save
          </Button>
        </div>
        {!chatValid && <p className="mt-1.5 text-xs text-danger">A chat ID is a number, like 482193075.</p>}
      </Row>
      <div className="flex items-center justify-between gap-3 bg-tile/60 px-5 py-3 text-xs text-ink2 sm:px-6">
        <span>{stats ? `${stats.last_30d} alerts sent in the last 30 days` : 'Loading alert count…'}</span>
        <Link to="/alerts" className="font-medium text-ink hover:underline">Alert history →</Link>
      </div>
    </Section>
  );
}

function SyncHealth() {
  const { data: accounts } = useAccounts();
  const { data: activity } = useActivity();
  const now = useNow();
  const views = useMemo(() => (accounts ?? []).map((a) => accountView(a, now)), [accounts, now]);
  const sync = overallSync(views, now);
  const max = Math.max(1, ...(activity?.buckets.map((b) => b.count) ?? [1]));
  const chip = { live: ['ok', 'Live'], idle: ['neutral', 'Idle'], stale: ['warn', 'Stale'], none: ['neutral', 'No data'] }[sync.state] as ['ok' | 'neutral' | 'warn', string];

  return (
    <Section
      id="sync"
      title="Sync health"
      desc="The browser extension reports usage after every message on claude.ai."
      aside={<Badge tone={chip[0]}>{chip[1]}</Badge>}
    >
      <div className="px-5 py-4 sm:px-6">
        {views.length === 0 ? (
          <p className="text-[13px] text-ink3">No accounts have synced yet.</p>
        ) : (
          <ul className="divide-y divide-line rounded-xl border border-line">
            {views.map((v) => (
              <li key={v.account.id} className="flex items-center gap-3 px-4 py-3">
                <Avatar name={v.name} color={v.account.color} avatarUrl={v.account.avatar_url} size={28} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{v.name}</p>
                  {v.account.nickname?.trim() && <p className="truncate font-mono text-xs text-ink3">{v.account.email ?? 'Unknown'}</p>}
                </div>
                <span className={cn('inline-flex items-center gap-1.5 text-xs', v.stale ? 'text-warn' : 'text-ink2')}>
                  <span className={cn('h-1.5 w-1.5 rounded-full', v.stale ? 'bg-warn' : v.syncAge != null ? 'bg-ok' : 'bg-ink3')} />
                  {v.syncAge == null ? 'Never' : `${formatSpan(v.syncAge)} ago`}
                </span>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-5">
          <div className="mb-2 flex items-center justify-between text-xs text-ink3">
            <span>Sync activity · last 24h</span>
            <span className="inline-flex items-center gap-3">
              <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-accent" /> delivered</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-track" /> idle</span>
            </span>
          </div>
          <div className="flex h-14 items-end gap-[3px]" aria-label="Syncs per hour">
            {(activity?.buckets ?? Array.from({ length: 24 }, () => ({ hour: '', count: 0 }))).map((b, i) => (
              <div
                key={i}
                title={b.hour ? `${formatHM(parseTs(b.hour) ?? 0)} · ${b.count} sync${b.count === 1 ? '' : 's'}` : undefined}
                className={cn('flex-1 rounded-sm', b.count ? 'bg-accent' : 'bg-track')}
                style={{ height: b.count ? `${Math.max(14, (b.count / max) * 100)}%` : '4px' }}
              />
            ))}
          </div>
          <div className="mt-1 flex justify-between font-mono text-[10px] text-ink3">
            <span>24h ago</span><span>12h</span><span>now</span>
          </div>
        </div>
        {sync.state === 'stale' && (
          <p className="mt-4 flex items-start gap-2 text-[13px] text-warn">
            <AlertTriangle size={14} className="mt-0.5 flex-shrink-0" /> Nothing has synced for a while. Open claude.ai in a browser with the extension to refresh.
          </p>
        )}
      </div>
    </Section>
  );
}

function Accounts() {
  const { data: accounts } = useAccounts();
  const now = useNow();
  const views = useMemo(() => (accounts ?? []).map((a) => accountView(a, now)), [accounts, now]);
  return (
    <Section id="accounts" title="Accounts" desc="Accounts appear automatically when the extension syncs. Open one to rename it, change its color or set up alerts.">
      {views.length === 0 ? (
        <p className="px-6 py-5 text-[13px] text-ink3">No accounts yet.</p>
      ) : (
        <ul className="divide-y divide-line">
          {views.map((v) => (
            <li key={v.account.id}>
              <Link to={`/account/${v.account.id}`} className="flex items-center gap-3 px-5 py-3.5 transition hover:bg-tile sm:px-6">
                <Avatar name={v.name} color={v.account.color} avatarUrl={v.account.avatar_url} size={32} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{v.account.nickname?.trim() || 'No nickname'}</p>
                  <p className="truncate font-mono text-xs text-ink3">{v.account.email ?? 'Unknown'}</p>
                </div>
                <span className="text-xs text-ink3">{v.account.telegram_chat_id ? 'Alerts on' : 'Alerts off'}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

export default function Settings() {
  const location = useLocation();
  const [active, setActive] = useState('connection');
  useEffect(() => {
    const id = location.hash.replace('#', '');
    if (!id) return;
    const t = window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
    return () => window.clearTimeout(t);
  }, [location.hash]);

  useEffect(() => {
    const els = SECTIONS.map((s) => document.getElementById(s.id)).filter((e): e is HTMLElement => !!e);
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (visible) setActive(visible.target.id);
      },
      { rootMargin: '-96px 0px -60% 0px' },
    );
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, []);

  return (
    <div>
      <h1 className="text-[28px] font-semibold leading-tight tracking-tight">Settings</h1>
      <p className="mt-1 text-sm text-ink2">Connection, alerts, sync and the accounts you track.</p>

      <div className="mt-6 grid gap-6 lg:grid-cols-[180px_minmax(0,1fr)]">
        <nav aria-label="Settings sections" className="hidden lg:block">
          <ul className="sticky top-24 space-y-1">
            {SECTIONS.map(({ id, label, icon: Icon }) => (
              <li key={id}>
                <a
                  href={`#${id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    history.replaceState(null, '', `#${id}`);
                  }}
                  className={cn(
                    'flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition',
                    active === id ? 'bg-surface font-medium text-ink shadow-card ring-1 ring-line' : 'text-ink2 hover:text-ink',
                  )}
                >
                  <Icon size={14} /> {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="max-w-3xl space-y-5">
          <Connection />
          <Notifications />
          <SyncHealth />
          <Accounts />
        </div>
      </div>
    </div>
  );
}
