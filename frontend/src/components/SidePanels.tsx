import { Link } from 'react-router-dom';
import { cn, formatReset, formatSpan } from '../lib/utils';
import { extraLabel, overallSync, type AccountView, type UpcomingReset } from '../lib/usage';
import type { Preferences } from '../lib/types';
import { alertPlan } from '../lib/usage';
import { Card } from './ui';

export function UpcomingResets({ items, prefs, now }: { items: UpcomingReset[]; prefs?: Preferences; now: number }) {
  return (
    <Card className="p-4">
      <div className="flex items-baseline justify-between">
        <h3 className="text-sm font-medium">Upcoming resets</h3>
        <span className="text-xs text-ink3">next 24h</span>
      </div>
      {items.length === 0 ? (
        <p className="mt-3 text-[13px] text-ink3">No limits reset in the next 24 hours.</p>
      ) : (
        <ol className="relative mt-3.5 space-y-3.5">
          <span className="absolute bottom-2 left-[4px] top-2 w-px bg-line" aria-hidden />
          {items.map(({ view, kind, limit }) => {
            const plan = alertPlan(limit, view.account, prefs, now);
            const sub =
              limit.flag === 'limit'
                ? `${kind === 'session' ? 'Session' : 'Weekly'} · limit reached`
                : `${kind === 'session' ? 'Session' : 'Weekly'} · ${Math.round(limit.pct)}%` +
                  (plan.reason === 'scheduled' && plan.at != null && plan.at - now <= 15 * 60_000 ? ' → 0%' : '');
            return (
              <li key={`${view.account.id}-${kind}`} className="relative flex gap-3 pl-5">
                <span
                  className="absolute left-0 top-1.5 h-[9px] w-[9px] rounded-full bg-surface ring-2"
                  style={{ ['--tw-ring-color' as string]: view.account.color }}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{view.name}</p>
                  <p className="truncate text-xs text-ink3">
                    {sub}
                    {plan.reason === 'sent' && <span className="text-info"> · alert queued</span>}
                  </p>
                </div>
                <span className="tnum flex-shrink-0 font-mono text-[13px] text-ink2">{formatReset(limit.resetsAt - now)}</span>
              </li>
            );
          })}
        </ol>
      )}
    </Card>
  );
}

export function SyncHealthCard({ views, now }: { views: AccountView[]; now: number }) {
  const sync = overallSync(views, now);
  const label = { live: 'Live', idle: 'Idle', stale: 'Stale', none: 'No data' }[sync.state];
  const tone = { live: 'text-ok', idle: 'text-ok', stale: 'text-warn', none: 'text-ink3' }[sync.state];
  const tiles = [
    { k: 'Status', v: <span className={cn('inline-flex items-center gap-1.5', tone)}><span className="h-1.5 w-1.5 rounded-full bg-current" />{label}</span> },
    { k: 'Accounts', v: `${sync.fresh}/${views.length}` },
    { k: 'Last sync', v: sync.lastSync ? formatSpan(now - sync.lastSync) : '—' },
  ];
  return (
    <Card className="p-4">
      <div className="flex items-baseline justify-between">
        <h3 className="text-sm font-medium">Sync health</h3>
        <Link to="/settings#sync" className="text-xs text-ink2 hover:text-ink">
          Details
        </Link>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {tiles.map((t) => (
          <div key={t.k} className="rounded-xl bg-tile px-2 py-2.5 text-center">
            <p className="text-[10px] font-medium uppercase tracking-wide text-ink3">{t.k}</p>
            <p className="tnum mt-1 text-[13px] font-medium">{t.v}</p>
          </div>
        ))}
      </div>
    </Card>
  );
}

export { extraLabel };
