import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Calendar, Camera, ChevronLeft, ChevronRight, ExternalLink, Hourglass, Info, Lock, Send } from 'lucide-react';
import { toast } from 'sonner';
import { putNote } from '../lib/api';
import { useAccounts, useAlerts, useHistory, useNote, usePreferences, useUploadAvatar, type Range } from '../lib/queries';
import { useNow } from '../lib/hooks';
import { readSort } from '../lib/sort';
import {
  alertPlan,
  accountView,
  avgPerDay,
  extraLabel,
  sortViews,
  weeklyPace,
  type AccountView,
  type LimitView,
} from '../lib/usage';
import type { Account, Preferences } from '../lib/types';
import {
  cn,
  cssVars,
  formatAgo,
  formatClockCountdown,
  formatFullDayTime,
  formatHM,
  formatReset,
  formatSpan,
  formatWhen,
  parseTs,
  telegramHandle,
  weekday,
} from '../lib/utils';
import { Avatar } from '../components/Avatar';
import { AlertIcon, alertTitle } from '../components/AlertRow';
import { ColorPicker } from '../components/ColorPicker';
import { EditableNickname } from '../components/EditableNickname';
import { HistoryChart } from '../components/HistoryChart';
import { ProgressBar, SegmentedBar } from '../components/Meter';
import { NotesTextarea } from '../components/NotesTextarea';
import { Segmented } from '../components/Segmented';
import { TelegramChatIdPicker } from '../components/TelegramChatIdPicker';
import { Badge, Card, Skeleton } from '../components/ui';

const RANGES: { value: Range; label: string }[] = [
  { value: '24h', label: '24h' },
  { value: '7d', label: '7 days' },
  { value: '30d', label: '30 days' },
];

function Stat({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('min-w-0 px-3 py-2.5 sm:px-4 sm:py-3', className)}>
      <p className="text-[11px] text-ink3">{label}</p>
      <p className="mt-1 truncate text-[13px] font-medium sm:text-sm">{children}</p>
    </div>
  );
}

function StatGrid({ children }: { children: React.ReactNode }) {
  return <div className="mt-5 grid grid-cols-3 divide-x divide-line rounded-xl border border-line">{children}</div>;
}

function CardLabel({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2 text-[11px] font-medium uppercase tracking-wide text-ink2">
      <span className="flex h-6 w-6 items-center justify-center rounded-md bg-tile">{icon}</span>
      {children}
    </span>
  );
}

function BigPercent({ pct, danger }: { pct: number; danger?: boolean }) {
  return (
    <div className="flex items-baseline">
      <span className={cn('tnum text-[52px] font-semibold leading-none tracking-tight', danger ? 'text-danger' : 'text-ink')}>{Math.round(pct)}</span>
      <span className={cn('text-2xl font-semibold', danger ? 'text-danger' : 'text-ink')}>%</span>
      <span className="ml-2 text-[13px] text-ink3">used</span>
    </div>
  );
}

