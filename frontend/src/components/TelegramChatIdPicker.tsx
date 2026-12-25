import { useEffect, useState } from 'react';
import { Send } from 'lucide-react';
import { toast } from 'sonner';
import { useUpdateAccount } from '../lib/queries';
import { Button, inputClass } from './ui';
import { cn } from '../lib/utils';
import type { Account } from '../lib/types';

export const CHAT_ID_PATTERN = /^-?\d{5,20}$/;

export function TelegramChatIdPicker({ account, hint = true, className }: { account: Account; hint?: boolean; className?: string }) {
  const update = useUpdateAccount();
  const saved = account.telegram_chat_id ?? '';
  const [value, setValue] = useState(saved);
  useEffect(() => setValue(saved), [saved]);

  const trimmed = value.trim();
  const valid = trimmed === '' || CHAT_ID_PATTERN.test(trimmed);
  const changed = trimmed !== saved;

  const save = () =>
    update.mutate(
      { id: account.id, patch: { telegram_chat_id: trimmed } },
      {
        onSuccess: () => toast.success(trimmed ? 'Telegram chat saved' : 'Telegram alerts turned off'),
        onError: () => toast.error("Couldn't save the chat ID"),
      },
    );

  return (
    <div className={className}>
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <Send size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-info" />
          <input
            value={value}
            inputMode="numeric"
            placeholder="Chat ID"
            aria-label="Telegram chat ID"
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && valid && changed && save()}
            className={cn(inputClass, 'pl-9 font-mono', !valid && 'ring-danger focus:ring-danger')}
          />
        </div>
        <Button variant="primary" disabled={!valid || !changed} loading={update.isPending} onClick={save}>
          Save
        </Button>
      </div>
      {!valid && <p className="mt-1.5 text-xs text-danger">A chat ID is a number, like 482193075.</p>}
      {hint && valid && (
        <p className="mt-1.5 text-xs text-ink3">
          Send <code className="rounded bg-tile px-1 font-mono">/start</code> to your Telegram bot to get your chat ID. Leave it empty to turn alerts off.
        </p>
      )}
    </div>
  );
}
