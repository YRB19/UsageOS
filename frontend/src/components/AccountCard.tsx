import { Link } from 'react-router-dom';
import { ArrowRight, Calendar, Hourglass, History, Send } from 'lucide-react';
import { alertPlan, type AccountView, type LimitView } from '../lib/usage';
import type { Preferences } from '../lib/types';
import { cn, formatAgo, formatDayTime, formatHM, formatReset, formatSpan } from '../lib/utils';
import { Avatar } from './Avatar';
import { Badge } from './ui';
import { ProgressBar, SegmentedBar } from './Meter';
import { ColorPopover, NotePopover, TelegramPopover } from './CardPopovers';
import { EditableNickname } from './EditableNickname';

interface Props {
  view: AccountView;
  prefs?: Preferences;
  now: number;
}

function pctClass(v: LimitView, stale: boolean) {
  if (stale) return 'text-ink2';
  return v.pct >= 80 ? 'text-danger' : 'text-ink';
}

function FlagBadge({ v }: { v: LimitView }) {
  if (v.flag === 'limit') return <Badge tone="neutral" className="bg-ink text-canvas ring-0">Limit reached</Badge>;
  if (v.flag === 'near') return <Badge tone="danger">Near limit</Badge>;
  return null;
}

function ResetLine({ v, kind, view, prefs, now }: { v: LimitView; kind: 'session' | 'weekly'; view: AccountView; prefs?: Preferences; now: number }) {
  const plan = alertPlan(v, view.account, prefs, now);
  const imminent = plan.reason === 'scheduled' && plan.at != null && plan.at - now <= 3600_000;
  const label = v.estimated ? 'Est. reset in' : 'Resets in';
  return (
    <div className="mt-2 flex items-center justify-between gap-3 text-xs text-ink3">
      <span className="tnum">
        {label} <span className="font-mono text-ink2">{formatReset(v.resetsAt - now)}</span>
      </span>
      {imminent ? (
        <span className="inline-flex items-center gap-1 text-info">
          <Send size={11} /> Alert in <span className="font-mono">{formatReset(plan.at! - now)}</span>
        </span>
      ) : plan.reason === 'sent' && kind === 'session' && v.resetsAt - now < 3600_000 ? (
        <span className="inline-flex items-center gap-1 text-info">
          <Send size={11} /> Alert sent
        </span>
      ) : (
        <span className="font-mono">{kind === 'session' ? `at ${formatHM(v.resetsAt)}` : formatDayTime(v.resetsAt)}</span>
      )}
    </div>
  );
}

export function AccountCard({ view, prefs, now }: Props) {
  const { account: a, session, weekly, stale, waiting, syncAge } = view;
  const color = a.color;

  return (
    <article
      className={cn(
        'relative flex flex-col overflow-hidden rounded-2xl border bg-surface shadow-card',
        stale ? 'border-dashed border-warn/50' : 'border-line',
      )}
    >
      <span className="absolute inset-x-3 top-0 h-[3px] rounded-b-full" style={{ backgroundColor: color, opacity: stale ? 0.5 : 1 }} />

      <div className="flex-1 p-4 pt-5 sm:p-5 sm:pt-6">
        <header className="flex items-start gap-3">
          <Link to={`/account/${a.id}`} aria-label={`Open ${view.name}`} className="flex-shrink-0 p-0.5">
            <Avatar name={view.name} color={color} avatarUrl={a.avatar_url} size={40} muted={stale} />
          </Link>
          <div className="min-w-0 flex-1 pt-0.5">
            <EditableNickname account={a} variant="card" />
            <p className="mt-0.5 truncate font-mono text-[12px] text-ink2">{a.email ?? 'Unknown'}</p>
          </div>
          <div className="-mr-1 flex flex-shrink-0 items-center gap-0.5">
            <ColorPopover account={a} />
            <TelegramPopover account={a} />
          </div>
        </header>

        {stale && (
          <div className="mt-4 flex gap-2.5 rounded-xl bg-warn-soft p-3 text-[13px] leading-snug text-warn">
            <History size={15} className="mt-0.5 flex-shrink-0" />
            <p>
              <span className="font-medium">Stale — no sync for {formatSpan(syncAge ?? 0)}.</span> Values below are the last known and may be outdated. Open
              claude.ai on this account to refresh.
            </p>
          </div>
        )}

        {waiting ? (
          <div className="mt-4 rounded-xl bg-tile p-4 text-[13px] text-ink2">Waiting for the first usage report. Send a message on claude.ai with this account.</div>
        ) : (
          <div className={cn('mt-5 space-y-5', stale && 'opacity-75')}>
            {session && (
              <section aria-label="5-hour session">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-ink2">
                    <Hourglass size={12} /> 5-hour session
                  </span>
                  <span className="flex items-center gap-2">
                    <FlagBadge v={session} />
                    <span className={cn('font-semibold tnum text-[15px]', pctClass(session, stale))}>{Math.round(session.pct)}%</span>
                  </span>
                </div>
                <ProgressBar pct={session.pct} color={color} className="mt-2.5" dim={stale} />
                <ResetLine v={session} kind="session" view={view} prefs={prefs} now={now} />
              </section>
            )}
            {weekly && (
              <section aria-label="Weekly limit">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-ink2">
                    <Calendar size={12} /> Weekly · 7-day
                  </span>
                  <span className={cn('font-semibold tnum text-[15px]', pctClass(weekly, stale))}>{Math.round(weekly.pct)}%</span>
                </div>
                <div className="mt-2.5">
                  <SegmentedBar pct={weekly.pct} color={color} dim={stale} />
                </div>
                <ResetLine v={weekly} kind="weekly" view={view} prefs={prefs} now={now} />
              </section>
            )}
          </div>
        )}
      </div>

      <footer className="flex items-center justify-between gap-2 border-t border-line px-4 py-2.5 sm:px-5">
        <span className={cn('inline-flex items-center gap-1.5 text-xs', stale ? 'text-warn' : 'text-ink2')}>
          <span className={cn('h-1.5 w-1.5 rounded-full', stale ? 'bg-warn' : syncAge != null ? 'bg-ok' : 'bg-ink3')} />
          {syncAge == null ? 'Not synced yet' : stale ? `Last synced ${formatSpan(syncAge)} ago` : `Synced ${formatAgo(syncAge)}`}
        </span>
        <div className="-mr-2 flex items-center gap-1">
          <NotePopover account={a} />
          <Link
            to={`/account/${a.id}`}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[13px] font-medium text-ink transition hover:bg-tile"
          >
            Details <ArrowRight size={13} />
          </Link>
        </div>
      </footer>
    </article>
  );
}

export function AccountCardSkeleton() {
  return (
    <div className="rounded-2xl border border-line bg-surface p-5 shadow-card">
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 animate-pulse-dot rounded-full bg-track" />
        <div className="flex-1 space-y-2">
          <div className="h-3.5 w-1/3 animate-pulse-dot rounded bg-track" />
          <div className="h-3 w-1/2 animate-pulse-dot rounded bg-track" />
        </div>
      </div>
      <div className="mt-6 space-y-5">
        {[0, 1].map((i) => (
          <div key={i} className="space-y-2.5">
            <div className="flex justify-between">
              <div className="h-3 w-24 animate-pulse-dot rounded bg-track" />
              <div className="h-3 w-8 animate-pulse-dot rounded bg-track" />
            </div>
            <div className="h-1.5 w-full animate-pulse-dot rounded-full bg-track" />
            <div className="h-3 w-1/3 animate-pulse-dot rounded bg-track" />
          </div>
        ))}
      </div>
    </div>
  );
}
