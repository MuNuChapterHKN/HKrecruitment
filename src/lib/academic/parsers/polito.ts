import type { AcademicExam } from '../types';
import type { PdfTextPage, PdfTextRow } from '../pdf/types';
import { groupTextRows, rowText } from '../pdf/rows';

export type PolitoIssueCode =
  | 'header_not_found'
  | 'no_exam_rows'
  | 'missing_course_name'
  | 'missing_credits'
  | 'unknown_grade'
  | 'duplicate_course_code'
  | 'unexpected_table_row'
  | 'page_without_text'
  | 'unresolved_annotation'
  | 'conflicting_annotation_legend'
  | 'possible_exam_outside_table'
  | 'possible_continuation_outside_table'
  | 'invalid_date_cell';

export interface PolitoIssue {
  code: PolitoIssueCode;
  page: number;
  y?: number;
}

export interface PolitoParseResult {
  format: 'polito' | 'unsupported';
  exams: AcademicExam[];
  issues: PolitoIssue[];
  headersFound: number;
  complete: boolean;
}

interface Columns {
  code: number;
  name: number;
  grade: number;
  date: number;
  credits: number;
  ssd: number;
}

function normalize(text: string): string {
  return text.trim().replace(/\s+/g, ' ').toLowerCase();
}

const COLUMN_LABELS = {
  code: ['codice', 'code'],
  name: ['descrizione', 'description'],
  grade: ['voto', 'grade', 'mark'],
  date: ['data', 'date'],
  credits: ['cfu', 'ects', 'credits'],
  ssd: ['ssd'],
};

function findColumns(row: PdfTextRow): Columns | null {
  const find = (...labels: string[]) =>
    row.items.find((item) => labels.includes(normalize(item.text)))?.x;

  const code = find(...COLUMN_LABELS.code);
  const name = find(...COLUMN_LABELS.name);
  const grade = find(...COLUMN_LABELS.grade);
  const date = find(...COLUMN_LABELS.date);
  const credits = find(...COLUMN_LABELS.credits);
  const ssd = find(...COLUMN_LABELS.ssd);

  if (
    code === undefined ||
    name === undefined ||
    grade === undefined ||
    date === undefined ||
    credits === undefined ||
    ssd === undefined
  ) {
    return null;
  }

  if (
    !(
      code < name &&
      name < grade &&
      grade < date &&
      date < credits &&
      credits < ssd
    )
  ) {
    return null;
  }

  return { code, name, grade, date, credits, ssd };
}

function readCells(row: PdfTextRow, columns: Columns) {
  const boundaries = {
    codeName: (columns.code + columns.name) / 2,
    nameGrade: columns.grade - 18,
    gradeDate: (columns.grade + columns.date) / 2,
    dateCredits: columns.credits - 6,
    creditsSsd: columns.credits + (columns.ssd - columns.credits) / 3,
  };

  const cells = {
    code: [] as string[],
    name: [] as string[],
    grade: [] as string[],
    date: [] as string[],
    credits: [] as string[],
    ssd: [] as string[],
  };

  for (const item of row.items) {
    const x = item.x;

    if (x < boundaries.codeName) {
      cells.code.push(item.text);
    } else if (x < boundaries.nameGrade) {
      cells.name.push(item.text);
    } else if (x < boundaries.gradeDate) {
      cells.grade.push(item.text);
    } else if (x < boundaries.dateCredits) {
      cells.date.push(item.text);
    } else if (x < boundaries.creditsSsd) {
      cells.credits.push(item.text);
    } else {
      cells.ssd.push(item.text);
    }
  }

  let code = cells.code.join(' ').trim();
  let name = cells.name.join(' ').trim();

  const combined = /^(\d{2}[A-Z0-9]{5})\s+(.+)$/i.exec(code);

  if (combined) {
    code = combined[1];
    name = [combined[2], name].filter(Boolean).join(' ');
  }

  return {
    code,
    name,
    grade: cells.grade.join(' ').trim(),
    date: cells.date.join(' ').trim(),
    credits: cells.credits.join(' ').trim(),
    ssd: cells.ssd.join(' ').trim(),
  };
}

