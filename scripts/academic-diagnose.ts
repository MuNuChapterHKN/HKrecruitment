import { findStudyPathFiles, silenceConsole } from './lib/academic-utils';
import { readFile } from 'node:fs/promises';
import { extractPdfText } from '../src/lib/academic/pdf/text';
import { groupTextRows } from '../src/lib/academic/pdf/rows';
import { parsePolitoTranscript } from '../src/lib/academic/parsers/polito';
import type { PdfTextRow } from '../src/lib/academic/pdf/types';

function classify(text: string): string {
  const value = text.trim();

  if (!value) return 'EMPTY';

  if (/^(codice|code)$/i.test(value)) return 'HEADER_CODE';

  if (/^(descrizione|description)$/i.test(value)) return 'HEADER_NAME';

  if (/^(voto|grade|mark)$/i.test(value)) return 'HEADER_GRADE';

  if (/^(data|date)$/i.test(value)) return 'HEADER_DATE';

  if (/^(cfu|ects|credits)$/i.test(value)) return 'HEADER_CREDITS';

  if (/^ssd$/i.test(value)) return 'HEADER_SSD';

  if (/^\d{2}[A-Z0-9]{5}$/i.test(value)) return 'COURSE_CODE';

  if (/^\d{2}[A-Z0-9]+$/i.test(value)) return 'POSSIBLE_CODE';

  if (/^30\s*L\s*\/\s*30$/i.test(value)) return 'HONORS_GRADE';

  if (/^\d{2}\s*\/\s*30$/.test(value)) return 'NUMERIC_GRADE';

  if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(value)) return 'DATE';

  if (/^\d+\s*\/\s*\d+$/.test(value)) return 'FRACTION';

  if (/^\d+$/.test(value)) return 'INTEGER';

  if (/^\d+[.,]\d+$/.test(value)) return 'DECIMAL';

  if (/^[A-Z-]+\/\d+$/i.test(value)) return 'SSD';

  if (/^(superato|idoneo|pass|passed|pass with merit)$/i.test(value))
    return 'PASSED';

  if (/^[-–—]+$/.test(value)) return 'DASH';

  if (/^(anno|year)\s*:/i.test(value)) return 'YEAR_HEADING';

  if (/distribuzione voti|grade distribution/i.test(value))
    return 'GRADE_DISTRIBUTION';

  if (/^https?:\/\//i.test(value)) return 'URL';

  if (/totale|total/i.test(value)) return 'POSSIBLE_TOTAL';

  if (/riconosciut|convalidat|recogniz/i.test(value))
    return 'POSSIBLE_RECOGNITION';

  if (/politecnico di torino|polito\.it/i.test(value))
    return 'INSTITUTION_REFERENCE';

  return 'TEXT';
}

function rowSignature(row: PdfTextRow): string {
  return row.items
    .map((item) => {
      const x = Math.round(item.x / 20) * 20;
      return `${x}:${classify(item.text)}`;
    })
    .join(' | ');
}

async function main() {
  const root = process.argv[2];

  if (!root || process.argv.length !== 3) {
    console.error('Usage: academic:diagnose <directory>');
    process.exitCode = 1;
    return;
  }

  const files = await findStudyPathFiles(root);

  const signatures = new Map<string, number>();
  const documentCounts = new Map<string, number>();
  const continuationCandidates = new Set<number>();

  let analyzed = 0;
  let failed = 0;

  const restoreConsole = silenceConsole();

  try {
    const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');

    for (const [index, file] of files.entries()) {
      try {
        const pages = await extractPdfText(
          new Uint8Array(await readFile(file)),
          pdfjs
        );

        const parsed = parsePolitoTranscript(pages);

        if (parsed.format !== 'polito') continue;

        analyzed++;

        const seen = new Set<string>();

        for (const page of pages) {
          const rows = groupTextRows(page.items);

          let insideTable = false;

          for (const row of rows) {
            const kinds = row.items.map((item) => classify(item.text));

            if (
              kinds.includes('HEADER_CODE') &&
              kinds.includes('HEADER_NAME') &&
              kinds.includes('HEADER_GRADE') &&
              kinds.includes('HEADER_CREDITS') &&
              kinds.includes('HEADER_SSD')
            ) {
              insideTable = true;
              continue;
            }

            const text = row.items.map((item) => item.text).join(' ');

            if (
              /^(distribuzione voti|grade distribution|di essersi immatricolat|di essere stat|anno acc\.|la dichiarazione)/i.test(
                text
              )
            ) {
              insideTable = false;
              continue;
            }

            if (
              /^(una copia di questo documento|https?:\/\/|\d+\s*\/\s*\d+$)/i.test(
                text
              ) ||
              /^(anno|year)\s*:?\s*\d+$/i.test(text)
            ) {
              continue;
            }

            const first = row.items[0];

            const startsWithCode =
              first && classify(first.text) === 'COURSE_CODE';

            if (!insideTable) {
              if (startsWithCode) {
                continuationCandidates.add(index);
              }

              continue;
            }

            if (startsWithCode) continue;

            const signature = rowSignature(row);

            signatures.set(signature, (signatures.get(signature) ?? 0) + 1);

            seen.add(signature);
          }
        }

        for (const signature of seen) {
          documentCounts.set(
            signature,
            (documentCounts.get(signature) ?? 0) + 1
          );
        }
      } catch {
        failed++;
      }
    }
  } finally {
    restoreConsole();
  }

  console.log('\n=== ANONYMOUS DIAGNOSTICS ===');

  console.table({
    documents: files.length,
    recognizedDocuments: analyzed,
    processingErrors: failed,
    uniqueRowSignatures: signatures.size,
    possibleUnparsedContinuations: continuationCandidates.size,
  });

  console.log('\n=== MOST COMMON ROW SIGNATURES ===');

  console.table(
    [...signatures.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 40)
      .map(([signature, occurrences]) => ({
        signature,
        occurrences,
        documents: documentCounts.get(signature),
      }))
  );
}

main().catch(() => {
  console.error('Academic diagnostics failed.');
  process.exitCode = 1;
});
