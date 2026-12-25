import axios, { AxiosError } from 'axios';
import type {
  Account,
  ActivityResponse,
  AlertItem,
  AlertStats,
  NoteResponse,
  Preferences,
  SyncEvent,
} from './types';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  withCredentials: true,
  timeout: 20000,
});

export const UNAUTHORIZED_EVENT = 'usageos:unauthorized';

api.interceptors.response.use(
  (r) => r,
  (error: AxiosError) => {
    const url = error.config?.url ?? '';
    if (error.response?.status === 401 && !url.includes('/v1/auth/')) {
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    }
    return Promise.reject(error);
  },
);

export function isUnauthorized(error: unknown): boolean {
  return axios.isAxiosError(error) && error.response?.status === 401;
}

export function errorMessage(error: unknown, fallback = 'Something went wrong'): string {
  if (axios.isAxiosError(error)) {
    const detail = error.response?.data?.detail;
    if (typeof detail === 'string') return detail;
    if (error.code === 'ERR_NETWORK' || error.code === 'ECONNABORTED') return "Can't reach the server";
  }
  return fallback;
}

/* ---- auth ---- */
export const getMe = async () => (await api.get('/v1/auth/me')).data as { ok: boolean };
export const login = async (password: string) => (await api.post('/v1/auth/login', { password })).data;
export const logout = async () => (await api.post('/v1/auth/logout')).data;

export async function pingHealth(): Promise<number> {
  const t0 = performance.now();
  await api.get('/v1/health');
  return Math.round(performance.now() - t0);
}

/* ---- accounts ---- */
export const getAccounts = async () => (await api.get<Account[]>('/v1/accounts')).data;

export type AccountPatch = Partial<Pick<Account, 'nickname' | 'color' | 'telegram_chat_id'>>;
export const patchAccount = async (id: string, patch: AccountPatch) =>
  (await api.patch<Account>(`/v1/accounts/${id}`, patch)).data;

export const getNote = async (id: string) => (await api.get<NoteResponse>(`/v1/accounts/${id}/note`)).data;
export const putNote = async (id: string, content: string) =>
  (await api.put<NoteResponse>(`/v1/accounts/${id}/note`, { content })).data;

export const uploadAvatar = async (id: string, file: File) => {
  const form = new FormData();
  form.append('file', file);
  return (await api.post<Account>(`/v1/accounts/${id}/avatar`, form)).data;
};

export const getHistory = async (id: string, sinceIso: string) =>
  (await api.get<SyncEvent[]>(`/v1/accounts/${id}/sync-history`, { params: { limit: 0, since: sinceIso } })).data;

/* ---- maintenance note ---- */
export const getMaintenanceNote = async () => (await api.get<NoteResponse>('/v1/maintenance/note')).data;
export const putMaintenanceNote = async (content: string) =>
  (await api.put<NoteResponse>('/v1/maintenance/note', { content })).data;

/* ---- settings / alerts / status ---- */
export const getPreferences = async () => (await api.get<Preferences>('/v1/settings')).data;
export const patchPreferences = async (patch: Partial<Preferences>) =>
  (await api.patch<Preferences>('/v1/settings', patch)).data;

export const getAlerts = async (limit: number, accountId?: string) =>
  (await api.get<AlertItem[]>('/v1/alerts', { params: { limit, account_id: accountId } })).data;
export const getAlertStats = async () => (await api.get<AlertStats>('/v1/alerts/stats')).data;
export const getActivity = async () => (await api.get<ActivityResponse>('/v1/status/activity', { params: { hours: 24 } })).data;
