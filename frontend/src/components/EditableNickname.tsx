import { useRef, useState } from 'react';
import { Pencil } from 'lucide-react';
import { toast } from 'sonner';
import { useUpdateAccount } from '../lib/queries';
import { accountName, cn } from '../lib/utils';
import type { Account } from '../lib/types';

export function EditableNickname({ account, variant }: { account: Account; variant: 'card' | 'detail' }) {
  const update = useUpdateAccount();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const cancelled = useRef(false);

  const start = () => {
    cancelled.current = false;
    setDraft(account.nickname ?? '');
    setEditing(true);
  };

  const commit = () => {
    setEditing(false);
    if (cancelled.current) return;
    const next = draft.trim();
    if (next === (account.nickname ?? '')) return;
    update.mutate({ id: account.id, patch: { nickname: next } }, { onError: () => toast.error("Couldn't save the nickname") });
  };

  const big = variant === 'detail';
  const textClass = big ? 'text-[26px] sm:text-[28px] font-semibold tracking-tight' : 'text-[15px] font-semibold';

  if (editing) {
    return (
      <input
        autoFocus
        value={draft}
        maxLength={60}
        placeholder="Nickname"
        aria-label="Nickname"
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
          if (e.key === 'Escape') {
            cancelled.current = true;
            e.currentTarget.blur();
          }
        }}
        className={cn(
          'w-full rounded-md bg-tile px-2 -mx-2 text-ink ring-2 ring-accent focus:outline-none',
          textClass,
          big ? 'h-11' : 'h-7',
        )}
      />
    );
  }

  const hasNick = !!account.nickname?.trim();
  return (
    <button
      type="button"
      onClick={start}
      title="Edit nickname"
      className={cn('group -mx-1 inline-flex max-w-full items-center gap-2 rounded-md px-1 text-left hover:bg-tile', textClass)}
    >
      <span className={cn('truncate', !hasNick && (big ? 'text-ink' : 'font-normal text-ink3'))}>
        {hasNick || big ? accountName(account) : '+ Add nickname'}
      </span>
      <Pencil size={big ? 15 : 12} className={cn('flex-shrink-0 text-ink3', big ? 'opacity-70' : 'opacity-0 group-hover:opacity-100')} />
    </button>
  );
}
