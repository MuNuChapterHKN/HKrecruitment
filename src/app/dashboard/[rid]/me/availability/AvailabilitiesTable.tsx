'use client';
import { TimeslotPeek } from './page';
import { useState, useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { Calendar, Lock, Minus, Plus } from 'lucide-react';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  WEEK_DAYS,
  localDateKey,
  WeeklyCalendarDayHeader,
  WeeklyCalendarNavigation,
  useWeeklyCalendar,
} from '@/components/dashboard/WeeklyCalendar';
import { useTimeslotFocus } from '@/components/dashboard/TimeslotFocusProvider';

type AvailabilitiesTableProps = {
  timeslots: TimeslotPeek[];
  onSelectionChange?: (slots: TimeslotPeek[]) => void;
  maxSelections?: number;
  adminMode?: boolean;
  conflicts?: Record<string, string[]>;
  restrictPastSelection?: boolean;
  currentTime?: number | null;
  allowPastSelection?: boolean;
};

export function AvailabilitiesTable({
  timeslots: initialTimeslots,
  onSelectionChange,
  maxSelections,
  adminMode = false,
  conflicts = {},
  restrictPastSelection = false,
  currentTime = null,
  allowPastSelection = false,
}: AvailabilitiesTableProps) {
  const tMessages = useTranslations('MyAvailability');
  const { focusedTimeslotId } = useTimeslotFocus();
  const [timeslots, setTimeslots] = useState<TimeslotPeek[]>(initialTimeslots);
  const [hourLimits, setHourLimits] = useState<[number, number]>([9, 20]);
  const focusedTimeslot = timeslots.find(
    (timeslot) => timeslot.id === focusedTimeslotId
  );
  const initialAvailability = new Map(
    initialTimeslots.map((timeslot) => [timeslot.id, timeslot.active])
  );
  const calendar = useWeeklyCalendar(timeslots, focusedTimeslot?.startingFrom);
  const { weekDates, today } = calendar;

  useEffect(() => {
    setTimeslots(initialTimeslots);
  }, [initialTimeslots]);

  useEffect(() => {
    if (!onSelectionChange) return;
    onSelectionChange(timeslots);
  }, [timeslots, onSelectionChange]);

  useEffect(() => {
    let minHour = +Infinity,
      maxHour = -Infinity;

    timeslots.forEach((ts) => {
      const h = ts.startingFrom.getHours();
      minHour = Math.min(minHour, h);
      maxHour = Math.max(maxHour, h);
    });

    setHourLimits(timeslots.length > 0 ? [minHour, maxHour] : [9, 20]);
  }, [timeslots]);

  function toggleSlot(timeslotId: string) {
    setTimeslots((prev) => {
      const clickedSlot = prev.find((ts) => ts.id === timeslotId);

      if (!clickedSlot || !canToggleSlot(clickedSlot)) return prev;

      const activeCount = prev.filter((ts) => ts.active).length;

      if (clickedSlot.active) {
        return prev.map((ts) =>
          ts.id === timeslotId ? { ...ts, active: false } : ts
        );
      }

      if (maxSelections !== undefined && activeCount >= maxSelections) {
        if (maxSelections === 1) {
          return prev.map((ts) =>
            ts.id === timeslotId
              ? { ...ts, active: true }
              : { ...ts, active: false }
          );
        }
        return prev;
      }

      return prev.map((ts) =>
        ts.id === timeslotId ? { ...ts, active: true } : ts
      );
    });
  }

  function canToggleSlot(timeslot: TimeslotPeek) {
    if (adminMode) return true;

    if (restrictPastSelection) {
      if (currentTime === null) return false;
      if (timeslot.startingFrom.getTime() < currentTime)
        return allowPastSelection || timeslot.active;
    }

    return (
      !timeslot.locked &&
      !timeslot.blocked &&
      (!timeslot.adminBlocked || timeslot.active)
    );
  }

  const hours = Array.from(
    { length: hourLimits[1] - hourLimits[0] + 1 },
    (_, i) => hourLimits[0] + i
  );

  const timeslotMap = new Map<string, TimeslotPeek>();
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
                  {WEEK_DAYS.map((day, dayIndex) => {
                    const weekDate = weekDates[dayIndex];
                    const dateStr = localDateKey(weekDate);
                    const cellKey = `${dateStr}-${hour}`;
                    const timeslot = timeslotMap.get(cellKey);

                    if (!timeslot) {
                      return (
                        <td
                          key={cellKey}
                          className="border bg-muted text-center min-w-[110px]"
                        >
                          {'-'}{' '}
                        </td>
                      );
                    }

                    const wasActive =
                      initialAvailability.get(timeslot.id) ?? false;
                    const isAdded = timeslot.active && !wasActive;
                    const isRemoved = !timeslot.active && wasActive;
                    const isPast =
                      restrictPastSelection &&
                      currentTime !== null &&
                      timeslot.startingFrom.getTime() < currentTime;

                    return (
                      <td
                        key={cellKey}
                        onClick={() =>
                          canToggleSlot(timeslot) && toggleSlot(timeslot.id)
                        }
                        title={
                          isAdded
                            ? adminMode
                              ? tMessages('thisSlotWillBeBlockedWhenYouSave')
                              : tMessages('thisSlotWillBeAddedWhenYouSave')
                            : isRemoved
                              ? adminMode
                                ? tMessages(
                                    'thisSlotWillBeUnblockedWhenYouSave'
                                  )
                                : tMessages('thisSlotWillBeRemovedWhenYouSave')
                              : undefined
                        }
                        className={`border text-center min-w-[110px]
                        ${isRemoved ? 'bg-rose-100 text-rose-800 hover:bg-rose-200 cursor-pointer dark:bg-rose-950 dark:text-rose-200 dark:hover:bg-rose-900' : adminMode ? (timeslot.active ? (conflicts[timeslot.id]?.length ? 'bg-red-600 text-white cursor-pointer' : 'bg-amber-400 text-black cursor-pointer') : 'bg-background hover:bg-muted cursor-pointer') : timeslot.adminBlocked ? (timeslot.active ? 'bg-red-200 text-red-950 cursor-pointer' : 'bg-amber-200 text-amber-950 cursor-not-allowed') : timeslot.blocked ? `bg-muted text-muted-foreground ${canToggleSlot(timeslot) ? 'cursor-pointer' : 'cursor-not-allowed'}` : timeslot.locked ? `bg-blue-500 text-white ${canToggleSlot(timeslot) ? 'cursor-pointer' : 'cursor-not-allowed'}` : isPast && !timeslot.active && !allowPastSelection ? 'bg-muted text-muted-foreground cursor-not-allowed' : timeslot.active ? 'bg-green-500 text-white cursor-pointer' : 'bg-background hover:bg-muted cursor-pointer'} ${timeslot.id === focusedTimeslotId ? 'relative z-10 outline-4 outline-offset-[-4px] outline-sky-500' : ''}`}
                      >
                        {isAdded ? (
                          <span
                            className="inline-flex items-center justify-center"
                            aria-label={
                              adminMode
                                ? tMessages('slotToBlock')
                                : tMessages('slotToAdd')
                            }
                          >
                            <Plus className="size-4" aria-hidden="true" />
                          </span>
                        ) : isRemoved ? (
                          <span
                            className="inline-flex items-center justify-center"
                            aria-label={
                              adminMode
                                ? tMessages('slotToUnblock')
                                : tMessages('slotToRemove')
                            }
                          >
                            <Minus className="size-4" aria-hidden="true" />
                          </span>
                        ) : adminMode ? (
                          timeslot.active ? (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <div className="flex items-center justify-center cursor-help">
                                  <Lock className="w-4 h-4" />
                                </div>
                              </TooltipTrigger>
                              <TooltipContent className="max-w-xs">
                                {conflicts[timeslot.id]?.length ? (
                                  <div className="space-y-1">
                                    <strong>
                                      {tMessages(
                                        'conflictRequiringResolution'
                                      )}{' '}
                                    </strong>
                                    {conflicts[timeslot.id].map((conflict) => (
                                      <div key={conflict}>{conflict}</div>
                                    ))}
                                  </div>
                                ) : (
                                  tMessages('blockedWithoutConflicts')
                                )}
                              </TooltipContent>
                            </Tooltip>
                          ) : (
                            ''
                          )
                        ) : timeslot.adminBlocked ? (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <div className="flex items-center justify-center">
                                <Lock className="w-4 h-4" />
                              </div>
                            </TooltipTrigger>
                            <TooltipContent>
                              {timeslot.active
                                ? tMessages('blockedAvailabilityConflictHint')
                                : tMessages(
                                    'thisTimeslotIsBlockedByAnAdministrator'
                                  )}
                            </TooltipContent>
                          </Tooltip>
                        ) : timeslot.blocked ? (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <div className="flex items-center justify-center">
                                <Lock className="w-4 h-4" />
                              </div>
                            </TooltipTrigger>
                            <TooltipContent>
                              {tMessages(
                                'pendingInterviewAvailabilityWarning'
                              )}{' '}
                            </TooltipContent>
                          </Tooltip>
                        ) : timeslot.locked ? (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <div className="flex items-center justify-center">
                                <Calendar className="w-4 h-4" />
                              </div>
                            </TooltipTrigger>
                            <TooltipContent>
                              {tMessages(
                                'bookedMeetingAvailabilityWarning'
                              )}{' '}
                            </TooltipContent>
                          </Tooltip>
                        ) : timeslot.active ? (
                          '✓'
                        ) : (
                          ''
                        )}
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