function SessionCard({ v, account, prefs, now }: { v: LimitView; account: Account; prefs?: Preferences; now: number }) {
  const plan = alertPlan(v, account, prefs, now);
  const left = Math.max(0, 100 - Math.round(v.pct));
  const elapsedMs = Math.max(0, Math.min(v.windowMs, now - v.windowStart));
  return (
    <Card className="p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <CardLabel icon={<Hourglass size={13} />}>5-hour session limit</CardLabel>
        {v.flag === 'limit' ? (
          <Badge className="bg-ink text-canvas">Limit reached</Badge>
        ) : v.flag === 'near' ? (
          <Badge tone="danger">Near limit · ~{left}% left</Badge>
        ) : (
          <Badge tone="neutral">~{left}% left</Badge>
        )}
      </div>
      <div className="mt-5 flex items-end justify-between gap-4">
        <BigPercent pct={v.pct} danger={v.pct >= 80} />
        <div className="text-right sm:hidden">
          <p className="text-[11px] text-ink3">{v.estimated ? 'Est. reset in' : 'Resets in'}</p>
          <p className="tnum font-mono text-lg font-medium">{formatClockCountdown(v.resetsAt - now)}</p>
        </div>
      </div>
      <div className="mt-4">
        <ProgressBar pct={v.pct} color={account.color} height={9} marker={80} />
        <div className="relative mt-1.5 h-4 font-mono text-[10px] text-ink3">
          <span className="absolute left-0">0%</span>
          <span className="absolute -translate-x-1/2" style={{ left: '80%' }}>80%</span>
          <span className="absolute right-0">100%</span>
        </div>
      </div>
      <StatGrid>
        <Stat label={v.estimated ? 'Est. reset in' : 'Resets in'} className="hidden sm:block">
          <span className="tnum font-mono">{formatClockCountdown(v.resetsAt - now)}</span>
        </Stat>
        <Stat label="Window" className="max-sm:col-span-2 max-sm:border-r max-sm:border-line">
          <span className="font-mono">
            {formatHM(v.windowStart)} → {formatHM(v.resetsAt)}
          </span>
        </Stat>
        <Stat label="Telegram alert">
          {plan.reason === 'scheduled' && plan.at != null ? (
            <span className="tnum inline-flex items-center gap-1 text-info">
              <Send size={12} /> in {formatReset(plan.at - now)}
            </span>
          ) : plan.reason === 'sent' ? (
            <span className="text-info">Sent</span>
          ) : plan.reason === 'no-chat' ? (
            <span className="text-ink3">Not set up</span>
          ) : plan.reason === 'disabled' ? (
            <span className="text-ink3">Off</span>
          ) : (
            <span className="text-ink3">—</span>
          )}
        </Stat>
      </StatGrid>
      <div className="mt-4">
        <div className="mb-1.5 flex justify-between text-xs text-ink3">
          <span>Window elapsed</span>
          <span className="tnum">
            {formatSpan(elapsedMs)} of 5h
          </span>
        </div>
        <ProgressBar pct={v.elapsedPct} color="rgb(var(--ink))" height={3} />
      </div>
    </Card>
  );
}

function WeeklyCard({ v, account, now }: { v: LimitView; account: Account; now: number }) {
  const pace = weeklyPace(v);
  const left = Math.max(0, 100 - Math.round(v.pct));
  const labels = Array.from({ length: 7 }, (_, i) => weekday(v.windowStart + i * 86400_000 + 3600_000 * 12, 'short'));
  return (
    <Card className="flex flex-col p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <CardLabel icon={<Calendar size={13} />}>Weekly limit · 7-day</CardLabel>
        {pace === 'limit' ? (
          <Badge className="bg-ink text-canvas">Limit reached</Badge>
        ) : pace === 'ahead' ? (
          <Badge tone="warn">Ahead of pace · ~{left}% left</Badge>
        ) : (
          <Badge tone="neutral">On pace · ~{left}% left</Badge>
        )}
      </div>
      <div className="mt-5 flex items-end justify-between gap-4">
        <BigPercent pct={v.pct} danger={v.pct >= 80} />
        <div className="text-right sm:hidden">
          <p className="text-[11px] text-ink3">{v.estimated ? 'Est. reset in' : 'Resets in'}</p>
          <p className="tnum font-mono text-sm font-medium">{formatReset(v.resetsAt - now)}</p>
        </div>
      </div>
      <div className="mt-4">
        <SegmentedBar pct={v.pct} color={account.color} height={9} labels={labels} />
      </div>
      <StatGrid>
        <Stat label={v.estimated ? 'Est. reset in' : 'Resets in'} className="hidden sm:block">
          <span className="tnum font-mono">{formatReset(v.resetsAt - now)}</span>
        </Stat>
        <Stat label="Resets on" className="max-sm:col-span-2 max-sm:border-r max-sm:border-line">
          {formatFullDayTime(v.resetsAt)}
        </Stat>
        <Stat label="Avg / day">
          <span className="tnum font-mono">{avgPerDay(v, now).toFixed(1)}%</span>
        </Stat>
      </StatGrid>
      <p className="mt-auto flex gap-2 pt-4 text-xs leading-snug text-ink3">
        <Info size={13} className="mt-px flex-shrink-0" />
        Weekly usage is counted separately from the 5-hour session. A session reset doesn't lower this number.
      </p>
    </Card>
  );
}

