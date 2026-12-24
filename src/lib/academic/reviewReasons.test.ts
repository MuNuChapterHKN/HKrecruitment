import { describe, expect, it } from 'vitest';
import {
  getAnalysisExtractionOutcome,
  getManualReviewReasons,
} from './reviewReasons';
import type { AcademicAnalysisResult } from './analyze';

function result(
  overrides: Partial<AcademicAnalysisResult> = {}
): AcademicAnalysisResult {
  return {
    status: 'success',
    format: 'polito',
    complete: true,
    pageCount: 1,
    pagesWithoutText: 0,
    metadata: null,
    exams: [],
    issues: [],
    warnings: [],
    gpa: null,
    ...overrides,
  };
}

describe('academic extraction interpretation', () => {
  it('distinguishes complete, manual-review, insufficient-content, and failed extraction', () => {
    expect(getAnalysisExtractionOutcome(result())).toBe('complete');
    expect(
      getAnalysisExtractionOutcome(
        result({ warnings: ['metadata_incomplete'] })
      )
    ).toBe('manual_review');
    expect(
      getAnalysisExtractionOutcome(
        result({ status: 'unsupported_format', complete: false })
      )
    ).toBe('insufficient_content');
    expect(
      getAnalysisExtractionOutcome(
        result({ status: 'processing_error', complete: false })
      )
    ).toBe('failed');
  });

  it('recognizes complete PhD metadata as successful with GPA not applicable', () => {
    const phd = result({
      status: 'gpa_not_applicable',
      format: 'polito_phd',
      metadata: {
        fullName: 'Ada Lovelace',
        studentId: '000123',
        degreeProgram: 'Electrical Engineering',
        degreeType: 'phd',
      },
    });

    expect(getAnalysisExtractionOutcome(phd)).toBe('complete');
    expect(getManualReviewReasons(phd)).toEqual([]);
  });

  it('renders diagnostics derived from status and completeness even with no parser issue arrays', () => {
    const incomplete = result({
      status: 'incomplete_extraction',
      complete: false,
      issues: [],
      warnings: [],
    });

    expect(getManualReviewReasons(incomplete)).toContain(
      'incomplete_extraction'
    );
    expect(getAnalysisExtractionOutcome(incomplete)).toBe('manual_review');
  });
});