function parseGrade(
  raw: string
): Pick<AcademicExam, 'status' | 'grade' | 'honors'> {
  const value = normalize(raw);
  const numeric = /^(\d{2})\s*(l)?\s*\/\s*30$/i.exec(value);

  if (numeric) {
    const grade = Number(numeric[1]);
    const honors = Boolean(numeric[2]);

    if (grade >= 18 && grade <= 30 && (!honors || grade === 30)) {
      return { status: 'graded', grade, honors };
    }
  }

  if (/^(superato|idoneo|pass|passed|pass with merit)$/.test(value)) {
    return {
      status: 'passed',
      grade: null,
      honors: false,
    };
  }

  if (/^[-–—]$/.test(value)) {
    return {
      status: 'pending',
      grade: null,
      honors: false,
    };
  }

  return {
    status: 'unknown',
    grade: null,
    honors: false,
  };
}

function parseDateCell(raw: string): {
  date?: string;
  annotations: number[];
} | null {
  const value = raw.trim();

  const date = /^\d{1,2}\/\d{1,2}\/\d{4}/.exec(value);

  if (date) {
    const [day, month, year] = date[0].split('/').map(Number);
    const parsed = new Date(Date.UTC(year, month - 1, day));

    if (
      parsed.getUTCFullYear() !== year ||
      parsed.getUTCMonth() !== month - 1 ||
      parsed.getUTCDate() !== day
    ) {
      return null;
    }
  }
  const remainder = date ? value.slice(date[0].length).trim() : value;

  if (remainder && !/^(?:\(\d+\)\s*)+$/.test(remainder)) {
    return null;
  }

  if (!date && !remainder) return null;

  const annotations = Array.from(remainder.matchAll(/\((\d+)\)/g), (match) =>
    Number(match[1])
  );

  return {
    date: date?.[0],
    annotations,
  };
}

function parseCredits(raw: string): number | null {
  const value = raw.trim().replace(',', '.');

  if (!/^\d+(?:\.\d+)?$/.test(value)) return null;

  const credits = Number(value);

  return Number.isFinite(credits) && credits >= 0 ? credits : null;
}

function isCourseCode(value: string): boolean {
  return /^\d{2}[A-Z0-9]{5}$/i.test(value);
}

function isYearHeading(text: string): boolean {
  return /^(anno|year)\s*:?\s*\d+$/i.test(text);
}

function isTableEnd(text: string): boolean {
  return /^(distribuzione voti|grade distribution|di essersi immatricolat|di essere stat|anno acc\.|la dichiarazione)/i.test(
    text
  );
}

function isPageFooter(text: string): boolean {
  return /^(una copia di questo documento|https?:\/\/|^\d+\s*\/\s*\d+$)/i.test(
    text
  );
}

function parseAnnotationLegend(text: string): {
  number: number;
  kinds: AnnotationKind[];
} | null {
  const match = /^\((\d+)\)\s+(.+)$/.exec(text.trim());

  if (!match) return null;

  const description = normalize(match[2]);
  const number = Number(match[1]);

  if (
    /^esame convalidato,\s*in soprannumero rispetto al minimo per l.esame finale\.?$/.test(
      description
    )
  ) {
    return {
      number,
      kinds: ['recognized', 'supernumerary'],
    };
  }

  if (/^esame ofa\.?$/.test(description)) {
    return { number, kinds: ['ofa'] };
  }

  if (
    /^esame convalidato(?:\.?$| sulla base di esami sostenuti\b| da questo ateneo e sostenuto in mobilità(?=\s|[.,;:]|$))/.test(
      description
    )
  ) {
    return { number, kinds: ['recognized'] };
  }

  if (
    /^esame in soprannumero rispetto al minimo per l.esame finale\.?$/.test(
      description
    )
  ) {
    return { number, kinds: ['supernumerary'] };
  }

  return null;
}

