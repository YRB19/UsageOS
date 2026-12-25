import { Send } from 'lucide-react';
import type { AlertItem } from '../lib/types';

const LABELS: Record<string, string> = {
  session: 'Session',
  weekly: 'Weekly',
  sonnet_weekly: 'Sonnet weekly',
  opus_weekly: 'Opus weekly',
};

export function alertTitle(a: AlertItem): string {
  const label = LABELS[a.limit_type] ?? a.limit_type.replace(/_/g, ' ');
  if (a.notification_type === 'reset') return `${label} resets in ~1 min`;
  return `${label} resets in ${a.minutes_before} min`;
}

export function AlertIcon() {
  return (
    <span className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-info-soft text-info">
      <Send size={13} />
    </span>
  );
}
