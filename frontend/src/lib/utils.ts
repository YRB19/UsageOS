import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Parse an API timestamp. The backend sometimes returns naive UTC datetimes (no "Z"). */
export function parseTs(value: string | null | undefined): number | null {
  if (!value) return null;
  const hasZone = /(Z|[+-]\d{2}:?\d{2})$/.test(value);
  const t = Date.parse(hasZone ? value : `${value}Z`);
  return Number.isNaN(t) ? null : t;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** 18m 41s · 1h 42m 18s · 2d 9h 29m */
export function formatReset(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(total / 86400);
  const h = Math.floor((total % 86400) / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (d > 0) return `${d}d ${h}h ${pad(m)}m`;
  if (h > 0) return `${h}h ${pad(m)}m ${pad(s)}s`;
  return `${m}m ${pad(s)}s`;
}

/** 00:18:41 (hours may exceed 24) */
export function formatClockCountdown(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  return `${pad(Math.floor(total / 3600))}:${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`;
}

/** 14s · 3m · 3h 12m · 2d 4h */
export function formatSpan(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  if (total < 60) return `${total}s`;
  if (total < 3600) return `${Math.floor(total / 60)}m`;
  if (total < 86400) return `${Math.floor(total / 3600)}h ${Math.floor((total % 3600) / 60)}m`;
  return `${Math.floor(total / 86400)}d ${Math.floor((total % 86400) / 3600)}h`;
}

export const formatAgo = (ms: number) => `${formatSpan(ms)} ago`;

export function formatHM(t: number): string {
  const d = new Date(t);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function weekday(t: number, style: 'short' | 'narrow' = 'short'): string {
  return new Intl.DateTimeFormat(undefined, { weekday: style }).format(new Date(t));
}

/** Fri 19:06 */
export const formatDayTime = (t: number) => `${weekday(t)} ${formatHM(t)}`;

/** Fri, Nov 13, 19:05 */
export function formatFullDayTime(t: number): string {
  const date = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric' }).format(new Date(t));
  return `${date}, ${formatHM(t)}`;
}

/** Today 15:02 · Yesterday 09:48 · Mon 22:15 · Oct 3 */
export function formatWhen(t: number, now: number): string {
  const d = new Date(t);
  const n = new Date(now);
  const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((startOf(n) - startOf(d)) / 86400000);
  if (days === 0) return `Today ${formatHM(t)}`;
  if (days === 1) return `Yesterday ${formatHM(t)}`;
  if (days > 1 && days < 7) return `${weekday(t)} ${formatHM(t)}`;
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(d);
}

export function dayHeading(t: number, now: number): string {
  const when = formatWhen(t, now);
  if (when.startsWith('Today')) return 'Today';
  if (when.startsWith('Yesterday')) return 'Yesterday';
  return new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'short', day: 'numeric' }).format(new Date(t));
}

export function initials(name: string | null | undefined): string {
  const clean = (name ?? '').trim();
  if (!clean) return '?';
  const base = clean.includes('@') ? clean.split('@')[0].replace(/[._-]+/g, ' ') : clean;
  const parts = base.split(/\s+/).filter((p) => /[\p{L}\p{N}]/u.test(p));
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (Array.from(parts[0])[0] + Array.from(parts[1])[0]).toUpperCase();
}

export function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const n = parseInt(full.padEnd(6, '0').slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function withAlpha(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export const ACCOUNT_COLORS = ['#5F7BAA', '#C4593A', '#5B8A6B', '#C49A2A', '#8B5A8C', '#5A5850'];

export function accountName(a: { nickname: string | null; email: string | null }): string {
  return a.nickname?.trim() || a.email || 'Unknown account';
}

/** First word of the nickname (or e-mail local part), as the Telegram `note` command matches on it. */
export function telegramHandle(a: { nickname: string | null; email: string | null }): string {
  const base = a.nickname?.trim() || a.email?.split('@')[0] || 'account';
  return base.split(/\s+/)[0].toLowerCase();
}

import type { CSSProperties } from 'react';
/** Set CSS custom properties from a style object without fighting the CSSProperties type. */
export function cssVars(vars: Record<string, string | number>): CSSProperties {
  return vars as unknown as CSSProperties;
}
