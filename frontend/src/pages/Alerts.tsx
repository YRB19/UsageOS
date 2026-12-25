import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BellOff } from 'lucide-react';
import { useAlertStats, useAlerts } from '../lib/queries';
import { useNow } from '../lib/hooks';
import { dayHeading, formatHM, parseTs } from '../lib/utils';
import { AlertIcon, alertTitle } from '../components/AlertRow';
import { Button, Card, Skeleton } from '../components/ui';
import type { AlertItem } from '../lib/types';

const PAGE = 50;

export default function Alerts() {
  const [limit, setLimit] = useState(PAGE);
  const { data, isPending, isError, isFetching, refetch } = useAlerts(limit);
  const { data: stats } = useAlertStats();
  const now = useNow();

  const groups = useMemo(() => {
    const out: { heading: string; items: AlertItem[] }[] = [];
    for (const item of data ?? []) {
      const t = parseTs(item.notified_at) ?? 0;
      const heading = dayHeading(t, now);
      const last = out[out.length - 1];
      if (last && last.heading === heading) last.items.push(item);
      else out.push({ heading, items: [item] });
    }
    return out;
  }, [data, now]);

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-[28px] font-semibold leading-tight tracking-tight">Alerts</h1>
      <p className="mt-1 text-sm text-ink2">
        {stats ? `${stats.last_30d} sent in the last 30 days` : 'Telegram reset alerts that were sent'} ·{' '}
        <Link to="/settings#notifications" className="underline underline-offset-2">
          Notification settings
        </Link>
      </p>

      <div className="mt-6 space-y-6">
        {isPending ? (
          <Card className="divide-y divide-line">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="flex items-center gap-3 p-4">
                <Skeleton className="h-7 w-7 rounded-full" />
                <Skeleton className="h-4 w-1/2" />
              </div>
            ))}
          </Card>
        ) : isError ? (
          <Card className="px-6 py-12 text-center">
            <p className="text-sm text-ink2">Couldn't load alerts.</p>
            <Button className="mt-4" onClick={() => refetch()}>
              Try again
            </Button>
          </Card>
        ) : groups.length === 0 ? (
          <Card className="flex flex-col items-center px-6 py-14 text-center">
            <BellOff size={26} className="text-ink3" />
            <h2 className="mt-4 text-lg font-semibold">No alerts yet</h2>
            <p className="mt-1 max-w-sm text-sm text-ink2">Add a Telegram chat ID to an account and you'll get a message shortly before each limit resets.</p>
          </Card>
        ) : (
          groups.map((g) => (
            <section key={g.heading}>
              <h2 className="mb-2 px-1 text-xs font-medium uppercase tracking-wide text-ink3">{g.heading}</h2>
              <Card className="divide-y divide-line">
                {g.items.map((al) => (
                  <Link key={al.id} to={`/account/${al.account_id}`} className="flex items-center gap-3 p-4 transition first:rounded-t-2xl last:rounded-b-2xl hover:bg-tile">
                    <AlertIcon />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{alertTitle(al)}</p>
                      <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-ink3">
                        <span className="h-2 w-2 flex-shrink-0 rounded-full" style={{ backgroundColor: al.account_color }} />
                        {al.account_name}
                      </p>
                    </div>
                    <span className="flex-shrink-0 font-mono text-xs text-ink3">{formatHM(parseTs(al.notified_at) ?? 0)}</span>
                  </Link>
                ))}
              </Card>
            </section>
          ))
        )}

        {data && data.length >= limit && (
          <div className="text-center">
            <Button onClick={() => setLimit((l) => l + PAGE)} loading={isFetching}>
              Load more
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
