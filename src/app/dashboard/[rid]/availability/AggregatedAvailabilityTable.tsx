'use client';
import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { X, Calendar, Calendars, Lock } from 'lucide-react';
import { getMeetingLink } from '@/lib/utils';
import { DashboardLink } from '@/components/dashboard/DashboardLink';
import { useTimeslotFocus } from '@/components/dashboard/TimeslotFocusProvider';
import {
  WEEK_DAYS,
  localDateKey,
  WeeklyCalendarDayHeader,
  WeeklyCalendarNavigation,
  useWeeklyCalendar,
} from '@/components/dashboard/WeeklyCalendar';
import { TimeslotDetailsDialog } from './TimeslotDetailsDialog';

export type TimeslotWithAvailability = {
  id: string;
  startingFrom: Date;
  adminBlocked?: boolean;
  adminBlockConflict?: boolean;
  totalUsers: number;
  firstTimeUsers: number;
  userNames: string[];
  userIds: string[];
  firstTimeUserNames: string[];
  interviews: {
    meetingId: string;
    applicant: { name: string; surname: string };
    interviewers: string[];
  }[];
  blockedBy: {
    id: string;
    name: string;
    surname: string;
    causeTimeslotId: string;
  }[];
};

const COLORS = {
  INTERVIEWER_IN_MEETING: 'text-blue-600',
  CELL_WITH_INTERVIEW: 'bg-blue-500 text-white',
};

type AggregatedAvailabilityTableProps = {
  timeslots: TimeslotWithAvailability[];
};

