import { findStudyPathFiles, silenceConsole } from './lib/academic-utils';
import { readFile } from 'node:fs/promises';
import { basename, dirname } from 'node:path';
import { extractPdfText } from '../src/lib/academic/pdf/text';
import { parsePolitoTranscript } from '../src/lib/academic/parsers/polito';
import { calculateGpa } from '../src/lib/academic/gpa';

async function main() {
  if (process.stdout.isTTY) {
    throw new Error(
      'Private validation data must be piped to the validation script.'
    );
  }

  const root = process.argv[2];

  if (!root) throw new Error('Missing dataset directory');

  const files = await findStudyPathFiles(root);

  const restoreConsole = silenceConsole();

  try {
    const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');

    for (const file of files) {
      const identifier = basename(dirname(file));

      try {
        const pages = await extractPdfText(
          new Uint8Array(await readFile(file)),
          pdfjs
        );

        const parsed = parsePolitoTranscript(pages);
        const baseline = calculateGpa(parsed.exams);

        const eligible =
          parsed.complete &&
          baseline.complete &&
          baseline.weightedAverage !== null;

        const averages: Record<string, number | null> = {};

        if (eligible) {
          for (const honors of [30, 31, 32]) {
            averages[`ARITH_L${honors}`] = calculateGpa(parsed.exams, {
              honorsValue: honors,
            }).arithmeticAverage;
          }

          averages['ROUND_2'] = Number(baseline.weightedAverage!.toFixed(2));

          averages['TRUNC_2'] =
            Math.floor((baseline.weightedAverage! + 1e-9) * 100) / 100;

          for (const honors of [30, 31, 32]) {
            for (const recognized of [true, false]) {
              for (const supernumerary of [true, false]) {
                const exams = parsed.exams.filter(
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
            format: parsed.format,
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
