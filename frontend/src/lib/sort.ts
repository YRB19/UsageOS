import { useCallback, useState } from 'react';
import type { SortKey } from './usage';

const KEY = 'usageos-sort';
const VALID: SortKey[] = ['reset', 'usage', 'name'];

export function readSort(): SortKey {
  try {
    const v = localStorage.getItem(KEY) as SortKey | null;
    if (v && VALID.includes(v)) return v;
  } catch {
    /* ignore */
  }
  return 'reset';
}

export function useSortKey(): [SortKey, (k: SortKey) => void] {
  const [sort, setSort] = useState<SortKey>(readSort);
  const update = useCallback((k: SortKey) => {
    setSort(k);
    try {
      localStorage.setItem(KEY, k);
    } catch {
      /* ignore */
    }
  }, []);
  return [sort, update];
}
