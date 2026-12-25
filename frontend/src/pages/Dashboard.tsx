import { useMemo } from 'react';
import * as Dropdown from '@radix-ui/react-dropdown-menu';
import { ArrowUpDown, Check, ChevronDown, RefreshCw, ServerCrash } from 'lucide-react';
import { useAccounts, usePreferences } from '../lib/queries';
import { useNow } from '../lib/hooks';
import { useSortKey } from '../lib/sort';
import { accountView, sortViews, SORT_LABELS, upcomingResets, type SortKey } from '../lib/usage';
import { formatReset, formatSpan } from '../lib/utils';
import { AccountCard, AccountCardSkeleton } from '../components/AccountCard';
import { MaintenanceNote } from '../components/MaintenanceNote';
import { SyncHealthCard, UpcomingResets } from '../components/SidePanels';
import { Button, Card } from '../components/ui';

function SortMenu({ value, onChange }: { value: SortKey; onChange: (k: SortKey) => void }) {
  return (
    <Dropdown.Root>
      <Dropdown.Trigger asChild>
        <button className="inline-flex h-10 flex-shrink-0 items-center gap-2 whitespace-nowrap rounded-lg bg-surface px-3 text-sm text-ink ring-1 ring-inset ring-line transition hover:bg-tile">
          <ArrowUpDown size={14} className="text-ink2" />
          {SORT_LABELS[value]}
          <ChevronDown size={14} className="text-ink3" />
        </button>
      </Dropdown.Trigger>
      <Dropdown.Portal>
        <Dropdown.Content
          align="end"
          sideOffset={6}
          className="z-50 min-w-[170px] animate-pop-in rounded-xl border border-line bg-surface p-1 shadow-pop"
        >
          {(Object.keys(SORT_LABELS) as SortKey[]).map((k) => (
            <Dropdown.Item
              key={k}
              onSelect={() => onChange(k)}
              className="flex cursor-pointer items-center justify-between gap-6 rounded-lg px-3 py-2 text-sm outline-none data-[highlighted]:bg-tile"
            >
              {SORT_LABELS[k]}
              {k === value && <Check size={14} className="text-ok" />}
            </Dropdown.Item>
          ))}
        </Dropdown.Content>
      </Dropdown.Portal>
    </Dropdown.Root>
  );
}

export default function Dashboard() {
  const { data, isPending, isError, refetch, isFetching, dataUpdatedAt } = useAccounts();
  const { data: prefs } = usePreferences();
  const now = useNow();
  const [sort, setSort] = useSortKey();

  const views = useMemo(() => (data ?? []).map((a) => accountView(a, now)), [data, now]);
  const sorted = useMemo(() => sortViews(views, sort), [views, sort]);
  const staleCount = views.filter((v) => v.stale).length;
  const upcoming = useMemo(() => upcomingResets(views, now), [views, now]);
  const nextReset = upcoming[0]?.limit.resetsAt;

  const noServer = isError && !data;

  return (
    <div>
      <div className="flex items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[28px] font-semibold leading-tight tracking-tight">Accounts</h1>
          {data && (
            <p className="mt-1 text-sm text-ink2">
              {views.length} tracked
              {staleCount > 0 && ` · ${staleCount} stale`}
              {nextReset != null && (
                <>
                  {' '}· next reset in <span className="tnum font-mono text-ink">{formatReset(nextReset - now)}</span>
                </>
              )}
            </p>
          )}
        </div>
        {views.length > 1 && <SortMenu value={sort} onChange={setSort} />}
      </div>

      {isError && data && (
        <div role="status" className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-danger-soft px-4 py-3 text-[13px] text-danger">
          <span>Can't reach the server. Showing the last data from {formatSpan(now - dataUpdatedAt)} ago.</span>
          <button onClick={() => refetch()} className="inline-flex items-center gap-1.5 font-medium underline-offset-2 hover:underline">
            <RefreshCw size={13} className={isFetching ? 'animate-spin' : ''} /> Retry
          </button>
        </div>
      )}

      <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <aside className="order-1 space-y-5 lg:order-2">
          <MaintenanceNote />
          <div className="hidden space-y-5 lg:block">
            <UpcomingResets items={upcoming} prefs={prefs} now={now} />
            <SyncHealthCard views={views} now={now} />
          </div>
        </aside>

        <div className="order-2 min-w-0 lg:order-1">
          {isPending ? (
            <div className="grid gap-5 md:grid-cols-2" aria-busy>
              {[0, 1, 2, 3].map((i) => (
                <AccountCardSkeleton key={i} />
              ))}
            </div>
          ) : noServer ? (
            <Card className="flex flex-col items-center px-6 py-14 text-center">
              <ServerCrash size={28} className="text-ink3" />
              <h2 className="mt-4 text-lg font-semibold">Can't reach the server</h2>
              <p className="mt-1 max-w-sm text-sm text-ink2">Check that the UsageOS containers are running, then try again.</p>
              <Button className="mt-5" onClick={() => refetch()} loading={isFetching}>
                Try again
              </Button>
            </Card>
          ) : views.length === 0 ? (
            <Card className="px-6 py-14 text-center">
              <h2 className="text-lg font-semibold">No accounts yet</h2>
              <p className="mx-auto mt-2 max-w-sm text-sm text-ink2">
                Install the UsageOS extension, open claude.ai and send a message. Each account appears here as soon as it reports its usage.
              </p>
            </Card>
          ) : (
            <div className="grid items-start gap-5 md:grid-cols-2">
              {sorted.map((v) => (
                <AccountCard key={v.account.id} view={v} prefs={prefs} now={now} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
