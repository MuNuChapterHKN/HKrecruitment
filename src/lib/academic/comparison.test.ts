import { describe, expect, it } from 'vitest';
import {
  compareAcademicName,
  compareAcademicText,
  compareDeclaredProgramme,
  compareGpa,
  formatGpa,
  getDataConsistencyOutcome,
  getGpaDifference,
  getApplicantDataComparisons,
  getReliableWeightedGpa,
  normalizeAcademicText,
} from './comparison';
import { coursesByDegree } from '@/app/apply/courses';

describe('academic metadata comparison', () => {
  it('keeps academic equivalence handling separate from the eligible programme catalogue', () => {
    expect(coursesByDegree.bsc).toHaveLength(9);
    expect(coursesByDegree.msc).toHaveLength(16);
    expect(coursesByDegree.phd).toEqual([]);
    expect(coursesByDegree.msc).toContain('Communications Engineering');
    expect(coursesByDegree.msc).not.toContain(
      'Communications and Computer Networks Engineering'
    );
  });
  it('distinguishes complete extraction from comparison consistency', () => {
    expect(getDataConsistencyOutcome(['match', 'equivalent'])).toBe('match');
    expect(getDataConsistencyOutcome(['match', 'mismatch'])).toBe('mismatch');
    expect(getDataConsistencyOutcome(['match', 'unavailable'])).toBe(
      'partial_match'
    );
    expect(getDataConsistencyOutcome(['unavailable', 'not_comparable'])).toBe(
      'unavailable'
    );
  });
  it('normalizes Unicode, case, and whitespace without fuzzy matching', () => {
    expect(normalizeAcademicText('  ÉCOLE\u00a0  Engineering ')).toBe(
      'école engineering'
    );
    expect(compareAcademicText('Engineering', '  ENGINEERING  ')).toBe('match');
    expect(compareAcademicText('Engineering', 'Engineering Science')).toBe(
      'mismatch'
    );
  });

  it('compares exact, bilingual, and confirmed historical programme names symmetrically and by degree', () => {
    expect(
      compareDeclaredProgramme(
        'msc',
        'Communications Engineering',
        'Communications Engineering'
      )
    ).toBe('match');
    expect(
      compareDeclaredProgramme(
        'bsc',
        'Ingegneria Informatica',
        'Computer Engineering'
      )
    ).toBe('equivalent');
    expect(
      compareDeclaredProgramme(
        'bsc',
        'Ingegneria Informatica (Computer Engineering)',
        'Computer Engineering'
      )
    ).toBe('equivalent');
    expect(
      compareDeclaredProgramme(
        'bsc',
        'Computer Engineering',
        'Ingegneria Informatica (Computer Engineering)'
      )
    ).toBe('equivalent');
    expect(
      compareDeclaredProgramme(
        'msc',
        'Communications Engineering',
        'Ingegneria Telematica e delle Comunicazioni'
      )
    ).toBe('equivalent');
    expect(
      compareDeclaredProgramme(
        'msc',
        'Communications and Computer Networks Engineering (Ingegneria Telematica e delle Comunicazioni)',
        'Communications Engineering'
      )
    ).toBe('equivalent');
    expect(
      compareDeclaredProgramme(
        'msc',
        'Ingegneria Telematica e delle Comunicazioni',
        'Communications Engineering'
      )
    ).toBe('equivalent');
    expect(
      compareDeclaredProgramme(
        'bsc',
        'Communications Engineering',
        'Something else'
      )
    ).toBe('mismatch');
    expect(
      compareDeclaredProgramme(
        'bsc',
        'Communications Engineering',
        'Ingegneria Telematica e delle Comunicazioni'
      )
    ).toBe('mismatch');
    expect(
      compareDeclaredProgramme(
        'bsc',
        'Ingegneria Informatica',
        'Ingegneria Biomedica'
      )
    ).toBe('mismatch');
    expect(
      compareDeclaredProgramme('msc', '', 'Communications Engineering')
    ).toBe('unavailable');
  });

  it('treats the generic PhD placeholder as not comparable while comparing specific programmes', () => {
    expect(
      compareDeclaredProgramme('phd', 'PhD', 'Electrical Engineering')
    ).toBe('not_comparable');
    expect(compareDeclaredProgramme('phd', 'PhD', null)).toBe('unavailable');
    expect(
      compareDeclaredProgramme(
        'phd',
        'Electrical Engineering',
        'Electrical Engineering'
      )
    ).toBe('match');
    expect(
      compareDeclaredProgramme(
        'phd',
        'Electrical Engineering',
        'Computer Science'
      )
    ).toBe('mismatch');
  });

  it('keeps PhD GPA not applicable and still compares degree level independently', () => {
    const comparisons = getApplicantDataComparisons(
      {
        name: 'Ada',
        surname: 'Lovelace',
        degreeLevel: 'phd',
        course: 'PhD',
        gpa: '0',
      },
      {
        status: 'gpa_not_applicable',
        complete: true,
        metadata: {
          fullName: 'Ada Lovelace',
          degreeType: 'msc',
          degreeProgram: 'Electrical Engineering',
        },
        gpa: null,
      }
    );

    expect(comparisons.gpa).toBe('not_applicable');
    expect(comparisons.programme).toBe('not_comparable');
    expect(comparisons.degree).toBe('mismatch');
  });

  it('accepts both given-name and surname ordering', () => {
    expect(compareAcademicName('Ada', 'Lovelace', 'Ada Lovelace')).toBe(
      'match'
    );
    expect(compareAcademicName('Ada', 'Lovelace', 'Lovelace Ada')).toBe(
      'match'
    );
    expect(compareAcademicName('Ada', 'Lovelace', null)).toBe('unavailable');
  });

  it('compares valid GPAs using the displayed two-decimal precision', () => {
    expect(formatGpa(28.456)).toBe('28.46');
    expect(compareGpa(28.454, 28.45)).toBe('match');
    expect(compareGpa(28.45, 28.46)).toBe('mismatch');
  });

  it('shows signed GPA differences using the same displayed rounding', () => {
    expect(getGpaDifference('28.00', 28.125)).toBe('+0.13');
    expect(getGpaDifference('28.25', 28.125)).toBe('-0.12');
    expect(getGpaDifference('28.004', 28.004)).toBe('0.00');
    expect(getGpaDifference('', 28)).toBeNull();
    expect(getGpaDifference('28', null)).toBeNull();
  });

  it('treats missing and invalid GPA values as unavailable', () => {
    expect(formatGpa(null)).toBeNull();
    expect(formatGpa('not a number')).toBeNull();
    expect(formatGpa(31)).toBeNull();
    expect(compareGpa('', 28)).toBe('unavailable');
  });

  it('suppresses GPA when extraction is incomplete or not successful', () => {
    const incomplete = {
      status: 'success',
      complete: false,
      gpa: { complete: true, weightedAverage: 28 },
    };
    const partialGpa = {
      status: 'success',
      complete: true,
      gpa: { complete: false, weightedAverage: 28 },
    };
    const unsupported = {
      status: 'unsupported_format',
      complete: false,
      gpa: { complete: true, weightedAverage: 28 },
    };

    expect(getReliableWeightedGpa(incomplete)).toBeNull();
    expect(getReliableWeightedGpa(partialGpa)).toBeNull();
    expect(getReliableWeightedGpa(unsupported)).toBeNull();
    expect(
      getReliableWeightedGpa({
        status: 'success',
        complete: true,
        gpa: { complete: true, weightedAverage: 28 },
      })
    ).toBe(28);
  });
});
