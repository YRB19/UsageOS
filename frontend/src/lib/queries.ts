import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  getAccounts,
  getActivity,
  getAlertStats,
  getAlerts,
  getHistory,
  getMaintenanceNote,
  getNote,
  getPreferences,
  isUnauthorized,
  patchAccount,
  patchPreferences,
  uploadAvatar,
  type AccountPatch,
} from './api';
import type { Account, Preferences } from './types';

const retry = (count: number, error: unknown) => !isUnauthorized(error) && count < 2;

export function useAccounts() {
  return useQuery({
    queryKey: ['accounts'],
    queryFn: getAccounts,
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
    staleTime: 10_000,
    retry,
  });
}

export const useMaintenanceNote = () => useQuery({ queryKey: ['maintenance-note'], queryFn: getMaintenanceNote, retry });
export const useNote = (id: string) => useQuery({ queryKey: ['note', id], queryFn: () => getNote(id), retry });
export const usePreferences = () => useQuery({ queryKey: ['preferences'], queryFn: getPreferences, staleTime: 60_000, retry });
export const useAlertStats = () =>
  useQuery({ queryKey: ['alert-stats'], queryFn: getAlertStats, refetchInterval: 60_000, retry });
export const useAlerts = (limit: number, accountId?: string) =>
  useQuery({ queryKey: ['alerts', limit, accountId ?? 'all'], queryFn: () => getAlerts(limit, accountId), retry });
export const useActivity = () =>
  useQuery({ queryKey: ['activity'], queryFn: getActivity, refetchInterval: 60_000, retry });

export type Range = '24h' | '7d' | '30d';
export const RANGE_MS: Record<Range, number> = { '24h': 86400_000, '7d': 7 * 86400_000, '30d': 30 * 86400_000 };

export function useHistory(id: string, range: Range) {
  return useQuery({
    queryKey: ['history', id, range],
    queryFn: () => getHistory(id, new Date(Date.now() - RANGE_MS[range]).toISOString()),
    refetchInterval: 60_000,
    staleTime: 30_000,
    retry,
  });
}

export function useUpdateAccount() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: AccountPatch }) => patchAccount(id, patch),
    onMutate: async ({ id, patch }) => {
      await qc.cancelQueries({ queryKey: ['accounts'] });
      const prev = qc.getQueryData<Account[]>(['accounts']);
      qc.setQueryData<Account[]>(['accounts'], (old) => old?.map((a) => (a.id === id ? { ...a, ...patch } : a)));
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(['accounts'], ctx.prev);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['accounts'] }),
  });
}

export function useUploadAvatar() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, file }: { id: string; file: File }) => uploadAvatar(id, file),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['accounts'] }),
  });
}

export function useUpdatePreferences() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: Partial<Preferences>) => patchPreferences(patch),
    onMutate: async (patch) => {
      await qc.cancelQueries({ queryKey: ['preferences'] });
      const prev = qc.getQueryData<Preferences>(['preferences']);
      qc.setQueryData<Preferences>(['preferences'], (old) => (old ? { ...old, ...patch } : old));
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(['preferences'], ctx.prev);
    },
    onSuccess: (data) => qc.setQueryData(['preferences'], data),
  });
}