/**
 * Detects PoliTO study plans exported without examination grades.
 * This identifies the document layout, not its authenticity.
 */
export function isPolitoStudyPlanWithoutGrades(
  pages: readonly PdfTextPage[],
  rowTolerance = 2
): boolean {
  const rows = pages.flatMap((page) => groupTextRows(page.items, rowTolerance));

  const text = rows.map(rowText).join('\n');

  const institution =
    /politecnico di torino|polytechnic university of turin/i.test(text);

  if (!institution) return false;

  // A graded transcript must take precedence over a grade-free table.
  if (rows.some((row) => findColumns(row) !== null)) {
    return false;
  }

  return rows.some((row) => {
    const labels = row.items.map((item) => normalize(item.text));

    const expectedHeaders = [
      COLUMN_LABELS.code,
      COLUMN_LABELS.name,
      COLUMN_LABELS.date,
      COLUMN_LABELS.credits,
      COLUMN_LABELS.ssd,
    ];

    return (
      labels.length === expectedHeaders.length &&
      expectedHeaders.every((expected, index) =>
        expected.includes(labels[index])
      )
    );
  });
}

function isPossibleExamRow(row: PdfTextRow): boolean {
  const first = row.items[0]?.text.trim() ?? '';

  const hasCourseCode = /^\d{2}[A-Z0-9]{5}(?:\s|$)/i.test(first);

  if (!hasCourseCode) return false;

  return row.items.some((item) => parseGrade(item.text).status !== 'unknown');
}

function isPossibleContinuationRow(row: PdfTextRow, columns: Columns): boolean {
  const cells = readCells(row, columns);

  if (cells.code || cells.name) return false;

  const credits = parseCredits(cells.credits);

  const creditContinuation =
    !cells.date &&
    credits !== null &&
    credits > 0 &&
    /^[A-Z0-9-]+\/\d+$/i.test(cells.ssd) &&
    (!cells.grade || /^[-–—]$/.test(cells.grade));

  const dateContinuation =
    !cells.grade &&
    !cells.credits &&
    !cells.ssd &&
    parseDateCell(cells.date) !== null;

  return creditContinuation || dateContinuation;
}

type AnnotationKind = 'recognized' | 'supernumerary' | 'ofa';

interface PageRows {
  page: PdfTextPage;
  rows: PdfTextRow[];
}

function collectAnnotationLegends(
  pageRows: readonly PageRows[],
  issues: PolitoIssue[]
) {
  const legends = new Map<number, AnnotationKind[]>();
  const conflictingLegends = new Set<number>();

  for (const { page, rows } of pageRows) {
    for (const row of rows) {
      const legend = parseAnnotationLegend(rowText(row));

      if (legend) {
        const existing = legends.get(legend.number);

        if (
          existing &&
          (existing.length !== legend.kinds.length ||
            !existing.every((kind) => legend.kinds.includes(kind)))
        ) {
          conflictingLegends.add(legend.number);

          issues.push({
            code: 'conflicting_annotation_legend',
            page: page.page,
            y: row.y,
          });
        } else if (!existing) {
          legends.set(legend.number, legend.kinds);
        }
      }
    }
  }

  return { legends, conflictingLegends };
}

function applyAnnotationLegends(
  exams: AcademicExam[],
  legends: ReadonlyMap<number, AnnotationKind[]>,
  conflictingLegends: ReadonlySet<number>,
  issues: PolitoIssue[]
): void {
  for (const exam of exams) {
    const annotations = exam.annotations ?? [];

    for (const number of annotations) {
      if (!legends.has(number)) {
        issues.push({
          code: 'unresolved_annotation',
          page: exam.page,
        });
      }
    }

    const kinds = annotations.flatMap((number) =>
      conflictingLegends.has(number) ? [] : (legends.get(number) ?? [])
    );

    if (kinds.includes('recognized')) {
      exam.recognized = true;
    }

    if (kinds.includes('supernumerary')) {
      exam.supernumerary = true;
    }

    if (kinds.includes('ofa')) {
      exam.ofa = true;
    }
  }
}

