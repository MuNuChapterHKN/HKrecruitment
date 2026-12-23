import { readFile } from 'node:fs/promises';
import { analyzeAcademicPdf } from '../../src/lib/academic/analyze';
import { increment, withSilentConsole } from './utils';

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

  const result = await withSilentConsole(async () => {
    const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
    const data = new Uint8Array(await readFile(files[0]));

    return analyzeAcademicPdf(data, pdfjs);
  });

  console.log('\n=== DOCUMENT ANALYSIS ===');

  console.table({
    status: result.status,
    format: result.format,
    complete: result.complete,
    pages: result.pageCount,
    pagesWithText: result.pageCount - result.pagesWithoutText,
    extractedExams: result.exams.length,
    issues: result.issues.length,
    warnings: result.warnings.length,
  });

  console.log('\n=== ACADEMIC METADATA ===');

  if (details) {
    console.log('Private local details. Do not share this output.');
    console.table(result.metadata ?? {});
  } else {
    console.table({
      fullNameExtracted: Boolean(result.metadata?.fullName),
      studentIdExtracted: Boolean(result.metadata?.studentId),
      degreeProgramExtracted: Boolean(result.metadata?.degreeProgram),
      degreeType: result.metadata?.degreeType ?? null,
    });
  }

  console.log('\n=== GPA ANALYSIS ===');

  if (result.gpa) {
    console.table({
      ...result.gpa,
      reliable: result.status === 'success',
    });
  } else {
    console.log('GPA not available.');
  }

  if (details && result.exams.length > 0) {
    console.log('\n=== EXTRACTED ACTIVITIES ===');

    console.table(
      result.exams.map((exam) => ({
        code: exam.code,
        name: exam.name,
        grade: exam.rawGrade,
        credits: exam.credits,
        status: exam.status,
        date: exam.date,
        honors: exam.honors,
        recognized: exam.recognized ?? false,
        supernumerary: exam.supernumerary ?? false,
        ofa: exam.ofa ?? false,
        page: exam.page,
      }))
    );
  }

  if (result.issues.length > 0) {
    console.log('\n=== EXTRACTION ISSUES ===');

    const counts: Record<string, number> = {};

    for (const issue of result.issues) {
      increment(counts, issue.code);
    }

    console.table(counts);

    if (details) console.table(result.issues);
  }

  if (result.warnings.length > 0) {
    console.log('\n=== ANALYSIS WARNINGS ===');

    console.table(result.warnings.map((warning) => ({ warning })));
  }

  if (result.status === 'processing_error') {
    process.exitCode = 1;
  } else if (!result.complete || result.warnings.length > 0) {
    process.exitCode = 2;
  }
}

main().catch(() => {
  console.error('Academic document processing failed.');
  process.exitCode = 1;
});