function ModelLimitCard({ v, account, now }: { v: LimitView; account: Account; now: number }) {
  return (
    <Card className="p-4 sm:p-5">
      <div className="flex items-baseline justify-between">
        <span className="text-sm font-medium">{extraLabel(v.type)}</span>
        <span className={cn('tnum text-lg font-semibold', v.pct >= 80 && 'text-danger')}>{Math.round(v.pct)}%</span>
      </div>
      <ProgressBar pct={v.pct} color={account.color} className="mt-3" />
      <p className="mt-2 text-xs text-ink3">
        {v.estimated ? 'Est. reset in' : 'Resets in'} <span className="tnum font-mono text-ink2">{formatReset(v.resetsAt - now)}</span> ·{' '}
        {formatFullDayTime(v.resetsAt)}
      </p>
    </Card>
  );
}

function Identity({ view, now }: { view: AccountView; now: number }) {
  const a = view.account;
  const fileRef = useRef<HTMLInputElement>(null);
  const upload = useUploadAvatar();

  const onFile = (file?: File) => {
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) return void toast.error('Use a PNG, JPEG or WebP image');
    if (file.size > 2 * 1024 * 1024) return void toast.error('Image must be under 2 MB');
    upload.mutate({ id: a.id, file }, { onSuccess: () => toast.success('Photo updated'), onError: () => toast.error("Couldn't upload the photo") });
  };

  return (
    <Card className="relative overflow-hidden p-5 pt-6 sm:p-6 sm:pt-7">
      <span className="absolute inset-x-0 top-0 h-1" style={{ backgroundColor: a.color, opacity: view.stale ? 0.5 : 1 }} />
      <div className="flex flex-col items-center gap-5 text-center sm:flex-row sm:items-start sm:text-left">
        <div className="relative flex-shrink-0">
          <Avatar name={view.name} color={a.color} avatarUrl={a.avatar_url} size={84} muted={view.stale} />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={upload.isPending}
            aria-label="Change photo"
            className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full border border-line bg-surface text-ink2 shadow-card transition hover:text-ink disabled:opacity-60"
          >
            <Camera size={14} />
          </button>
          <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }} />
        </div>

        <div className="min-w-0 flex-1">
          <EditableNickname account={a} variant="detail" />
          <div className="mt-1 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
            <span className="break-all font-mono text-[13px] text-ink2">{a.email ?? 'Unknown'}</span>
            {a.email && (
              <span className="inline-flex items-center gap-1 rounded bg-tile px-1.5 py-0.5 text-[11px] text-ink3 ring-1 ring-inset ring-line">
                <Lock size={10} /> from Claude
              </span>
            )}
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-3 sm:justify-start">
            <div className="flex items-center gap-3">
              <span className="text-[13px] text-ink2">Color</span>
              <ColorPicker account={a} />
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[13px] text-ink2 sm:justify-start">
            <span className="inline-flex items-center gap-1.5">
              <span className={cn('h-1.5 w-1.5 rounded-full', view.stale ? 'bg-warn' : view.syncAge != null ? 'bg-ok' : 'bg-ink3')} />
              {view.syncAge == null ? 'Not synced yet' : `Synced ${formatAgo(view.syncAge)}`}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Send size={12} className="text-info" />
              {a.telegram_chat_id ? (
                <>
                  Alerts → <span className="font-mono">{a.telegram_chat_id}</span>
                </>
              ) : (
                'Alerts off'
              )}
            </span>
          </div>
        </div>

        <a
          href="https://claude.ai"
          target="_blank"
          rel="noreferrer"
          className="inline-flex h-10 flex-shrink-0 items-center gap-2 rounded-lg bg-surface px-4 text-sm font-medium ring-1 ring-inset ring-line transition hover:bg-tile"
        >
          <ExternalLink size={14} /> Open claude.ai
        </a>
      </div>
    </Card>
  );
}

