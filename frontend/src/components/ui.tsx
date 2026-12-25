import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '../lib/utils';

type Tone = 'neutral' | 'danger' | 'warn' | 'info' | 'ok';
const TONES: Record<Tone, string> = {
  neutral: 'bg-tile text-ink2 ring-1 ring-inset ring-line',
  danger: 'bg-danger-soft text-danger',
  warn: 'bg-warn-soft text-warn',
  info: 'bg-info-soft text-info',
  ok: 'bg-ok-soft text-ok',
};

export function Badge({ tone = 'neutral', children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium leading-4', TONES[tone], className)}>
      {children}
    </span>
  );
}

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: 'sm' | 'md';
  loading?: boolean;
}

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-btn text-btn-ink hover:opacity-90',
  secondary: 'bg-surface text-ink ring-1 ring-inset ring-line hover:bg-tile',
  ghost: 'text-ink2 hover:bg-tile hover:text-ink',
  danger: 'bg-danger-soft text-danger hover:opacity-80',
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size = 'md', loading, className, children, disabled, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cn(
        'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg font-medium transition disabled:opacity-50',
        size === 'sm' ? 'h-8 px-3 text-[13px]' : 'h-10 px-4 text-sm',
        VARIANTS[variant],
        className,
      )}
      {...rest}
    >
      {loading && <Loader2 size={14} className="animate-spin" />}
      {children}
    </button>
  );
});

export function Skeleton({ className }: { className?: string }) {
  return (
    <div className={cn('relative overflow-hidden rounded-md bg-track', className)}>
      <div className="absolute inset-0 -translate-x-full animate-shimmer bg-gradient-to-r from-transparent via-surface/60 to-transparent" />
    </div>
  );
}

export const inputClass =
  'h-10 w-full rounded-lg bg-tile px-3 text-sm text-ink ring-1 ring-inset ring-line placeholder:text-ink3 transition focus:outline-none focus:ring-2 focus:ring-accent';

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <section className={cn('rounded-2xl border border-line bg-surface shadow-card', className)}>{children}</section>;
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex h-8 w-8 items-center justify-center rounded-[9px] bg-btn text-btn-ink', className)} aria-hidden>
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <rect x="2" y="3.5" width="12" height="2.2" rx="1.1" fill="currentColor" />
        <rect x="2" y="9" width="7.5" height="2.2" rx="1.1" fill="currentColor" opacity="0.7" />
      </svg>
    </span>
  );
}
