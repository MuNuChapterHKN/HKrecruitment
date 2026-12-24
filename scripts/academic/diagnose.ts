import { readFile } from 'node:fs/promises';
import {
  analyzeAcademicPages,
  getManualReviewReasons,
} from '../../src/lib/academic/analyze';
import { extractPdfText } from '../../src/lib/academic/pdf/text';
import { groupTextRows, rowText } from '../../src/lib/academic/pdf/rows';
import type { PdfTextRow } from '../../src/lib/academic/pdf/types';
import {
  findStudyPathFiles,
  increment,
  isStudyPathVersion,
  silenceConsole,
} from './utils';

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

function report(title: string, counts: Record<string, number>) {
  console.log(`\n=== ${title} ===`);

  console.table(
    Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .map(([category, documents]) => ({
        category,
        documents,
      }))
  );
}

function textVolume(characters: number): string {
  if (characters === 0) return 'no_text';
  if (characters < 50) return '0001-0049';
  if (characters < 200) return '0050-0199';
  if (characters < 500) return '0200-0499';
  if (characters < 1000) return '0500-0999';
  if (characters < 3000) return '1000-2999';

  return '3000+';
}

const featurePatterns: [string, RegExp][] = [
  ['polito', /politecnico di torino|polito\.it/i],
  ['unito', /universit[aà] degli studi di torino|unito\.it/i],
  ['numeric_grades', /\b(?:1[89]|2\d|30)\s*l?\s*\/\s*30\b/i],
  ['possible_grades', /(?:^|\s)(?:1[89]|2\d|30)(?:\s|$)/m],
  ['honors', /30\s*(?:lode|cum laude|l\b)/i],
  ['credits', /\b(cfu|ects|crediti|credits)\b/i],
  ['average', /\b(media|average|gpa)\b/i],
  ['study_plan', /piano di studi|piano carriera|study plan/i],
  [
    'academic_table',
    /insegnament|attività formative|educational activities|examinations/i,
  ],
  ['qualitative_grades', /\b(superato|idoneo|passed|pass with merit)\b/i],
  ['doctoral_studies', /dottorato|doctoral|\bphd\b/i],
  ['course_codes', /\b\d{2}[a-z0-9]{5}\b/i],
  ['ssd', /\bssd\b/i],
];

const headerPatterns: [string, RegExp][] = [
  ['CODE', /\b(codice|code)\b/i],
  [
    'NAME',
    /\b(descrizione|description|insegnamento|course|subject|attivit[aà])\b/i,
  ],
  ['GRADE', /\b(voto|grade|mark|esito)\b/i],
  ['DATE', /\b(data|date)\b/i],
  ['CREDITS', /\b(cfu|ects|crediti|credits)\b/i],
  ['SSD', /\bssd\b/i],
  ['STATUS', /\b(stato|status)\b/i],
  ['YEAR', /\b(anno|year)\b/i],
  ['TYPE', /\b(tipo|type|tipologia)\b/i],
];

function collectStructuralSignatures(
  pageRows: PdfTextRow[][],
  signatures: Record<string, number>,
  signatureDocuments: Record<string, number>
): void {
  const seen = new Set<string>();

  for (const rows of pageRows) {
    let insideTable = false;

    for (const row of rows) {
      const kinds = row.items.map((item) => classify(item.text));

      if (
        [
          'HEADER_CODE',
          'HEADER_NAME',
          'HEADER_GRADE',
          'HEADER_DATE',
          'HEADER_CREDITS',
          'HEADER_SSD',
        ].every((kind) => kinds.includes(kind))
      ) {
        insideTable = true;
        continue;
      }

      if (!insideTable) continue;

      const value = rowText(row);

      if (
        /^(distribuzione voti|grade distribution|di essersi immatricolat|di essere stat|anno acc\.|la dichiarazione)/i.test(
          value
        )
      ) {
        insideTable = false;
        continue;
      }

      if (
        /^(una copia di questo documento|https?:\/\/|\d+\s*\/\s*\d+$)/i.test(
          value
        ) ||
        /^(anno|year)\s*:?\s*\d+$/i.test(value) ||
        /^\d{2}[A-Z0-9]{5}(?:\s|$)/i.test(row.items[0]?.text ?? '')
      ) {
        continue;
      }

      const signature = rowSignature(row);

      increment(signatures, signature);
      seen.add(signature);
    }
  }

  for (const signature of seen) {
    increment(signatureDocuments, signature);
  }
}

