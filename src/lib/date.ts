const dateFormatter = new Intl.DateTimeFormat('it-IT', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

const dateTimeFormatter = new Intl.DateTimeFormat('it-IT', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

export function formatItalianDate(date: Date) {
  return dateFormatter.format(date);
}

export function formatItalianDateTime(date: Date) {
  return dateTimeFormatter.format(date);
}
