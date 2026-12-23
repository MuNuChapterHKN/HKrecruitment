import type { AcademicDegreeType, AcademicMetadata } from '../types';
import type { PdfTextPage } from '../pdf/types';
import { groupTextRows, rowText } from '../pdf/rows';

function uniqueValue(values: string[]): string | null {
  const unique = [...new Set(values.filter(Boolean))];

  return unique.length === 1 ? unique[0] : null;
}

function normalizeWhitespace(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

export function extractPolitoMetadata(
  pages: readonly PdfTextPage[]
): AcademicMetadata | null {
  const firstPage = pages[0];

  if (!firstPage) return null;

  const rows = groupTextRows(firstPage.items)
    .map(rowText)
    .map(normalizeWhitespace)
    .filter(Boolean);

  const declarationIndex = rows.findIndex((row) => /^DICHIARA$/i.test(row));

  if (declarationIndex === -1) return null;

  const introduction = rows.slice(0, declarationIndex).join(' ');

  const body = rows.slice(declarationIndex + 1);

  const careerIndex = body.findIndex(
    (row) =>
      /^Di (?:esser(?:e)? (?:stat[oa] )?iscritt[oa]|aver(?:e)? conseguito presso)\b/i.test(
        row
      ) && /Politecnico di Torino/i.test(row)
  );

  if (careerIndex === -1) return null;

  const studentIds = Array.from(
    introduction.matchAll(/\bMatricola\s*:?\s*([sS]?\d{6})\b/g),
    (match) => match[1]
  );

  const names = Array.from(
    introduction.matchAll(
      /(?:Il sottoscritto|La sottoscritta)\s+(.+?)\s+nat[oa]\b/gi
    ),
    (match) => normalizeWhitespace(match[1])
  );

  const metadata: AcademicMetadata = {
    fullName: uniqueValue(names),
    studentId: uniqueValue(studentIds),
    degreeType: null,
    degreeProgram: null,
  };

  const degreePatterns: {
    type: AcademicDegreeType;
    pattern: RegExp;
  }[] = [
    {
      type: 'msc',
      pattern: /^Laurea Magistrale in$/i,
    },
    {
      type: 'bsc',
      pattern: /^Laurea in$/i,
    },
    {
      type: 'phd',
      pattern: /^Dottorato di ricerca in$/i,
    },
  ];

  const degreeIndex = careerIndex + 1;
  const degreeRow = body[degreeIndex] ?? '';

  const degree = degreePatterns.find(({ pattern }) => pattern.test(degreeRow));

  if (!degree) return metadata;

  metadata.degreeType = degree.type;

  const programRows: string[] = [];

  for (const row of body.slice(degreeIndex + 1)) {
    if (
      /^(Classe delle lauree|Di aver|Di essere|Che il corso|Il piano di studi|Alla data odierna|Codice\b)/i.test(
        row
      )
    ) {
      break;
    }

    if (!/\p{L}/u.test(row)) break;

    // Avoid collecting unrelated narrative text.
    if (row !== row.toLocaleUpperCase('it-IT')) break;

    programRows.push(row);
  }

  metadata.degreeProgram =
    programRows.length > 0 ? normalizeWhitespace(programRows.join(' ')) : null;

  return metadata;
}

export function hasPolitoStudyPlanIndicators(
  pages: readonly PdfTextPage[]
): boolean {
  const rows = pages.flatMap((page) => groupTextRows(page.items).map(rowText));

  return rows.some(
    (row) =>
      /piano di studi|piano di studio|esami superati|study plan|passed examinations|educational activities/i.test(
        row
      ) ||
      (/\b(codice|code)\b/i.test(row) &&
        /\b(descrizione|description|voto|grade|cfu|ects|ssd)\b/i.test(row))
  );
}
