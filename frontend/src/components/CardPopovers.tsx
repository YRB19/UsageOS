import * as Popover from '@radix-ui/react-popover';
import { useQueryClient } from '@tanstack/react-query';
import { Check, Plus, Send, StickyNote } from 'lucide-react';
import type { ReactNode } from 'react';
import { putNote } from '../lib/api';
import type { Account } from '../lib/types';
import { cn } from '../lib/utils';
import { ColorPicker } from './ColorPicker';
import { NotesTextarea } from './NotesTextarea';
import { TelegramChatIdPicker } from './TelegramChatIdPicker';

export function PopoverContent({ children, className, align = 'end' }: { children: ReactNode; className?: string; align?: 'start' | 'end' | 'center' }) {
  return (
    <Popover.Portal>
      <Popover.Content
        align={align}
        sideOffset={8}
        collisionPadding={12}
        className={cn('z-50 animate-pop-in rounded-xl border border-line bg-surface p-3 text-ink shadow-pop', className)}
      >
        {children}
      </Popover.Content>
    </Popover.Portal>
  );
}

export function ColorPopover({ account }: { account: Account }) {
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button
          type="button"
          aria-label="Change account color"
          title="Change color"
          className="flex h-7 w-7 items-center justify-center rounded-full transition hover:bg-tile"
        >
          <span className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: account.color }} />
        </button>
      </Popover.Trigger>
      <PopoverContent className="w-[220px]">
        <p className="mb-2 text-xs font-medium text-ink2">Color</p>
        <ColorPicker account={account} />
      </PopoverContent>
    </Popover.Root>
  );
}

export function TelegramPopover({ account }: { account: Account }) {
  const linked = !!account.telegram_chat_id;
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button
          type="button"
          aria-label={linked ? 'Telegram alerts on' : 'Set up Telegram alerts'}
          title={linked ? 'Telegram alerts on' : 'Set up Telegram alerts'}
          className="relative flex h-7 w-7 items-center justify-center rounded-full transition hover:bg-tile"
        >
          <Send size={15} className={linked ? 'text-info' : 'text-ink3'} />
          <span
            className={cn(
              'absolute -bottom-px -right-px flex h-3.5 w-3.5 items-center justify-center rounded-full ring-2 ring-surface',
              linked ? 'bg-ok text-white' : 'bg-track text-ink2',
            )}
          >
            {linked ? <Check size={9} strokeWidth={3.5} /> : <Plus size={9} strokeWidth={3.5} />}
          </span>
        </button>
      </Popover.Trigger>
      <PopoverContent className="w-[300px]">
        <p className="mb-2 text-xs font-medium text-ink2">Reset alerts on Telegram</p>
        <TelegramChatIdPicker account={account} />
      </PopoverContent>
    </Popover.Root>
  );
}

export function NotePopover({ account }: { account: Account }) {
  const qc = useQueryClient();
  const has = !!account.note?.trim();
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button type="button" className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[13px] text-ink2 transition hover:bg-tile hover:text-ink">
          <StickyNote size={14} />
          Note
          {has && <span className="h-1.5 w-1.5 rounded-full bg-warn" aria-label="Has a note" />}
        </button>
      </Popover.Trigger>
      <PopoverContent className="w-[min(320px,calc(100vw-24px))]">
        <NotesTextarea
          ariaLabel={`Notes for ${account.nickname || account.email || 'account'}`}
          serverValue={account.note ?? ''}
          minHeight={110}
          placeholder="Write a note for this account…"
          save={async (content) => {
            const res = await putNote(account.id, content);
            qc.setQueryData<Account[]>(['accounts'], (old) => old?.map((a) => (a.id === account.id ? { ...a, note: content } : a)));
            qc.setQueryData(['note', account.id], res);
            return res;
          }}
        />
      </PopoverContent>
    </Popover.Root>
  );
}
