'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { AlertTriangle, Minus, Plus } from 'lucide-react';
import { TimeslotPeek } from './page';
import { AvailabilitiesTable } from './AvailabilitiesTable';

type AvailabilityClientProps = {
  timeslots: TimeslotPeek[];
  onSubmitAction?: (
    slots: TimeslotPeek[]
  ) => Promise<{ success: boolean; error?: string }>;
};

export function AvailabilityClient({
  timeslots,
  onSubmitAction,
}: AvailabilityClientProps) {
  const [selectedSlots, setSelectedSlots] = useState<TimeslotPeek[]>(timeslots);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit() {
    if (!onSubmitAction) return;

    try {
      setIsSubmitting(true);
      const activeSlots = selectedSlots.filter((slot) => slot.active);
      const result = await onSubmitAction(activeSlots);

      if (result.success) {
        toast.success('Availability submitted successfully!');
      } else {
        toast.error(result.error || 'Failed to submit availability');
      }
    } catch (error) {
      console.error(error);
      toast.error('An unexpected error occurred');
    } finally {
      setIsSubmitting(false);
    }
  }

  const activeCount = selectedSlots.filter((slot) => slot.active).length;

  const initialActiveIds = timeslots
    .filter((slot) => slot.active)
    .map((slot) => slot.id)
    .sort();
  const currentActiveIds = selectedSlots
    .filter((slot) => slot.active)
    .map((slot) => slot.id)
    .sort();

  const hasChanges =
    initialActiveIds.length !== currentActiveIds.length ||
    initialActiveIds.some((id, index) => id !== currentActiveIds[index]);
  const initialActiveIdSet = new Set(initialActiveIds);
  const currentActiveIdSet = new Set(currentActiveIds);
  const addedCount = currentActiveIds.filter(
    (id) => !initialActiveIdSet.has(id)
  ).length;
  const removedCount = initialActiveIds.filter(
    (id) => !currentActiveIdSet.has(id)
  ).length;
  const blockedAvailabilityCount = selectedSlots.filter(
    (slot) => slot.active && slot.adminBlocked
  ).length;

  return (
    <div className="flex flex-col items-center gap-4">
      {blockedAvailabilityCount > 0 && (
        <div
          role="alert"
          className="flex w-full items-start gap-3 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100"
        >
          <AlertTriangle
            className="mt-0.5 size-4 shrink-0"
            aria-hidden="true"
          />
          <p>
            <span className="font-semibold">
              {blockedAvailabilityCount}{' '}
              {blockedAvailabilityCount === 1
                ? 'availability selection is'
                : 'availability selections are'}{' '}
              on administrator-blocked timeslots.
            </span>{' '}
            Click the affected cells in the calendar to remove these selections,
            then save your changes to resolve the conflict.
          </p>
        </div>
      )}
      <AvailabilitiesTable
        timeslots={timeslots}
        onSelectionChange={setSelectedSlots}
      />

      <div className="flex flex-col items-center gap-2">
        {hasChanges && (
          <div
            aria-live="polite"
            className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-sm"
          >
            <span className="font-medium">Changes to save:</span>
            {addedCount > 0 && (
              <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
                <Plus className="size-4" aria-hidden="true" />
                {addedCount} {addedCount === 1 ? 'slot to add' : 'slots to add'}
              </span>
            )}
            {removedCount > 0 && (
              <span className="inline-flex items-center gap-1.5 text-rose-700 dark:text-rose-400">
                <Minus className="size-4" aria-hidden="true" />
                {removedCount}{' '}
                {removedCount === 1 ? 'slot to remove' : 'slots to remove'}
              </span>
            )}
          </div>
        )}
        <button
          className="px-4 py-2 bg-black text-white rounded-md text-sm disabled:opacity-60"
          onClick={handleSubmit}
          disabled={isSubmitting || !hasChanges}
        >
          {isSubmitting ? 'Saving...' : `Submit (${activeCount} selected)`}
        </button>

        {!hasChanges && !isSubmitting && (
          <p className="text-sm text-gray-500">
            Your availability is already up to date.
          </p>
        )}
      </div>
    </div>
  );
}
