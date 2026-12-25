import type { Account, Preferences, UsageLimit } from './types';
import { accountName, parseTs } from './utils';

export const SESSION_MS = 5 * 3600_000;
export const WEEK_MS = 7 * 86400_000;
export const STALE_MS = 2 * 3600_000;
export const NEAR_LIMIT = 80;

export type Flag = 'limit' | 'near' | null;

export interface LimitView {
  type: string;
  /** Percent used right now (0 once the window has rolled over). */
  pct: number;
  /** Next reset, real or estimated by rolling the last known reset forward. */
  resetsAt: number;
  /** True when `resetsAt` is an estimate because the last known reset has passed. */
  estimated: boolean;
  windowMs: number;
  windowStart: number;
  /** Share of the window that has elapsed, 0-100. */
  elapsedPct: number;
  flag: Flag;
}

export interface AccountView {
  account: Account;
  name: string;
  session: LimitView | null;
  weekly: LimitView | null;
  extras: LimitView[];
  lastSync: number | null;
  syncAge: number | null;
  stale: boolean;
  waiting: boolean;
}

export function flagFor(pct: number): Flag {
  if (pct >= 100) return 'limit';
  if (pct >= NEAR_LIMIT) return 'near';
  return null;
}

export function limitView(limit: UsageLimit | undefined, windowMs: number, now: number): LimitView | null {
  if (!limit || limit.usage_pct == null) return null;
  const last = parseTs(limit.resets_at);
  if (last == null) return null;

  let resetsAt = last;
  let estimated = false;
  let pct = Math.max(0, Math.min(100, limit.usage_pct));
  if (last <= now) {
    const steps = Math.ceil((now - last) / windowMs) || 1;
    resetsAt = last + steps * windowMs;
    estimated = true;
    pct = 0;
  }
  const windowStart = resetsAt - windowMs;
  const elapsedPct = Math.max(0, Math.min(100, ((now - windowStart) / windowMs) * 100));
  return { type: limit.limit_type, pct, resetsAt, estimated, windowMs, windowStart, elapsedPct, flag: flagFor(pct) };
}

const EXTRA_LABELS: Record<string, string> = { sonnet_weekly: 'Sonnet weekly', opus_weekly: 'Opus weekly' };
export const extraLabel = (type: string) => EXTRA_LABELS[type] ?? type.replace(/_/g, ' ');

export function accountView(account: Account, now: number): AccountView {
  const byType = new Map(account.limits.map((l) => [l.limit_type, l]));
  const lastSync = parseTs(account.last_synced_at) ?? account.limits.map((l) => parseTs(l.updated_at)).find((t) => t != null) ?? null;
  const syncAge = lastSync == null ? null : Math.max(0, now - lastSync);
  const extras = ['sonnet_weekly', 'opus_weekly']
    .map((t) => limitView(byType.get(t), WEEK_MS, now))
    .filter((v): v is LimitView => v !== null);
  const session = limitView(byType.get('session'), SESSION_MS, now);
  const weekly = limitView(byType.get('weekly'), WEEK_MS, now);
  return {
    account,
    name: accountName(account),
    session,
    weekly,
    extras,
    lastSync,
    syncAge,
    stale: syncAge != null && syncAge > STALE_MS,
    waiting: !session && !weekly,
  };
}

export type PaceState = 'limit' | 'ahead' | 'on';
export function weeklyPace(w: LimitView): PaceState {
  if (w.pct >= 100) return 'limit';
  return w.pct > w.elapsedPct + 10 ? 'ahead' : 'on';
}

/** Fill (0-1) for each of the 7 day-segments of the weekly bar. */
export function weeklySegments(pct: number): number[] {
  return Array.from({ length: 7 }, (_, i) => Math.max(0, Math.min(1, (pct / 100) * 7 - i)));
}

export function avgPerDay(w: LimitView, now: number): number {
  const days = Math.max(0.5, Math.min(7, (now - w.windowStart) / 86400_000));
  return w.pct / days;
}

export interface AlertPlan {
  /** Epoch ms the alert fires, null when no alert will be sent. */
  at: number | null;
  reason: 'scheduled' | 'sent' | 'no-chat' | 'disabled' | 'estimated';
}

export function alertPlan(view: LimitView, account: Account, prefs: Preferences | undefined, now: number): AlertPlan {
  if (!account.telegram_chat_id) return { at: null, reason: 'no-chat' };
  if (view.estimated) return { at: null, reason: 'estimated' };
  const enabled = prefs ? (view.type === 'session' ? prefs.notify_session : prefs.notify_weekly) : true;
  if (!enabled) return { at: null, reason: 'disabled' };
  const minutes = prefs?.notify_minutes_before ?? 10;
  const at = view.resetsAt - minutes * 60_000;
  return at > now ? { at, reason: 'scheduled' } : { at, reason: 'sent' };
}

export type SortKey = 'reset' | 'usage' | 'name';
export const SORT_LABELS: Record<SortKey, string> = { reset: 'Soonest reset', usage: 'Highest usage', name: 'Name' };

export function sortViews(views: AccountView[], key: SortKey): AccountView[] {
  const next = (v: AccountView) => {
    const times = [v.session?.resetsAt, v.weekly?.resetsAt].filter((t): t is number => t != null);
    return times.length ? Math.min(...times) : Infinity;
  };
  const use = (v: AccountView) => Math.max(v.session?.pct ?? -1, v.weekly?.pct ?? -1);
  const copy = [...views];
  if (key === 'name') copy.sort((a, b) => a.name.localeCompare(b.name));
  else if (key === 'usage') copy.sort((a, b) => use(b) - use(a));
  else copy.sort((a, b) => next(a) - next(b));
  return copy;
}

export interface UpcomingReset {
  view: AccountView;
  kind: 'session' | 'weekly';
  limit: LimitView;
}

export function upcomingResets(views: AccountView[], now: number, horizonMs = 86400_000): UpcomingReset[] {
  const out: UpcomingReset[] = [];
  for (const view of views) {
    if (view.stale) continue;
    for (const kind of ['session', 'weekly'] as const) {
      const limit = view[kind];
      if (limit && !limit.estimated && limit.resetsAt - now <= horizonMs) out.push({ view, kind, limit });
    }
  }
  return out.sort((a, b) => a.limit.resetsAt - b.limit.resetsAt).slice(0, 6);
}

export type SyncState = 'live' | 'idle' | 'stale' | 'none';
export function overallSync(views: AccountView[], now: number): { state: SyncState; lastSync: number | null; fresh: number } {
  const times = views.map((v) => v.lastSync).filter((t): t is number => t != null);
  if (!times.length) return { state: 'none', lastSync: null, fresh: 0 };
  const lastSync = Math.max(...times);
  const age = now - lastSync;
  const state: SyncState = age < 10 * 60_000 ? 'live' : age < STALE_MS ? 'idle' : 'stale';
  return { state, lastSync, fresh: views.filter((v) => v.syncAge != null && v.syncAge <= STALE_MS).length };
}
