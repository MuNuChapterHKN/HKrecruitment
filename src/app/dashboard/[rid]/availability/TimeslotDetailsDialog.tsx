'use client';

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
  currentUserId: string;
  onClose: () => void;
};

export function TimeslotDetailsDialog({
  timeslot,
  currentUserId,
  onClose,
}: TimeslotDetailsDialogProps) {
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
      toast.error('Could not copy the slot ID');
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
              <DialogTitle>Timeslot details</DialogTitle>
              <DialogDescription>
                {timeslot.startingFrom.toLocaleDateString('it-IT', {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })}{' '}
                dalle ore{' '}
                <span className="tabular-nums">
                  {timeslot.startingFrom.toLocaleTimeString('it-IT', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-5 text-sm">
              <section className="space-y-2">
                <h3 className="font-medium">Status</h3>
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
                        ? 'Admin block · conflict'
                        : 'Blocked by administrator'}
                    </Badge>
                  )}
                  {timeslot.blockedBy.length > 0 && (
                    <Badge
                      variant="secondary"
                      className="bg-slate-200 text-slate-900 dark:bg-slate-700 dark:text-slate-100"
                    >
                      Pending candidate reservation
                    </Badge>
                  )}
                  {timeslot.interviews.length > 0 && (
                    <Badge
                      variant="secondary"
                      className="bg-blue-500 text-white"
                    >
                      Interview scheduled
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
                        ? 'Recruiter coverage available'
                        : 'Recruiter coverage limited'}
                    </Badge>
                  )}
                  {!timeslot.adminBlocked &&
                    timeslot.blockedBy.length === 0 &&
                    timeslot.interviews.length === 0 &&
                    timeslot.totalUsers === 0 && (
                      <Badge variant="outline">No availability</Badge>
                    )}
                </div>
                {timeslot.adminBlocked && (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-muted-foreground">
                      Blocked by an administrator
                      {timeslot.adminBlockConflict
                        ? ': existing availability or booking requires resolution.'
                        : '.'}
                    </p>
                    <Can I="read" a="BlockedTimeslotsPage">
                      <Button asChild size="sm" variant="outline">
                        <DashboardLink
                          href="/availability/blocked"
                          onClick={() => focusTimeslot(timeslot.id)}
                        >
                          <CalendarX className="size-4" aria-hidden="true" />
                          View in blocked timeslots
                        </DashboardLink>
                      </Button>
                    </Can>
                  </div>
                )}
              </section>

              <section className="space-y-2 border-t pt-4">
                <h3 className="font-medium">
                  Recruiter availability ({timeslot.totalUsers})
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
                          <Badge variant="outline">First interview</Badge>
                        )}
                        {interviewersInMeeting.has(name) && (
                          <Badge variant="secondary">In interview</Badge>
                        )}
                        {timeslot.userIds[index] === currentUserId && (
                          <Button
                            asChild
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="size-7"
                            aria-label="Open my availability for this timeslot"
                          >
                            <DashboardLink
                              href="/me/availability"
                              onClick={() => focusTimeslot(timeslot.id)}
                            >
                              <Calendar className="size-4" aria-hidden="true" />
                            </DashboardLink>
                          </Button>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-muted-foreground">
                    No recruiters available.
                  </p>
                )}
              </section>

              {timeslot.interviews.length > 0 && (
                <section className="space-y-3 border-t pt-4">
                  <h3 className="font-medium">
                    Interview scheduled ({timeslot.interviews.length})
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
                        Interviewers:{' '}
                        {interview.interviewers.join(', ') || 'None assigned'}
                      </p>
                      {interview.meetingId && (
                        <Button asChild size="sm" variant="outline">
                          <a
                            href={getMeetingLink(interview.meetingId)}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            Join Meeting
                          </a>
                        </Button>
                      )}
                    </div>
                  ))}
                </section>
              )}

              {timeslot.blockedBy.length > 0 && (
                <section className="space-y-3 border-t pt-4">
                  <h3 className="font-medium">Candidate reservations</h3>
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
                          ? 'Blocked due to an adjacent reservation.'
                          : 'Blocked due to this candidate reservation.'}{' '}
                        Reserved until the interview is confirmed to avoid
                        overbooking. Confirm the meeting and choose interviewers
                        on the candidate page to unlock it.
                      </p>
                      <Button asChild size="sm" variant="outline">
                        <DashboardLink href={`/candidates/${applicant.id}`}>
                          Open candidate details
                        </DashboardLink>
                      </Button>
                    </div>
                  ))}
                </section>
              )}

              <section className="border-t pt-4">
                <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                  <span className="font-medium">Slot ID</span>
                  <code className="break-all font-mono text-[11px]">
                    {timeslot.id}
                  </code>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-6 shrink-0"
                    onClick={copySlotId}
                    aria-label={copied ? 'Slot ID copied' : 'Copy slot ID'}
                  >
                    {copied ? (
                      <Check className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <Copy className="size-3.5" />
                    )}
                  </Button>
                </div>
              </section>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
