'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { AvailabilitiesTable } from '@/app/dashboard/[rid]/me/availability/AvailabilitiesTable';
import type { TimeslotPeek } from '@/app/dashboard/[rid]/me/availability/page';

type BlockedTimeslotsClientProps = {
  timeslots: TimeslotPeek[];
  conflicts: Record<string, string[]>;
  onSubmitAction: (
    timeslotIds: string[]
  ) => Promise<{ success: boolean; error?: string }>;
};

export function BlockedTimeslotsClient({
  timeslots,
  conflicts,
  onSubmitAction,
}: BlockedTimeslotsClientProps) {
  const [selected, setSelected] = useState(timeslots);
  const [saving, setSaving] = useState(false);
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

  async function save() {
    setSaving(true);
    try {
      const result = await onSubmitAction(selectedIds);
      if (result.success) {
        toast.success('Blocked timeslots saved');
        window.location.reload();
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
      <AvailabilitiesTable
        timeslots={timeslots}
        onSelectionChange={setSelected}
        adminMode
        conflicts={conflicts}
      />
      <button
        type="button"
        onClick={save}
        disabled={!changed || saving}
        className="rounded-md bg-black px-4 py-2 text-sm text-white disabled:opacity-60"
      >
        {saving ? 'Saving...' : `Save blocks (${selectedIds.length} selected)`}
      </button>
    </div>
  );
}
