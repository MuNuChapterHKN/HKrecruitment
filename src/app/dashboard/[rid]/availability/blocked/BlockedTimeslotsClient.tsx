'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Minus, Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { ConflictDialog } from '@/components/dashboard/ConflictDialog';
import { AvailabilitiesTable } from '@/app/dashboard/[rid]/me/availability/AvailabilitiesTable';
import type { TimeslotPeek } from '@/app/dashboard/[rid]/me/availability/page';

type BlockedTimeslotsClientProps = {
  timeslots: TimeslotPeek[];
  conflicts: Record<string, string[]>;
  onSubmitAction: (
    timeslotIds: string[],
    expectedBlockedTimeslotIds: string[]
  ) => Promise<{ success: boolean; error?: string; conflict?: boolean }>;
};

export function BlockedTimeslotsClient({
  timeslots,
  conflicts,
  onSubmitAction,
}: BlockedTimeslotsClientProps) {
  const router = useRouter();
  const [selected, setSelected] = useState(timeslots);
  const [saving, setSaving] = useState(false);
  const [conflictDialogOpen, setConflictDialogOpen] = useState(false);
  useEffect(() => setSelected(timeslots), [timeslots]);
  const initialIds = timeslots
    .filter((slot) => slot.active)
    .map((slot) => slot.id)
    .sort();
  const selectedIds = selected
    .filter((slot) => slot.active)
    .map((slot) => slot.id)
    .sort();
  const changed =
    initialIds.length !== selectedIds.length ||
    initialIds.some((id, index) => id !== selectedIds[index]);
  const initialIdSet = new Set(initialIds);
  const selectedIdSet = new Set(selectedIds);
  const addedCount = selectedIds.filter((id) => !initialIdSet.has(id)).length;
  const removedCount = initialIds.filter((id) => !selectedIdSet.has(id)).length;

  async function save() {
    setSaving(true);
    try {
      const result = await onSubmitAction(selectedIds, initialIds);
      if (result.success) {
        toast.success('Blocked timeslots saved');
        window.location.reload();
      } else if (result.conflict) {
        setConflictDialogOpen(true);
      } else {
        toast.error(result.error ?? 'Failed to save blocked timeslots');
      }
    } catch {
      toast.error('Failed to save blocked timeslots');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <ConflictDialog
        open={conflictDialogOpen}
        description="The blocked timeslots changed after they were loaded. Your changes were not saved to prevent overwriting the latest configuration."
        onReload={() => {
          setConflictDialogOpen(false);
          router.refresh();
        }}
      />
      <AvailabilitiesTable
        timeslots={timeslots}
        onSelectionChange={setSelected}
        adminMode
        conflicts={conflicts}
      />
      <div className="flex flex-col items-center gap-2">
        {changed && (
          <div
            aria-live="polite"
            className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-sm"
          >
            <span className="font-medium">Changes to save:</span>
            {addedCount > 0 && (
              <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
                <Plus className="size-4" aria-hidden="true" />
                {addedCount}{' '}
                {addedCount === 1 ? 'slot to block' : 'slots to block'}
              </span>
            )}
            {removedCount > 0 && (
              <span className="inline-flex items-center gap-1.5 text-rose-700 dark:text-rose-400">
                <Minus className="size-4" aria-hidden="true" />
                {removedCount}{' '}
                {removedCount === 1 ? 'slot to unblock' : 'slots to unblock'}
              </span>
            )}
          </div>
        )}
        <button
          type="button"
          onClick={save}
          disabled={!changed || saving}
          className="rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-60"
        >
          {saving
            ? 'Saving...'
            : `Save blocks (${selectedIds.length} selected)`}
        </button>
      </div>
    </div>
  );
}
