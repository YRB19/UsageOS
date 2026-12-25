import { cn } from '../lib/utils';
import { weeklySegments } from '../lib/usage';

interface BarProps {
  pct: number;
  color: string;
  height?: number;
  /** Draw a thin tick at this percentage (e.g. the 80% threshold). */
  marker?: number;
  dim?: boolean;
  className?: string;
}

export function ProgressBar({ pct, color, height = 6, marker, dim, className }: BarProps) {
  return (
    <div
      className={cn('relative w-full overflow-hidden rounded-full bg-track', className)}
      style={{ height }}
      role="progressbar"
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className="h-full rounded-full transition-[width] duration-700 ease-out"
        style={{ width: `${Math.max(0, Math.min(100, pct))}%`, backgroundColor: color, opacity: dim ? 0.55 : 1 }}
      />
      {marker != null && <span className="absolute inset-y-0 w-px bg-surface" style={{ left: `${marker}%` }} />}
    </div>
  );
}

interface SegmentedProps {
  pct: number;
  color: string;
  height?: number;
  labels?: string[];
  dim?: boolean;
}

/** Seven day-segments; the fill runs left to right as weekly usage grows. */
export function SegmentedBar({ pct, color, height = 6, labels, dim }: SegmentedProps) {
  const segs = weeklySegments(pct);
  return (
    <div>
      <div className="flex gap-[3px]" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
        {segs.map((fill, i) => (
          <div key={i} className="flex-1 overflow-hidden rounded-full bg-track" style={{ height }}>
            <div
              className="h-full rounded-full transition-[width] duration-700 ease-out"
              style={{ width: `${fill * 100}%`, backgroundColor: color, opacity: dim ? 0.55 : 1 }}
            />
          </div>
        ))}
      </div>
      {labels && (
        <div className="mt-1.5 flex gap-[3px]">
          {labels.map((l, i) => (
            <span key={i} className="flex-1 text-center font-mono text-[10px] text-ink3">
              {l}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
