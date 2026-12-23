'use client';
import { useFormatter, useTranslations } from 'next-intl';
import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';

export function localDateKey(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}

function mondayOf(date: Date) {
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  return monday;
}

export function useWeeklyCalendar(
  timeslots: { startingFrom: Date }[],
  initialDate?: Date
) {
  const [today, setToday] = useState(() => new Date());
  const [requestedWeek, setRequestedWeek] = useState<string | null>(null);

  useEffect(() => {
    let timeout: ReturnType<typeof setTimeout>;

    function scheduleNextDay() {
      const now = new Date();
      const nextDay = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + 1
      );
      timeout = setTimeout(
        () => {
          setToday(new Date());
          scheduleNextDay();
        },
        nextDay.getTime() - now.getTime() + 100
      );
    }

    scheduleNextDay();
    return () => clearTimeout(timeout);
  }, []);

  const timeslotWeeks = useMemo(() => {
    const weeks = new Map<string, Date>();
    timeslots.forEach((timeslot) => {
      const monday = mondayOf(timeslot.startingFrom);
      weeks.set(localDateKey(monday), monday);
    });
    return weeks;
  }, [timeslots]);

  const todayWeek = mondayOf(today);
  const todayWeekKey = localDateKey(todayWeek);
  const weeks = new Map(timeslotWeeks);
  weeks.set(todayWeekKey, todayWeek);
  const weekKeys = Array.from(weeks.keys()).sort();
  const defaultWeek = timeslotWeeks.has(todayWeekKey)
    ? todayWeekKey
    : initialDate && timeslotWeeks.has(localDateKey(mondayOf(initialDate)))
      ? localDateKey(mondayOf(initialDate))
      : (Array.from(timeslotWeeks.keys()).sort()[0] ?? todayWeekKey);
  const selectedWeek =
    requestedWeek && weeks.has(requestedWeek) ? requestedWeek : defaultWeek;
  const weekStart = weeks.get(selectedWeek) ?? todayWeek;
  const selectedIndex = weekKeys.indexOf(selectedWeek);
  const weekDates = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(weekStart);
    date.setDate(weekStart.getDate() + index);
    return date;
  });

  return {
    weekDates,
    today,
    isCurrentWeek: selectedWeek === todayWeekKey,
    canGoPrevious: selectedIndex > 0,
    canGoNext: selectedIndex < weekKeys.length - 1,
    goToPreviousWeek: () => setRequestedWeek(weekKeys[selectedIndex - 1]),
    goToNextWeek: () => setRequestedWeek(weekKeys[selectedIndex + 1]),
    goToToday: () => setRequestedWeek(todayWeekKey),
  };
}

type WeeklyCalendarNavigationProps = Pick<
  ReturnType<typeof useWeeklyCalendar>,
  | 'weekDates'
  | 'isCurrentWeek'
  | 'canGoPrevious'
  | 'canGoNext'
  | 'goToPreviousWeek'
  | 'goToNextWeek'
  | 'goToToday'
>;

export function WeeklyCalendarNavigation({
  weekDates,
  isCurrentWeek,
  canGoPrevious,
  canGoNext,
  goToPreviousWeek,
  goToNextWeek,
  goToToday,
}: WeeklyCalendarNavigationProps) {
  const tMessages = useTranslations('Calendar');
  const format = useFormatter();

  return (
    <div className="flex items-center justify-center gap-2">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-8"
        onClick={goToPreviousWeek}
        disabled={!canGoPrevious}
        aria-label={tMessages('previousWeek')}
      >
        <ChevronLeft className="size-4" />
      </Button>
      <span className="min-w-[200px] text-center text-sm font-medium">
        {format.dateTime(weekDates[0], 'shortDate')}
        {' – '}
        {format.dateTime(weekDates[6], 'calendarRangeEnd')}
      </span>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-8"
        onClick={goToNextWeek}
        disabled={!canGoNext}
        aria-label={tMessages('nextWeek')}
      >
        <ChevronRight className="size-4" />
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-8 px-2"
        onClick={goToToday}
        disabled={isCurrentWeek}
      >
        {tMessages('today')}{' '}
      </Button>
    </div>
  );
}

export function WeeklyCalendarDayHeader({
  date,
  today,
}: {
  date: Date;
  today: Date;
}) {
  const tMessages = useTranslations('Calendar');
  const format = useFormatter();
  const dateLabel = format.dateTime(date, 'shortDate');
  const isToday = localDateKey(date) === localDateKey(today);

  return (
    <>
      <div>{format.dateTime(date, 'weekday')}</div>
      <div className="text-xs font-normal text-muted-foreground">
        {isToday ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <span
                tabIndex={0}
                aria-current="date"
                className="-mx-1.5 inline-block rounded-full bg-primary px-1.5 text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                {dateLabel}
              </span>
            </TooltipTrigger>
            <TooltipContent side="top" sideOffset={6}>
              {tMessages('today')}{' '}
            </TooltipContent>
          </Tooltip>
        ) : (
          dateLabel
        )}
      </div>
    </>
  );
}
