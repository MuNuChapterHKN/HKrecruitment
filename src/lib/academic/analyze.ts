import { calculateGpa } from './gpa';
import {
  extractPolitoMetadata,
  hasPolitoStudyPlanIndicators,
} from './parsers/polito-metadata';
import {
  isPolitoStudyPlanWithoutGrades,
  parsePolitoTranscript,
} from './parsers/polito';
import type { PolitoIssue } from './parsers/polito';
import { extractPdfText } from './pdf/text';
import type { PdfTextPage } from './pdf/types';
import type { AcademicExam, AcademicMetadata, GpaResult } from './types';

export type AcademicAnalysisStatus =
  | 'success'
  | 'grades_not_included'
  | 'study_plan_not_included'
  | 'no_graded_activities'
  | 'gpa_not_applicable'
  | 'incomplete_extraction'
  | 'unsupported_format'
  | 'no_text'
  | 'processing_error';

export type AcademicDocumentFormat =
  | 'polito'
  | 'polito_without_grades'
  | 'polito_without_study_plan'
  | 'polito_phd'
  | 'unsupported'
  | 'unknown';

export type AcademicAnalysisWarning =
  | 'metadata_missing'
  | 'metadata_incomplete';

export interface AcademicAnalysisResult {
  status: AcademicAnalysisStatus;
  format: AcademicDocumentFormat;
  complete: boolean;
  pageCount: number;
  pagesWithoutText: number;
  metadata: AcademicMetadata | null;
  exams: AcademicExam[];
  issues: PolitoIssue[];
  warnings: AcademicAnalysisWarning[];
  gpa: GpaResult | null;
}

type PdfJs = Parameters<typeof extractPdfText>[1];

function emptyResult(
  status: AcademicAnalysisStatus,
  pageCount = 0,
  pagesWithoutText = 0
): AcademicAnalysisResult {
  return {
    status,
    format: 'unknown',
    complete: false,
    pageCount,
    pagesWithoutText,
    metadata: null,
    warnings: [],
    exams: [],
    issues: [],
    gpa: null,
  };
}

export function analyzeAcademicPages(
  pages: readonly PdfTextPage[]
): AcademicAnalysisResult {
  const pageCount = pages.length;

  const pagesWithoutText = pages.filter((page) =>
    page.items.every((item) => !item.text.trim())
  ).length;

  if (pageCount === 0 || pagesWithoutText === pageCount) {
    return emptyResult('no_text', pageCount, pagesWithoutText);
  }

  const metadata = extractPolitoMetadata(pages);

  const metadataComplete =
    metadata !== null &&
    Object.values(metadata).every((value) => value !== null);

  const warnings: AcademicAnalysisWarning[] = [];

  if (!metadata) {
    warnings.push('metadata_missing');
  } else if (!metadataComplete) {
    warnings.push('metadata_incomplete');
  }

  const base = {
    ...emptyResult('unsupported_format', pageCount, pagesWithoutText),
    metadata,
    warnings,
  };

  if (metadata?.degreeType === 'phd') {
    return {
      ...base,
      status: 'gpa_not_applicable',
      format: 'polito_phd',
      complete: pagesWithoutText === 0 && metadataComplete,
    };
  }

  const parsed = parsePolitoTranscript(pages);

  const transcript = {
    ...base,
    format: parsed.format,
    exams: parsed.exams,
    issues: parsed.issues,
  };

  if (parsed.format === 'unsupported') {
    const issues = parsed.issues.filter(
      (issue) => issue.code !== 'header_not_found'
    );

    if (isPolitoStudyPlanWithoutGrades(pages)) {
      return {
        ...transcript,
        status:
          pagesWithoutText === 0
            ? 'grades_not_included'
            : 'incomplete_extraction',
        format: 'polito_without_grades',
        issues,
      };
    }

    if (
      metadataComplete &&
      pagesWithoutText === 0 &&
      !hasPolitoStudyPlanIndicators(pages)
    ) {
      return {
        ...transcript,
        status: 'study_plan_not_included',
        format: 'polito_without_study_plan',
        issues,
      };
    }

    return transcript;
  }

  const gpa = calculateGpa(parsed.exams);

  if (!parsed.complete || !gpa.complete || pagesWithoutText > 0) {
    return {
      ...transcript,
      status: 'incomplete_extraction',
    };
  }

  return {
    ...transcript,
    status: gpa.weightedAverage === null ? 'no_graded_activities' : 'success',
    complete: true,
    gpa,
  };
}

export async function analyzeAcademicPdf(
  data: Uint8Array,
  pdfjs: PdfJs,
  signal?: AbortSignal
): Promise<AcademicAnalysisResult> {
  try {
    signal?.throwIfAborted();

    const pages = await extractPdfText(data, pdfjs, signal);

    signal?.throwIfAborted();

    return analyzeAcademicPages(pages);
  } catch {
    signal?.throwIfAborted();

    return emptyResult('processing_error');
  }
}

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
