import { Check } from 'lucide-react';
import { useUpdateAccount } from '../lib/queries';
import { ACCOUNT_COLORS, cn } from '../lib/utils';
import type { Account } from '../lib/types';
import { toast } from 'sonner';

export function ColorPicker({ account, size = 22, className }: { account: Account; size?: number; className?: string }) {
  const update = useUpdateAccount();
  const colors = ACCOUNT_COLORS.some((c) => c.toLowerCase() === account.color.toLowerCase())
    ? ACCOUNT_COLORS
    : [account.color, ...ACCOUNT_COLORS];

  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)} role="radiogroup" aria-label="Account color">
      {colors.map((c) => {
        const selected = c.toLowerCase() === account.color.toLowerCase();
        return (
          <button
            key={c}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={`Color ${c}`}
            onClick={() =>
              !selected &&
              update.mutate({ id: account.id, patch: { color: c } }, { onError: () => toast.error("Couldn't change the color") })
            }
            className={cn(
              'flex items-center justify-center rounded-full transition hover:scale-110',
              selected && 'ring-2 ring-offset-2 ring-offset-surface',
            )}
            style={{ width: size, height: size, backgroundColor: c, ['--tw-ring-color' as string]: c }}
          >
            {selected && <Check size={size * 0.55} strokeWidth={3} className="text-white" />}
          </button>
        );
      })}
    </div>
  );
}
