import { describe, expect, it } from 'vitest';
import { formatRecruitmentCode } from './recruitment';

describe('Recruitment code formatting', () => {
  it.each([
    [2026, 1, 'Y2026 H1'],
    [2026, 2, 'Y2026 H2'],
    [2026, 3, 'Y2026 H3'],
    [2027, 1, 'Y2027 H1'],
  ])('formats year %i and semester %i', (year, semester, expected) => {
    expect(formatRecruitmentCode(year, semester)).toBe(expected);
  });
});
