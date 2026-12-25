import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { parseTs } from './utils';

/* One shared 1-second clock for every countdown on screen. */
const listeners = new Set<() => void>();
let nowValue = Date.now();
let timer: number | undefined;

function subscribe(listener: () => void) {
  nowValue = Date.now();
  listeners.add(listener);
  if (timer === undefined) {
    timer = window.setInterval(() => {
      nowValue = Date.now();
      listeners.forEach((l) => l());
    }, 1000);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && timer !== undefined) {
      window.clearInterval(timer);
      timer = undefined;
    }
  };
}

export function useNow(): number {
  return useSyncExternalStore(subscribe, () => nowValue);
}

export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const onChange = () => setMatches(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [query]);
  return matches;
}

export type SaveState = 'idle' | 'saving' | 'saved' | 'error';

interface AutosaveOptions {
  serverValue: string;
  save: (value: string) => Promise<{ updated_at?: string | null } | void>;
  initialSavedAt?: number | null;
  delay?: number;
}

/** Debounced autosave for a text field. Never overwrites what the user is typing with a refetch. */
export function useAutosave({ serverValue, save, initialSavedAt = null, delay = 800 }: AutosaveOptions) {
  const [value, setValue] = useState(serverValue);
  const [state, setState] = useState<SaveState>('idle');
  const [savedAt, setSavedAt] = useState<number | null>(initialSavedAt);

  const valueRef = useRef(serverValue);
  const lastSaved = useRef(serverValue);
  const dirty = useRef(false);
  const timerRef = useRef<number>();
  const saveRef = useRef(save);
  saveRef.current = save;

  useEffect(() => {
    if (initialSavedAt && savedAt === null) setSavedAt(initialSavedAt);
  }, [initialSavedAt, savedAt]);

  useEffect(() => {
    if (!dirty.current && serverValue !== lastSaved.current) {
      lastSaved.current = serverValue;
      valueRef.current = serverValue;
      setValue(serverValue);
    }
  }, [serverValue]);

  const flush = useCallback(async () => {
    window.clearTimeout(timerRef.current);
    const v = valueRef.current;
    if (v === lastSaved.current) {
      dirty.current = false;
      return;
    }
    setState('saving');
    try {
      const res = await saveRef.current(v);
      lastSaved.current = v;
      if (valueRef.current === v) dirty.current = false;
      setState('saved');
      setSavedAt((res && parseTs(res.updated_at)) || Date.now());
    } catch {
      setState('error');
    }
  }, []);

  const onChange = useCallback(
    (v: string) => {
      valueRef.current = v;
      dirty.current = true;
      setValue(v);
      setState('idle');
      window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(flush, delay);
    },
    [delay, flush],
  );

  useEffect(
    () => () => {
      window.clearTimeout(timerRef.current);
      if (dirty.current) void flush();
    },
    [flush],
  );

  return { value, onChange, state, savedAt, flush };
}
