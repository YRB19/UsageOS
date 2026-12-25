import { useQueryClient } from '@tanstack/react-query';
import { Pin } from 'lucide-react';
import { putMaintenanceNote } from '../lib/api';
import { useMaintenanceNote } from '../lib/queries';
import { parseTs } from '../lib/utils';
import { NotesTextarea } from './NotesTextarea';
import { Skeleton } from './ui';

export function MaintenanceNote() {
  const { data, isPending } = useMaintenanceNote();
  const qc = useQueryClient();

  if (isPending) {
    return (
      <div className="rounded-2xl border border-note-line bg-note p-4">
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="mt-4 h-20 w-full" />
      </div>
    );
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-note-line bg-note shadow-card" aria-label="Maintenance note">
      <NotesTextarea
        serverValue={data?.content ?? ''}
        initialSavedAt={parseTs(data?.updated_at)}
        ariaLabel="Maintenance note"
        placeholder="Anything worth remembering across all accounts…"
        autoGrow
        minHeight={96}
        textareaClassName="px-4 pb-3 pt-0 text-[13.5px]"
        save={async (content) => {
          const res = await putMaintenanceNote(content);
          qc.setQueryData(['maintenance-note'], res);
          return res;
        }}
        layout={({ textarea, status }) => (
          <>
            <div className="flex items-center justify-between px-4 pb-2 pt-3.5">
              <span className="inline-flex items-center gap-1.5 text-sm font-medium">
                <Pin size={13} className="text-warn" /> Maintenance note
              </span>
              {status}
            </div>
            {textarea}
            <p className="border-t border-note-line px-4 py-2 text-[11px] text-ink3">Drag the corner to resize · grows as you type</p>
          </>
        )}
      />
    </section>
  );
}