async function main() {
  const args = process.argv.slice(2);
  const localDetails = args.includes('--local-details');
  const structure = args.includes('--structure');

  const positional = args.filter((arg) => !arg.startsWith('--'));

  const root = positional[0];
  const version = positional[1] ?? 'original';

  if (
    !root ||
    positional.length > 2 ||
    args.some(
      (arg) =>
        arg.startsWith('--') &&
        arg !== '--local-details' &&
        arg !== '--structure'
    ) ||
    !isStudyPathVersion(version)
  ) {
    console.error(
      'Usage: academic:diagnose <directory> ' +
        '[original|latest|all] [--structure] [--local-details]'
    );

    process.exitCode = 1;
    return;
  }

  const files = await findStudyPathFiles(root, version);

  const outcomes = {} as Record<string, number>;
  const reasons = {} as Record<string, number>;
  const volumes = {} as Record<string, number>;
  const features = {} as Record<string, number>;
  const headers = {} as Record<string, number>;
  const signatures = {} as Record<string, number>;
  const signatureDocuments = {} as Record<string, number>;

  const localReports: {
    path: string;
    status: string;
    pages: number;
    characters: number;
    reasons: string;
    indicators: string;
  }[] = [];

  const stats = {
    documents: files.length,
    processed: 0,
    requiringReview: 0,
    unsupportedWithText: 0,
    processingErrors: 0,
  };

  const restoreConsole = silenceConsole();

  try {
    const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');

    for (const file of files) {
      try {
        const pages = await extractPdfText(
          new Uint8Array(await readFile(file)),
          pdfjs
        );

        const result = analyzeAcademicPages(pages);

        const pageRows = pages.map((page) => groupTextRows(page.items));

        const rowTexts = pageRows.flat().map(rowText);
        const text = rowTexts.join('\n');
        const characters = text.replace(/\s/g, '').length;

        const reviewReasons = getManualReviewReasons(result);

        const indicators = featurePatterns
          .filter(([, pattern]) => pattern.test(text))
          .map(([label]) => label);

        if (result.status === 'unsupported_format') {
          stats.unsupportedWithText++;
          increment(volumes, textVolume(characters));

          for (const indicator of indicators) {
            increment(features, indicator);
          }

          const seenHeaders = new Set<string>();

          for (const row of rowTexts) {
            const labels = headerPatterns
              .filter(([, pattern]) => pattern.test(row))
              .map(([label]) => label);

            if (labels.length >= 3) {
              seenHeaders.add(labels.join(' | '));
            }
          }

          for (const signature of seenHeaders) {
            increment(headers, signature);
          }
        }

        if (structure && result.format === 'polito') {
          collectStructuralSignatures(pageRows, signatures, signatureDocuments);
        }

        increment(outcomes, result.status);

        if (reviewReasons.length > 0) {
          stats.requiringReview++;

          for (const reason of reviewReasons) {
            increment(reasons, reason);
          }

          if (localDetails) {
            localReports.push({
              path: file,
              status: result.status,
              pages: result.pageCount,
              characters,
              reasons: reviewReasons.join(', '),
              indicators: indicators.join(', '),
            });
          }
        }
      } catch {
        stats.processingErrors++;
        stats.requiringReview++;

        increment(outcomes, 'processing_error');
        increment(reasons, 'processing_error');

        if (localDetails) {
          localReports.push({
            path: file,
            status: 'processing_error',
            pages: 0,
            characters: 0,
            reasons: 'processing_error',
            indicators: '',
          });
        }
      } finally {
        stats.processed++;
      }
    }
  } finally {
    restoreConsole();
  }

  console.log('\n=== ANONYMOUS DIAGNOSTICS ===');
  console.table(stats);

  report('ANALYSIS OUTCOMES', outcomes);
  report('REVIEW REASONS', reasons);
  report('UNSUPPORTED TEXT VOLUME', volumes);
  report('UNSUPPORTED ACADEMIC INDICATORS', features);
  report('POSSIBLE HEADER SIGNATURES', headers);

  if (structure) {
    console.log('\n=== STRUCTURAL ROW SIGNATURES ===');

    console.table(
      Object.entries(signatures)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 40)
        .map(([signature, occurrences]) => ({
          signature,
          occurrences,
          documents: signatureDocuments[signature],
        }))
    );
  }

  if (localDetails) {
    console.log('\n=== PRIVATE LOCAL DOCUMENT REVIEW ===');
    console.log('DO NOT SHARE THIS OUTPUT.\n');

    localReports.sort(
      (a, b) => a.status.localeCompare(b.status) || b.characters - a.characters
    );

    for (const [index, result] of localReports.entries()) {
      console.log(`[${index + 1}]`);
      console.table(result);
    }

    console.log(`Total documents requiring review: ${localReports.length}`);
  }
}

main().catch(() => {
  console.error('Academic diagnostics failed.');
  process.exitCode = 1;
});
