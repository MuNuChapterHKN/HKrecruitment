import { describe, expect, it } from 'vitest';
import { formatRelativeTime } from './date';

describe('formatRelativeTime', () => {
  const now = new Date('2026-12-24T12:00:00Z');

  function formatOffset(seconds: number, locale = 'en') {
    return formatRelativeTime(
      new Date(now.getTime() + seconds * 1000),
      now,
      locale
    );
  }

  it.each([
    [0, 'now'],
    [-30, 'now'],
    [30, 'now'],
    [-60, '1 minute ago'],
    [-300, '5 minutes ago'],
    [-3599, '59 minutes ago'],
    [-3600, '1 hour ago'],
    [-10800, '3 hours ago'],
    [-86400, 'yesterday'],
    [-259200, '3 days ago'],
    [-604800, 'last week'],
    [-1209600, '2 weeks ago'],
    [-2592000, 'last month'],
    [-10368000, '4 months ago'],
    [-31536000, 'last year'],
    [-63072000, '2 years ago'],
    [300, 'in 5 minutes'],
    [10800, 'in 3 hours'],
    [86400, 'tomorrow'],
    [259200, 'in 3 days'],
  ] as const)('formats an offset of %s seconds', (seconds, expected) => {
    expect(formatOffset(seconds)).toBe(expected);
  });

  it('supports Italian localization', () => {
    expect(formatOffset(-259200, 'it')).toBe('3 giorni fa');
  });

  it('supports future dates in Italian', () => {
    expect(formatOffset(259200, 'it')).toBe('tra 3 giorni');
  });

  it('supports different locales independently', () => {
    expect(formatOffset(-300, 'en')).toBe('5 minutes ago');
    expect(formatOffset(-300, 'it')).toBe('5 minuti fa');
    expect(formatOffset(-300, 'en')).toBe('5 minutes ago');
  });
});
