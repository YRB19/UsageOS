export interface UsageLimit {
  limit_type: string;
  usage_pct: number | null;
  resets_at: string | null;
  updated_at: string | null;
}

export interface Account {
  id: string;
  provider: string;
  email: string | null;
  org_id: string;
  nickname: string | null;
  color: string;
  telegram_chat_id: string | null;
  subscription_tier: string | null;
  avatar_url: string | null;
  note: string | null;
  created_at: string;
  limits: UsageLimit[];
  last_synced_at: string | null;
}

export interface SyncEvent {
  id: string;
  timestamp: string;
  limits: Record<string, { usage_pct: number | null; resets_at: string | null } | null | undefined>;
}

export interface NoteResponse {
  content: string;
  updated_at: string | null;
}

export interface Preferences {
  notify_minutes_before: number;
  notify_session: boolean;
  notify_weekly: boolean;
  default_telegram_chat_id: string;
}

export interface AlertItem {
  id: string;
  account_id: string;
  account_name: string;
  account_color: string;
  limit_type: string;
  notification_type: 'pre_reset' | 'reset' | string;
  resets_at: string;
  notified_at: string;
  minutes_before: number;
}

export interface AlertStats {
  last_24h: number;
  last_30d: number;
}

export interface ActivityResponse {
  buckets: { hour: string; count: number }[];
  last_sync_at: string | null;
}
