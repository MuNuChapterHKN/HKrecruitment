import { describe, expect, it } from 'vitest';
import { calculateGpa } from './gpa';
import type { AcademicExam } from './types';

function exam(overrides: Partial<AcademicExam> = {}): AcademicExam {
  return {
    code: '01TEST',
    name: 'Synthetic examination',
    status: 'graded',
    grade: 30,
    honors: false,
    credits: 6,
    rawGrade: '30/30',
    page: 1,
    ...overrides,
  };
}

describe('calculateGpa', () => {
  it('calculates credit-weighted and arithmetic averages', () => {
    const result = calculateGpa([
      exam({ grade: 24, credits: 6 }),
      exam({ grade: 30, credits: 12 }),
    ]);

    expect(result.weightedAverage).toBe(28);
    expect(result.arithmeticAverage).toBe(27);
    expect(result.gradedCredits).toBe(18);
    expect(result.weightedSum).toBe(504);
    expect(result.gradedExams).toBe(2);
    expect(result.complete).toBe(true);
  });

  it('counts honors as 30 by default', () => {
    const result = calculateGpa([exam({ honors: true })]);

    expect(result.weightedAverage).toBe(30);
    expect(result.honorsExams).toBe(1);
  });

  it('supports a configurable honors value', () => {
    const result = calculateGpa([exam({ honors: true }), exam({ grade: 28 })], {
      honorsValue: 32,
    });

    expect(result.weightedAverage).toBe(30);
  });

  it('excludes passed activities without numerical grades', () => {
    const result = calculateGpa([
      exam({ grade: 28 }),
      exam({
        status: 'passed',
        grade: null,
        credits: 30,
        rawGrade: 'superato',
      }),
    ]);

    expect(result.weightedAverage).toBe(28);
    expect(result.gradedCredits).toBe(6);
    expect(result.passedCredits).toBe(30);
    expect(result.complete).toBe(true);
  });

  it('excludes pending examinations', () => {
    const result = calculateGpa([
      exam({ grade: 27 }),
      exam({
        status: 'pending',
        grade: null,
        rawGrade: '-',
      }),
    ]);

    expect(result.weightedAverage).toBe(27);
    expect(result.pendingExams).toBe(1);
    expect(result.complete).toBe(true);
  });

  it('marks unknown grades as unresolved', () => {
    const result = calculateGpa([
      exam(),
      exam({
        status: 'unknown',
        grade: null,
        rawGrade: 'unrecognized',
      }),
    ]);

    expect(result.weightedAverage).toBe(30);
    expect(result.unresolvedExams).toBe(1);
    expect(result.complete).toBe(false);
  });

  it('rejects invalid numerical grades', () => {
    for (const grade of [17, 31, 28.5, NaN, null]) {
      const result = calculateGpa([exam({ grade })]);

      expect(result.weightedAverage).toBeNull();
      expect(result.unresolvedExams).toBe(1);
      expect(result.complete).toBe(false);
    }
  });

  it('marks graded examinations without valid credits as unresolved', () => {
    for (const credits of [null, 0, -6, NaN, Infinity]) {
      const result = calculateGpa([exam({ credits })]);

      expect(result.weightedAverage).toBeNull();
      expect(result.complete).toBe(false);
    }
  });

  it('supports fractional credits', () => {
    const result = calculateGpa([
      exam({ grade: 24, credits: 4.5 }),
      exam({ grade: 30, credits: 9 }),
    ]);

    expect(result.weightedAverage).toBe(28);
    expect(result.gradedCredits).toBe(13.5);
  });

  it('rejects honors associated with a grade below 30', () => {
    const result = calculateGpa([exam({ grade: 29, honors: true })]);

    expect(result.complete).toBe(false);
    expect(result.weightedAverage).toBeNull();
  });

  it('supports qualitative transcripts without credits', () => {
    const result = calculateGpa([
      exam({
        status: 'passed',
        grade: null,
        credits: null,
        rawGrade: 'pass with merit',
      }),
    ]);

    expect(result.weightedAverage).toBeNull();
    expect(result.complete).toBe(true);
    expect(result.unresolvedExams).toBe(0);
  });

  it('returns no average for an empty record', () => {
    const result = calculateGpa([]);

    expect(result.weightedAverage).toBeNull();
    expect(result.arithmeticAverage).toBeNull();
    expect(result.gradedCredits).toBe(0);
  });

  it('preserves numerical precision', () => {
    const result = calculateGpa([
      exam({ grade: 28, credits: 6 }),
      exam({ grade: 30, credits: 9 }),
      exam({ grade: 27, credits: 7 }),
    ]);

    expect(result.weightedAverage).toBe(627 / 22);
  });

  it('rejects invalid honors policies', () => {
    for (const honorsValue of [29, NaN, Infinity]) {
      expect(() => calculateGpa([], { honorsValue })).toThrow(RangeError);
    }
  });
});
