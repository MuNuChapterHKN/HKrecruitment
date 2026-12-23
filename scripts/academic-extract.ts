import { readFile } from 'node:fs/promises';
import { calculateGpa } from '../src/lib/academic/gpa';
import { extractPdfText } from '../src/lib/academic/pdf/text';
import { parsePolitoTranscript } from '../src/lib/academic/parsers/polito';

async function main() {
  const args = process.argv.slice(2);
  const details = args.includes('--details');
  const files = args.filter((arg) => !arg.startsWith('--'));

  if (
    files.length !== 1 ||
    args.some((arg) => arg.startsWith('--') && arg !== '--details')
  ) {
    console.error('Usage: academic:extract <pdf> [--details]');
    process.exitCode = 1;
    return;
  }

  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');

  const data = new Uint8Array(await readFile(files[0]));
  const pages = await extractPdfText(data, pdfjs);
  const parsed = parsePolitoTranscript(pages);
  const gpa = calculateGpa(parsed.exams);

  console.log('\n=== DOCUMENT ANALYSIS ===');

  console.table({
    pages: pages.length,
    pagesWithText: pages.filter((page) => page.items.length > 0).length,
    format: parsed.format,
    headersFound: parsed.headersFound,
    extractedExams: parsed.exams.length,
    extractionComplete: parsed.complete,
    issues: parsed.issues.length,
  });

  if (details) {
    console.log('\n=== EXTRACTED EXAMS ===');
    console.table(
      parsed.exams.map((exam) => ({
        code: exam.code,
        name: exam.name,
        grade: exam.rawGrade,
        credits: exam.credits,
        status: exam.status,
        page: exam.page,
      }))
    );
  }

  console.log('\n=== GPA ANALYSIS ===');

  console.table({
    ...gpa,
    reliable: parsed.complete && gpa.complete && gpa.weightedAverage !== null,
  });

  if (parsed.issues.length > 0) {
    console.log('\n=== EXTRACTION ISSUES ===');

    const counts: Record<string, number> = {};

    for (const issue of parsed.issues) {
      counts[issue.code] = (counts[issue.code] ?? 0) + 1;
    }

    console.table(counts);

    if (details) console.table(parsed.issues);
  }

  if (!parsed.complete || !gpa.complete) {
    process.exitCode = 2;
  }
}

main().catch(() => {
  console.error('Academic document processing failed.');
  process.exitCode = 1;
});
