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
