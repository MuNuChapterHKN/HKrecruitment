import { describe, expect, it } from 'vitest';
import { formatDate, formatDateTime, formatTime } from './date';

describe('Application date formatting', () => {
  const date = new Date(2026, 11, 22, 18, 30);

  it('formats dates as dd/mm/yyyy', () => {
    expect(formatDate(date)).toBe('22/12/2026');
  });

  it('pads single-digit days and months', () => {
    expect(formatDate(new Date(2026, 0, 5))).toBe('05/01/2026');
  });

  it('formats time using a 24-hour clock', () => {
    expect(formatTime(date)).toBe('18:30');
  });

  it('formats midnight as 00:00', () => {
    expect(formatTime(new Date(2026, 0, 1, 0, 0))).toBe('00:00');
  });

  it('formats date and time consistently', () => {
    expect(formatDateTime(date)).toBe('22/12/2026 18:30');
  });

  it('supports an explicit time zone', () => {
    const instant = new Date('2026-12-22T17:30:00Z');

    expect(formatDateTime(instant, 'Europe/Rome')).toBe('22/12/2026 18:30');
  });

  it('handles daylight saving time', () => {
    const instant = new Date('2026-07-22T16:30:00Z');

    expect(formatDateTime(instant, 'Europe/Rome')).toBe('22/07/2026 18:30');
  });

  it('handles year boundaries in the requested time zone', () => {
    const instant = new Date('2026-12-31T23:30:00Z');

    expect(formatDateTime(instant, 'Europe/Rome')).toBe('01/01/2027 00:30');
  });
});

describe('Date formatter reuse', () => {
  it('keeps formatters for different time zones independent', () => {
    const instant = new Date('2026-12-31T23:30:00Z');

    expect(formatDateTime(instant, 'Europe/Rome')).toBe('01/01/2027 00:30');
    expect(formatDateTime(instant, 'UTC')).toBe('31/12/2026 23:30');
    expect(formatDateTime(instant, 'America/New_York')).toBe(
      '31/12/2026 18:30'
    );
    expect(formatDateTime(instant, 'Europe/Rome')).toBe('01/01/2027 00:30');
  });

  it('formats different dates correctly using the same time zone', () => {
    const winter = new Date('2026-01-15T12:00:00Z');
    const summer = new Date('2026-07-15T12:00:00Z');

    expect(formatDateTime(winter, 'Europe/Rome')).toBe('15/01/2026 13:00');
    expect(formatDateTime(summer, 'Europe/Rome')).toBe('15/07/2026 14:00');
    expect(formatDateTime(winter, 'Europe/Rome')).toBe('15/01/2026 13:00');
  });
});
