import type { DegreeLevel } from '@/lib/degrees';
import { areEquivalentProgrammes } from './programme-equivalences';

export type ComparisonOutcome =
  | 'match'
  | 'partial_match'
  | 'equivalent'
  | 'mismatch'
  | 'unavailable'
  | 'not_applicable'
  | 'not_comparable';

export type DataConsistencyOutcome =
  | 'match'
  | 'partial_match'
  | 'mismatch'
  | 'unavailable';

export function getDataConsistencyOutcome(
  outcomes: readonly ComparisonOutcome[]
): DataConsistencyOutcome {
  if (outcomes.includes('mismatch')) return 'mismatch';
  const comparable = outcomes.filter(
    (outcome) => outcome === 'match' || outcome === 'equivalent'
  );
  if (comparable.length === 0) return 'unavailable';
  if (outcomes.includes('unavailable')) return 'partial_match';
  return 'match';
}

export type ApplicantDataForComparison = {
  name: string;
  surname: string;
  degreeLevel: DegreeLevel;
  course: string;
  gpa: string;
};

export function getApplicantDataComparisons(
  applicant: ApplicantDataForComparison,
  result: {
    status: string;
    metadata: {
      fullName: string | null;
      degreeType: DegreeLevel | null;
      degreeProgram: string | null;
    } | null;
    gpa: GpaAnalysisInput['gpa'];
    complete: boolean;
  }
): Record<'name' | 'degree' | 'programme' | 'gpa', ComparisonOutcome> {
  const metadata = result.metadata;
  const gpaNotApplicable = result.status === 'gpa_not_applicable';
  const reliableGpa = getReliableWeightedGpa(result);
  return {
    name: metadata
      ? compareAcademicName(
          applicant.name,
          applicant.surname,
          metadata.fullName
        )
      : 'unavailable',
    degree: metadata
      ? compareAcademicText(applicant.degreeLevel, metadata.degreeType)
      : 'unavailable',
    programme: metadata
      ? compareDeclaredProgramme(
          applicant.degreeLevel,
          applicant.course,
          metadata.degreeProgram
        )
      : 'unavailable',
    gpa: gpaNotApplicable
      ? 'not_applicable'
      : compareGpa(applicant.gpa, reliableGpa),
  };
}

export type ApplicantDataComparisons = ReturnType<
  typeof getApplicantDataComparisons
>;

type GpaAnalysisInput = {
  status: string;
  complete: boolean;
  gpa: {
    complete: boolean;
    weightedAverage: number | null;
  } | null;
};

export function getReliableWeightedGpa(
  result: GpaAnalysisInput | null | undefined
): number | null {
  if (
    !result ||
    result.status !== 'success' ||
    !result.complete ||
    !result.gpa?.complete
  ) {
    return null;
  }
  return result.gpa.weightedAverage;
}

export function normalizeAcademicText(value: string): string {
  return value.normalize('NFKC').trim().replace(/\s+/gu, ' ').toLowerCase();
}

export function compareAcademicText(
  declared: string | null | undefined,
  extracted: string | null | undefined
): ComparisonOutcome {
  if (!declared?.trim() || !extracted?.trim()) return 'unavailable';
  return normalizeAcademicText(declared) === normalizeAcademicText(extracted)
    ? 'match'
    : 'mismatch';
}

export function compareProgramme(
  degreeLevel: DegreeLevel,
  declared: string | null | undefined,
  extracted: string | null | undefined
): ComparisonOutcome {
  if (!declared?.trim() || !extracted?.trim()) return 'unavailable';
  if (normalizeAcademicText(declared) === normalizeAcademicText(extracted)) {
    return 'match';
  }
  return areEquivalentProgrammes(degreeLevel, declared, extracted)
    ? 'equivalent'
    : 'mismatch';
}

export function compareDeclaredProgramme(
  degreeLevel: DegreeLevel,
  declared: string | null | undefined,
  extracted: string | null | undefined
): ComparisonOutcome {
  if (
    degreeLevel === 'phd' &&
    normalizeAcademicText(declared ?? '') === 'phd'
  ) {
    return extracted?.trim() ? 'not_comparable' : 'unavailable';
  }
  return compareProgramme(degreeLevel, declared, extracted);
}

export function compareAcademicName(
  givenName: string,
  surname: string,
  extracted: string | null | undefined
): ComparisonOutcome {
  if (!extracted?.trim()) return 'unavailable';

  const expected = normalizeAcademicText(`${givenName} ${surname}`);
  const reversed = normalizeAcademicText(`${surname} ${givenName}`);
  const actual = normalizeAcademicText(extracted);

  return actual === expected || actual === reversed ? 'match' : 'mismatch';
}

function parseGpa(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'string' && !value.trim()) return null;
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) && parsed >= 0 && parsed <= 30 ? parsed : null;
}

export function formatGpa(
  value: string | number | null | undefined
): string | null {
  const parsed = parseGpa(value);
  return parsed === null ? null : parsed.toFixed(2);
}

export function compareGpa(
  declared: string | number | null | undefined,
  extracted: number | null | undefined
): ComparisonOutcome {
  const declaredGpa = formatGpa(declared);
  const extractedGpa = formatGpa(extracted);

  if (declaredGpa === null || extractedGpa === null) return 'unavailable';
  return declaredGpa === extractedGpa ? 'match' : 'mismatch';
}

export function getGpaDifference(
  declared: string | number | null | undefined,
  calculated: number | null | undefined
): string | null {
  const declaredGpa = formatGpa(declared);
  const calculatedGpa = formatGpa(calculated);
  if (declaredGpa === null || calculatedGpa === null) return null;

  const difference = Number(calculatedGpa) - Number(declaredGpa);
  const roundedDifference = Number(difference.toFixed(2));
  const normalizedDifference = Object.is(roundedDifference, -0)
    ? 0
    : roundedDifference;
  return `${normalizedDifference > 0 ? '+' : ''}${normalizedDifference.toFixed(2)}`;
}
