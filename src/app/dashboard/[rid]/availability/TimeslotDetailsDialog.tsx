'use client';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { Calendar, CalendarX, Check, Copy } from 'lucide-react';
import { toast } from 'sonner';
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Can,
} from '@/components';
import { DashboardLink } from '@/components/dashboard/DashboardLink';
import { getMeetingLink } from '@/lib/utils';
import { useTimeslotFocus } from '@/components/dashboard/TimeslotFocusProvider';
import type { TimeslotWithAvailability } from './AggregatedAvailabilityTable';

type TimeslotDetailsDialogProps = {
  timeslot: TimeslotWithAvailability | null;
  onClose: () => void;
};

export function TimeslotDetailsDialog({
  timeslot,
  onClose,
}: TimeslotDetailsDialogProps) {
  const tMessages = useTranslations('Availability');
  const { focusTimeslot } = useTimeslotFocus();
  const [copied, setCopied] = useState(false);
  const resetCopyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (resetCopyTimer.current) clearTimeout(resetCopyTimer.current);
    },
    []
  );

  const interviewersInMeeting = new Set(
    timeslot?.interviews.flatMap((interview) => interview.interviewers) ?? []
  );
  const effectiveRecruiters = timeslot
    ? timeslot.totalUsers -
      timeslot.firstTimeUsers +
      Number(timeslot.firstTimeUsers > 0)
    : 0;

  async function copySlotId() {
    if (!timeslot) return;

    try {
      await navigator.clipboard.writeText(timeslot.id);
      setCopied(true);
      if (resetCopyTimer.current) clearTimeout(resetCopyTimer.current);
      resetCopyTimer.current = setTimeout(() => {
        setCopied(false);
        resetCopyTimer.current = null;
      }, 2000);
    } catch {
      toast.error(tMessages('couldNotCopyTheSlotId'));
    }
  }

  function closeDialog() {
    setCopied(false);
    if (resetCopyTimer.current) clearTimeout(resetCopyTimer.current);
    resetCopyTimer.current = null;
    onClose();
  }

  return (
    <Dialog
      open={timeslot !== null}
      onOpenChange={(open) => !open && closeDialog()}
    >
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        {timeslot && (
          <>
            <DialogHeader>
              <DialogTitle>{tMessages('timeslotDetails')}</DialogTitle>
              <DialogDescription>
                {tMessages.rich('timeslotDateTime', {
                  date: timeslot.startingFrom.toLocaleDateString('it-IT', {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  }),
                  timeValue: timeslot.startingFrom.toLocaleTimeString('it-IT', {
                    hour: '2-digit',
                    minute: '2-digit',
                  }),
                  time: (chunks) => (
                    <span className="tabular-nums">{chunks}</span>
                  ),
                })}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-5 text-sm">
              <section className="space-y-2">
                <h3 className="font-medium">{tMessages('status')}</h3>
                <div className="flex flex-wrap gap-2">
                  {timeslot.adminBlocked && (
                    <Badge
                      variant="secondary"
                      className={
                        timeslot.adminBlockConflict
                          ? 'bg-red-600 text-white'
                          : 'bg-amber-400 text-black'
                      }
                    >
                      {timeslot.adminBlockConflict
                        ? tMessages('adminBlockConflictBadge')
                        : tMessages('blockedByAdministrator')}
                    </Badge>
                  )}
                  {timeslot.blockedBy.length > 0 && (
                    <Badge
                      variant="secondary"
                      className="bg-slate-200 text-slate-900 dark:bg-slate-700 dark:text-slate-100"
                    >
                      {tMessages('pendingCandidateReservation')}{' '}
                    </Badge>
                  )}
                  {timeslot.interviews.length > 0 && (
                    <Badge
                      variant="secondary"
                      className="bg-blue-500 text-white"
                    >
                      {tMessages('interviewScheduled')}{' '}
                    </Badge>
                  )}
                  {timeslot.totalUsers > 0 && (
                    <Badge
                      variant="secondary"
                      className={
                        effectiveRecruiters >= 2
                          ? 'bg-green-600 text-white'
                          : 'bg-red-400 text-white'
                      }
                    >
                      {effectiveRecruiters >= 2
                        ? tMessages('recruiterCoverageAvailable')
                        : tMessages('recruiterCoverageLimited')}
                    </Badge>
                  )}
                  {!timeslot.adminBlocked &&
                    timeslot.blockedBy.length === 0 &&
                    timeslot.interviews.length === 0 &&
                    timeslot.totalUsers === 0 && (
                      <Badge variant="outline">
                        {tMessages('noAvailability')}
                      </Badge>
                    )}
                </div>
                {timeslot.adminBlocked && (
                  <p className="text-muted-foreground">
                    {timeslot.adminBlockConflict
                      ? tMessages('adminBlockConflictDescription')
                      : tMessages('adminBlockDescription')}
                  </p>
                )}
              </section>

              <section className="space-y-2 border-t pt-4">
                <h3 className="font-medium">
                  {tMessages('recruiterAvailabilityHeading', {
                    count: timeslot.totalUsers,
                  })}
                </h3>
                {timeslot.userNames.length > 0 ? (
                  <ul className="space-y-2">
                    {timeslot.userNames.map((name, index) => (
                      <li
                        key={`${name}-${index}`}
                        className="flex flex-wrap items-center gap-2"
                      >
                        <span
                          className={
                            timeslot.firstTimeUserNames.includes(name)
                              ? 'font-semibold'
                              : undefined
                          }
                        >
                          {name}
                        </span>
                        {timeslot.firstTimeUserNames.includes(name) && (
                          <Badge variant="outline">
                            {tMessages('firstInterview')}
                          </Badge>
                        )}
                        {interviewersInMeeting.has(name) && (
                          <Badge variant="secondary">
                            {tMessages('inInterview')}
                          </Badge>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-muted-foreground">
                    {tMessages('noRecruitersAvailable')}{' '}
                  </p>
                )}
              </section>

              {timeslot.interviews.length > 0 && (
                <section className="space-y-3 border-t pt-4">
                  <h3 className="font-medium">
                    {tMessages('scheduledInterviewsHeading', {
                      count: timeslot.interviews.length,
                    })}
                  </h3>
                  {timeslot.interviews.map((interview, index) => (
                    <div
                      key={index}
                      className="space-y-2 rounded-lg border p-3"
                    >
                      <p className="font-medium">
                        {interview.applicant.name} {interview.applicant.surname}
                      </p>
                      <p className="text-muted-foreground">
                        {tMessages('interviewers')}{' '}
                        {interview.interviewers.join(', ') ||
                          tMessages('noneAssigned')}
                      </p>
                      {interview.meetingId && (
                        <Button asChild size="sm" variant="outline">
                          <a
                            href={getMeetingLink(interview.meetingId)}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {tMessages('joinMeeting')}{' '}
                          </a>
                        </Button>
                      )}
                    </div>
                  ))}
                </section>
              )}

              {timeslot.blockedBy.length > 0 && (
                <section className="space-y-3 border-t pt-4">
                  <h3 className="font-medium">
                    {tMessages('candidateReservations')}
                  </h3>
                  {timeslot.blockedBy.map((applicant) => (
                    <div
                      key={`${applicant.id}-${applicant.causeTimeslotId}`}
                      className="space-y-2 rounded-lg border p-3"
                    >
                      <p className="font-medium">
                        {applicant.name} {applicant.surname}
                      </p>
                      <p className="text-muted-foreground">
                        {applicant.causeTimeslotId !== timeslot.id
                          ? tMessages('blockedDueToAnAdjacentReservation')
                          : tMessages(
                              'blockedDueToThisCandidateReservation'
                            )}{' '}
                        {tMessages('candidateReservationDetails')}{' '}
                      </p>
                      <Button asChild size="sm" variant="outline">
                        <DashboardLink href={`/candidates/${applicant.id}`}>
                          {tMessages('openCandidateDetails')}{' '}
                        </DashboardLink>
                      </Button>
                    </div>
                  ))}
                </section>
              )}

              <section className="border-t pt-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                    <span className="font-medium">{tMessages('slotId')}</span>
                    <code className="break-all font-mono text-[11px]">
                      {timeslot.id}
                    </code>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-6 shrink-0"
                      onClick={copySlotId}
                      aria-label={
                        copied
                          ? tMessages('slotIdCopied')
                          : tMessages('copySlotId')
                      }
                    >
                      {copied ? (
                        <Check className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <Copy className="size-3.5" />
                      )}
                    </Button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Can I="read" a="MyAvailabilityPage">
                      <Button asChild size="sm" variant="outline">
                        <DashboardLink
                          href="/me/availability"
                          onClick={() => focusTimeslot(timeslot.id)}
                        >
                          <Calendar className="size-4" aria-hidden="true" />
                          {tMessages('myAvailability')}{' '}
                        </DashboardLink>
                      </Button>
                    </Can>
                    <Can I="read" a="BlockedTimeslotsPage">
                      <Button asChild size="sm" variant="outline">
                        <DashboardLink
                          href="/availability/blocked"
                          onClick={() => focusTimeslot(timeslot.id)}
                        >
                          <CalendarX className="size-4" aria-hidden="true" />
                          {tMessages('blockedTimeslots')}{' '}
                        </DashboardLink>
                      </Button>
                    </Can>
                  </div>
                </div>
              </section>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
