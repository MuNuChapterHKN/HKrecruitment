export type TimeslotRange = {
  startDate: string;
  endDate: string;
  startHour: number;
  endHour: number;
};

type ExistingSlot = { id: string; startingFrom: Date };

function pad(value: number) {
  return String(value).padStart(2, '0');
}

export function localDateKey(date: Date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function parseLocalDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) || localDateKey(date) !== value
    ? null
    : date;
}

export function previewTimeslotChanges<T extends ExistingSlot>(
  existingSlots: T[],
  range: TimeslotRange
) {
  const start = parseLocalDate(range.startDate);
  const end = parseLocalDate(range.endDate);
  if (!start || !end) throw new Error('Invalid date range');

  const existingCounts = new Map<number, number>();
  for (const slot of existingSlots) {
    const key = slot.startingFrom.getTime();
    existingCounts.set(key, (existingCounts.get(key) ?? 0) + 1);
  }
  const retainedCounts = new Map<number, number>();
  const additions: Date[] = [];

  for (
    const day = new Date(start);
    day <= end;
    day.setDate(day.getDate() + 1)
  ) {
    for (let hour = range.startHour; hour <= range.endHour; hour++) {
      const date = new Date(day);
      date.setHours(hour, 0, 0, 0);
      const key = date.getTime();
      const retained = retainedCounts.get(key) ?? 0;
      if (retained < (existingCounts.get(key) ?? 0)) {
        retainedCounts.set(key, retained + 1);
      } else {
        additions.push(date);
      }
    }
  }

  const removals = existingSlots.filter((slot) => {
    const key = slot.startingFrom.getTime();
    const remaining = retainedCounts.get(key) ?? 0;
    if (remaining === 0) return true;
    retainedCounts.set(key, remaining - 1);
    return false;
  });

  return { additions, removals };
}
