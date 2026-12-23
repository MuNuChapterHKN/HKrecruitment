import { findStudyPathFiles, silenceConsole } from './utils';
import { readFile } from 'node:fs/promises';
import { basename, dirname } from 'node:path';
import { analyzeAcademicPdf } from '../../src/lib/academic/analyze';
import { calculateGpa } from '../../src/lib/academic/gpa';

async function main() {
  if (process.stdout.isTTY) {
    throw new Error(
      'Private validation data must be piped to the validation script.'
    );
  }

  const root = process.argv[2];
  const version = process.argv[3] ?? 'original';

  if (
    !root ||
    process.argv.length > 4 ||
    (version !== 'original' && version !== 'latest')
  ) {
    throw new Error('Usage: validation-data <directory> [original|latest]');
  }

  const files = await findStudyPathFiles(root, version);

  const restoreConsole = silenceConsole();

  try {
    const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');

    for (const file of files) {
      const identifier = basename(dirname(file));

      try {
        const result = await analyzeAcademicPdf(
          new Uint8Array(await readFile(file)),
          pdfjs
        );

        const baseline = result.gpa?.weightedAverage ?? null;

        const eligible = result.status === 'success' && baseline !== null;

        const averages: Record<string, number | null> = {};

        if (eligible) {
          for (const honors of [30, 31, 32]) {
            averages[`ARITH_L${honors}`] = calculateGpa(result.exams, {
              honorsValue: honors,
            }).arithmeticAverage;
          }

          averages['ROUND_2'] = Number(baseline.toFixed(2));

          averages['TRUNC_2'] = Math.floor((baseline + 1e-9) * 100) / 100;

          for (const honors of [30, 31, 32]) {
            for (const recognized of [true, false]) {
              for (const supernumerary of [true, false]) {
                const exams = result.exams.filter(
                  (exam) =>
                    (recognized || !exam.recognized) &&
                    (supernumerary || !exam.supernumerary)
                );

                const key = [
                  `L${honors}`,
                  `R${Number(recognized)}`,
                  `S${Number(supernumerary)}`,
                ].join('_');

                averages[key] = calculateGpa(exams, {
                  honorsValue: honors,
                }).weightedAverage;
              }
            }
          }
        }

        process.stdout.write(
          JSON.stringify({
            identifier,
            eligible,
            format: result.format,
            averages,
          }) + '\n'
        );
      } catch {
        process.stdout.write(
          JSON.stringify({
            identifier,
            eligible: false,
            format: 'processing_error',
            averages: {},
          }) + '\n'
        );
      }
    }
  } finally {
    restoreConsole();
  }
}

main().catch(() => {
  console.error('Validation extraction failed.');
  process.exitCode = 1;
});
