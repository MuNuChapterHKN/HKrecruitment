import { readFile } from 'node:fs/promises';
import { performance } from 'node:perf_hooks';
import {
  analyzeAcademicPdf,
  type AcademicAnalysisStatus,
} from '../../src/lib/academic/analyze';
import {
  findStudyPathFiles,
  increment,
  isStudyPathVersion,
  silenceConsole,
} from './utils';

async function main() {
  const root = process.argv[2];
  const version = process.argv[3] ?? 'original';

  if (!root || process.argv.length > 4 || !isStudyPathVersion(version)) {
    console.error('Usage: academic:batch <directory> [original|latest|all]');
    process.exitCode = 1;
    return;
  }

  const files = await findStudyPathFiles(root, version);

  const outcomes: Record<AcademicAnalysisStatus, number> = {
    success: 0,
    gpa_not_applicable: 0,
    no_graded_activities: 0,
    grades_not_included: 0,
    study_plan_not_included: 0,
    incomplete_extraction: 0,
    unsupported_format: 0,
    no_text: 0,
    processing_error: 0,
  };

  const issueOccurrences: Record<string, number> = {};
  const documentsByIssue: Record<string, number> = {};
  const warningOccurrences: Record<string, number> = {};
  const coverage: Record<string, number> = {};

  const stats = {
    documents: files.length,
    processed: 0,
    totalPages: 0,
    multiPageDocuments: 0,
    recognizedDocuments: 0,
    recognizedMultiPageDocuments: 0,
    parsedMultiPageDocuments: 0,
    extractedActivities: 0,
    gradedActivities: 0,
    documentsWithPartialText: 0,
  };

  const metadataStats = {
    complete: 0,
    partial: 0,
    missing: 0,
    fullName: 0,
    studentId: 0,
    degreeProgram: 0,
    degreeType: 0,
    bsc: 0,
    msc: 0,
    phd: 0,
    gpaWithoutCompleteMetadata: 0,
  };

  const start = performance.now();
  const restoreConsole = silenceConsole();

  try {
    const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');

    for (const file of files) {
      let outcome: AcademicAnalysisStatus = 'processing_error';

      try {
        const data = new Uint8Array(await readFile(file));
        const result = await analyzeAcademicPdf(data, pdfjs);

        outcome = result.status;

        stats.totalPages += result.pageCount;

        const multiPage = result.pageCount > 1;

        if (multiPage) {
          stats.multiPageDocuments++;
        }

        if (
          result.pagesWithoutText > 0 &&
          result.pagesWithoutText < result.pageCount
        ) {
          stats.documentsWithPartialText++;
        }

        if (result.format === 'polito') {
          stats.recognizedDocuments++;

          if (multiPage) {
            stats.recognizedMultiPageDocuments++;

            if (result.complete) {
              stats.parsedMultiPageDocuments++;
            }
          }
        }

        stats.extractedActivities += result.exams.length;
        stats.gradedActivities += result.exams.filter(
          (exam) => exam.status === 'graded'
        ).length;

        const uniqueIssues = new Set<string>();

        for (const issue of result.issues) {
          increment(issueOccurrences, issue.code);
          uniqueIssues.add(issue.code);
        }

        for (const issue of uniqueIssues) {
          increment(documentsByIssue, issue);
        }

        for (const warning of new Set(result.warnings)) {
          increment(warningOccurrences, warning);
        }

        const metadata = result.metadata;

        const metadataStatus = !metadata
          ? 'missing'
          : Object.values(metadata).every((value) => value !== null)
            ? 'complete'
            : 'partial';

        metadataStats[metadataStatus]++;

        increment(coverage, `${outcome} | metadata_${metadataStatus}`);

        if (metadata?.fullName) metadataStats.fullName++;
        if (metadata?.studentId) metadataStats.studentId++;
        if (metadata?.degreeProgram) metadataStats.degreeProgram++;

        if (metadata?.degreeType) {
          metadataStats.degreeType++;
          metadataStats[metadata.degreeType]++;
        }

        if (outcome === 'success' && metadataStatus !== 'complete') {
          metadataStats.gpaWithoutCompleteMetadata++;
        }
      } catch {
        outcome = 'processing_error';
        metadataStats.missing++;

        increment(coverage, 'processing_error | metadata_missing');
      } finally {
        outcomes[outcome]++;
        stats.processed++;
      }
    }
  } finally {
    restoreConsole();
  }

  const duration = (performance.now() - start) / 1000;

  console.log('\n=== ANONYMOUS BATCH SUMMARY ===');
  console.table(stats);

  console.log('\n=== DOCUMENT OUTCOMES ===');

  console.table(
    Object.entries(outcomes).map(([outcome, count]) => ({
      outcome,
      count,
      percentage: files.length
        ? ((count / files.length) * 100).toFixed(2)
        : '0.00',
    }))
  );

  console.log('\n=== METADATA COVERAGE ===');
  console.table(metadataStats);

  console.log('\n=== OUTCOME AND METADATA COVERAGE ===');

  console.table(
    Object.entries(coverage)
      .sort((a, b) => b[1] - a[1])
      .map(([category, documents]) => ({
        category,
        documents,
      }))
  );

  console.log('\n=== ISSUE OCCURRENCES ===');

  console.table(
    Object.entries(issueOccurrences)
      .sort((a, b) => b[1] - a[1])
      .map(([issue, count]) => ({
        issue,
        occurrences: count,
        affectedDocuments: documentsByIssue[issue],
      }))
  );

  console.log('\n=== WARNING OCCURRENCES ===');

  console.table(
    Object.entries(warningOccurrences)
      .sort((a, b) => b[1] - a[1])
      .map(([warning, documents]) => ({
        warning,
        affectedDocuments: documents,
      }))
  );

  console.log('\n=== PERFORMANCE ===');

  console.table({
    totalSeconds: Number(duration.toFixed(3)),
    millisecondsPerDocument: files.length
      ? Number(((duration * 1000) / files.length).toFixed(2))
      : 0,
    documentsPerSecond:
      duration > 0 ? Number((files.length / duration).toFixed(2)) : 0,
  });
}

main().catch(() => {
  console.error('Academic batch processing failed.');
  process.exitCode = 1;
});
