'use client';

import { useState, useTransition } from 'react';
import { LoaderCircle } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatItalianDate, formatItalianDateTime } from '@/lib/date';
import {
  checkMissingTimeslots,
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
  const [values, setValues] = useState<FormValues>({
    ...currentRange,
    startHour: String(currentRange.startHour),
    endHour: String(currentRange.endHour),
  });
  const [preview, setPreview] = useState<Preview | null>(null);
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();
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
    setValues((current) => ({ ...current, [field]: value }));
    setPreview(null);
    setError('');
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
                <p className="text-sm font-medium">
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
          <h3 className="font-semibold">Proposed range</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Change any boundary, then generate a read-only preview.
          </p>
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
            <Button type="submit" disabled={isPending}>
              {isPending && <LoaderCircle className="size-4 animate-spin" />}
              Preview changes
            </Button>
          </form>
          {error && (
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

            <div className="rounded-xl border bg-card p-5">
              <h2 className="font-semibold">Data in timeslots to be removed</h2>
              {preview.affected.length === 0 ? (
                <p className="mt-4 text-sm text-muted-foreground">
                  No removed timeslots contain availability, interviews, blocks,
                  or masks.
                </p>
              ) : (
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
                              <time
                                dateTime={slot.startingFrom.toISOString()}
                                className="text-sm font-medium"
                              >
                                {formatItalianDateTime(slot.startingFrom)}
                              </time>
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
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              Dry run only. This proposed range has not been applied.
            </p>
          </section>
        )}
      </section>
    </div>
  );
}