export function parsePolitoTranscript(
  pages: readonly PdfTextPage[],
  rowTolerance = 2
): PolitoParseResult {
  const exams: AcademicExam[] = [];
  const issues: PolitoIssue[] = [];
  const seenCodes = new Set<string>();

  let headersFound = 0;

  const pageRows = pages.map((page) => ({
    page,
    rows: groupTextRows(page.items, rowTolerance),
  }));

  const { legends, conflictingLegends } = collectAnnotationLegends(
    pageRows,
    issues
  );

  let previousExam: AcademicExam | null = null;
  let previousColumns: Columns | null = null;

  for (const { page, rows } of pageRows) {
    let columns: Columns | null = null;
    let pendingAnnotations: number[] = [];
    let insideLegend = false;

    if (rows.length === 0) {
      previousExam = null;
      previousColumns = null;
      issues.push({
        code: 'page_without_text',
        page: page.page,
      });
      continue;
    }

    for (const [rowIndex, row] of rows.entries()) {
      const header = findColumns(row);

      if (header) {
        if (columns !== null) {
          previousExam = null;
        }

        pendingAnnotations = [];
        insideLegend = false;
        columns = header;
        headersFound++;
        continue;
      }

      if (!columns) {
        const text = rowText(row);

        if (isTableEnd(text) || parseAnnotationLegend(text)) {
          previousColumns = null;
        }

        if (isPossibleExamRow(row)) {
          issues.push({
            code: 'possible_exam_outside_table',
            page: page.page,
            y: row.y,
          });
        } else if (
          previousColumns &&
          !isPageFooter(text) &&
          isPossibleContinuationRow(row, previousColumns)
        ) {
          issues.push({
            code: 'possible_continuation_outside_table',
            page: page.page,
            y: row.y,
          });
        }

        continue;
      }

      const text = rowText(row);

      if (parseAnnotationLegend(text)) {
        previousExam = null;
        insideLegend = true;
        continue;
      }

      if (
        insideLegend &&
        /^convalida dell.esame presso questo politecnico\.?$/i.test(text)
      ) {
        continue;
      }

      insideLegend = false;

      if (isPageFooter(text)) continue;
      if (isYearHeading(text)) {
        pendingAnnotations = [];
        previousExam = null;
        continue;
      }

      if (isTableEnd(text)) {
        previousExam = null;
        previousColumns = null;
        columns = null;
        continue;
      }

      const cells = readCells(row, columns);

      if (!isCourseCode(cells.code)) {
        const nextRow = rows[rowIndex + 1];
        const dateInfo = parseDateCell(cells.date);

        const dateOnly =
          !cells.code &&
          !cells.name &&
          !cells.grade &&
          !cells.credits &&
          !cells.ssd;

        if (
          dateOnly &&
          dateInfo &&
          !dateInfo.date &&
          dateInfo.annotations.length > 0 &&
          nextRow &&
          row.y - nextRow.y <= 5 &&
          isCourseCode(readCells(nextRow, columns).code)
        ) {
          pendingAnnotations.push(...dateInfo.annotations);

          continue;
        }

        // Handle wrapped course descriptions.
        if (
          previousExam &&
          previousExam.page === page.page &&
          !cells.code &&
          cells.name &&
          !cells.grade &&
          !cells.date &&
          !cells.credits &&
          !cells.ssd &&
          rows[rowIndex - 1] &&
          rows[rowIndex - 1].y - row.y <= 20
        ) {
          previousExam.name += ' ' + cells.name;
          continue;
        }
        if (
          previousExam &&
          dateOnly &&
          dateInfo &&
          previousExam.status !== 'pending' &&
          (!dateInfo.date ||
            !previousExam.date ||
            previousExam.date === dateInfo.date)
        ) {
          if (dateInfo.date) {
            previousExam.date = dateInfo.date;
          }

          previousExam.annotations = [
            ...new Set([
              ...(previousExam.annotations ?? []),
              ...dateInfo.annotations,
            ]),
          ];

          continue;
        }

        const additionalCredits = parseCredits(cells.credits);

        const isCreditContinuation =
          !cells.code &&
          !cells.name &&
          !cells.date &&
          additionalCredits !== null &&
          additionalCredits > 0 &&
          /^[A-Z0-9-]+\/\d+$/i.test(cells.ssd) &&
          (!cells.grade ||
            (/^[-–—]$/.test(cells.grade) &&
              previousExam?.status === 'pending'));

        if (
          isCreditContinuation &&
          previousExam &&
          previousExam.credits !== null &&
          previousExam.creditBreakdown?.length
        ) {
          previousExam.credits += additionalCredits;
          previousExam.creditBreakdown.push({
            credits: additionalCredits,
            ssd: cells.ssd,
          });

          continue;
        }

        previousExam = null;
        issues.push({
          code: 'unexpected_table_row',
          page: page.page,
          y: row.y,
        });
        continue;
      }

      const code = cells.code.toUpperCase();
      const grade = parseGrade(cells.grade);
      const credits = parseCredits(cells.credits);

      if (!cells.name) {
        issues.push({
          code: 'missing_course_name',
          page: page.page,
        });
      }

      if (credits === null || (grade.status === 'graded' && credits <= 0)) {
        issues.push({
          code: 'missing_credits',
          page: page.page,
        });
      }

      if (grade.status === 'unknown') {
        issues.push({
          code: 'unknown_grade',
          page: page.page,
        });
      }

      if (seenCodes.has(code)) {
        issues.push({
          code: 'duplicate_course_code',
          page: page.page,
        });
      }

      seenCodes.add(code);

      const dateInfo = parseDateCell(cells.date);

      if (cells.date && !/^[-–—]$/.test(cells.date) && !dateInfo) {
        issues.push({
          code: 'invalid_date_cell',
          page: page.page,
          y: row.y,
        });
      }

      const exam: AcademicExam = {
        code,
        name: cells.name,
        ...grade,
        credits,
        creditBreakdown:
          credits !== null && cells.ssd
            ? [{ credits, ssd: cells.ssd }]
            : undefined,
        date: dateInfo?.date,
        annotations: [
          ...new Set([...pendingAnnotations, ...(dateInfo?.annotations ?? [])]),
        ],
        rawGrade: cells.grade,
        page: page.page,
      };

      pendingAnnotations = [];
      exams.push(exam);
      previousExam = exam;
    }

    // Retain table geometry for diagnostics, not for extraction.
    previousColumns = columns;

    // Do not carry an examination across pages without an active table.
    if (columns === null) {
      previousExam = null;
    }
  }

  applyAnnotationLegends(exams, legends, conflictingLegends, issues);

  if (!headersFound) {
    // Omission detection is only relevant to recognized layouts.
    for (let i = issues.length - 1; i >= 0; i--) {
      if (issues[i].code === 'possible_exam_outside_table') {
        issues.splice(i, 1);
      }
    }

    issues.push({
      code: 'header_not_found',
      page: 0,
    });
  } else if (!exams.length) {
    issues.push({
      code: 'no_exam_rows',
      page: 0,
    });
  }

  return {
    format: headersFound > 0 ? 'polito' : 'unsupported',
    exams,
    issues,
    headersFound,
    complete: headersFound > 0 && exams.length > 0 && issues.length === 0,
  };
}
