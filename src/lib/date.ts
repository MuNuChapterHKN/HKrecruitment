const dateOptions = {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
} satisfies Intl.DateTimeFormatOptions;

const timeOptions = {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
} satisfies Intl.DateTimeFormatOptions;

const dateFormatters = new Map<string | undefined, Intl.DateTimeFormat>();
const timeFormatters = new Map<string | undefined, Intl.DateTimeFormat>();

function getFormatter(
  cache: Map<string | undefined, Intl.DateTimeFormat>,
  options: Intl.DateTimeFormatOptions,
  timeZone?: string
): Intl.DateTimeFormat {
  let formatter = cache.get(timeZone);

  if (!formatter) {
    formatter = new Intl.DateTimeFormat('it-IT', {
      ...options,
      timeZone,
    });

    cache.set(timeZone, formatter);
  }

  return formatter;
}

export function formatDate(date: Date, timeZone?: string) {
  return getFormatter(dateFormatters, dateOptions, timeZone).format(date);
}

export function formatTime(date: Date, timeZone?: string) {
  return getFormatter(timeFormatters, timeOptions, timeZone).format(date);
}

export function formatDateTime(date: Date, timeZone?: string) {
  return `${formatDate(date, timeZone)} ${formatTime(date, timeZone)}`;
}

const relativeTimeFormatters = new Map<string, Intl.RelativeTimeFormat>();

const relativeTimeUnits = [
  ['year', 365 * 24 * 60 * 60],
  ['month', 30 * 24 * 60 * 60],
  ['week', 7 * 24 * 60 * 60],
  ['day', 24 * 60 * 60],
  ['hour', 60 * 60],
  ['minute', 60],
] as const satisfies readonly [Intl.RelativeTimeFormatUnit, number][];

function getRelativeTimeFormatter(locale: string): Intl.RelativeTimeFormat {
  let formatter = relativeTimeFormatters.get(locale);

  if (!formatter) {
    formatter = new Intl.RelativeTimeFormat(locale, {
      numeric: 'auto',
      style: 'long',
    });

    relativeTimeFormatters.set(locale, formatter);
  }

  return formatter;
}

export function formatRelativeTime(
  date: Date,
  now: Date,
  locale: string
): string {
  const difference = (date.getTime() - now.getTime()) / 1000;
  const formatter = getRelativeTimeFormatter(locale);

  for (const [unit, seconds] of relativeTimeUnits) {
    if (Math.abs(difference) >= seconds) {
      return formatter.format(Math.trunc(difference / seconds), unit);
    }
  }

  return formatter.format(0, 'second');
}
