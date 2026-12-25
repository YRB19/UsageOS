import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Loader2 } from 'lucide-react';
import { useAutosave, useNow, type SaveState } from '../lib/hooks';
import { formatAgo, cn } from '../lib/utils';

export function SaveBadge({ state, savedAt, onRetry }: { state: SaveState; savedAt: number | null; onRetry: () => void }) {
  const now = useNow();
  let content: React.ReactNode = null;
  let key: string = state;
  if (state === 'saving') {
    content = (
      <span className="inline-flex items-center gap-1 text-ink3">
        <Loader2 size={12} className="animate-spin" /> Saving…
      </span>
    );
  } else if (state === 'error') {
    content = (
      <button onClick={onRetry} className="text-danger underline-offset-2 hover:underline">
        Couldn't save · Retry
      </button>
    );
  } else if (savedAt) {
    key = 'saved';
    content = (
      <span className="inline-flex items-center gap-1 text-ink3">
        <Check size={12} className="text-ok" /> Saved · {formatAgo(Math.max(0, now - savedAt))}
      </span>
    );
  } else {
    content = <span className="text-ink3">Autosaves as you type</span>;
    key = 'hint';
  }
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.span
        key={key}
        initial={{ opacity: 0, y: 3 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.12 }}
        className="text-xs"
      >
        {content}
      </motion.span>
    </AnimatePresence>
  );
}

interface Props {
  serverValue: string;
  save: (value: string) => Promise<{ updated_at?: string | null } | void>;
  initialSavedAt?: number | null;
  placeholder?: string;
  className?: string;
  textareaClassName?: string;
  /** Grow with the content (never shrinks, so a manual drag-resize is kept). */
  autoGrow?: boolean;
  minHeight?: number;
  /** Place the textarea and the save status yourself (e.g. status in a card header). */
  layout?: (parts: { textarea: React.ReactNode; status: React.ReactNode }) => React.ReactNode;
  ariaLabel?: string;
}

export function NotesTextarea({
  serverValue,
  save,
  initialSavedAt,
  placeholder,
  className,
  textareaClassName,
  autoGrow,
  minHeight = 120,
  layout,
  ariaLabel,
}: Props) {
  const { value, onChange, state, savedAt, flush } = useAutosave({ serverValue, save, initialSavedAt });
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || !autoGrow) return;
    if (el.scrollHeight > el.clientHeight) el.style.height = `${el.scrollHeight}px`;
  }, [value, autoGrow]);

  const status = <SaveBadge state={state} savedAt={savedAt} onRetry={flush} />;
  const textarea = (
    <textarea
      ref={ref}
      value={value}
      aria-label={ariaLabel ?? 'Notes'}
      onChange={(e) => onChange(e.target.value)}
      onBlur={flush}
      placeholder={placeholder}
      style={{ minHeight }}
      className={cn(
        'block w-full resize-y rounded-lg bg-transparent p-0 text-sm leading-relaxed text-ink placeholder:text-ink3 focus:outline-none',
        textareaClassName,
      )}
    />
  );
  if (layout) return <>{layout({ textarea, status })}</>;
  return (
    <div className={className}>
      {textarea}
      <div className="mt-1.5">{status}</div>
    </div>
  );
}
