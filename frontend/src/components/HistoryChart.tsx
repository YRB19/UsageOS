import { useEffect, useMemo, useRef } from 'react';
import {
  Chart,
  Filler,
  LineController,
  LineElement,
  LinearScale,
  PointElement,
  Tooltip,
  type Plugin,
} from 'chart.js';
import type { SyncEvent } from '../lib/types';
import { parseTs, formatHM, withAlpha } from '../lib/utils';
import { RANGE_MS, type Range } from '../lib/queries';
import { useTheme } from '../lib/theme';

Chart.register(LineController, LineElement, PointElement, LinearScale, Filler, Tooltip);

interface Pt {
  x: number;
  y: number;
}

interface Series {
  line: Pt[];
  resets: Pt[];
  resetTimes: number[];
}

/** Turn sync events into a stepped series, inserting a drop to 0 at every real reset time. */
function buildSeries(events: SyncEvent[], kind: 'session' | 'weekly', now: number): Series {
  const line: Pt[] = [];
  const resets: Pt[] = [];
  const resetTimes: number[] = [];
  let prev: { t: number; r: number | null; y: number } | null = null;

  for (const ev of events) {
    const l = ev.limits?.[kind];
    const t = parseTs(ev.timestamp);
    if (!l || l.usage_pct == null || t == null) continue;
    const y = Math.max(0, Math.min(100, l.usage_pct));
    const r = parseTs(l.resets_at);

    if (prev && prev.r != null && r != null && Math.abs(r - prev.r) > 60_000) {
      const at = prev.r <= t && prev.r >= prev.t ? prev.r : t;
      line.push({ x: at, y: prev.y }, { x: at, y: 0 });
      resets.push({ x: at, y: 0 });
      resetTimes.push(at);
    }
    line.push({ x: t, y });
    prev = { t, r, y };
  }

  if (prev) {
    if (prev.r != null && prev.r <= now) {
      line.push({ x: prev.r, y: prev.y }, { x: prev.r, y: 0 }, { x: now, y: 0 });
      resets.push({ x: prev.r, y: 0 });
      resetTimes.push(prev.r);
    } else {
      line.push({ x: now, y: prev.y });
    }
  }
  return { line, resets, resetTimes };
}

const cssVar = (name: string, alpha?: number) => {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  if (!raw) return '#888';
  return alpha === undefined ? `rgb(${raw})` : `rgb(${raw} / ${alpha})`;
};

function tickValues(min: number, max: number, range: Range, width: number): number[] {
  const out: number[] = [];
  if (range === '24h') {
    const d = new Date(min);
    d.setMinutes(0, 0, 0);
    d.setHours(Math.ceil(d.getHours() / 4) * 4);
    const step = (width < 520 ? 8 : 4) * 3600_000;
    for (let t = d.getTime(); t <= max; t += step) if (t >= min) out.push(t);
    return out;
  }
  const d = new Date(min);
  d.setHours(24, 0, 0, 0);
  const base = range === '30d' ? 3 : 1;
  const every = width < 520 ? base * 2 : base;
  for (let i = 0; d.getTime() <= max; i++) {
    if (i % every === 0) out.push(d.getTime());
    d.setDate(d.getDate() + 1);
  }
  return out;
}

function tickLabel(t: number, range: Range): string {
  if (range === '24h') return formatHM(t);
  const d = new Date(t);
  const wd = new Intl.DateTimeFormat(undefined, { weekday: 'short' }).format(d);
  return `${wd} ${String(d.getDate()).padStart(2, '0')}`;
}

interface Props {
  events: SyncEvent[];
  range: Range;
  color: string;
  height?: number;
}

