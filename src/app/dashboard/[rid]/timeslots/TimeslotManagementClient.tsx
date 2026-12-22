'use client';
import { useTranslations } from 'next-intl';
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
  const tMessages = useTranslations('TimeslotManagement');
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
        toast.success(
          tMessages('timeslotsRestored', { count: result.restored })
        );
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
          tMessages('timeslotRangeUpdated', {
            added: result.additionCount,
            removed: result.removalCount,
          })
        );
        router.refresh();
      } catch {
        const message = tMessages('couldNotApplyTheTimeslotChanges');
        setError(message);
        toast.error(message);
        toast.error(tMessages('couldNotApplyTheTimeslotChanges'));
      }
    });
  }

  return (
    <div className="space-y-6">
      <section className="rounded-xl border bg-card p-5">
        <h2 className="font-semibold">{tMessages('currentSession')}</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <div>
            <p className="text-xs text-muted-foreground">
              {tMessages('dateRange')}
            </p>
            <p className="mt-1 font-medium">
              {formatItalianDate(
                new Date(`${currentRange.startDate}T00:00:00`)
              )}
              {' – '}
              {formatItalianDate(new Date(`${currentRange.endDate}T00:00:00`))}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">
              {tMessages('dailyHours')}
            </p>
            <p className="mt-1 font-medium">
              {String(currentRange.startHour).padStart(2, '0')}
              :00 – {String(currentRange.endHour).padStart(2, '0')}
              :00{' '}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">
              {tMessages('existingTimeslots')}
            </p>
            <p className="mt-1 font-medium">{currentSlotCount}</p>
          </div>
        </div>
        <p className="mt-4 text-xs text-muted-foreground">
          {tMessages('dailyHoursInferenceDescription')}{' '}
        </p>
      </section>

      <section className="space-y-5 rounded-xl border-2 border-primary/20 bg-card p-5">
        <header>
          <h2 className="text-lg font-semibold">
            {tMessages('manageTimeslots')}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {tMessages('timeslotManagementDescription')}{' '}
          </p>
        </header>

        <section className="rounded-lg border p-4">
          <h3 className="font-semibold">
            {tMessages('missingTimeslotsInTheCurrentSession')}{' '}
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {tMessages('timeslotCompletenessCheckDescription')}{' '}
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button
              type="button"
              variant="outline"
              disabled={isChecking || isRestoring}
              onClick={checkCurrentRange}
            >
              {isChecking && <LoaderCircle className="size-4 animate-spin" />}
              {tMessages('checkTimeslots')}{' '}
            </Button>
          </div>
          {checkError && (
            <p className="mt-3 text-sm text-destructive" role="alert">
              {checkError}
            </p>
          )}
          {missing === null ? (
            <p className="mt-4 text-sm text-muted-foreground">
              {tMessages('missingTimeslotsCheckPrompt')}{' '}
            </p>
          ) : missing.length === 0 ? (
            <p className="mt-4 text-sm text-emerald-700 dark:text-emerald-400">
              {tMessages('allExpectedTimeslotsExist')}{' '}
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="inline-flex items-center rounded-full border border-destructive/30 bg-destructive/10 px-3 py-1 text-sm font-semibold text-destructive">
                  {missing.length} {tMessages('missingTimeslots')}{' '}
                </p>
                <Button
                  type="button"
                  disabled={isChecking || isRestoring}
                  onClick={restoreCurrentRange}
                >
                  {isRestoring && (
                    <LoaderCircle className="size-4 animate-spin" />
                  )}
                  {tMessages('restoreMissingTimeslots')}{' '}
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
              <h3 className="font-semibold">{tMessages('proposedRange')}</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                {tMessages('proposedRangeInstructions')}{' '}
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
              {isEditingRange
                ? tMessages('closeRangeEditor')
                : tMessages('editSessionRange')}
            </Button>
          </div>
          {isEditingRange && (
            <form onSubmit={submit} className="mt-4 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <label className="space-y-1.5 text-sm font-medium">
                  <span>{tMessages('startDate')}</span>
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
                  <span>{tMessages('endDate')}</span>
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
                  <span>{tMessages('firstDailyHour')}</span>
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
                  <span>{tMessages('lastDailyHour')}</span>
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
                {tMessages('previewChanges')}{' '}
              </Button>
            </form>
          )}
          {isEditingRange && rangeMatchesCurrent && (
            <p className="mt-3 text-xs text-muted-foreground">
              {tMessages('proposedRangeUnchanged')}{' '}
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
                <p className="text-sm text-muted-foreground">
                  {tMessages('timeslotsAdded')}
                </p>
                <p className="mt-1 text-3xl font-semibold text-emerald-700 dark:text-emerald-400">
                  {'+'}
                  {preview.additionCount}
                </p>
              </div>
              <div className="rounded-xl border bg-card p-5">
                <p className="text-sm text-muted-foreground">
                  {tMessages('timeslotsRemoved')}{' '}
                </p>
                <p className="mt-1 text-3xl font-semibold text-destructive">
                  {'−'}
                  {preview.removalCount}
                </p>
              </div>
            </div>

            {preview.affected.length === 0 && (
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-emerald-600/30 bg-emerald-500/10 p-4 text-emerald-800 dark:text-emerald-300">
                <p className="text-sm font-medium">
                  {tMessages(
                    'noConflictsFoundTheseChangesCanBeAppliedSafely'
                  )}{' '}
                </p>
                <Button
                  type="button"
                  disabled={isApplying}
                  onClick={applyProposedRange}
                >
                  {isApplying && (
                    <LoaderCircle className="size-4 animate-spin" />
                  )}
                  {tMessages('applyChanges')}{' '}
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
                  {tMessages('dataInTimeslotsToBeRemoved')}{' '}
                </h2>
                <div className="mt-4 grid gap-4 lg:grid-cols-3">
                  {[
                    {
                      title: tMessages('recruiterAvailabilityColumn'),
                      slots: affectedAvailability,
                      empty: tMessages(
                        'noRecruiterAvailabilityInRemovedTimeslots'
                      ),
                      content: (slot: (typeof preview.affected)[number]) =>
                        slot.recruiters.join(', '),
                    },
                    {
                      title: tMessages('scheduledInterviewsColumn'),
                      slots: affectedInterviews,
                      empty: tMessages(
                        'noScheduledInterviewsInRemovedTimeslots'
                      ),
                      content: (slot: (typeof preview.affected)[number]) =>
                        slot.candidates.join(', '),
                    },
                    {
                      title: tMessages('blockedOrMaskedTimeslotsColumn'),
                      slots: affectedBlocked,
                      empty: tMessages(
                        'noBlockedOrMaskedTimeslotsAreBeingRemoved'
                      ),
                      content: (slot: (typeof preview.affected)[number]) =>
                        [
                          slot.adminBlocked && tMessages('blocked'),
                          slot.masked && tMessages('masked'),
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
                                  aria-label={tMessages(
                                    'viewConflictInAvailabilityOverview'
                                  )}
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
                <p>{tMessages('rangeConflictsMustBeResolved')} </p>
              </div>
            )}
          </section>
        )}
      </section>
    </div>
  );
}