export function AggregatedAvailabilityTable({
  timeslots,
}: AggregatedAvailabilityTableProps) {
  const tMessages = useTranslations('Availability');
  const { focusedTimeslotId } = useTimeslotFocus();
  const initialTimeslot = timeslots.find(
    (timeslot) => timeslot.id === focusedTimeslotId
  );
  const [selectedTimeslot, setSelectedTimeslot] =
    useState<TimeslotWithAvailability | null>(null);
  const hourLimits: [number, number] = useMemo(() => {
    let minHour = 9,
      maxHour = 20;

    if (timeslots.length > 0) {
      minHour = +Infinity;
      maxHour = -Infinity;
      timeslots.forEach((ts) => {
        const h = ts.startingFrom.getHours();
        minHour = Math.min(minHour, h);
        maxHour = Math.max(maxHour, h);
      });
    }

    return [minHour, maxHour];
  }, [timeslots]);

  const calendar = useWeeklyCalendar(timeslots, initialTimeslot?.startingFrom);
  const { weekDates, today } = calendar;

  const hours = Array.from(
    { length: hourLimits[1] - hourLimits[0] + 1 },
    (_, i) => hourLimits[0] + i
  );

  const timeslotMap = new Map<string, TimeslotWithAvailability>();
  timeslots.forEach((ts) => {
    const dateStr = localDateKey(ts.startingFrom);
    const hour = ts.startingFrom.getHours();
    const key = `${dateStr}-${hour}`;
    timeslotMap.set(key, ts);
  });

  return (
    <TooltipProvider>
      <div className="space-y-2 w-full">
        <WeeklyCalendarNavigation {...calendar} />

        <div className="overflow-x-auto w-full">
          <table className="border text-sm min-w-[700px] md:min-w-full table-fixed">
            <thead>
              <tr>
                <th className="p-2 border min-w-[60px]">{tMessages('hour')}</th>
                {WEEK_DAYS.map((day, index) => (
                  <th className="p-2 border min-w-[110px]" key={day}>
                    <WeeklyCalendarDayHeader
                      day={day}
                      date={weekDates[index]}
                      today={today}
                    />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {hours.map((hour) => (
                <tr key={hour}>
                  <td className="p-2 border min-w-[60px] text-center tabular-nums">
                    {hour.toString().padStart(2, '0')}
                    :00{' '}
                  </td>
                  {WEEK_DAYS.map((_, dayIndex) => {
                    const weekDate = weekDates[dayIndex];
                    const dateStr = localDateKey(weekDate);
                    const cellKey = `${dateStr}-${hour}`;
                    const timeslot = timeslotMap.get(cellKey);

                    if (!timeslot) {
                      return (
                        <td
                          key={cellKey}
                          className="border bg-muted text-center"
                        >
                          {'-'}{' '}
                        </td>
                      );
                    }

                    const blockedBy = timeslot.blockedBy;
                    const hasAdminBlockConflict = timeslot.adminBlockConflict;
                    const interviewerNamesInMeeting = new Set<string>();
                    timeslot.interviews.forEach((interview) => {
                      interview.interviewers.forEach((interviewer) =>
                        interviewerNamesInMeeting.add(interviewer)
                      );
                    });

                    let userCount =
                      timeslot.totalUsers - timeslot.firstTimeUsers;

                    if (timeslot.firstTimeUsers > 0) userCount++;

                    const cellColor =
                      userCount >= 2
                        ? 'bg-green-500 text-white'
                        : 'bg-red-400 text-white';

                    const tooltipContent = (
                      <div className="space-y-1">
                        {timeslot.userNames.map((name) => {
                          const isFirstTime =
                            timeslot.firstTimeUserNames.includes(name);
                          const isInMeeting =
                            interviewerNamesInMeeting.has(name);
                          return (
                            <div
                              key={name}
                              className={
                                isInMeeting ? COLORS.INTERVIEWER_IN_MEETING : ''
                              }
                            >
                              {isFirstTime ? <strong>{name}</strong> : name}
                            </div>
                          );
                        })}
                      </div>
                    );

                    if (timeslot.totalUsers === 0 && !timeslot.adminBlocked) {
                      if (timeslot.interviews.length === 0) {
                        return (
                          <td
                            key={cellKey}
                            onClick={() => setSelectedTimeslot(timeslot)}
                            className={`cursor-pointer border text-center p-2 ${blockedBy.length > 0 ? 'bg-muted' : 'bg-background'} ${timeslot.id === focusedTimeslotId ? 'relative z-10 outline outline-4 outline-offset-[-4px] outline-sky-500' : ''}`}
                          >
                            <button
                              type="button"
                              className="flex w-full cursor-pointer items-center justify-center rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                              aria-label={tMessages('viewDetailsFor', {
                                name: timeslot.startingFrom.toLocaleString(
                                  'it-IT'
                                ),
                              })}
                            >
                              <X className="w-4 h-4 text-muted-foreground" />
                            </button>
                          </td>
                        );
                      }
                    }

                    const interviewsTooltip = timeslot.interviews.length >
                      0 && (
                      <div className="space-y-4 min-w-[250px]">
                        {timeslot.interviews.map((interview, idx) => (
                          <div key={idx} className="space-y-3">
                            {idx > 0 && <hr className="border-border" />}
                            <div className="space-y-2">
                              <div className="text-muted-foreground text-xs font-semibold uppercase tracking-wide">
                                {tMessages('interviewHeading', {
                                  number:
                                    timeslot.interviews.length > 1
                                      ? ` #${idx + 1}`
                                      : '',
                                })}
                              </div>
                              <div className="space-y-2">
                                <div>
                                  <div className="text-muted-foreground mb-0.5 text-xs">
                                    {tMessages('applicant')}{' '}
                                  </div>
                                  <div className="font-semibold text-base text-white">
                                    {interview.applicant.name}{' '}
                                    {interview.applicant.surname}
                                  </div>
                                </div>
                                <div>
                                  <div className="text-muted-foreground mb-0.5 text-xs">
                                    {tMessages('interviewers')}{' '}
                                  </div>
                                  <div className="space-y-0.5">
                                    {interview.interviewers.map(
                                      (interviewer, i) => (
                                        <div
                                          key={i}
                                          className="text-sm text-foreground"
                                        >
                                          {interviewer}
                                        </div>
                                      )
                                    )}
                                  </div>
                                </div>
                              </div>
                              {interview.meetingId && (
                                <a
                                  href={getMeetingLink(interview.meetingId)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-block mt-2 text-xs font-medium bg-blue-600 text-white px-3 py-1.5 rounded hover:bg-blue-700 transition-colors"
                                >
                                  {tMessages('joinMeeting')}{' '}
                                </a>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    );

                    return (
                      <td
                        key={cellKey}
                        onClick={() => setSelectedTimeslot(timeslot)}
                        className={`cursor-pointer border text-center p-2 ${
                          timeslot.adminBlocked
                            ? hasAdminBlockConflict
                              ? 'bg-red-600 text-white'
                              : 'bg-amber-400 text-black'
                            : blockedBy.length > 0
                              ? 'bg-muted'
                              : timeslot.totalUsers > 0
                                ? cellColor
                                : timeslot.interviews.length > 0
                                  ? COLORS.CELL_WITH_INTERVIEW
                                  : 'bg-background'
                        } ${timeslot.id === focusedTimeslotId ? 'relative z-10 outline-4 outline-offset-[-4px] outline-sky-500' : ''}`}
                      >
                        <button
                          type="button"
                          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                          aria-label={tMessages('viewDetailsFor', {
                            name: timeslot.startingFrom.toLocaleString('it-IT'),
                          })}
                        >
                          {timeslot.adminBlocked && (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <span className="cursor-help">
                                  <Lock className="w-4 h-4" />
                                </span>
                              </TooltipTrigger>
                              <TooltipContent>
                                {tMessages('blockedByAnAdministrator')}{' '}
                                {hasAdminBlockConflict
                                  ? tMessages(
                                      'existingAvailabilityOrBookingRequiresResolution'
                                    )
                                  : ''}
                              </TooltipContent>
                            </Tooltip>
                          )}
                          {timeslot.totalUsers > 0 && (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <span className="cursor-help">
                                  {tMessages(
                                    'availabilityAndFirstInterviewCount',
                                    {
                                      total: timeslot.totalUsers,
                                      firstInterviews: timeslot.firstTimeUsers,
                                    }
                                  )}
                                </span>
                              </TooltipTrigger>
                              <TooltipContent>{tooltipContent}</TooltipContent>
                            </Tooltip>
                          )}
                          {timeslot.interviews.length > 0 && (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <span className="cursor-help">
                                  {timeslot.interviews.length === 1 ? (
                                    <Calendar className="w-4 h-4" />
                                  ) : (
                                    <Calendars className="w-4 h-4" />
                                  )}
                                </span>
                              </TooltipTrigger>
                              <TooltipContent>
                                {interviewsTooltip}
                              </TooltipContent>
                            </Tooltip>
                          )}
                          {blockedBy.length > 0 && (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <span className="cursor-help">
                                  <Lock className="w-4 h-4" />
                                </span>
                              </TooltipTrigger>
                              <TooltipContent className="max-w-xs text-pretty">
                                <div className="space-y-4">
                                  {blockedBy.map((applicant, idx) => {
                                    const isIndirectlyBlocked =
                                      applicant.causeTimeslotId !== timeslot.id;

                                    return (
                                      <div
                                        key={`${applicant.id}-${applicant.causeTimeslotId}`}
                                        className="space-y-3"
                                      >
                                        {idx > 0 && (
                                          <hr className="border-border" />
                                        )}

                                        <div className="space-y-2">
                                          <div className="text-muted-foreground text-xs font-semibold uppercase tracking-wide">
                                            {tMessages(
                                              'blockedReservationHeading',
                                              {
                                                reservationType:
                                                  isIndirectlyBlocked
                                                    ? 'adjacent'
                                                    : 'candidate',
                                                count: idx + 1,
                                              }
                                            )}
                                          </div>
                                          <div className="text-muted-foreground text-xs">
                                            {tMessages(
                                              'candidateReservationInstructions'
                                            )}{' '}
                                          </div>
                                          <div>
                                            <div className="text-muted-foreground mb-0.5 text-xs">
                                              {tMessages('applicant')}{' '}
                                            </div>
                                            <div className="font-semibold text-base text-white">
                                              {applicant.name}{' '}
                                              {applicant.surname}
                                            </div>
                                          </div>
                                          <DashboardLink
                                            href={`/candidates/${applicant.id}`}
                                            className="inline-block mt-2 text-xs font-medium bg-blue-600 text-white px-3 py-1.5 rounded hover:bg-blue-700 transition-colors"
                                          >
                                            {tMessages(
                                              'openCandidateDetails'
                                            )}{' '}
                                          </DashboardLink>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              </TooltipContent>
                            </Tooltip>
                          )}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <TimeslotDetailsDialog
        timeslot={selectedTimeslot}
        onClose={() => setSelectedTimeslot(null)}
      />
    </TooltipProvider>
  );
}