function Legend() {
  const Line = ({ dashed, color }: { dashed?: boolean; color: string }) => (
    <span className="inline-block w-5 border-t-2" style={{ borderColor: color, borderStyle: dashed ? 'dashed' : 'solid' }} />
  );
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink2">
      <span className="inline-flex items-center gap-1.5"><Line color="rgb(var(--accent))" /> 5-hour session</span>
      <span className="inline-flex items-center gap-1.5"><Line dashed color="rgb(var(--ink))" /> Weekly</span>
      <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full border-[1.5px] border-accent bg-surface" /> Session reset</span>
      <span className="inline-flex items-center gap-1.5"><span className="inline-block h-3 border-l-2 border-dotted border-ink3" /> Weekly reset</span>
    </div>
  );
}

export default function AccountDetail() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data: accounts, isPending } = useAccounts();
  const { data: prefs } = usePreferences();
  const now = useNow();
  const [range, setRange] = useState<Range>('7d');
  const history = useHistory(id, range);
  const noteQ = useNote(id);
  const alertsQ = useAlerts(5, id);

  const views = useMemo(() => (accounts ?? []).map((a) => accountView(a, now)), [accounts, now]);
  const order = useMemo(() => sortViews(views, readSort()), [views]);
  const view = views.find((v) => v.account.id === id);
  const index = order.findIndex((v) => v.account.id === id);

  if (isPending) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-44 w-full rounded-2xl" />
        <div className="grid gap-5 lg:grid-cols-2">
          <Skeleton className="h-80 rounded-2xl" />
          <Skeleton className="h-80 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (!view) {
    return (
      <Card className="px-6 py-14 text-center">
        <h1 className="text-lg font-semibold">Account not found</h1>
        <p className="mt-1 text-sm text-ink2">It may have been removed from the server.</p>
        <Link to="/" className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium underline-offset-2 hover:underline">
          <ArrowLeft size={14} /> All accounts
        </Link>
      </Card>
    );
  }

  const a = view.account;
  const go = (delta: number) => {
    const next = order[index + delta];
    if (next) navigate(`/account/${next.account.id}`);
  };
  const alertOn = !!a.telegram_chat_id && !!prefs && (prefs.notify_session || prefs.notify_weekly);
  const minutes = prefs?.notify_minutes_before ?? 10;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <Link to="/" className="inline-flex items-center gap-1.5 text-sm text-ink2 transition hover:text-ink">
          <ArrowLeft size={15} /> All accounts
        </Link>
        {order.length > 1 && index >= 0 && (
          <div className="flex items-center gap-2 text-sm text-ink2">
            <span className="tnum">
              {index + 1} of {order.length}
            </span>
            <button onClick={() => go(-1)} disabled={index === 0} aria-label="Previous account" className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface ring-1 ring-inset ring-line transition hover:bg-tile disabled:opacity-40">
              <ChevronLeft size={15} />
            </button>
            <button onClick={() => go(1)} disabled={index === order.length - 1} aria-label="Next account" className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface ring-1 ring-inset ring-line transition hover:bg-tile disabled:opacity-40">
              <ChevronRight size={15} />
            </button>
          </div>
        )}
      </div>

      <Identity view={view} now={now} />

      {view.stale && (
        <div className="rounded-xl bg-warn-soft px-4 py-3 text-[13px] text-warn">
          <span className="font-medium">Stale — no sync for {formatSpan(view.syncAge ?? 0)}.</span> The values below are the last known and may be outdated. Open claude.ai on this account to refresh.
        </div>
      )}

      {view.waiting ? (
        <Card className="px-6 py-10 text-center text-sm text-ink2">Waiting for the first usage report. Send a message on claude.ai with this account.</Card>
      ) : (
        <div className={cn('grid gap-5 lg:grid-cols-2', view.stale && 'opacity-80')}>
          {view.session && <SessionCard v={view.session} account={a} prefs={prefs} now={now} />}
          {view.weekly && <WeeklyCard v={view.weekly} account={a} now={now} />}
        </div>
      )}

      {view.extras.length > 0 && (
        <div className="grid gap-5 sm:grid-cols-2">
          {view.extras.map((v) => (
            <ModelLimitCard key={v.type} v={v} account={a} now={now} />
          ))}
        </div>
      )}

      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold">Usage history</h2>
            <div className="mt-2">
              <Legend />
            </div>
          </div>
          <Segmented value={range} onChange={setRange} options={RANGES} ariaLabel="History range" />
        </div>
        <div className="mt-5">
          {history.isPending ? (
            <Skeleton className="h-[280px] w-full" />
          ) : history.isError ? (
            <p className="py-16 text-center text-sm text-ink2">Couldn't load the history. It will retry automatically.</p>
          ) : (history.data?.length ?? 0) === 0 ? (
            <p className="py-16 text-center text-sm text-ink2">No usage reported in this period yet.</p>
          ) : (
            <HistoryChart events={history.data!} range={range} color={a.color} />
          )}
        </div>
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="flex flex-col p-5 sm:p-6">
          <NotesTextarea
            serverValue={a.note ?? ''}
            initialSavedAt={parseTs(noteQ.data?.updated_at)}
            ariaLabel="Notes"
            minHeight={220}
            placeholder="Write a note for this account…"
            textareaClassName="min-h-[220px] rounded-lg bg-tile p-3 ring-1 ring-inset ring-line focus:ring-2 focus:ring-accent"
            save={async (content) => {
              const res = await putNote(a.id, content);
              qc.setQueryData<Account[]>(['accounts'], (old) => old?.map((x) => (x.id === a.id ? { ...x, note: content } : x)));
              qc.setQueryData(['note', a.id], res);
              return res;
            }}
            layout={({ textarea, status }) => (
              <>
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-base font-semibold">Notes</h2>
                  {status}
                </div>
                {textarea}
                <p className="mt-3 text-xs text-ink3">
                  Also editable from Telegram:{' '}
                  <code className="rounded bg-tile px-1.5 py-0.5 font-mono text-ink2">note {telegramHandle(a)} &lt;text&gt;</code>
                </p>
              </>
            )}
          />
        </Card>

        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">Reset alerts</h2>
            <Badge tone={alertOn ? 'ok' : 'neutral'}>
              <span className="h-1.5 w-1.5 rounded-full bg-current" /> {alertOn ? 'On' : 'Off'}
            </Badge>
          </div>
          <p className="mt-2 text-[13px] leading-relaxed text-ink2">
            A Telegram message with this account's name and notes, sent {minutes} min before any limit resets.
          </p>
          <Link to="/settings#notifications" className="mt-1 inline-block text-[13px] font-medium underline underline-offset-2">
            Change in Settings
          </Link>

          <p className="mb-2 mt-5 text-[11px] font-medium uppercase tracking-wide text-ink3">Telegram chat ID</p>
          <TelegramChatIdPicker account={a} />

          <p className="mb-1 mt-6 text-[11px] font-medium uppercase tracking-wide text-ink3">Recent alerts</p>
          {alertsQ.isPending ? (
            <Skeleton className="mt-2 h-10 w-full" />
          ) : (alertsQ.data?.length ?? 0) === 0 ? (
            <p className="py-3 text-[13px] text-ink3">No alerts sent for this account yet.</p>
          ) : (
            <ul className="divide-y divide-line">
              {alertsQ.data!.map((al) => (
                <li key={al.id} className="flex items-center gap-3 py-2.5">
                  <AlertIcon />
                  <span className="min-w-0 flex-1 truncate text-[13px]">{alertTitle(al)}</span>
                  <span className="flex-shrink-0 font-mono text-xs text-ink3">{formatWhen(Date.parse(al.notified_at), now)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
