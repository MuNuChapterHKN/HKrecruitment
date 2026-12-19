'use client';

import { useState, useMemo } from 'react';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { X, Calendar, Calendars, Lock } from 'lucide-react';
import { getMeetingLink } from '@/lib/utils';
import { DashboardLink } from '@/components/dashboard/DashboardLink';

export type TimeslotWithAvailability = {
  id: string;
  startingFrom: Date;
  adminBlocked?: boolean;
  adminBlockConflict?: boolean;
  totalUsers: number;
  firstTimeUsers: number;
  userNames: string[];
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

const WEEK_DAYS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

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

  const availableWeeks = useMemo(() => {
    const today = new Date();
    const todayMonday = new Date(today);
    todayMonday.setDate(today.getDate() - today.getDay() + 1);
    todayMonday.setHours(0, 0, 0, 0);

    const weekOffsets = new Set<number>();
    timeslots.forEach((ts) => {
      const tsDate = new Date(ts.startingFrom);
      const tsMonday = new Date(tsDate);
      tsMonday.setDate(tsDate.getDate() - tsDate.getDay() + 1);
      tsMonday.setHours(0, 0, 0, 0);

      const weekDiff = Math.floor(
        (tsMonday.getTime() - todayMonday.getTime()) / (7 * 24 * 60 * 60 * 1000)
      );
      weekOffsets.add(weekDiff);
    });

    return Array.from(weekOffsets).sort((a, b) => a - b);
  }, [timeslots]);

  const [weekOffset, setWeekOffset] = useState(0);

  const validWeekOffset = availableWeeks.includes(weekOffset)
    ? weekOffset
    : (availableWeeks[0] ?? 0);

  const hours = Array.from(
    { length: hourLimits[1] - hourLimits[0] + 1 },
    (_, i) => hourLimits[0] + i
  );

  const today = new Date();
  const currentMonday = new Date(today);
  currentMonday.setDate(
    today.getDate() - today.getDay() + 1 + validWeekOffset * 7
  );

  const weekDates = WEEK_DAYS.map((_, index) => {
    const date = new Date(currentMonday);
    date.setDate(currentMonday.getDate() + index);
    return date;
  });

  const timeslotMap = new Map<string, TimeslotWithAvailability>();
  timeslots.forEach((ts) => {
    const dateStr = ts.startingFrom.toISOString().split('T')[0];
    const hour = ts.startingFrom.getHours();
    const key = `${dateStr}-${hour}`;
    timeslotMap.set(key, ts);
  });

  function goToPreviousWeek() {
    const currentIndex = availableWeeks.indexOf(validWeekOffset);
    if (currentIndex > 0) {
      setWeekOffset(availableWeeks[currentIndex - 1]);
    }
  }

  function goToNextWeek() {
    const currentIndex = availableWeeks.indexOf(validWeekOffset);
    if (currentIndex < availableWeeks.length - 1) {
      setWeekOffset(availableWeeks[currentIndex + 1]);
    }
  }

  const canGoPrevious = availableWeeks.indexOf(validWeekOffset) > 0;
  const canGoNext =
    availableWeeks.indexOf(validWeekOffset) < availableWeeks.length - 1;

  return (
    <TooltipProvider>
      <div className="space-y-2 w-full">
        <div className="flex items-center justify-center gap-2">
          <button
            onClick={goToPreviousWeek}
            disabled={!canGoPrevious}
            className="p-1 hover:bg-gray-100 rounded disabled:opacity-30 disabled:cursor-not-allowed text-lg"
            aria-label="Previous week"
          >
            ←
          </button>
          <span className="text-sm font-medium min-w-[200px] text-center">
            {weekDates[0].toLocaleDateString('it-IT', {
              month: 'short',
              day: 'numeric',
            })}{' '}
            -{' '}
            {weekDates[6].toLocaleDateString('it-IT', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            })}
          </span>
          <button
            onClick={goToNextWeek}
            disabled={!canGoNext}
            className="p-1 hover:bg-gray-100 rounded disabled:opacity-30 disabled:cursor-not-allowed text-lg"
            aria-label="Next week"
          >
            →
          </button>
        </div>

        <div className="overflow-x-auto w-full">
          <table className="border text-sm min-w-[700px] md:min-w-full table-fixed">
            <thead>
              <tr>
                <th className="p-2 border min-w-[60px]">Hour</th>
                {WEEK_DAYS.map((day, index) => (
                  <th className="p-2 border min-w-[110px]" key={day}>
                    <div>{day}</div>
                    <div className="text-xs font-normal text-gray-500">
                      {weekDates[index].toLocaleDateString('it-IT', {
                        month: 'short',
                        day: 'numeric',
                      })}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {hours.map((hour) => (
                <tr key={hour}>
                  <td className="p-2 border min-w-[60px]">
                    {hour.toString().padStart(2, '0')}:00
                  </td>
                  {WEEK_DAYS.map((_, dayIndex) => {
                    const weekDate = weekDates[dayIndex];
                    const dateStr = weekDate.toISOString().split('T')[0];
                    const cellKey = `${dateStr}-${hour}`;
                    const timeslot = timeslotMap.get(cellKey);

                    if (!timeslot) {
                      return (
                        <td
                          key={cellKey}
                          className="border bg-gray-100 text-center"
                        >
                          -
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
                            className={`border text-center p-2 ${blockedBy.length > 0 ? 'bg-gray-300' : 'bg-white'}`}
                          >
                            <X className="w-4 h-4 mx-auto text-gray-400" />
                          </td>
                        );
                      }
                    }

                    const interviewsTooltip = timeslot.interviews.length >
                      0 && (
                      <div className="space-y-4 min-w-[250px]">
                        {timeslot.interviews.map((interview, idx) => (
                          <div key={idx} className="space-y-3">
                            {idx > 0 && <hr className="border-gray-600" />}
                            <div className="space-y-2">
                              <div className="text-xs font-semibold uppercase tracking-wide text-gray-400">
                                Interview{' '}
                                {timeslot.interviews.length > 1
                                  ? `#${idx + 1}`
                                  : ''}
                              </div>
                              <div className="space-y-2">
                                <div>
                                  <div className="text-xs text-gray-400 mb-0.5">
                                    Applicant
                                  </div>
                                  <div className="font-semibold text-base text-white">
                                    {interview.applicant.name}{' '}
                                    {interview.applicant.surname}
                                  </div>
                                </div>
                                <div>
                                  <div className="text-xs text-gray-400 mb-0.5">
                                    Interviewers
                                  </div>
                                  <div className="space-y-0.5">
                                    {interview.interviewers.map(
                                      (interviewer, i) => (
                                        <div
                                          key={i}
                                          className="text-sm text-gray-200"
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
                                  Join Meeting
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
                        className={`border text-center p-2 ${
                          timeslot.adminBlocked
                            ? hasAdminBlockConflict
                              ? 'bg-red-600 text-white'
                              : 'bg-amber-400 text-black'
                            : blockedBy.length > 0
                              ? 'bg-gray-300'
                              : timeslot.totalUsers > 0
                                ? cellColor
                                : timeslot.interviews.length > 0
                                  ? COLORS.CELL_WITH_INTERVIEW
                                  : 'bg-white'
                        }`}
                      >
                        <div className="flex items-center justify-center gap-2">
                          {timeslot.adminBlocked && (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <div className="cursor-help">
                                  <Lock className="w-4 h-4" />
                                </div>
                              </TooltipTrigger>
                              <TooltipContent>
                                Blocked by an administrator
                                {hasAdminBlockConflict
                                  ? ': existing availability or booking requires resolution'
                                  : ''}
                              </TooltipContent>
                            </Tooltip>
                          )}
                          {timeslot.totalUsers > 0 && (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <div className="cursor-help">
                                  {timeslot.totalUsers}
                                  {timeslot.firstTimeUsers > 0
                                    ? ` (${timeslot.firstTimeUsers})`
                                    : ''}
                                </div>
                              </TooltipTrigger>
                              <TooltipContent>{tooltipContent}</TooltipContent>
                            </Tooltip>
                          )}
                          {timeslot.interviews.length > 0 && (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <div className="cursor-pointer">
                                  {timeslot.interviews.length === 1 ? (
                                    <Calendar className="w-4 h-4" />
                                  ) : (
                                    <Calendars className="w-4 h-4" />
                                  )}
                                </div>
                              </TooltipTrigger>
                              <TooltipContent>
                                {interviewsTooltip}
                              </TooltipContent>
                            </Tooltip>
                          )}
                          {blockedBy.length > 0 && (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <div className="cursor-help">
                                  <Lock className="w-4 h-4" />
                                </div>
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
                                          <hr className="border-gray-600" />
                                        )}

                                        <div className="space-y-2">
                                          <div className="text-xs font-semibold uppercase tracking-wide text-gray-400">
                                            Blocked
                                            {isIndirectlyBlocked
                                              ? ' (due to adjacent block)'
                                              : ' (due to candidate reservation)'}
                                            {blockedBy.length > 1
                                              ? ` #${idx + 1}`
                                              : ''}
                                          </div>
                                          <div className="text-xs text-gray-300">
                                            Reserved until the interview is
                                            confirmed, to avoid overbooking. In
                                            order to unlock it, go to the
                                            candidates page and confirm the
                                            meeting by choosing the
                                            interviewers.
                                          </div>
                                          <div>
                                            <div className="text-xs text-gray-400 mb-0.5">
                                              Applicant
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
                                            Open candidate details
                                          </DashboardLink>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              </TooltipContent>
                            </Tooltip>
                          )}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </TooltipProvider>
  );
}
