import type { AcademicAnalysisResult } from './analyze';

export function getManualReviewReasons(
  result: AcademicAnalysisResult
): string[] {
  const reasons = new Set<string>(result.warnings);

  if (result.status !== 'success' && result.status !== 'gpa_not_applicable') {
    reasons.add(result.status);
  }

  for (const issue of result.issues) {
    reasons.add(issue.code);
  }

  if (!result.complete && reasons.size === 0) {
    reasons.add('incomplete_analysis');
  }

  return [...reasons];
}

export type AnalysisExtractionOutcome =
  | 'complete'
  | 'manual_review'
  | 'insufficient_content'
  | 'failed';

export function getAnalysisExtractionOutcome(
  result: AcademicAnalysisResult
): AnalysisExtractionOutcome {
  if (result.status === 'processing_error') return 'failed';
  if (result.status === 'unsupported_format' || result.status === 'no_text') {
    return 'insufficient_content';
  }
  if (result.complete && getManualReviewReasons(result).length === 0) {
    return 'complete';
  }
  return 'manual_review';
}
