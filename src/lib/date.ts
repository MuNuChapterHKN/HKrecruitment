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

export function formatDate(date: Date, timeZone?: string) {
  return new Intl.DateTimeFormat('it-IT', {
    ...dateOptions,
    timeZone,
  }).format(date);
}

export function formatTime(date: Date, timeZone?: string) {
  return new Intl.DateTimeFormat('it-IT', {
    ...timeOptions,
    timeZone,
  }).format(date);
}

export function formatDateTime(date: Date, timeZone?: string) {
  return `${formatDate(date, timeZone)} ${formatTime(date, timeZone)}`;
}
