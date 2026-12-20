'use client';

import { useState, useTransition } from 'react';
import { ExternalLink, LoaderCircle, Pencil, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DashboardLink } from '@/components/dashboard/DashboardLink';
import { useTimeslotFocus } from '@/components/dashboard/TimeslotFocusProvider';
import { formatItalianDate, formatItalianDateTime } from '@/lib/date';
import {
  checkMissingTimeslots,
  applyTimeslotRange,
  previewTimeslotRange,
  restoreMissingTimeslots,
} from '@/lib/actions/timeslotManagement';
import type { TimeslotRange } from '@/lib/timeslotRange';

type Preview = Extract<
  Awaited<ReturnType<typeof previewTimeslotRange>>,
  { success: true }
>;

type FormValues = Omit<TimeslotRange, 'startHour' | 'endHour'> & {
  startHour: string;
  endHour: string;
};

export function TimeslotManagementClient({
  rid,
  currentRange,
  currentSlotCount,
  initialMissing,
}: {
  rid: string;
  currentRange: TimeslotRange;
  currentSlotCount: number;
  initialMissing: Date[];
}) {
  const router = useRouter();
  const { focusTimeslot, getRangeDraft, saveRangeDraft, clearRangeDraft } =
    useTimeslotFocus();
  const savedRangeDraft = getRangeDraft(rid);
  const [values, setValues] = useState<FormValues>({
    ...(savedRangeDraft?.values ?? currentRange),
    startHour: String(
      savedRangeDraft?.values.startHour ?? currentRange.startHour
    ),
    endHour: String(savedRangeDraft?.values.endHour ?? currentRange.endHour),
  });
  const rangeMatchesCurrent =
    values.startDate === currentRange.startDate &&
    values.endDate === currentRange.endDate &&
    values.startHour === String(currentRange.startHour) &&
    values.endHour === String(currentRange.endHour);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [isEditingRange, setIsEditingRange] = useState(
    savedRangeDraft?.isEditing ?? false
  );
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();
  const [isApplying, startApplyTransition] = useTransition();
  const [missing, setMissing] = useState<Date[] | null>(initialMissing);
  const [checkError, setCheckError] = useState('');
  const [isChecking, startCheckTransition] = useTransition();
  const [isRestoring, startRestoreTransition] = useTransition();
  const affectedAvailability =
    preview?.affected.filter((slot) => slot.recruiters.length > 0) ?? [];
  const affectedInterviews =
    preview?.affected.filter((slot) => slot.candidates.length > 0) ?? [];
  const affectedBlocked =
    preview?.affected.filter((slot) => slot.adminBlocked || slot.masked) ?? [];

  function checkCurrentRange() {
    setCheckError('');
    startCheckTransition(async () => {
      try {
        const result = await checkMissingTimeslots(rid, {
          startHour: currentRange.startHour,
          endHour: currentRange.endHour,
        });
        if (result.success) setMissing(result.missing);
        else setCheckError(result.error);
      } catch {
        setCheckError('Could not check the current timeslots.');
      }
    });
  }

  function restoreCurrentRange() {
    setCheckError('');
    startRestoreTransition(async () => {
      try {
        const result = await restoreMissingTimeslots(rid, {
          startHour: currentRange.startHour,
          endHour: currentRange.endHour,
        });
        if (!result.success) {
          setCheckError(result.error);
          return;
        }
        setMissing([]);
        setPreview(null);
        toast.success(`${result.restored} timeslots restored.`);
        router.refresh();
      } catch {
        setCheckError('Could not restore the missing timeslots.');
      }
    });
  }

  function updateValue(field: keyof FormValues, value: string) {
    setValues((current) => {
      const next = { ...current, [field]: value };
      saveRangeDraft(rid, {
        values: {
          startDate: next.startDate,
          endDate: next.endDate,
          startHour: Number(next.startHour),
          endHour: Number(next.endHour),
        },
        isEditing: true,
      });
      return next;
    });
    setPreview(null);
    setError('');
  }

  function toggleRangeEditor() {
    const nextIsEditing = !isEditingRange;
    setIsEditingRange(nextIsEditing);
    saveRangeDraft(rid, {
      values: {
        startDate: values.startDate,
        endDate: values.endDate,
        startHour: Number(values.startHour),
        endHour: Number(values.endHour),
      },
      isEditing: nextIsEditing,
    });
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPreview(null);
    setError('');

    startTransition(async () => {
      try {
        const result = await previewTimeslotRange(rid, {
          startDate: values.startDate,
          endDate: values.endDate,
          startHour: Number(values.startHour),
          endHour: Number(values.endHour),
        });
        if (result.success) setPreview(result);
        else setError(result.error);
      } catch {
        setError('Could not generate the preview. Please try again.');
      }
    });
  }

  function applyProposedRange() {
    if (!preview || preview.affected.length > 0) return;
    setError('');
    startApplyTransition(async () => {
      try {
        const result = await applyTimeslotRange(rid, {
          startDate: values.startDate,
          endDate: values.endDate,
          startHour: Number(values.startHour),
          endHour: Number(values.endHour),
        });
        if (!result.success) {
          const message =
            result.error ?? 'Could not apply the timeslot changes.';
          setError(message);
          toast.error(message);
          return;
        }
        setPreview(null);
        clearRangeDraft(rid);
        toast.success(
          `Timeslot range updated: ${result.additionCount} added, ${result.removalCount} removed.`
        );
        router.refresh();
      } catch {
        setError('Could not apply the timeslot changes.');
        toast.error('Could not apply the timeslot changes.');
      }
    });
  }

  return (
    <div className="space-y-6">
      <section className="rounded-xl border bg-card p-5">
        <h2 className="font-semibold">Current session</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <div>
            <p className="text-xs text-muted-foreground">Date range</p>
            <p className="mt-1 font-medium">
              {formatItalianDate(
                new Date(`${currentRange.startDate}T00:00:00`)
              )}
              {' – '}
              {formatItalianDate(new Date(`${currentRange.endDate}T00:00:00`))}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Daily hours</p>
            <p className="mt-1 font-medium">
              {String(currentRange.startHour).padStart(2, '0')}:00 –{' '}
              {String(currentRange.endHour).padStart(2, '0')}:00
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Existing timeslots</p>
            <p className="mt-1 font-medium">{currentSlotCount}</p>
          </div>
        </div>
        <p className="mt-4 text-xs text-muted-foreground">
          Daily hours are inferred from existing timeslots. The preview also
          identifies any missing timeslots inside the proposed range.
        </p>
      </section>

      <section className="space-y-5 rounded-xl border-2 border-primary/20 bg-card p-5">
        <header>
          <h2 className="text-lg font-semibold">Manage timeslots</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Use these tools to restore missing timeslots or preview changes to
            the session range. Restoring missing timeslots writes to the
            database; changing the session range is currently a preview only.
          </p>
        </header>

        <section className="rounded-lg border p-4">
          <h3 className="font-semibold">
            Missing timeslots in the current session
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            The check uses the start and end dates stored for this recruitment
            session and the earliest and latest hours found among its existing
            timeslots. It then verifies that every hourly timeslot in that date
            and time range exists.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button
              type="button"
              variant="outline"
              disabled={isChecking || isRestoring}
              onClick={checkCurrentRange}
            >
              {isChecking && <LoaderCircle className="size-4 animate-spin" />}
              Check timeslots
            </Button>
          </div>
          {checkError && (
            <p className="mt-3 text-sm text-destructive" role="alert">
              {checkError}
            </p>
          )}
          {missing === null ? (
            <p className="mt-4 text-sm text-muted-foreground">
              Check the selected hours to see which timeslots are missing.
            </p>
          ) : missing.length === 0 ? (
            <p className="mt-4 text-sm text-emerald-700 dark:text-emerald-400">
              Every hourly timeslot exists for all dates stored in the
              recruitment session, from the earliest to the latest hour found in
              its existing timeslots.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="inline-flex items-center rounded-full border border-destructive/30 bg-destructive/10 px-3 py-1 text-sm font-semibold text-destructive">
                  {missing.length} missing timeslots
                </p>
                <Button
                  type="button"
                  disabled={isChecking || isRestoring}
                  onClick={restoreCurrentRange}
                >
                  {isRestoring && (
                    <LoaderCircle className="size-4 animate-spin" />
                  )}
                  Restore missing timeslots
                </Button>
              </div>
              <ul className="max-h-64 space-y-1 overflow-y-auto rounded-lg border p-3">
                {missing.map((date, index) => (
                  <li
                    key={`${date.toISOString()}-${index}`}
                    className="text-sm"
                  >
                    <time dateTime={date.toISOString()}>
                      {formatItalianDateTime(date)}
                    </time>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <section className="rounded-lg border p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-semibold">Proposed range</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Adjust the recruitment dates or daily hours, then preview the
                timeslot changes.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              aria-expanded={isEditingRange}
              onClick={toggleRangeEditor}
            >
              {isEditingRange ? (
                <X className="size-4" aria-hidden="true" />
              ) : (
                <Pencil className="size-4" aria-hidden="true" />
              )}
              {isEditingRange ? 'Close range editor' : 'Edit session range'}
            </Button>
          </div>
          {isEditingRange && (
            <form onSubmit={submit} className="mt-4 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <label className="space-y-1.5 text-sm font-medium">
                  <span>Start date</span>
                  <Input
                    type="date"
                    lang="it-IT"
                    required
                    disabled={isPending}
                    value={values.startDate}
                    onChange={(event) =>
                      updateValue('startDate', event.target.value)
                    }
                  />
                </label>
                <label className="space-y-1.5 text-sm font-medium">
                  <span>End date</span>
                  <Input
                    type="date"
                    lang="it-IT"
                    required
                    disabled={isPending}
                    value={values.endDate}
                    onChange={(event) =>
                      updateValue('endDate', event.target.value)
                    }
                  />
                </label>
                <label className="space-y-1.5 text-sm font-medium">
                  <span>First daily hour</span>
                  <Input
                    type="number"
                    min={0}
                    max={23}
                    step={1}
                    required
                    disabled={isPending}
                    value={values.startHour}
                    onChange={(event) =>
                      updateValue('startHour', event.target.value)
                    }
                  />
                </label>
                <label className="space-y-1.5 text-sm font-medium">
                  <span>Last daily hour</span>
                  <Input
                    type="number"
                    min={0}
                    max={23}
                    step={1}
                    required
                    disabled={isPending}
                    value={values.endHour}
                    onChange={(event) =>
                      updateValue('endHour', event.target.value)
                    }
                  />
                </label>
              </div>
              <Button type="submit" disabled={isPending || rangeMatchesCurrent}>
                {isPending && <LoaderCircle className="size-4 animate-spin" />}
                Preview changes
              </Button>
            </form>
          )}
          {isEditingRange && rangeMatchesCurrent && (
            <p className="mt-3 text-xs text-muted-foreground">
              Change at least one date or hour to preview the proposed range.
            </p>
          )}
          {isEditingRange && error && (
            <p className="mt-3 text-sm text-destructive" role="alert">
              {error}
            </p>
          )}
        </section>

        {preview && (
          <section className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2" aria-live="polite">
              <div className="rounded-xl border bg-card p-5">
                <p className="text-sm text-muted-foreground">Timeslots added</p>
                <p className="mt-1 text-3xl font-semibold text-emerald-700 dark:text-emerald-400">
                  +{preview.additionCount}
                </p>
              </div>
              <div className="rounded-xl border bg-card p-5">
                <p className="text-sm text-muted-foreground">
                  Timeslots removed
                </p>
                <p className="mt-1 text-3xl font-semibold text-destructive">
                  −{preview.removalCount}
                </p>
              </div>
            </div>

            {preview.affected.length === 0 && (
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-emerald-600/30 bg-emerald-500/10 p-4 text-emerald-800 dark:text-emerald-300">
                <p className="text-sm font-medium">
                  No conflicts found. These changes can be applied safely.
                </p>
                <Button
                  type="button"
                  disabled={isApplying}
                  onClick={applyProposedRange}
                >
                  {isApplying && (
                    <LoaderCircle className="size-4 animate-spin" />
                  )}
                  Apply changes
                </Button>
              </div>
            )}

            {error && (
              <p className="text-sm text-destructive" role="alert">
                {error}
              </p>
            )}

            {preview.affected.length > 0 && (
              <div className="rounded-xl border bg-card p-5">
                <h2 className="font-semibold">
                  Data in timeslots to be removed
                </h2>
                <div className="mt-4 grid gap-4 lg:grid-cols-3">
                  {[
                    {
                      title: 'Recruiter availability',
                      slots: affectedAvailability,
                      empty: 'No recruiter availability in removed timeslots.',
                      content: (slot: (typeof preview.affected)[number]) =>
                        slot.recruiters.join(', '),
                    },
                    {
                      title: 'Scheduled interviews',
                      slots: affectedInterviews,
                      empty: 'No scheduled interviews in removed timeslots.',
                      content: (slot: (typeof preview.affected)[number]) =>
                        slot.candidates.join(', '),
                    },
                    {
                      title: 'Blocked or masked timeslots',
                      slots: affectedBlocked,
                      empty:
                        'No blocked or masked timeslots are being removed.',
                      content: (slot: (typeof preview.affected)[number]) =>
                        [
                          slot.adminBlocked && 'Blocked',
                          slot.masked && 'Masked',
                        ]
                          .filter(Boolean)
                          .join(' · '),
                    },
                  ].map((column) => (
                    <section
                      key={column.title}
                      className="min-w-0 rounded-lg border p-3"
                    >
                      <h3 className="font-medium">
                        {column.title}{' '}
                        <Badge variant="secondary">{column.slots.length}</Badge>
                      </h3>
                      {column.slots.length === 0 ? (
                        <p className="mt-3 text-sm text-muted-foreground">
                          {column.empty}
                        </p>
                      ) : (
                        <ul className="mt-3 max-h-[34rem] space-y-2 overflow-y-auto">
                          {column.slots.map((slot) => (
                            <li
                              key={slot.id}
                              className="rounded-md bg-muted/40 p-2"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <time
                                  dateTime={slot.startingFrom.toISOString()}
                                  className="text-sm font-medium"
                                >
                                  {formatItalianDateTime(slot.startingFrom)}
                                </time>
                                <Button
                                  asChild
                                  type="button"
                                  size="icon"
                                  variant="ghost"
                                  className="size-7 shrink-0"
                                  aria-label="View conflict in availability overview"
                                >
                                  <DashboardLink
                                    href="/availability"
                                    onClick={() => focusTimeslot(slot.id)}
                                  >
                                    <ExternalLink
                                      className="size-3.5"
                                      aria-hidden="true"
                                    />
                                  </DashboardLink>
                                </Button>
                              </div>
                              <p className="mt-1 break-all font-mono text-[11px] text-muted-foreground">
                                {slot.id}
                              </p>
                              <p className="mt-1 text-sm">
                                {column.content(slot)}
                              </p>
                            </li>
                          ))}
                        </ul>
                      )}
                    </section>
                  ))}
                </div>
              </div>
            )}
            {preview.affected.length > 0 && (
              <div
                className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-900 dark:text-amber-200"
                role="alert"
              >
                <p>
                  This range cannot be applied while conflicts remain. Resolve
                  the listed recruiter availability, scheduled interviews,
                  blocks, or masks, then generate a new preview before applying
                  the change.
                </p>
              </div>
            )}
          </section>
        )}
      </section>
    </div>
  );
}
