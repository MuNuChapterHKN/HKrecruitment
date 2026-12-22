import type { Formats } from 'next-intl';

export const formats = {
  dateTime: {
    shortDate: {
      day: 'numeric',
      month: 'short',
    },
    longDate: {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    },
    fullDate: {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    },
    weekday: {
      weekday: 'long',
    },
    shortWeekday: {
      weekday: 'short',
    },
    calendarRangeEnd: {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    },
  },
} satisfies Formats;
