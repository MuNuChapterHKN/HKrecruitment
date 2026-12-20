'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { AlertTriangle, Minus, Plus, Shield } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { TimeslotPeek } from './page';
import { AvailabilitiesTable } from './AvailabilitiesTable';

type AvailabilityClientProps = {
  timeslots: TimeslotPeek[];
  isPlatformAdmin: boolean;
  onSubmitAction?: (
    slots: TimeslotPeek[],
    allowPastChanges: boolean
  ) => Promise<{ success: boolean; error?: string }>;
};

export function AvailabilityClient({
  timeslots,
  isPlatformAdmin,
  onSubmitAction,
}: AvailabilityClientProps) {
  const router = useRouter();
  const [now, setNow] = useState<number | null>(null);
  const [allowPastChanges, setAllowPastChanges] = useState(false);
  const [adminControlsOpen, setAdminControlsOpen] = useState(false);
  const [selectedSlots, setSelectedSlots] = useState<TimeslotPeek[]>(timeslots);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    setSelectedSlots(timeslots);
  }, [timeslots]);

  async function handleSubmit() {
    if (!onSubmitAction) return;

    try {
      setIsSubmitting(true);
      const activeSlots = selectedSlots.filter((slot) => slot.active);
      const result = await onSubmitAction(activeSlots, allowPastChanges);

      if (result.success) {
        toast.success('Availability submitted successfully!');
        router.refresh();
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

  function toggleAdminControls() {
    if (adminControlsOpen && pendingPastAdditions) return;

    if (adminControlsOpen) setAllowPastChanges(false);
    setAdminControlsOpen((open) => !open);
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
  const removedPastCount = timeslots.filter(
    (slot) =>
      slot.active &&
      slot.startingFrom.getTime() < now &&
      !currentActiveIdSet.has(slot.id)
  ).length;
  const blockedAvailabilityCount = selectedSlots.filter(
    (slot) => slot.active && slot.adminBlocked
  ).length;
  const pendingPastAdditions = timeslots.some(
    (slot) =>
      !slot.active &&
      now !== null &&
      slot.startingFrom.getTime() < now &&
      currentActiveIdSet.has(slot.id)
  );

  return (
    <div className="flex flex-col items-center gap-4">
      <header className="flex w-full items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Interview availability
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Select your weekly availability for interviews.
          </p>
        </div>
        {isPlatformAdmin && (
          <button
            type="button"
            aria-label={
              adminControlsOpen ? 'Close admin controls' : 'Open admin controls'
            }
            aria-pressed={adminControlsOpen}
            aria-controls="availability-admin-controls"
            title={
              pendingPastAdditions
                ? 'Save or remove pending past-slot additions before closing admin controls'
                : adminControlsOpen
                  ? 'Close admin controls'
                  : 'Open admin controls'
            }
            disabled={adminControlsOpen && pendingPastAdditions}
            onClick={toggleAdminControls}
            className={`inline-flex size-9 shrink-0 items-center justify-center rounded-md border transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${adminControlsOpen ? 'border-primary bg-primary text-primary-foreground' : 'bg-background hover:bg-muted/50'}`}
          >
            <Shield className="size-4" aria-hidden="true" />
          </button>
        )}
      </header>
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
        restrictPastSelection
        currentTime={now}
        allowPastSelection={isPlatformAdmin && allowPastChanges}
      />
      <div className="flex flex-col items-center gap-2">
        {removedPastCount > 0 && (
          <div
            role="alert"
            className="flex max-w-3xl items-start gap-3 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100"
          >
            <AlertTriangle
              className="mt-0.5 size-4 shrink-0"
              aria-hidden="true"
            />
            <p>
              <span className="font-semibold">
                Irreversible change: {removedPastCount}{' '}
                {removedPastCount === 1
                  ? 'past availability slot will be removed.'
                  : 'past availability slots will be removed.'}
              </span>{' '}
              Once saved, this availability cannot be added again because the
              timeslot is in the past.
            </p>
          </div>
        )}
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
      {isPlatformAdmin && (
        <section
          id="availability-admin-controls"
          className="w-full max-w-3xl space-y-3"
          hidden={!adminControlsOpen}
        >
          <div className="space-y-3 rounded-md border p-4">
            <div className="flex items-center justify-between gap-4">
              <div className="space-y-1">
                <Label
                  htmlFor="allow-past-availability"
                  className="font-medium"
                >
                  Allow changes to past timeslots
                </Label>
                <p className="text-sm text-muted-foreground">
                  Let platform admins add or remove availability for slots that
                  have already started.
                </p>
              </div>
              <Switch
                id="allow-past-availability"
                checked={allowPastChanges}
                disabled={pendingPastAdditions || isSubmitting}
                onCheckedChange={setAllowPastChanges}
              />
            </div>
            {pendingPastAdditions && (
              <p className="text-sm text-muted-foreground">
                Save or discard the pending past-slot additions before disabling
                this option.
              </p>
            )}
            {allowPastChanges && (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100"
              >
                <AlertTriangle
                  className="mt-0.5 size-4 shrink-0"
                  aria-hidden="true"
                />
                <p>
                  Past-slot editing is enabled. Changes can alter historical
                  availability; review the calendar and change summary carefully
                  before saving.
                </p>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
