import { findStudyPathFiles, silenceConsole } from './lib/academic-utils';
import { readFile } from 'node:fs/promises';
import { performance } from 'node:perf_hooks';
import { calculateGpa } from '../src/lib/academic/gpa';
import { extractPdfText } from '../src/lib/academic/pdf/text';
import { parsePolitoTranscript } from '../src/lib/academic/parsers/polito';

type Outcome =
  | 'parsed_with_gpa'
  | 'parsed_without_gpa'
  | 'incomplete'
  | 'unsupported'
  | 'no_text'
  | 'processing_error';

async function main() {
  const root = process.argv[2];

  if (!root || process.argv.length !== 3) {
    console.error('Usage: academic:batch <directory>');
    process.exitCode = 1;
    return;
  }

  const files = await findStudyPathFiles(root);

  const outcomes: Record<Outcome, number> = {
    parsed_with_gpa: 0,
    parsed_without_gpa: 0,
    incomplete: 0,
    unsupported: 0,
    no_text: 0,
    processing_error: 0,
  };

  const issueOccurrences: Record<string, number> = {};
  const documentsByIssue: Record<string, number> = {};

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

  const start = performance.now();

  const restoreConsole = silenceConsole();

  try {
    const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');

    for (const file of files) {
      let outcome: Outcome = 'processing_error';

      try {
        const data = new Uint8Array(await readFile(file));
        const pages = await extractPdfText(data, pdfjs);

        stats.totalPages += pages.length;

        if (pages.length > 1) {
          stats.multiPageDocuments++;
        }

        const pagesWithText = pages.filter(
          (page) => page.items.length > 0
        ).length;

        if (pagesWithText === 0) {
          outcome = 'no_text';
          continue;
        }

        if (pagesWithText < pages.length) {
          stats.documentsWithPartialText++;
        }

        const parsed = parsePolitoTranscript(pages);
        const gpa = calculateGpa(parsed.exams);

        stats.extractedActivities += parsed.exams.length;
        stats.gradedActivities += gpa.gradedExams;

        const uniqueIssues = new Set<string>();

        for (const issue of parsed.issues) {
          issueOccurrences[issue.code] =
            (issueOccurrences[issue.code] ?? 0) + 1;

          uniqueIssues.add(issue.code);
        }

        for (const code of uniqueIssues) {
          documentsByIssue[code] = (documentsByIssue[code] ?? 0) + 1;
        }

        if (parsed.format === 'unsupported') {
          outcome = 'unsupported';
          continue;
        }

        stats.recognizedDocuments++;

        if (pages.length > 1) {
          stats.recognizedMultiPageDocuments++;
        }

        if (!parsed.complete || !gpa.complete) {
          outcome = 'incomplete';
          continue;
        }

        outcome =
          gpa.weightedAverage === null
            ? 'parsed_without_gpa'
            : 'parsed_with_gpa';

        if (pages.length > 1) {
          stats.parsedMultiPageDocuments++;
        }
      } catch {
        outcome = 'processing_error';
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