export function HistoryChart({ events, range, color, height = 280 }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { theme } = useTheme();
  const data = useMemo(() => {
    const now = Date.now();
    return { now, session: buildSeries(events, 'session', now), weekly: buildSeries(events, 'weekly', now) };
  }, [events]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { now, session, weekly } = data;
    const min = now - RANGE_MS[range];
    const ink = cssVar('--ink');
    const grid = cssVar('--line');
    const label = cssVar('--ink3');
    const surface = cssVar('--surface');
    const danger = cssVar('--danger');
    const mono = "'Geist Mono Variable', ui-monospace, SFMono-Regular, monospace";

    const overlay: Plugin<'line'> = {
      id: 'usageosOverlay',
      beforeDatasetsDraw(chart) {
        const { ctx, chartArea, scales } = chart;
        const x = scales.x;
        const y = scales.y;
        ctx.save();
        ctx.font = `10px ${mono}`;
        // 80% threshold
        const y80 = y.getPixelForValue(80);
        ctx.strokeStyle = cssVar('--danger', 0.55);
        ctx.setLineDash([2, 3]);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(chartArea.left, y80);
        ctx.lineTo(chartArea.right, y80);
        ctx.stroke();
        ctx.fillStyle = danger;
        ctx.textAlign = 'right';
        ctx.textBaseline = 'bottom';
        ctx.fillText('80%', chartArea.right - 2, y80 - 3);
        // weekly resets
        ctx.strokeStyle = label;
        ctx.setLineDash([1.5, 3]);
        weekly.resetTimes.forEach((t) => {
          if (t < min || t > now) return;
          const px = x.getPixelForValue(t);
          ctx.beginPath();
          ctx.moveTo(px, chartArea.top);
          ctx.lineTo(px, chartArea.bottom);
          ctx.stroke();
          ctx.fillStyle = label;
          ctx.textAlign = px > chartArea.right - 70 ? 'right' : 'left';
          ctx.textBaseline = 'top';
          ctx.fillText('Weekly reset', px + (px > chartArea.right - 70 ? -4 : 4), chartArea.top + 2);
        });
        ctx.restore();
      },
    };

    const chart = new Chart(canvas, {
      type: 'line',
      data: {
        datasets: [
          {
            label: '5-hour session',
            data: session.line,
            borderColor: color,
            borderWidth: 1.75,
            backgroundColor: withAlpha(color, 0.1),
            fill: 'origin',
            stepped: 'after',
            pointRadius: 0,
            pointHoverRadius: 3,
            order: 2,
          },
          {
            label: 'Weekly',
            data: weekly.line,
            borderColor: ink,
            borderWidth: 1.5,
            borderDash: [5, 4],
            fill: false,
            stepped: 'after',
            pointRadius: 0,
            pointHoverRadius: 3,
            order: 3,
          },
          {
            label: 'Session reset',
            data: session.resets,
            showLine: false,
            pointStyle: 'circle',
            pointRadius: 3.5,
            pointBorderWidth: 1.5,
            pointBackgroundColor: surface,
            pointBorderColor: color,
            order: 1,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 400 },
        parsing: false,
        interaction: { mode: 'nearest', axis: 'x', intersect: false },
        layout: { padding: { top: 6, right: 4 } },
        scales: {
          x: {
            type: 'linear',
            min,
            max: now,
            grid: { display: false },
            border: { color: grid },
            ticks: { color: label, font: { family: mono, size: 10 }, maxRotation: 0, autoSkip: false, callback: (v) => tickLabel(Number(v), range) },
            afterBuildTicks(scale) {
              scale.ticks = tickValues(min, now, range, canvas.clientWidth).map((value) => ({ value }));
            },
          },
          y: {
            min: 0,
            max: 100,
            grid: { color: grid },
            border: { display: false },
            ticks: { color: label, font: { family: mono, size: 10 }, stepSize: 25, padding: 8 },
          },
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            filter: (item) => item.datasetIndex !== 2,
            backgroundColor: cssVar('--ink'),
            titleColor: cssVar('--surface'),
            bodyColor: cssVar('--surface'),
            padding: 10,
            cornerRadius: 8,
            displayColors: false,
            callbacks: {
              title: (items) => {
                const t = items[0]?.parsed.x;
                if (t == null) return '';
                const d = new Date(t);
                return `${new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric' }).format(d)}, ${formatHM(t)}`;
              },
              label: (item) => `${item.dataset.label}: ${Math.round(item.parsed.y ?? 0)}%`,
            },
          },
        },
      },
      plugins: [overlay],
    });
    return () => chart.destroy();
  }, [data, range, color, theme]);

  return (
    <div style={{ height }} className="relative w-full">
      <canvas ref={canvasRef} role="img" aria-label="Usage history chart" />
    </div>
  );
}
